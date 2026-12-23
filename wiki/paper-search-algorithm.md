# How PulsarWiki searches for papers

**Summary**: The Sources search turns a research question into several literature searches, checks the titles and abstracts against the question, and displays one ranked list. Specific paper lookups take a shorter route.

**Sources**: [Sources interface](../public/app.js), [search endpoint](../server.js), [source discovery](../agent/source-discovery.js), [paper ranking](../agent/paper-ranking.js) and [AI provider](../agent/providers.js).

**Last updated**: 2026-12-23

---

## 1. Read the search and choose a route

When you submit a search, [Sources](../public/app.js) cancels the previous request, clears the old results and asks for up to 120 papers. The [search service](../agent/source-discovery.js) separates inline restrictions such as `year:2025` from the search terms.

- **Specific paper** — A DOI, arXiv identifier, ADS bibcode, URL, fully quoted title or title-only filter bypasses AI planning and relevance screening. The provider supplies the matches.
- **Short topic** — Keyword searches of up to six words, such as *Vela glitches*, skip AI planning. The service keeps the words together as a phrase, runs one search and screens the results against the original topic.
- **Question or longer topic** — Questions, including short ones, and longer keyword searches use the planner. Both review requests and research questions follow the same process.

## 2. Define what counts as relevant

The [planner](../agent/paper-ranking.js) asks for two or three distinct SciX queries and one or two explicitly required concepts. It allows a third requirement for complex questions. The original wording guides screening. Preferences such as a request for an overview influence ranking. The [search service](../agent/source-discovery.js) reuses a plan for the same trimmed terms for 30 minutes. If planning fails, it warns the user and runs a standard question search using the original terms.

For example, consider the question *What observational evidence links pulsar glitches to changes in spin-down rate?* A plan could require both pulsar glitches and an observed change in spin-down rate. A paper that mentions glitches only in its introduction would need stronger evidence to qualify. This example illustrates the [screening criteria](../agent/paper-ranking.js).

## 3. Retrieve candidate papers

The [Sources query builder](../agent/source-discovery.js) searches only the title and abstract for topic matches in SciX and arXiv. For example, entering *gaia data release 4* searches for the complete phrase or *Gaia DR4* in either field. Numbered data releases, pulsar timing arrays (PTAs), fast radio bursts (FRBs) and millisecond pulsars (MSPs) expand in both directions.

The [SciX search service](../agent/source-discovery.js) joins alternatives with OR. It uses AND between distinct planned concepts and to apply explicit filters such as author and year. Each query retrieves up to 50 papers. Up to three requests run concurrently. The app can reuse non-empty SciX pages for five minutes.

The [retrieval service](../agent/source-discovery.js) can use arXiv when explicitly requested or when SciX returns no papers and no source was specified. It skips this fallback when the request requires ADS metadata such as refereed status or citation counts.

## 4. Start screening while other queries finish

For multiple SciX queries, the [search service](../agent/source-discovery.js) can start work on the first newly fetched page with enough candidates. It considers the first 120 divided by the number of queries, rounded down. With three queries, that means up to 40 records from that page. The [ranker](../agent/paper-ranking.js) starts only complete batches of uncached papers at this stage. Nothing appears in the results panel yet.

## 5. Merge all pages and remove duplicates

The [merger](../agent/source-discovery.js) takes the first result from each query in query order, then the second from each, and so on. It keeps the first occurrence of each key, using the DOI when available, otherwise the arXiv ID, otherwise a normalised title. It retains up to 120 unique candidates. This gives each query a turn even if one returned much sooner.

The [ranker](../agent/paper-ranking.js) uses this final collection for the results. If a duplicate retained by the merger has different title or abstract evidence, the earlier decision cannot be reused for that changed evidence.

## 6. Reuse prior decisions and distribute the work

The [screening cache](../agent/paper-ranking.js) matches the model, requested reasoning effort, screening instructions, question, requirements, title and first 5,000 characters of the abstract. Both accepted and rejected decisions can be reused for 24 hours. The [workspace cache](../server.js) persists up to 2,000 entries across restarts as hashes, scores or rejection markers, and expiry times.

The [batch scheduler](../agent/paper-ranking.js) assigns the remaining papers to **eight workers with up to ten papers per batch**. It spreads longer abstracts across full batches and allows a smaller final batch. Each worker takes another batch when it finishes. A search with 120 distinct uncached inputs normally needs 12 initial screening requests, before retries or format changes.

## 7. Score each paper and verify the evidence

The [ranker](../agent/paper-ranking.js) sends the original question, requirements, titles and numbered abstract sentences to the selected model. Screening uses no full-text PDFs. It requests low reasoning effort and structured JSON. If the [provider](../agent/providers.js) rejects those options, the ranker can fall back to compact JSON and then to the model’s default reasoning effort.

The [scoring rules](../agent/paper-ranking.js) assign each paper an integer from 0 to 100 for ordering only. There is no minimum score or quota. A supporting paper can appear below a direct answer even if its score is low.

For an eligible paper, the [validator](../agent/paper-ranking.js) requires every essential requirement to be marked true and a valid evidence number. Zero selects the title. Positive integers select a sentence from the supplied abstract, starting at one. A reference to a missing sentence triggers recovery. The code checks that the selected text exists in that paper. The model judges whether the text supports the match.

## 8. Recover missing decisions

The [retry logic](../agent/paper-ranking.js) keeps valid decisions and retries unresolved rows for up to two additional rounds. It usually splits unresolved rows into smaller batches. If the first reply is unreadable JSON, it retries the group once before splitting. Authentication failures and rate limits do not trigger this splitting.

Papers that remain unresolved are omitted with a warning. If every evaluation fails, the [search service](../agent/source-discovery.js) shows a warning and an empty list. Failed decisions are not cached.

## 9. Present one ranked list

After screening finishes, the [ranker](../agent/paper-ranking.js) sorts accepted papers by descending score. Ties retain the merged candidate order. The [search service](../agent/source-discovery.js) checks the current bibliography and local files for citation and download status.

[Sources](../public/app.js) displays the completed list once. Toolbar sorting and filtering operate on that collection locally. The [publication status filter](../public/index.html) defaults to **All publications**, so preprints and records without publication status can appear. When toolbar filters hide papers, the results heading shows the visible count and the total in the completed list. Choosing **Most relevant** restores the original order. Keyword generation for the first 20 results runs in the background after display.

## Reading the timings

Hover over the [completed search status](../public/app.js) to see total time, planning, retrieval, screening, reused decisions, screening requests and retries. **Use total time to compare searches.** Retrieval and screening can overlap, so adding the stage times can overstate the wait. The [screening tests](../test/paper-ranking.test.js) cover overlapping retrieval, evidence changes, caching, retries and final ordering.

## Related pages

- [[index]]
- [[log]]

**AI declaration**: This wiki page was updated using GPT-6, a model provided by OpenAI and accessed through Codex, on 2026-12-23. This update documents the default publication filter and how the results heading reports the effects of toolbar filters.
