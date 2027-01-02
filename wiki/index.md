# LLM Wiki Index

Welcome to the **Pulsar Astronomy Wiki**, a comprehensive knowledge base for pulsar science, observational tools, and relativistic physics.

For PulsarWiki v0.2.0 on Windows with the AI provider dropdown, see the [desktop installation guide](../README.md#windows-desktop-app) and [build configuration](../package.json).

Choose ChatGPT, Google Gemini or Anthropic Claude from the **AI provider** dropdown in [Settings](../public/index.html). The [settings panel](../public/app.js) shows the selected provider’s controls across workspaces. See the [provider setup guide](../README.md#choose-an-ai-provider) for key storage and data sharing.

The [wiki tools](../agent/wiki-tools.js) save routine edits without rewriting the index. New pages need an index link. [Chat activity](../public/app.js) lists the automatic log update after a successful save.

When you add a reading note to a long page, the [reading service](../agent/reading-service.js) gives the AI the first and last 12,000 characters as context. It inserts the note into the latest complete page and checks the full operation log to avoid duplicate notes.

File navigation: source citations and source lists open saved files in the reading workspace; wiki page references in pages and chat link to their pages and share the same link styling, including pulsar names containing plus signs and standalone references formatted as inline code.

Related knowledge: the reading helper opens connection previews with the **Connect to related knowledge** button. Previews show concise AI-generated wiki page summaries with spacing below their titles, render Markdown and use wiki link styling for their titles.

Selecting an action in the reading helper opens its details below the action buttons and keeps the helper the same width. [Reading helper layout](../public/reading.css)
Saved wiki connections in the reading sidebar share the link styling used in chat and wiki pages. [Reading interface](../public/reading.js)

Browser tab: PulsarWiki uses its favicon as the tab icon.

Sidebar navigation: hover or focus an icon to see a shadow-free tooltip explaining what it opens or changes. Hover over a wiki page or saved source to see a rounded grey highlight. For a saved source, the highlight fills the filename area up to the gap before the options button. [Sidebar styles](../public/style.css)

Select the sidebar folder icon to open **Project files** in the main content area. The tree starts with `raw`, `wiki`, and `notebooks`. Select a folder chevron to browse its contents, and use the file icons to identify file types. Hover over a file or folder to highlight its row in grey. Open wiki pages, sources, and notebooks in their PulsarWiki views, or download other files from these folders. Use File → Open project to switch projects. [Project files interface](../public/workspace-explorer.js) [Folder listing](../agent/workspace-files.js)

The workspace top bar shows the full folder path on the right. The File, Edit, Selection, Go, and Help menus open with a 6 px gap below the bar. The File menu creates wiki files and chats, adds or uploads sources, opens saved items and projects, and exports the active project as a ZIP. The ZIP includes the wiki, sources, notebooks, references, instructions, and saved workspace data such as chats and reading notes. [Workspace File menu](../public/index.html) [Top bar layout](../public/style.css) [Project export](../agent/workspace-export.js)

The Edit menu lists Undo, Redo, Cut, Copy, Paste, Find, and Replace with platform-specific shortcuts. Find opens 6 px below the top bar, centred horizontally, and searches saved source files, wiki pages, and Jupyter notebooks as you type. It suggests completions and shows each result with a linked name, location details to its right, and a grey-highlighted excerpt. Markdown excerpts render with formatting and links. Source results use their display names. Select **Go to location** to open the matched passage or notebook cell. Find runs locally without AI. Replace edits the active text field. [Workspace Edit menu](../public/index.html) [Find styles](../public/style.css) [Workspace search](../agent/workspace-search.js)

Find skips **Sources** fields, inline source links, and saved source filenames mentioned in wiki text when matching keywords and suggesting completions. [Workspace search](../agent/workspace-search.js)

The Help menu opens the published [[project-handover|Project Handover]] wiki page and includes a disabled PulsarWiki Docs button. [Workspace Help menu](../public/index.html)

Settings updates appear in a dismissible notification that follows the active theme, names the new settings, and links to Settings. To announce a future addition, give its heading or label a unique `data-settings-update` value. [Settings markup](../public/index.html)

Saving a different ChatGPT subscription model shows a Settings updated notification with the saved model name. [Model save flow](../public/app.js)

Saved chats: new chats receive an AI-generated title after the first completed exchange, and can still be renamed.

Saved sources: select multiple documents in the Saved sources view and delete them together; selection keeps the document card details and styling in place with larger checkboxes.

Source navigation: the wiki sidebar's Add sources button opens the Sources page. Source rename and delete actions use in-app dialogs with theme-specific colours and accessible input focus.

[[paper-search-algorithm]] explains how Sources retrieves candidates, checks evidence and displays one ranked list.

[New sources](../server.js) use the paper title as their display name when available. The original filename stays unchanged.

Sources starts with **All publications**, including preprints. The results heading shows how many papers are visible out of the ranked list when toolbar filters hide results. [Publication filter](../public/index.html) [Result counts](../public/app.js)

Keyword searches of up to six words keep the phrase together, include known abbreviations and search titles and abstracts for up to 50 papers. Scores order matches without a minimum cutoff. Questions and longer topics use up to three SciX queries and three essential requirements. Up to eight workers screen up to 120 unique candidates in batches of ten using numbered evidence. Screening can start while SciX is still returning papers. Sources shows one final list in relevance order by default. Hover over the [completed search status](../public/app.js) for timings and cache use. Exact lookups bypass AI. [Search service](../agent/source-discovery.js) and [relevance checks](../agent/paper-ranking.js)

After results appear, [author lookups](../agent/source-discovery.js) use a [name index](../public/orcid.js) to match ORCID identifiers for large collaborations.

The [Sources toolbar](../public/app.js) sorts and filters the current results locally. Choose **Most relevant** to restore the original ranking. Choose **All publications** and **All collections** and clear the citation minimum to include papers with missing metadata. Submit a new search to change restrictions typed in the search bar.

Repeat searches in the same workspace can reuse [SciX results](../agent/source-discovery.js) for five minutes and [relevance decisions](../agent/paper-ranking.js) for 24 hours across restarts when the question, model, screening instructions, requirements and supplied evidence match. The local cache stores hashes, scores and expiry times. The app checks the current bibliography and downloaded files each time.

Ask AI paper citations and reference links open the paper details in Sources, where an available open arXiv PDF can be imported. [Sources interface](../public/app.js)

Sources cancels outstanding paper and author lookups when a new search replaces the view. SciX searches retry temporary failures once with a longer timeout. [Sources interface](../public/app.js) [Literature search](../agent/source-discovery.js)

Markdown tables share the chat style and scroll horizontally when needed; the change log displays its historical entries in a single table.

Reading assistance: The Ask AI answer box shows progress messages on the left and the same closely spaced animated dots as chat on the right. The Stop request button appears below the answer box while the request runs. A concise explanation with citations to selected passages then appears in the same box, with completion status below it. The question and answer appear in closely spaced borderless boxes. Highlight colours appear as individual swatches; assisted highlights show blue as their selected colour and disable other colour choices. Saved responses show the user question, can be expanded from a five-line preview, and can start a new chat with the selected passages and response. [Reading interface](../public/reading.js)

Agent guidance requires clickable file references in chat and wiki content, including linked source citations, and a two-sentence AI declaration at the bottom of each wiki page the agent creates or edits. [GEMINI.md](../GEMINI.md)

Ask AI searches the current wiki first. If the wiki answer is incomplete or unavailable, Ask AI searches sciX/NASA ADS for peer-reviewed journal articles that address the missing information. It combines supported wiki and paper findings in one answer with wiki links, linked MNRAS-style paper citations, and a reference list. If ADS cannot fill a gap, Ask AI keeps the supported wiki findings and names the unresolved details. The online search requires an ADS token. [Reading assistance](../agent/reading-service.js)

Ask AI retries an unusable literature search plan and can search ADS using keywords from the typed question. [Literature search](../agent/reading-service.js)

Ask AI retries temporary NASA ADS connection and server failures once. Messages identify access denial, rate limits, rejected queries, connection failures, and unreadable replies. [Literature search](../agent/source-discovery.js) [Ask AI errors](../agent/reading-service.js)

Ask AI uses the highlight to identify the subject of the question and looks for sources that directly answer it. For a highlighted pulsar’s properties, it prioritises supported measurements and searches the literature by designation when the wiki only describes the pulsar’s uses. [Reading assistance](../agent/reading-service.js)

## Pillar 1: Foundational Physics
- [[neutron-star]]: The ultra-dense physical nature of pulsars and the nuclear Equation of State.
- [[pulsar]]: An overview of the pulsar phenomenon and power sources.
- [[pulsar-magnetosphere]]: The physics of relativistic plasma and beam emission.
- [[magnetar]]: High-field neutron stars powered by magnetic decay.
- [[supernova-remnant]]: The birthplaces of pulsars and SNR-pulsar associations.
- [[gravitational-radiation]]: Orbital-energy loss in compact binaries due to gravitational radiation, with PSR B1913+16 as an example.
- [[geodetic-spin-precession]]: Relativistic spin-axis precession inferred from changing pulsar profiles.

## Pillar 2: Taxonomy & Evolution
- [[radio-pulsar]]: The most common rotation-powered sources.
- [[millisecond-pulsar]]: Rapidly rotating, recycled clocks in the universe.
- [[binary-pulsar]]: Orbital dynamics and post-Keplerian relativistic tests.
- [[post-keplerian-parameters]]: Relativistic corrections to binary-pulsar timing models.
- [[x-ray-pulsar]]: Accretion physics and the precursors to millisecond pulsars.
- [[gamma-ray-pulsar]]: High-energy emission from young and MSP sources.

## Pillar 3: Observational Methodology
- [[pulsar-timing]]: The core science of high-precision pulse measurement.
- [[pulsar-glitches]]: Sudden increases in pulsar rotation rate and probes of neutron-star interiors.
- [[astrometry]]: Precision measurements of position, motion, and parallax.
- [[polarimetry]]: Studying the emission geometry via Stokes parameters.
- [[shapiro-delay]]: Relativistic path delays used for mass determination.
- [[dispersion-measure]]: Probing the interstellar medium and distance estimation.
- [[pulsar-timing-array]]: Galaxy-scale detectors for gravitational waves.

## Pillar 4: Facilities & Infrastructure
- [[radio-telescope]]: The global infrastructure used for pulsar discovery.
- [[discovery-surveys]]: Systematic searches that build the pulsar population.
- [[meerkat]]: South Africa's premier array for high-cadence timing.
- [[tempo2]]: The international standard software for timing analysis.
- [[psrchive]]: The library for pulse profile analysis and calibration.
- [[radio-frequency-interference]]: Managing contamination in radio data.

## Pillar 5: Notable Objects & Data
- [[psr-b1913-16]]: The Hulse–Taylor relativistic double-neutron-star binary.
- [[psr-j0740+6620]]: The record-breaking $2.14 M_{\\odot}$ neutron star.
- [[psr-j0437-4715]]: The brightest MSP and primary timing laboratory.
- [[vela-pulsar]]: A bright young pulsar and glitch laboratory.
- [[crab-pulsar]]: The multi-wavelength remnant of SN 1054.
- [[pulsar-catalog]]: A directory of physical parameters for known pulsars.

## Kinematics
- [[systemic-velocity]]: Center-of-mass motion of a pulsar binary inferred from astrometry and Galactic kinematics.

## Source summaries
- [[1011-0718]]: Timing Measurements of the Relativistic Binary Pulsar PSR B1913+16.

## Project Continuity
- PulsarWiki can run as a Windows desktop app with a native project folder picker. [Windows installation and launch](../README.md#windows-desktop-app)
- The reader supports switching to another saved source after viewing a Markdown or plain-text file. [Reader implementation](../public/reading.js)
- Markdown and plain-text source previews use white text on black in dark mode and black text on white in light mode. [Reader styles](../public/reading.css)
- Saved Markdown sources open with formatted text and LaTeX equations. Use **Markdown source** to highlight passages in the original text. Search matches and saved passage links open in that view. [Reader implementation](../public/reading.js)
- Project Files refreshes automatically when files or folders change and preserves expanded folders. Its sticky header displays the section title. [Project files interface](../public/workspace-explorer.js) [Project files panel](../public/index.html)
- Chat displays wiki activity in a full-width, theme-aware collapsible panel before the response, with an indicator while work is underway.
- [[research-notebooks]]: Embedded JupyterLab for free-form local Python analyses, cited paper and wiki transfers, automatic local history, clean reruns, and on-request recall linked to historical cells.
- [[project-handover]]: A project handover drafted from complete selected file text using backend instructions, displayed as Markdown for researcher review before publication.
- [[active-reading]]: PDF reading with highlight helpers, AI responses linked to selected passages, wiki notes, and reference discovery.
- Private reading connections use the same link styling as other wiki links. The Windows installer includes this fix. [Reading connection rendering](../public/reading.js) [Windows installation and launch](../README.md#windows-desktop-app)
- PulsarWiki has an amd64 `.deb` installer for Ubuntu and Debian desktops. Launch it from the app menu to start the bundled local server. [Linux installation and launch](../README.md#linux-desktop-app)
- [Windows builds](../package.json) update the [v0.2.0 installer](../dist/v0.2.0/PulsarWiki-Setup-v0.2.0-x64.exe) in place. Pop-up notifications follow the selected theme and disappear after three seconds. [Notification timing](../public/notifications.js) and [theme colours](../public/style.css)

All 41 wiki pages were updated to use the two-sentence declaration format. [[log]]

---
*Last updated: 2026-12-29*

The bibliography uses the same [hover highlight](../public/style.css) as wiki pages.

To edit a page, click in the text. Start a paragraph with `/` to [insert a block or wiki link](../editor/wiki-editor.js). To append a block, hover near the bottom of an editable page and click **+ Add block**. Changes [save automatically](../public/app.js). If saving fails, click the error message to retry. Choose **Markdown** to edit the full source.

The [PulsarWiki v0.2.2 Windows x64 installer](../dist/v0.2.2/PulsarWiki-Setup-v0.2.2-x64.exe) rebuilt on 30 December 2026 includes the **+** button and updated slash menu.

The [slash menu](../editor/wiki-editor.js) shows shortcuts on the right. Type `/h1` and press Enter to insert a level-one heading.

The [grey placeholder](../public/style.css) shows the size and weight of the text you’ll type in the selected block.

Type `/` to see the muted [Type to Search prompt](../public/style.css) on a solid background. The [command menu](../editor/wiki-editor.js) stays aligned with the editor’s left edge as you type.

Use [/callout](../editor/wiki-editor.js) to highlight text with a [shaded background](../public/style.css). The /ai command is disabled. Press Esc or select **Close menu** below the divider to dismiss the menu.

Type `/table` and select **Table** to [choose the table size](../editor/tables.mjs). The editor adds a header above the rows you select. The [shaded cell](../public/style.css) shows where you’re typing. Use Tab or Shift+Tab to move between cells. Choose **+ Row** below the table or **+ Column** on the right to expand it.

In dark mode, table headers are transparent. The [rounded highlight](../public/style.css) leaves a small gap on all sides of the active cell and fades between cells unless you prefer reduced motion.

[Tables](../public/style.css) span the full text width. Wide tables have an 8 px gap above the horizontal scrollbar. The cursor changes to a pointing hand when you hover over or drag the scrollbar. The **+ Column** button sits in the right margin.

Use the [slash menu](../editor/wiki-editor.js) at the start of a paragraph for **Code block** (`/code`) or **Math block** (`/math`). Within a sentence, type `/icode` for **Inline code** or `/imath` for **Inline math** after a space. Press Enter and type the code or LaTeX without delimiters. At the end, press **Right Arrow** or **Enter** to [finish the inline entry](../editor/markdown.mjs). Keep typing in plain text or press **Enter** to start a new paragraph.

Both [inline commands](../editor/wiki-editor.js) let you type directly in the highlighted part of the sentence. Inline code uses the [same font and spacing as code blocks](../public/style.css) from the first character. Moving the cursor outside the highlight also finishes the entry. Press **Escape** to cancel. Use `/math` for a centered equation on its own line.

Hover over inline code or move the caret into it to show the [language selector](../editor/inline-language.mjs). Press **Tab** to focus the selector. Choose a language for syntax highlighting or **Plain text** to clear it. The [editor](../editor/markdown.mjs) saves the language in a hidden Markdown comment after the snippet.

Press **Shift+Enter** to [render the equation](../editor/wiki-editor.js). With `/math`, the cursor moves to the next block. With `/imath`, you can continue typing text immediately after the equation on the same line.

[Code blocks](../public/style.css) have no border in either theme. Their background is dark grey in dark mode and light grey in light mode.

While you edit a [math block](../public/style.css), it uses the same background and rounded corners as a code block.

[Chat requests](../server.js) can run for up to 15 minutes. [Stop](../public/app.js) cancels the request immediately. Chat errors appear in [red](../public/style.css). If a request times out, check [[log|the change log]] for saved edits before retrying.

After a timeout, [saved chats](../agent/thread-store.js) retain your prompt, any partial reply and the timeout notice. The AI receives only completed exchanges as context for later requests.

The [wiki editor](../editor/markdown.mjs) and [reading interface](../public/reading.js) open relative citations such as `../raw/paper.pdf` in the workspace reader. The saved Markdown keeps its original destination.

PulsarWiki [links saved source filenames](../agent/source-links.js) in completed AI replies and wiki updates. The [wiki tool](../agent/wiki-tools.js) checks new or changed Sources fields and asks the AI to correct unresolved citations before saving.

In a [code block](../editor/code-block.mjs), click **Add title** beside the language menu. The caret shows where you can type in the [title tab](../editor/code-block.css). Press Enter to move into the code. Choose a language from the menu to highlight syntax as you type, or choose **Plain text** to turn off highlighting.

The [Sources dropdowns](../public/style.css) and [code language menu](../editor/code-block.css) use the same rounded rows as the slash menu. Hover over an option to highlight it. Both dropdown arrows point up when the menu is open.

The [language list](../editor/code-block.mjs) uses the same [slim scrollbar](../public/style.css) as the slash menu. It sits [5px inside the top, right and bottom edges](../editor/code-block.css).

The [slash menu](../public/style.css) leaves 5px between its options and the scrollbar.

The [code language selector](../editor/code-block.mjs) shows [Seti icons](../editor/code-block.css) beside the selected language and each menu option.

The [selector spacing](../editor/code-block.css) leaves 3px between the icon and label and 15px between the label and arrow.

Inline code and regular code blocks share the same [syntax colours](../editor/code-block.css) in light and dark modes.

The [language selector](../editor/inline-language.mjs) stays centred beneath the snippet when you switch languages. Inline code has [2px of vertical padding and 7px on each side](../public/style.css).

With the caret immediately after inline math or code, press **Left Arrow** to [resume editing](../editor/markdown.mjs) at the end of the entry. You can also [click the equation or the end of the code](../editor/wiki-editor.js). Press **Escape** to undo changes made since reopening the entry.

Use the [arrow keys](../editor/wiki-editor.js) to move across either edge of inline math or code. A [small gap](../public/style.css) separates the caret from the box when typing adds ordinary text.

Hover over a block or place the caret inside it to reveal the [grey controls at its top left](../public/style.css). Click **+** to [insert a block below](../editor/wiki-editor.js). Click the [downward chevron](../editor/block-controls.mjs) to open the block menu.

Choose [**Turn into**](../editor/turn-into.mjs) to change a paragraph into a heading, list, quote or callout while keeping its inline formatting. A checkmark shows the current type. Choose **Text** to return to a paragraph. Some blocks, including tables and nested lists, have no conversion menu.

Choose **Duplicate** to put a copy below the block or **Delete** to remove it. You can [undo conversions, duplication and deletion](../test/wiki-editor.test.mjs).

Open the [**Move to** submenu](../editor/block-controls.mjs) and start typing to find another wiki page. The search box takes focus automatically. Select a page or press Enter to choose the first match. The editor [saves the block on that page](../public/app.js) above any final AI declaration, then removes it from the original page. To reverse a move, use **Move to** on the destination page.

Drag the six dots until the [2px line](../public/style.css) marks where you want to drop the block. Lists, quotes and tables move as a unit. Inline content moves with its parent block.

The [block menu](../public/style.css) highlights the focused option as you move with the arrow keys. In **Move to**, a small gap separates the highlighted page from the scrollbar.

Use the [× in the search box](../public/style.css) to clear the filter and show all destinations again.

Type `[[` or choose [**Wiki link**](../editor/wiki-editor.js) from the `/link` results. Both open the same search box with the cursor ready for a page name. Use the arrow keys to highlight a result and press Enter to insert the link, or press Escape to return to the editor.

[Autosave](../public/app.js) runs silently. If a save fails, click the error message to retry.

**AI declaration**: This wiki page was updated using GPT-6 from OpenAI through Codex on 2027-01-02. The update explains when wiki edits change the index and how chat reports automatic logging.
