'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { defaultCredentialPath } = require('./chatgpt-auth');
const { ProviderError } = require('./providers');
const { geminiModels } = require('./gemini');
const { claudeModels } = require('./claude');

const names = { gemini: 'Gemini', claude: 'Claude' };

class ProviderSettings {
  constructor(chatgpt, file = path.join(path.dirname(defaultCredentialPath()), 'provider.json'), listGemini = geminiModels, listClaude = claudeModels) {
    this.chatgpt = chatgpt;
    this.file = file;
    this.listModels = { gemini: listGemini, claude: listClaude };
    try { this.config = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.config = { provider: 'chatgpt' };
    }
    // The first Gemini-only settings format kept its key at the top level.
    if (this.config.apiKey) {
      const { provider, apiKey, model, models } = this.config;
      this.config = { provider, gemini: { apiKey, model, models } };
    }
  }

  async status() {
    const { provider, gemini, claude } = this.config;
    const { apiKey, model, models } = this.config[provider] || {};
    const active = Object.hasOwn(names, provider);
    const status = active
      ? { ready: Boolean(apiKey && model), connected: Boolean(apiKey), selectedModel: model, models }
      : await this.chatgpt.status();
    return { ...status, provider, geminiSaved: Boolean(gemini?.apiKey), claudeSaved: Boolean(claude?.apiKey) };
  }

  async inferenceConfig() {
    const { provider } = this.config;
    const { apiKey, model } = this.config[provider] || {};
    if (provider === 'chatgpt') return { ...await this.chatgpt.inferenceConfig(), provider };
    if (!Object.hasOwn(names, provider) || !apiKey || !model) throw new ProviderError('Set up ' + names[provider] + ' in Settings first.');
    return { provider, apiKey, model };
  }

  invalidateSession() { this.chatgpt.invalidateSession(); }

  async update({ provider, key, model, remove, selectOnly } = {}) {
    const current = this.config;
    let next;
    if (provider !== undefined && typeof provider !== 'string') throw new ProviderError('Unknown AI provider.');
    if (remove === true) {
      const target = provider ?? 'gemini';
      if (!Object.hasOwn(names, target)) throw new ProviderError('Unknown AI provider.');
      next = { ...current };
      delete next[target];
    } else if (provider === 'chatgpt' || (selectOnly === true && Object.hasOwn(names, provider))) {
      next = { ...current, provider };
    } else if (Object.hasOwn(names, provider)) {
      const saved = current[provider] || {};
      const apiKey = typeof key === 'string' && key.trim() || saved.apiKey;
      if (!apiKey || !/^[\x21-\x7e]{1,4096}$/.test(apiKey)) throw new ProviderError('Enter a ' + names[provider] + ' API key without spaces.');
      const models = model && apiKey === saved.apiKey ? saved.models : await this.listModels[provider](apiKey);
      const selected = models?.find(item => item.id === (model || saved.model));
      if (model && !selected) throw new ProviderError('Choose a ' + names[provider] + ' model from the list.');
      const preferred = provider === 'gemini' ? /-flash$/ : /-sonnet/;
      const fallback = models.find(item => preferred.test(item.id)) || models[0];
      next = { ...current, provider, [provider]: { apiKey, model: (selected || fallback).id, models } };
    } else throw new ProviderError('Unknown AI provider.');

    if (this.config !== current) throw new ProviderError('Provider settings changed. Please try again.');
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = this.file + '.tmp';
    try {
      fs.writeFileSync(temporary, JSON.stringify(next), { mode: 0o600 });
      fs.renameSync(temporary, this.file);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
    this.config = next;
    return this.status();
  }
}

module.exports = { ProviderSettings };
