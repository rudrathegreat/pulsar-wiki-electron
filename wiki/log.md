# Change Log

All major updates to the wiki are recorded here.

| Date | Source | Description |
| :--- | :--- | :--- |
| 2026-04-27 | pulsars.md, pulsar-info.txt | Initial ingestion of pulsar fundamentals and catalog data. |
| 2026-04-27 | tempo2_manual.pdf | Ingested TEMPO2 manual and timing concepts. |
| 2026-04-27 | s41550-019-0880-2.pdf, stac3719.pdf | Ingested high-mass pulsar physics and MeerKAT timing results. |
| 2026-04-27 | Global Review | **Comprehensive Wiki Rewrite**: Expanded all existing pages with high-density scientific content. Created new pages for `pulsar-magnetosphere`, `binary-pulsar`, `pulsar-timing-array`, and `radio-telescope`. Reorganized the index into a five-pillar structural framework. |
| 2026-04-27 | psrchive.pdf, papers.txt | Ingested PSRCHIVE manual and research bibliography. Created `psrchive` page and expanded `gamma-ray-pulsar` and `radio-telescope` with Fermi LAT results and software pipeline details. |
| 2026-04-27 | Catalog & Bibliography Expansion | Created concept pages for `magnetar`, `supernova-remnant`, `radio-frequency-interference`, `astrometry`, and `polarimetry`. Created `discovery-surveys` page connecting pulsars to search programmes. Added individual profiles for `vela-pulsar` and `psr-j0437-4715`. |
- 2026-10-06: Created pulsar-glitches page covering glitch definition, detection, scientific significance, Vela, and open questions; updated wiki index.
| 2026-10-06 | Application UI | Updated rendered chat-link styling, saved-chat spacing and control sizing, and light-mode sidebar/icon-bar contrast. |
| 2026-10-06 | Application UI | Updated the ChatGPT settings window so all light-mode text and controls use black text. |
| 2026-10-06 | Application UI | Made all rendered AI chat links explicitly white with grey underlines in dark mode, matching the wiki-link treatment. |
| 2026-10-06 | Application UI | Fixed internal wiki links in streamed and saved chat responses so ordinary clicks open pages within PulsarWiki while modified clicks retain normal browser behaviour. |
| 2026-10-06 | Application UI | Made `wiki/index.md` the default page on a plain PulsarWiki launch while preserving direct wiki and source-file routes. |
| 2026-10-15 | Project Handover | Added a researcher-selected, AI-organised, review-gated project handover workflow; created the `project-handover` wiki page and updated the index. |
| 2026-10-15 | Application active reading / README.md | Added continuous PDF reading, coloured highlights, comments, region selections, collections, passage links, optional bounded AI assistance, local and external search, and reviewed reading artifacts; documented the workflow in `active-reading` and updated the index. |
| 2026-10-16 | Application active reading / README.md | Added a highlighter cursor and readable selection-toolbar labels; simplified the right panel to filters and passage comments; reset filters to show all highlights by default; displayed completed AI assistance in purple alongside its source passage comments; retained library controls and preserved input provenance; updated `active-reading` and the index. |
| 2026-10-16 | Application active reading / README.md | Reserved blue within the four-colour palette for AI assistance; added the four selection actions and wiki-first related-knowledge lookup with arXiv/ADS fallback; removed the privacy badge; joined word rectangles into full-opacity, multiply-blended highlight strokes; added the toggle beside Rotate and sidebar deletion with undo; updated the reading guide and index. |
| 2026-10-16 | Application active reading / README.md | Expanded highlight actions, AI review/progress, connections, and wiki draft editing inside the existing helper; reopened the menu when saved PDF highlights or sidebar cards are clicked; simplified Ask AI to a question with optional context/images; removed the action selector, additional-wiki-page selector, and introductory destination text; added regression coverage and updated the reading guide and index. |
| 2026-10-16 | Application active reading / README.md | Made the highlight helper follow the app theme, removed its blue swatch and Add note colour/source details, changed Ask AI to direct Send, removed the Add to wiki introductory text, and displayed PDF page positions from 1 while preserving saved evidence and the existing artifact workflow; updated the reading guide and index. |
| 2026-10-16 | Application active reading / README.md | Simplified Add to wiki to one destination selector with the paper summary selected when available and an Add button; retained the library artifact workflow and reviewed updates; reserved scrollbar space so the comments filter does not shift controls; updated the reading guide and index. |
| 2026-10-16 | Application active reading / README.md | Optimised PDF opening with metadata-only inspection and on-demand page extraction; added serial viewport-prioritised rendering, cancellable text batches, offscreen resource cleanup with selection retention, bounded canvas allocation, and page layout containment; added reader regression coverage and updated the reading guide and index. |
| 2026-10-16 | Application active reading / README.md | Made Add to wiki retain the paper notes destination when missing, create its page and update the index/log only on Add, and continue into the reviewed passage draft; preserved existing pages and filename aliases, added regression coverage, and updated the reading guide and index. |
- 2026-10-16: Created paper reading-notes page stac3719; sources: stac3719.pdf.
| 2026-10-16 | Application active reading / GEMINI.md / README.md | Made Add to wiki generate and save cited notes automatically with explicit agent instructions, preserve existing and concurrent notes, create missing pages on successful generation, and update metadata/index/log atomically; replaced the Markdown review flow with progress and completion, retained library artifacts, and added failure, cancellation, retry, and API coverage. |
- 2026-10-16: Automatically added reading note to stac3719; operation: 9c2e1027-e9fe-48b3-aa9f-18be3709dc4a; sources: stac3719.pdf.
| 2026-10-17 | Application UI / README.md | Replaced the wiki search menu with grouped sidebar filtering by page name or contents; applied matching nodes and connecting links to the open all-pages graph, retained filters while browsing, added clear/Escape restoration and search status/error handling, and guarded against stale search responses. |
| 2026-10-17 | Application UI / README.md | Added graph hover highlighting: the hovered page, its directly linked incoming and outgoing neighbours, and its incident links remain bright while unrelated nodes, labels, and links dim; leaving the node restores brightness, including within a searched graph. |
| 2026-10-17 | Application active reading / README.md | Paused rendering during scrolling, updated viewport priority once per animation frame, prevented stale offscreen render restarts, cached completed nearby pages under page and pixel budgets with selection protection, made text extraction cancellable with canvas reuse, and serialised thumbnails behind full-size pages; added rapid-scroll, cache, cancellation, hidden-panel and zoom regressions and updated the reading guide and index. |
| 2026-10-17 | Application active reading / README.md | Investigated continuing desktop-wide pointer stalls with stac3719.pdf in Edge; local rendering of all 18 pages did not reproduce a multi-second drawing stall. Corrected first-context creation to preserve bundled PDF.js software-canvas settings, enabled offscreen content skipping and hid empty blend overlays, and added opt-in bounded local lag recording without document contents or network transmission. Added context-initialisation and diagnostic regressions; desktop responsiveness still requires live verification. |
| 2026-10-17 | Application active reading / README.md | Dismissed the highlight helper and cleared its pending selection whenever navigation switches panels, including leaving a paper with Back or the sidebar; updated the reading guide and index. |
| 2026-10-17 | Application workspaces / README.md | Added an editor-style welcome screen, local folder browsing and creation, recent workspaces, session restoration, and folder switching/closing. Scoped wiki, sources, chats, reading records, imports and file notifications to each workspace, preserved existing files and instructions, and added initialization, API isolation and session regression coverage. |

| 2026-10-17 | Application workspaces / README.md | Replaced the custom folder browser with the system folder dialog and a plain path input with an Open button. Made the full current folder path visible and selectable at all screen sizes, added Change folder, retained session restoration, and removed custom folder-listing and creation APIs. |

| 2026-10-18 | Application active reading / README.md | Removed the Reading Library sidebar entry, page, library controls and client handlers; redirected its old route to Files, preserved PDF highlights, comments, AI assistance, automatic wiki notes and existing local records, and updated the reading guide and index. |

| 2026-10-18 | Reading notes / README.md / GEMINI.md | Made appended notes concise and topic-focused, replaced visible passage IDs with filename/page links, removed technical provenance and AI/model declarations from published pages, retained retry tracking in the operation log, and cleaned the existing stac3719 notes. |

| 2026-10-18 | Selected reading notes / README.md / GEMINI.md | Added exact highlighted text as Markdown blockquotes with readable source links before each appended explanation; kept technical keys and model details out of paper pages and restored the quote in stac3719. |

| 2026-10-19 | Research notebooks / README.md / GEMINI.md | Added embedded JupyterLab with managed local Python, cited paper/wiki transfers, optional dataset fingerprints, immutable notebook revisions and checkpoints, separate clean reruns, export, and cancellable AI recall linked to historical cells; retained manual analysis and notebook-local results; added backend, client and live Jupyter/kernel coverage and updated workspace guidance and index. |

| 2026-10-19 | Research notebook startup / JupyterLab bridge | Removed the bridge activation wait on application restoration, which created a circular startup dependency and plugin activation warnings; rebuilt the shipped extension and added a regression test that requires activation to complete before restoration. |

| 2026-10-20 | Notebook workspace UI / README.md | Removed the PulsarWiki notebook file sidebar and filename/action bar, automatically started local Python when Notebooks opens, and added an accessible loading animation through JupyterLab bridge readiness with startup recovery and retry controls. Updated notebook guidance and index. |

| 2026-10-20 | Notebook creation / README.md | Added a shared barebones template with Title, Objective, Live notes, and Preliminary analysis Markdown cells to new notebooks created through JupyterLab and the notebook service. Preserved imported and existing contents, copies, and later edits; added creation and preservation regression coverage and updated the guide and index. |

| 2026-10-21 | Project opening / README.md | Added a themed loading animation while opening a folder and loading initial project data, including first-time opening; blocked background interaction, respected reduced-motion preferences, and cleared loading on failure with a visible error. Updated workspace guidance and index. |

| 2026-10-21 | Application interface / public | Padded Close folder and made its text white, moved wiki scrolling to the panel's right edge while retaining centered content, placed the notebook reference action beside the breadcrumb, removed the selected sidebar page edge marker, and shared button hover transitions using the existing 150 ms easing token. Updated the wiki index. |

| 2026-10-21 | Light-mode interface / public | Applied grey sidebar, icon bar and wiki search backgrounds with light grey borders, corrected light-mode button and Close folder text, replaced white sidebar and chat-link hover accents with theme-aware black accents, and matched native reading helper controls to light mode. Updated the wiki index. |

| 2026-10-21 | Light-mode sidebar / public | Changed the sidebar and wiki search backgrounds to white while keeping the icon bar grey. Updated the wiki index. |

| 2026-10-21 | Light-mode icon bar / public | Changed the icon bar background to white to match the sidebar and wiki search. Updated the wiki index. |

| 2026-10-21 | Wiki breadcrumb / public | Removed the border around the Wiki breadcrumb button while preserving navigation and keyboard focus styling. Updated the wiki index. |

| 2026-10-21 | Graph key / public | Set the graph legend background to #eee, removed its border, and used black labels for contrast. Updated the wiki index. |

| 2026-10-21 | Dark-mode graph key / public | Set the graph key background to #222 with white labels in dark mode, retaining its borderless appearance and light-mode styling. Updated the wiki index. |

| 2026-10-21 | Chat sidebar / public | Set the saved chats sidebar background to white in light mode. Updated the wiki index. |

| 2026-10-21 | Chat list height / public | Made the saved chat list fill the sidebar below its fixed-height header and scroll when needed, preserving chat row heights. Updated the wiki index. |

| 2026-10-21 | Chat options menu / public | Set the chat options menu background to white in light mode, removed its outer border and individual option boxes, and added dividers between options. Updated the wiki index. |

| 2026-10-21 | Chat options border / public | Restored the chat options menu outer border as 1px solid #ccc, retaining dividers between unboxed options. Updated the wiki index. |

| 2026-10-21 | Chat options positioning and hover / public | Positioned menus outside the sidebar on its right, kept them within the viewport height, and closed them on list scroll or window resize. Added a pointer cursor and visible hover shading using the shared easing transition and reduced-motion preference. Updated the wiki index. |

| 2026-10-21 | Chat option hover and overflow / public | Set menu option hover backgrounds to #eee and overflow to hidden on each option button, retaining the shared easing animation. Updated the wiki index. |

| 2026-10-21 | Chat input area / public | Set the bottom chat input bar background to white in light mode. Updated the wiki index. |

| 2026-10-21 | Dark-mode chat input / public | Set the bottom input area to #111 and the chat input and its wrapper to #222 using dark-mode-only rules. Preserved light-mode styling and updated the wiki index. |

| 2026-10-21 | Dark-mode chat menu / public | Set chat menu option hover backgrounds to #222 and the menu outer border to #333 in dark mode, preserving easing and light-mode styling. Updated the wiki index. |

| 2026-10-21 | Reading workspace appearance / public | Set reading workspace surfaces to white with readable text in either app theme, made right-hand highlight cards borderless with #eee backgrounds, and set file title, size and type text to regular weight. Updated the wiki index. |

| 2026-10-21 | Reading toolbar / public | Removed the Record lag button and its recording/download event handler. Updated the wiki index. |

| 2026-10-21 | Dark-mode reading workspace / public | Set reading workspace and helper surfaces to #222, inputs and borderless highlight cards to #333, and text to white in dark mode. Preserved light-mode styling and updated the wiki index. |

| 2026-10-21 | Reading background adjustment / public | Changed dark-mode reading workspace and helper backgrounds to #1c1c1c, retaining #333 inputs and highlight cards. Updated the wiki index. |

| 2026-10-21 | Reading input and card colours / public | Set dark-mode reading inputs and highlight cards to #222, with #111 for the page number input. Updated the wiki index. |

| 2026-10-21 | Dark-mode reading input borders / public | Made the page number input transparent and removed borders from right-hand reading sidebar inputs and the Find in paper search bar, only in dark mode. Updated the wiki index. |

| 2026-10-21 | Sources sidebar / public | Added a saved-source sidebar for Sources and document views, wired file selection to the existing AI-assisted PDF reader and text previews, marked the current document, and included loading, empty and failure messages plus an Add sources action. Saved files refresh after uploads and imports. Updated the wiki index. |

| 2026-10-21 | Reading header / public | Removed the top document header containing the filename, file icon, size, type, back and download controls, along with its unused handlers and styles. Kept the reading toolbar and saved-source sidebar. Updated the wiki index. |

| 2026-10-21 | Source tabs / public | Renamed the Add sources tab to Search online, removed the numbered cards beneath the search bar, and moved the upload action into an adjacent Upload a file tab. Updated the wiki index. |

| 2026-10-21 | Search input / public | Removed the search icon and Smart search intent tag, moved the Search button outside the input box, and retained form submission and filter suggestions. Updated the wiki index. |

| 2026-10-21 | Search bar styling / public | Set the search bar background to #222 and border to #333, transitioning to #fff only while its input is focused. Matched the Search button to the input box height and kept input text white for contrast. Updated the wiki index. |

| 2026-10-21 | Search border states / public | Hid the search input border until focus and set the Search button border to #333 with a transition to #fff on hover. Preserved matching control heights and updated the wiki index. |

| 2026-10-21 | NASA ADS settings / application | Added a masked NASA ADS API token input with save and remove actions in Settings, local persistence shared across workspaces, immediate search updates and environment-token fallback. Updated the wiki index. |

| 2026-10-21 | NASA ADS saving diagnosis / application | Identified an older running server without the ADS settings endpoint. Added a clear restart instruction for missing or workspace-gated settings routes and a regression check. Updated the wiki index. |
- 2026-10-21: Automatically added reading note to stac3719; operation: b2bafbb5-3718-4b26-b498-6b42986c53ad; sources: stac3719.pdf.

| 2026-10-21 | Paper search keywords / application | Added automatic AI topic keywords from abstracts beneath paper authors in place of category codes. Uses the connected ChatGPT model, background requests with three workers, session caching and duplicate-request sharing, abstract labels and loading/unavailable states. Added regression coverage and updated the wiki index. |

| 2026-10-21 | Source card appearance / public | Removed the Research workspace, Discover and AI keywords · abstract labels from Sources. Removed search result card outer borders and set bottom-row action borders to #333, including hover. Updated keyword rendering coverage and the wiki index. |

| 2026-10-22 | Project handover / public | Split the handover into separate Select, Generate, Review and Publish stages with Back and Next navigation, retained form state, validation, and review-gated publication. Updated the wiki index. |

| 2026-10-22 | Project handover stages / application | Separated project details from evidence selection, removed the standalone generation stage, and made Next generate the draft before opening review. Added selection and bounded saved-cell evidence for research notebooks, project descriptions, and reuse of unchanged drafts. Updated the wiki index. |

| 2026-10-22 | Handover appearance and selection / application | Removed the top stage bar and helper copy, made cards transparent and inputs borderless with #1c1c1c backgrounds, enlarged errors in regular red text, replaced material lists with autocomplete inputs and removable selections, renamed research materials to Sources, styled Select all like Next, removed selection-count limits, and added a central drafting spinner. Updated the wiki index. |

| 2026-10-22 | Project handover backend / application | Rebuilt generation as a dedicated service that reads complete selected source, wiki and saved notebook text before inference, uses backend-owned drafting instructions with no model tools, rejects unreadable and oversized evidence, and opens Markdown preview for review. Added service and review regression coverage and updated the handover page and wiki index. |
- 2026-10-22: Published the researcher-reviewed Project Handover guide and updated the wiki index.

| 2026-10-22 | Project handover labels / public | Removed the Research continuity, Project details, Source set and Review workspace labels from the handover interface. Updated the wiki index. |

| 2026-10-22 | Project handover spacing and controls / public | Aligned form cards with the header and navigation, enlarged field labels and review text, padded the guide and draft-view buttons, removed the draft-tab wrapper border, increased preview padding, hid Back on step 1, and removed review helper and draft-ready copy. Updated the wiki index. |

| 2026-10-22 | Handover publication labels / public | Removed Ready to share and the Publishes as filename label from the publication step. Updated the wiki index. |

| 2026-10-22 | Iconbar branding / public | Added the supplied PulsarWiki SVG logo above the iconbar controls, preserving its proportions and inverting it for light mode. Updated the wiki index. |

| 2026-10-22 | Handover light-mode inputs / public | Set step 1 and 2 input backgrounds and the step 3 draft editor to #eee in light mode, with theme-aware text for readability. Updated the wiki index. |

| 2026-10-22 | Paper search light-mode styling / public | Set paper card action borders and transparent keyword tag borders to #ccc in light mode. Set the search input background to #eee with readable text and a black focus border, and the Search button border to #ccc transitioning to #000 on hover. Updated the wiki index. |

| 2026-10-22 | Paper detail pages / application | Replaced inline previews with a dedicated metadata view and matching paper cards under References and Cited in. Added nested navigation, related-paper selection and keyword generation, ADS identifier lookup, unavailable/error states and stale-response protection. Updated the wiki index. |
`n| 2026-10-23 | Direct paper import / application | Added Import this paper beside Import selected in paper details, using the open paper independently of checkbox selections. Shared import progress, prevented concurrent imports, and disabled direct import when no open PDF is available. Updated the wiki index. |

| 2026-10-23 | Research notebook guidance / application | Expanded the descriptions beneath Title, Objective, Live notes, and Preliminary analysis in the shared Jupyter notebook template. Updated documentation and existing template checks; existing notebooks retain their contents. |

| 2026-10-23 | Default paper search provider / application | Made sciX (formerly NASA ADS) the default results provider, with arXiv as backup for missing credentials, failures or no matches. Preserved explicit provider filters and added source:scix as an alias. Added provider selection and fallback checks; updated documentation and wiki index. |

| 2026-10-23 | Citation counts in paper results / application | Displayed citation counts beneath authors on search and related-paper cards, including zero citations and an explicit unavailable label for records without citation data. Updated the wiki index and checked card rendering. |

| 2026-10-23 | Paper search filters and sorting / application | Added controls at the top of search results for citation count, recency, first author and default relevance sorting, plus refereed status, collection, publication year and minimum citations. Defaulted to refereed publications, applied ADS options before limiting results, explained unsupported arXiv fallbacks, and prevented stale search responses. Updated the wiki index and search guide. |

| 2026-10-23 | Expired paper citation lookup / application | Fixed related-paper requests returning 400 after the search cache expires. Paper details now supply citation identifiers, checked against the paper ID, so References and Cited in can recover without repeating the search. Added expiry, lost-cache and client request regression coverage; updated the wiki index. |

| 2026-10-23 | Workspace bibliography / application | Added a References tab with an editable workspace-root references.bib file. Uploads and search/reading imports append BibTeX citations, with metadata where available and filename placeholders otherwise. Existing sources are included on opening References; duplicate files, citation key collisions, unsaved edits and concurrent saves are handled. Added bibliography, editor and workspace API checks; updated the wiki index. |

| 2026-10-23 | References interface copy / public | Removed the introductory helper text, successful-load message and BibTeX file label from the References editor, retaining an accessible editor name. Updated the wiki index. |

| 2026-10-23 | Visual bibliography / application | Made References open as a searchable library grouped by year, with paper cards, type and keyword tags, publication metadata, identifier links and expandable properties. Added a Library/BibTeX toggle that previews unsaved edits while preserving source text and existing save/conflict handling. Added a read-only BibTeX parser with nested values, macros, comments, escaped text and malformed-entry warnings, responsive theme-aware styling, and parser/client regression checks. Updated the wiki index. |

| 2026-10-23 | Structured BibTeX preview / application | Replaced year-grouped bibliography cards with a file-order inspector: collapsible citation keys and type badges, indented property rows, nested numbered author/editor lists, keyword tags and linked identifier values. Added Expand all and Collapse all and preserved fold state while filtering. Retained source editing and save protections; updated structure, order and fold-state regression checks and the wiki index. |

| 2026-10-23 | AI bibliography recovery / application | Added direct PDF attachment and supported text-document extraction through the connected AI before creating fallback bibliography entries. Imports and References recover missing fields, preserve partial results and concurrent manual edits, and retry unsuccessful placeholders. Added extraction, validation, fallback and bibliography preservation regression checks; updated the wiki index. |
- 2026-10-23: Published the researcher-reviewed Project Handover guide and updated the wiki index.

| 2026-10-24 | Bibliography sidebar shortcuts / public | Added persistent references.bib shortcuts to the Wiki and Sources sidebars, opening the current workspace's existing References preview and BibTeX editor. Updated the wiki index. |

| 2026-10-24 | Compact bibliography preview / public | Arranged reference properties in responsive horizontal columns and author/editor names in wrapping horizontal lists. Kept titles and longer notes full width, preserved field order and collapse controls, and updated the wiki index. Verified all 12 bibliography parser and reference tests. |

| 2026-10-24 | Reference source links / public | Linked file fields in the References preview to the workspace document reader, including PDF reading tools. Preserved modified clicks and escaped filenames, left unsupported paths as text, and added navigation regression coverage. Updated the wiki index. |

| 2026-10-24 | References preview property rows / public | Placed each reference property on its own full-width row while preserving horizontal, wrapping author and editor lists. Updated the wiki index. |

| 2026-10-24 | Sources abstract equations / public | Applied the existing KaTeX renderer whenever paper details open, preserving escaped abstract text and supporting inline and display LaTeX delimiters. Added scrolling for wide display equations and navigation regression coverage; updated the wiki index. |

| 2026-10-24 | Collapsed references preview / public | Made papers start collapsed when References opens or reloads, preserving manual expansion through filtering and the Expand all and Collapse all controls. Updated the wiki index and existing preview checks. |

| 2026-10-24 | Author ORCID profiles / application | Linked author names in search results, full paper details, related papers, and existing References when valid ORCID IDs are available. Added cached, bounded background lookups using ADS paper identifiers or exact titles and Crossref DOIs, conservative author-name matching, checksum validation, and positional IDs in imported BibTeX. Added regression coverage for provider metadata, lookup failures, ambiguous matches, import retention, and browser links; updated the wiki index. |

| 2026-10-24 | Edit individual references / public | Added Edit beside each reference to open raw BibTeX, select the exact entry and scroll to it. Preserved unsaved text and used parser source locations so filtering, duplicate citation keys and comments do not affect navigation. Raw source uses horizontal scrolling for long lines. Added navigation regression coverage and updated the wiki index. |

| 2026-10-24 | Tab URLs / application | Added URLs for main tabs and all Sources subtabs, including References and Upload. Unified startup and browser history routing, made explicit view hashes take priority over older wiki pathnames, preserved wiki/document/reading/notebook links, and added reload, Back/Forward and legacy-link regression coverage. Updated the wiki index. |
| 2026-10-24 | Wiki page editing / public | Added Edit immediately before Add page reference to notebook on every wiki page, with a Markdown editor, Save and Cancel controls, retained drafts after save failures, and protection from background refreshes. Updated the wiki index. |
| 2026-10-25 | Wiki editor line numbers / public | Added a theme-aware left-hand line-number gutter that updates with edits and follows vertical scrolling. Long Markdown lines scroll horizontally to keep source lines aligned with their numbers. Updated the wiki index. |
| 2026-10-25 | BibTeX editor line numbers / public | Added the same theme-aware line-number gutter to the references.bib source editor, synchronised with edits, loading, saving, scrolling and jumps to individual references. Updated the wiki index and existing reference client checks. |
| 2026-10-25 | BibTeX viewer height / public | Made the source editor fill the available space beneath the Sources controls with internal scrolling and a small bottom margin. Removed the fixed viewport height and manual resize that could create page overflow. Updated the wiki index; all 12 references tests pass. |
| 2026-10-25 | Wiki editor dimensions / public | Expanded page editing to the available panel width and height with smaller responsive margins. Kept source scrolling inside the editor and Save and Cancel below it; removed the fixed viewport height and manual resize. Updated the wiki index. |
| 2026-10-25 | Source editor line wrapping / public | Enabled soft wrapping in both wiki Markdown and references.bib editors. Shared browser layout measurements expand gutter rows to match wrapped lines, update after edits and resizing, and keep reference jumps aligned without changing source newlines. Added regression coverage for gutter spacing, blank lines, reflow and reference navigation; updated the wiki index. |
| 2026-10-25 | Modern Windows project picker / application | Replaced the legacy folder tree with the Windows Common Item Dialog in folder-selection mode, preserving initial-folder navigation, cancellation, Unicode paths and hidden helper execution. Updated the wiki index. Picker and backend workspace checks pass; four existing frontend workspace checks still expect removed path-entry controls. |

| 2026-10-25 | New project / application | Added New project to the left of Open project, with project name, parent path and native Browse, Create and Cancel controls. Creation validates names and the parent, refuses existing paths, populates a clean research template (instructions, wiki index/log, sources, notebooks, private data, empty bibliography and ignore rules), opens the project, and remembers it in recents. Updated README and wiki index; added backend/API/client regression coverage and aligned older workspace client checks with the current native Open project flow. All 19 workspace/picker checks pass; full suite: 287 passed, one skipped, one existing palette failure for #333. |

| 2026-10-25 | New project server restart / application | Reproduced the workspace-required creation error against the old server on port 3000: it was running before the create endpoint was added while serving the updated client. Restarted that server with current code, verified live creation returns 201 and the created wiki opens with 200, and made API regression coverage explicitly use the welcome screen closed-workspace header. All 19 workspace/picker tests pass. Updated the wiki index with the restart requirement. |
| 2026-10-25 | Welcome button layout / public | Kept New project and Open project in one horizontal row, prevented button labels from wrapping or shrinking, and reserved enough space in the Start column. Updated the wiki index. |
| 2026-10-26 | Project compatibility / application | Added template validation before opening folders, including recent and cached projects. Incompatible folders remain untouched and show the requested popup while retaining the current selection. Private runtime data may be recreated when absent. Updated README and wiki index, with structure, API and popup regression coverage. |
| 2026-10-26 | Source review notifications / application | Added persistent custom in-app notifications for completed background source reviews, with direct links to the specific saved approval chat, dismissal, duplicate suppression, workspace isolation and reconnect replay. Added saved-chat routes and notification regression coverage. |
| 2026-10-26 | PDF import fonts / application | Configured the server-side source extractor to use bundled PDF.js standard fonts and character maps, resolving the missing standardFontDataUrl warning during imports. Release PDF resources after extraction. Added a regression PDF using unembedded Helvetica that reproduces the exact warning before the fix and checks extraction, caching and source preservation. Updated the wiki index. |
| 2026-10-26 | Live source updates / application | Refresh saved sources and the visible References view on workspace file events and WebSocket connection, alongside the existing wiki refresh. Watch references.bib as well as raw and wiki files. Combine event bursts and retain refreshes requested during ongoing loads; isolate request failures. Added regression coverage for live additions, removals, reconnect catch-up and wiki request failures. Updated the wiki index. |
| 2026-10-26 | Source import feedback / application | Preserve the selected-count span when updating import progress, fixing the client-only null textContent error shown beside Sources after a successful import. Add a dismissible Source added notification for each imported or uploaded file, linking directly to its AI-assisted reading workspace. Added regression coverage for repeated imports, partial failures, notification links and dismissal; updated the wiki index. |
| 2026-10-26 | Import selected styling / public | Removed the rounded span borders around the Import selected label and its adjacent count. Both inherit the button typography, with spacing retained before the count. Updated the wiki index. |
| 2026-10-26 | Online search filter styling / public | Removed borders from the filter shortcuts, sorting and filter dropdowns, and year and citation inputs in both themes. Updated the wiki index. |
| 2026-10-26 | Keyword filter shortcut borders / public | Restored dashed borders on the keyword search shortcuts while retaining borderless sorting dropdowns and filter inputs. Updated the wiki index. |
| 2026-10-26 | Notification appearance / public | Made source notifications white with dark text in both themes. Clip hover backgrounds to the outer rounded border to remove corner gaps, and keep dismiss and keyboard focus controls readable. Updated the wiki index. |
| 2026-10-26 | Notification corner and hover design / public | Removed the outer card shadow clipped by the rectangular scrolling stack, made the stack explicitly transparent, and kept the white fill clipped inside the rounded card border. Hover changes only the card border to black, without changing the background. Updated the wiki index. |
| 2026-10-26 | Custom source filter menus / public | Replaced browser-rendered option lists for sorting, publication status and collection with custom theme-aware popover menus, selected checkmarks, hover and keyboard navigation. Retained the existing form values and automatic search updates. Updated the wiki index. |

| 2026-10-27 | Downloaded source search results / application | Mark saved papers in search and related results, disable their import controls, and reject duplicate imports using saved filenames and citation metadata. Updated the wiki index. |

| 2026-10-27 | Downloaded papers filter / application | Added a local search-results filter to hide already downloaded papers, with an accurate visible count and an empty-state message. Updated the wiki index. |

| 2026-10-27 | Publication year filter / application | Removed the extended publication year input while retaining the year: search shortcut. Updated the wiki index and workspace guide. |

| 2026-10-27 | Upload button spacing / public | Added top margin to the upload button in the Sources upload tab. Updated the wiki index. |

| 2026-10-27 | Saved sources title spacing / public | Added top margin above the Saved sources sidebar title. Updated the wiki index. |

| 2026-10-27 | Downloaded papers default / public | Defaulted source search to hide already downloaded papers while retaining the option to show all papers. Updated the wiki index. |

| 2026-10-27 | Search filter menu styling / public | Matched search filter popovers to the chat sidebar menu with compact separated rows, borders and theme-aware hover colours. Updated the wiki index. |

| 2026-10-27 | References save button / public | Set the enabled Save changes button border to black on hover. Updated the wiki index. |

| 2026-10-27 | References save button disabled state / public | Greyed out Save changes while it is disabled. Updated the wiki index. |

| 2026-10-27 | References view switch / public | Removed the switch background and styled the active view and hover borders. Updated the wiki index. |

| 2026-10-27 | References preview tags / public | Removed borders around paper tags. Updated the wiki index. |

| 2026-10-27 | References preview / public | Removed the displayed reference count. Updated the wiki index. |

| 2026-10-27 | References preview hover / public | Added a background transition to reference rows on hover. Updated the wiki index. |

| 2026-10-27 | References preview hover colour / public | Changed the reference row hover background to #fcfcfc. Updated the wiki index. |

| 2026-10-27 | References preview hover theme / public | Set the light-mode hover background to #f9f9f9 and restored the dark-mode surface colour. Updated the wiki index. |

| 2026-10-27 | References tag dark mode / public | Changed paper tag backgrounds to #222 in dark mode. Updated the wiki index. |

| 2026-10-27 | Project Handover layout / public | Aligned the handover content width, responsive padding, and text sizes with Sources. Updated the wiki index. |

| 2026-10-27 | Project Handover inputs / public | Removed native input decorations and shadows while retaining focus outlines. Updated the wiki index. |

| 2026-10-27 | Source reading workspace / public | Opened non-PDF source documents in the assisted reader, with selectable extracted text and preserved passage links. Updated the wiki index. |

| 2026-10-27 | Reading selection helper / public | Removed the helper's drop shadow. Updated the wiki index. |

| 2026-10-27 | Related paper lists / public | Added independent ten-paper pagination for references and citing papers. Updated the wiki index. |

| 2026-10-27 | Related paper list spacing / public | Increased the space above each Show more button. Updated the wiki index. |

| 2026-10-27 | Related paper list size / public | Reduced each references and citing papers page to five records. Updated the wiki index. |

| 2026-10-27 | Paper citations / public | Made Cite Article save paper metadata to references.bib and avoid duplicate references. Updated the wiki index. |

| 2026-10-27 | Reference notifications / public | Added notifications linking new BibTeX entries to their location in references.bib. Updated the wiki index. |

| 2026-10-27 | Paper search citations / public | Added Cited tags for papers already present in references.bib. Updated the wiki index. |

| 2026-10-27 | Graph settling / public | Shortened the force layout's settling time to reduce continued node jitter. Updated the wiki index. |

| 2026-10-27 | Graph initial motion / public | Reduced initial node velocity and pre-settled the strongest layout forces. Updated the wiki index. |

| 2026-10-27 | Graph initial zoom / public | Fitted the graph before its visible settling motion to avoid a sudden zoom afterwards. Updated the wiki index. |

| 2026-10-27 | Agent file links / instructions | Updated the canonical agent guidance to require clickable file references in chat and wiki content, including linked source citations. Updated the wiki index. |

| 2026-10-27 | Wiki file navigation / wiki | Linked saved source files in citations and source lists, corrected wiki page links, and linked file references in the index and handover. |

| 2026-10-27 | Consistent links / application | Applied the wiki-link appearance to links in wiki content and AI chat responses, including app navigation links. Updated the wiki index. |

| 2026-10-28 | Reading assistance / application | Added an option to include a displayed AI response in a wiki note; updated the reading guide and wiki index. |

| 2026-10-28 | Reading citations / application | Accepted linked citations to selected files and passages in AI responses while retaining source validation. Updated the wiki index. |

| 2026-10-28 | Reading assistance / application | Preserved answers that omit internal passage references and attached selected passage links automatically. Updated the wiki index. |
- 2026-10-28: Ingested 1011.0718.pdf after user approval: added a source summary and concept pages for PSR B1913+16, post-Keplerian timing, gravitational-radiation damping, geodetic spin precession, and systemic velocity; updated binary-pulsar, pulsar-timing, pulsar-glitches, astrometry, shapiro-delay, neutron-star, and the wiki index.

| 2026-10-29 | References / application | Removed ORCID fields from bibliography entries while preserving author profile links and preventing their addition during source imports. |

| 2026-10-29 | Reading assistance / application | Requested concise, single-paragraph Ask AI answers and kept fallback passage citations inline; updated the wiki index. |

| 2026-10-29 | Reading assistance / application | Clarified that Ask AI should give one explanation and distinguish interpretation inline; updated the wiki index. |

| 2026-10-29 | Reading assistance / application | Limited Ask AI answers to one or two short paragraphs, with a rewrite when the response exceeds the limit; updated the wiki index. |

| 2026-10-29 | Reading assistance / application | Updated saved AI response styling, labels, and expandable previews; updated the wiki index. |

| 2026-11-14 | Application | Improved Markdown table display and column alignment in wiki pages and chat; updated the wiki index. |

| 2026-11-14 | Application | Made historical change-log rows and dated entries render together as a table while preserving the append-only source. |

| 2026-11-14 | Reading assistance / application | Added a way to start a saved chat from an Ask AI response with its selected passages and question; updated the wiki index. |

| 2026-11-15 | File navigation / application | Fixed wiki source links to open saved files in the reading workspace; updated the wiki index. |

| 2026-11-15 | Chat / application | Fixed wiki links in chat, including pulsar names containing plus signs; updated the wiki index. |

| 2026-11-15 | Chat / application | Made standalone wiki references formatted as inline code render as clickable links; updated the wiki index. |

| 2026-11-15 | Chat / application | Unified link styling in saved and streaming chat responses with wiki pages; updated the wiki index. |

| 2026-11-15 | Sources / application | Replaced the wiki sidebar upload button with Add sources, linking to the Sources page; updated the wiki index. |

| 2026-11-15 | Chat / application | Moved wiki activity above responses and updated its disclosure styling; updated the wiki index. |

| 2026-11-15 | Chat / application | Collapsed wiki activity by default and added a light-mode background; updated the wiki index. |

| 2026-11-15 | Chat / application | Expanded wiki activity to the available width and placed the working indicator beside its title; updated the wiki index. |

| 2026-11-15 | Chat / application | Added a dark-mode background to wiki activity; updated the wiki index. |

| 2026-11-15 | Navigation / application | Added descriptive hover and keyboard-focus tooltips to sidebar icons; updated the wiki index. |

| 2026-11-15 | Navigation / application | Removed the sidebar tooltip shadow; updated the wiki index. |

| 2026-11-15 | Reading / application | Matched the selected highlight colour indicator to the blue used for AI-assisted passages; updated the wiki index. |

| 2026-11-15 | Reading / application | Disabled manual colour choices for AI-assisted highlights; updated the wiki index. |


| 2026-11-16 | Application | Added the supplied favicon to the browser tab; updated the wiki index. |

| 2026-11-16 | Reading / application | Removed selected-input counts and the inspection panel from the Ask AI question form; updated the wiki index. |

| 2026-11-16 | Reading / application | Replaced text-labelled highlight colour controls with individual colour swatches; updated the wiki index. |

| 2026-11-16 | Reading / application | Removed the response input inspection panel and placed the question and answer in separate boxes; updated the wiki index. |

| 2026-11-16 | Reading / application | Styled the question and answer boxes without borders, moved completion status into the answer, and removed the wiki-note prompt; updated the wiki index. |

| 2026-11-16 | Reading / application | Reduced the spacing between the question and answer boxes; updated the wiki index. |

| 2026-11-16 | Reading / application | Added the chat-style animated dots while Ask AI generates a response; updated the wiki index. |

| 2026-11-16 | Sources / application | Added in-app dialogs for renaming and deleting sources; updated the wiki index. |

| 2026-11-16 | Sources / application | Updated source dialog and backdrop colours for light and dark themes; updated the wiki index. |

| 2026-11-16 | Sources / application | Adjusted source dialog backdrop opacity, dark colours and input focus styling; updated the wiki index. |


| 2026-11-16 | Sources / application | Added selection and bulk deletion in Saved sources; updated the wiki index. |

| 2026-11-16 | Sources / application | Preserved saved source card details and layout during selection; updated the wiki index. |

| 2026-11-16 | Sources / application | Matched selection card background and text weight to normal cards; updated the wiki index. |

| 2026-11-16 | Sources / application | Enlarged the saved source selection checkboxes; updated the wiki index. |

| 2026-11-16 | Chat / application | Added automatic titles based on the first completed conversation exchange; updated the wiki index. |

| 2026-11-17 | Reading / application | Rendered Markdown in related knowledge previews and matched connection title links to wiki styling; updated the wiki index. |

| 2026-11-17 | Reading / application | Added concise AI summaries to related wiki page previews and removed the ranking label; updated the wiki index. |

| 2026-11-17 | Reading / application | Added spacing between related wiki page titles and summaries; updated the wiki index. |

| 2026-11-19 | Sources / application | Added AI relevance ranking of paper candidates for natural-language questions and documented the fallback. |

| 2026-11-19 | Sources / application | Added AI-planned complementary sciX searches, including review and citation-based discovery, before relevance ranking. |

| 2026-11-19 | Sources / application | Showed initial paper results during AI search and ran standard retrieval alongside query planning. |

| 2026-11-19 | Sources / application | Simplified discovery to one keyword, review, or AI-ranked research-question search. |

| 2026-11-19 | Sources / application | Preserved question search routes across filters and sorted question-relevant results after ranking. |

| 2026-11-22 | Settings / application | Added a dismissible notification for new settings, starting with the NASA ADS API token. [Notification code](../public/app.js) |

| 2026-11-22 | Settings / application | Showed a confirmation notification after saving a different ChatGPT subscription model. [Model save flow](../public/app.js) |

| 2026-11-22 | Settings / application | Applied dark-mode colours to Settings notifications, including text, borders, and keyboard focus. [Notification styles](../public/style.css) |

| 2026-11-22 | Reading / application | Applied chat and wiki link styling to saved wiki connections in the reading sidebar. [Reading interface](../public/reading.js) |

| 2026-11-23 | Reading / application | Added sciX/NASA ADS searches for peer-reviewed research and linked MNRAS-style citations in Ask AI. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Made Ask AI search and cite the current wiki before using sciX/NASA ADS when the wiki lacks relevant context. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Made Ask AI continue to peer-reviewed literature search when the wiki pass cannot produce a valid cited answer. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Added a search-plan retry and a question-keyword fallback for Ask AI literature searches. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Moved Ask AI progress messages and animated dots into the answer box, with the messages on the left and the dots on the right. [Reading interface](../public/reading.js) |

| 2026-11-23 | Reading / application | Moved Stop request below the Ask AI answer box and matched the animated dot spacing in chat. [Reading interface](../public/reading.js) |

| 2026-11-23 | Reading / application | Updated Ask AI to seek direct answers about the highlighted subject and prioritise pulsar designations in literature searches. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Made Ask AI search NASA ADS for gaps in partial wiki answers and combine supported findings with citations to both sources. [Reading assistance](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Added a retry for temporary ADS failures, skipped malformed paper records, and made Ask AI report the type of ADS failure. [Literature search](../agent/source-discovery.js) [Ask AI errors](../agent/reading-service.js) |

| 2026-11-23 | Reading / application | Linked Ask AI paper citations and references to the Sources paper detail view with its import action. [Citation links](../agent/reading-references.js) [Sources interface](../public/app.js) |

| 2026-11-23 | Sources / application | Cancelled obsolete paper detail and author profile requests, removed the old-results reload when starting a search, and gave SciX searches a longer second attempt after temporary failures. [Sources interface](../public/app.js) [Literature search](../agent/source-discovery.js) |

| 2026-11-23 | Workspace / application | Added File, Edit, Selection, Go, and Help menus, moved folder actions into File, and displayed the full path below the right-aligned folder name on hover or focus. [Workspace top bar](../public/index.html) |

| 2026-11-23 | Workspace / application | Replaced the folder name and tooltip with the full folder path on the right side of the top bar. [Workspace top bar](../public/index.html) |

| 2026-11-23 | Workspace / application | Added Undo, Redo, Cut, Copy, Paste, Find, and Replace to the Edit menu with platform-specific shortcuts. [Workspace Edit menu](../public/index.html) |

| 2026-11-23 | Workspace / application | Expanded the File menu with creation and saved-item actions, renamed Change folder to Open project, and added project ZIP downloads. [Workspace File menu](../public/index.html) [Project export](../agent/workspace-export.js) |

| 2026-11-23 | Workspace / application | Added a Help menu link to the published [[project-handover|Project Handover]] wiki page. [Workspace Help menu](../public/index.html) |

| 2026-11-23 | Workspace / application | Added a disabled pulsar wiki docs button to the Help menu. [Workspace Help menu](../public/index.html) |

| 2026-11-23 | Workspace / application | Renamed the Help menu placeholder to PulsarWiki Docs. [Workspace Help menu](../public/index.html) |

| 2026-11-23 | Workspace / application | Positioned all five workspace menus below the top bar, including when the folder path wraps. [Top bar layout](../public/style.css) |

| 2026-11-23 | Workspace / application | Added a 6 px gap between the top bar and its dropdown menus. [Top bar layout](../public/style.css) |

| 2026-11-23 | Workspace / application | Expanded Edit → Find to run a local keyword search across saved sources, wiki pages, and Jupyter notebooks, with linked snippets and PDF page and notebook cell locations. [Find interface](../public/index.html) [Workspace search](../agent/workspace-search.js) |

| 2026-11-23 | Workspace / application | Centred Find, added live search and autocomplete, and gave each result a filename, source type, highlighted excerpt, and Go to location link. [Find interface](../public/index.html) [Workspace search](../agent/workspace-search.js) |

| 2026-11-23 | Workspace / application | Centred Find vertically, hid the search field clear icon, moved result locations beside linked names, used source display names and extension-free wiki and PDF labels, and switched match highlights to grey in both themes. [Find results](../public/app.js) [Find styles](../public/style.css) |

| 2026-11-23 | Workspace / application | Moved Find back below the top bar and rendered Markdown in search excerpts from wiki pages, Markdown sources, and Markdown notebook cells. [Find results](../public/app.js) [Workspace search](../agent/workspace-search.js) |

| 2026-11-23 | Workspace / application | Excluded wiki pages’ **Sources** fields from Find results and autocomplete. [Workspace search](../agent/workspace-search.js) |

| 2026-11-23 | Workspace / application | Excluded inline source citations and plain-text references to saved source filenames from wiki Find matches. [Workspace search](../agent/workspace-search.js) |

| 2026-11-23 | Workspace / application | Added a 6 px gap between the top bar and the Find search bar. [Find styles](../public/style.css) |

| 2026-11-23 | Workspace / application | Removed the parenthetical from the Connect to related knowledge button label. [Reading helper](../public/index.html) |

| 2026-11-23 | Workspace / application | Kept the reading helper the same width when selecting an action and opened its details below the action buttons. [Reading helper layout](../public/reading.css) |

| 2026-11-23 | Agent instructions | Required a short AI declaration at the bottom of each wiki page the agent creates or edits and updated the reading documentation. [Page format](../GEMINI.md#page-format) [[active-reading]] |

| 2026-11-23 | Wiki documentation | Backfilled AI declarations across the wiki and verified that all 41 pages end with a declaration. [[index]] |

| 2026-11-23 | Wiki documentation | Aligned the agent instructions and all 41 wiki declarations with the two-sentence example. [Page format](../GEMINI.md#page-format) |

| 2026-11-23 | Workspace / application | Added an in-app project file explorer to the sidebar folder icon. [Project files interface](../public/workspace-explorer.js) [Workspace file access](../agent/workspace-files.js) |

| 2026-11-24 | Workspace / application | Moved Project files into the main content area and integrated it with browser navigation. [Project files panel](../public/index.html) [Panel navigation](../public/app.js) |

| 2026-11-24 | Workspace / application | Added folder chevrons and file type icons, removed file row borders, and omitted agent instruction files from the Project files tree. [Project files interface](../public/workspace-explorer.js) [Explorer styles](../public/style.css) [Folder listing](../agent/workspace-files.js) |

| 2026-11-24 | Workspace / application | Limited the Project files tree to the raw, wiki, and notebooks folders and their browsable contents. [Folder listing](../agent/workspace-files.js) |

| 2026-11-24 | Workspace / application | Added a grey hover highlight to file rows in Project files. [Explorer styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Applied the grey hover highlight to folder rows in Project files. [Explorer styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Applied the grey hover highlight to wiki page and saved source rows in the sidebar. [Sidebar styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Rounded the hover highlight on wiki and source rows and inset it from both sidebar edges. [Sidebar styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Added spacing between wiki rows, tightened source row spacing, and confined the source highlight to the filename and icon. [Sidebar styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Extended the source hover highlight to fill the filename area up to the More options button. [Sidebar styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Made the Project Files tree refresh automatically while preserving expanded folders. [Project files interface](../public/workspace-explorer.js) [Workspace watcher](../server.js) |

| 2026-11-24 | Workspace / application | Removed the manual Refresh button and project folder name from the sticky Project Files header. [Project files panel](../public/index.html) |

| 2026-11-24 | Workspace / application | Added a Windows desktop window, native project folder selection, and an installer build. [Desktop entry point](../desktop/main.js) [Windows installation and launch](../README.md#windows-desktop-app) |

| 2026-11-24 | Workspace / application | Fixed switching between saved sources after viewing Markdown or plain text and rebuilt the Windows installer. [Reader implementation](../public/reading.js) [Installer build instructions](../README.md#windows-desktop-app) |

| 2026-11-24 | Workspace / application | Fixed text and background contrast in Markdown and plain-text source previews in both themes and rebuilt the Windows installer. [Reader styles](../public/reading.css) [Installer build instructions](../README.md#windows-desktop-app) |

| 2026-11-24 | Workspace / application | Rendered Markdown and LaTeX in saved source previews, retained the original Markdown view for highlights and search matches, and rebuilt the Windows installer. [Reader implementation](../public/reading.js) [Installer build instructions](../README.md#windows-desktop-app) |

| 2026-11-24 | Workspace / application | Applied the standard wiki link styles to private reading connections. [Reading connection rendering](../public/reading.js) [Wiki link styles](../public/style.css) |

| 2026-11-24 | Workspace / application | Rebuilt the Windows x64 installer with the link styling fix for private reading connections. [Installer build instructions](../README.md#windows-desktop-app) |

| 2026-11-25 | Workspace / application | Added an amd64 Debian package build for the PulsarWiki desktop app. [Packaging configuration](../package.json) [Linux installation and launch](../README.md#linux-desktop-app) |

| 2026-12-22 | Workspace / application | Added scientific interpretation of topics and questions, complementary SciX searches and relevance screening based on titles and abstracts. [Search service](../agent/source-discovery.js) [AI screening](../agent/paper-ranking.js) [Search tests](../test/paper-ranking.test.js) |

| 2026-12-22 | Workspace / application | Made sorting and filtering reversible across the screened collection without rerunning the search. [Sources toolbar](../public/app.js) [ADS metadata](../agent/source-discovery.js) [Control tests](../test/search-controls-client.test.js) |

| 2026-12-22 | Workspace / application | Ran complementary SciX queries in parallel, indexed bibliography entries once per result set and added temporary caches for SciX pages and relevance decisions. [Retrieval](../agent/source-discovery.js) [Screening](../agent/paper-ranking.js) [Tests](../test/paper-ranking.test.js) |

| 2026-12-23 | Workspace / application | Set [screening](../agent/paper-ranking.js) to six workers and ten papers per batch, shared retries across idle workers and reused the [bibliography index](../agent/source-discovery.js) while unchanged. Added [concurrency tests](../test/paper-ranking.test.js). |

| 2026-12-23 | Workspace / application | Changed [Sources](../public/app.js) to display one [ranked list](../agent/paper-ranking.js) after screening finishes. Added [display tests](../test/search-controls-client.test.js). |

| 2026-12-23 | Workspace / application | Overlapped [retrieval](../agent/source-discovery.js) and [screening](../agent/paper-ranking.js), balanced batches, shortened evidence requests and added a local decision cache. Added [provider](../agent/providers.js) support for low reasoning effort, [timings](../public/app.js) and [tests](../test/paper-ranking.test.js). |

| 2026-12-23 | [[paper-search-algorithm]] | Documented the current Sources search process from query interpretation through evidence checks and final ranking. |

| 2026-12-23 | [[paper-search-algorithm]] | Added direct short-topic searches, limited plans to three queries and three requirements, and switched to eight workers and numbered evidence. [Search](../agent/source-discovery.js) [Screening](../agent/paper-ranking.js) [Tests](../test/paper-ranking.test.js) |

| 2026-12-23 | Workspace / application | Fixed a freeze after search results appeared by indexing [ORCID matches](../public/orcid.js) once per lookup and [reusing the index](../agent/source-discovery.js). Added a [large collaboration test](../test/orcid.test.js). |

| 2026-12-23 | [[paper-search-algorithm]] | Restricted [topic retrieval](../agent/source-discovery.js) to titles and abstracts, preserved short phrases, expanded astronomy abbreviations and removed the [minimum relevance score](../agent/paper-ranking.js). [Query tests](../test/source-discovery.test.js) [Screening tests](../test/paper-ranking.test.js) |

| 2026-12-23 | [[paper-search-algorithm]] | Made **All publications** the default in [Sources](../public/index.html) and updated the [results heading](../public/app.js) to show visible and total counts when toolbar filters hide papers. [Search controls tests](../test/search-controls-client.test.js) |

| 2026-12-27 | Sources | [Uploads and imports](../server.js) now use available paper titles as display names while preserving filenames and manual names. [Upload notifications](../public/app.js) show the display name once. [Workspace tests](../test/workspaces.test.js) |

| 2026-12-28 | AI providers | Added [Gemini support](../agent/gemini.js) and [provider selection](../agent/provider-settings.js) across workspaces. See [setup instructions](../README.md#choose-an-ai-provider) and [Gemini tests](../test/gemini.test.js). |

| 2026-12-28 | AI providers | Added [Claude API support](../agent/claude.js) with separate [provider credentials](../agent/provider-settings.js), streaming replies and wiki tools. See [setup instructions](../README.md#anthropic-claude-api) and [Claude tests](../test/claude.test.js). |

| 2026-12-28 | Windows installer | Set the [app version and installer filename](../package.json) for PulsarWiki v0.2.0 x64 and updated the [desktop installation guide](../README.md#windows-desktop-app). |

| 2026-12-28 | Settings | Added an [AI provider dropdown](../public/index.html) that shows the selected connection and restores its saved model. See the [selection logic](../agent/provider-settings.js) and [interface test](../test/provider-picker.test.js). |

| 2026-12-28 | Windows installer | Refreshed the original v0.2.0 installer location with the dropdown build and checked its embedded [Settings](../public/index.html) and [provider logic](../agent/provider-settings.js) against the source. |

| 2026-12-29 | Notifications | Updated [pop-ups](../public/app.js) to use a [three-second timeout](../public/notifications.js) and [theme colours](../public/style.css). Added [timing tests](../test/source-notifications.test.js). |

| 2026-12-29 | Windows installer | Rebuilt the [v0.2.0 x64 installer](../dist/v0.2.0/PulsarWiki-Setup-v0.2.0-x64.exe) and verified all 20 packaged [interface files](../public/) against the source, including the [notification timer](../public/notifications.js). |

| 2026-12-29 | Windows builds | Removed superseded Windows builds and updated the [build command](../package.json) to overwrite the [v0.2.0 installer](../dist/v0.2.0/PulsarWiki-Setup-v0.2.0-x64.exe) in place. Verified the installer checksum and unpacked interface. |

| 2026-12-29 | Sidebar | Matched the bibliography hover highlight to wiki pages in the [sidebar stylesheet](../public/style.css). |

| 2026-12-29 | Wiki editor | Added [inline editing and slash commands](../editor/wiki-editor.js), [Markdown conversion](../editor/markdown.mjs) and [autosave](../public/app.js) with [conflict detection](../server.js). |

| 2026-12-29 | Windows build | Built the unsigned [v0.2.2 x64 installer](../dist/v0.2.2/PulsarWiki-Setup-v0.2.2-x64.exe) with the inline editor and verified its SHA-512 checksum against the [build metadata](../dist/v0.2.2/latest.yml). |

| 2026-12-30 | Wiki editor | Added a [button to append blocks](../editor/wiki-editor.js), removed the [slash menu shadow](../public/style.css) and hid [routine save messages](../public/app.js). |

| 2026-12-30 | Windows build | Rebuilt the unsigned [v0.2.2 x64 installer](../dist/v0.2.2/PulsarWiki-Setup-v0.2.2-x64.exe), checked its size and SHA-512 checksum against the [release metadata](../dist/v0.2.2/latest.yml) and compared the packaged editor files with the local build. |

| 2026-12-30 | Wiki editor | Labelled the [append button](../editor/wiki-editor.js) **+ Add block** and [made it span the page](../public/style.css) with matching hover colours in both themes. |

| 2026-12-30 | Wiki editor | Matched the [menu background](../public/style.css) to the sidebar, removed option borders and added muted, right-aligned [slash shortcuts](../editor/wiki-editor.js). |

| 2026-12-30 | Wiki editor | Widened the [slash menu](../public/style.css), added space between options and made grey placeholders inherit the block’s typography. |

| 2026-12-30 | Wiki editor | Anchored the [slash menu](../editor/wiki-editor.js) to the editor’s left edge and added a [boxed search prompt](../public/style.css). |

| 2026-12-30 | Wiki editor | Removed the [search prompt](../public/style.css) border, applied a solid background and reduced placeholder opacity to 55%. |

| 2026-12-30 | Wiki editor | Increased the [slash prompt’s vertical padding](../public/style.css) from 2px to 3px. |

| 2026-12-30 | Wiki editor | Increased [slash prompt padding](../public/style.css) to 4px vertically and 7px horizontally. |

| 2026-12-30 | Wiki editor | Added [editable callouts](../editor/markdown.mjs), a disabled /ai command and a fixed Close menu button with an Esc hint to the [slash menu](../editor/wiki-editor.js). |

| 2026-12-30 | Wiki editor | Removed the callout border and added a top border to Close menu in the [editor styles](../public/style.css). |

| 2026-12-30 | Wiki editor | Extended the [Close menu divider](../public/style.css) across the menu and separated it from the button’s hover effect. |

| 2026-12-30 | Wiki editor | Added a [table size picker and editable cells](../editor/tables.mjs), [muted header placeholders and expansion buttons](../public/style.css), and [Markdown table saving](../editor/markdown.mjs). |

| 2026-12-30 | Wiki editor | Matched the [table picker fill](../public/style.css) to its border, restored horizontal dividers, [highlighted the active cell](../editor/wiki-editor.js) with the sidebar hover colour and shortened the [buttons](../editor/tables.mjs) to Row and Column. |

| 2026-12-30 | Wiki tables | Removed the [header background](../public/style.css) in dark mode while keeping the active cell highlight. |

| 2026-12-30 | Wiki editor | Rounded the [active cell highlight](../public/style.css) and inset it by 4 pixels on all sides. |

| 2026-12-30 | Wiki editor | Added a [150 ms fade](../public/style.css) to the active cell highlight and disabled it for reduced motion. |

| 2026-12-30 | Wiki editor | Restored the plus signs on the [+ Row and + Column buttons](../editor/tables.mjs). |

| 2026-12-30 | Wiki editor | Extended [tables](../public/style.css) to the full text width and added 12 pixels of space between the table and each button. |

| 2026-12-30 | Wiki editor | Split [code and math commands](../editor/wiki-editor.js) into block and inline options and added [Markdown round-trip tests](../test/wiki-editor.test.mjs). |

| 2026-12-31 | Wiki editor | Hid equation delimiters in the [editor](../editor/wiki-editor.js), centered [display math](../public/style.css) and added [tests for saving equations](../test/wiki-editor.test.mjs). |

| 2026-12-31 | Wiki editor | Matched the [math block background](../public/style.css) to focused table cells and added [Shift+Enter](../editor/wiki-editor.js) to render the equation and move to the next block. |

| 2026-12-31 | Wiki editor | Matched the [inline math highlight](../public/style.css) to focused table cells and added [Shift+Enter](../editor/wiki-editor.js) to resume typing on the same line. |

| 2026-12-31 | Wiki editor | Replaced the [inline math popup](../editor/wiki-editor.js) with direct typing in the sentence and added [editing tests](../test/wiki-editor.test.mjs). |

| 2026-12-31 | Wiki editor | Removed the border from [code blocks](../public/style.css) in light mode and set the background to `#eee`. |

| 2026-12-31 | Wiki editor | Set the dark mode [code block background](../public/style.css) to `#1c1c1c`. |

| 2026-12-31 | Wiki editor | Matched the [focused math block](../public/style.css) background and corner radius to code blocks. |

| 2026-12-31 | Wiki editor | Removed the [code block border](../public/style.css) in dark mode. |

| 2026-12-31 | Chat | Extended the [chat time limit](../server.js) to 15 minutes, kept immediate cancellation and added [distinct messages](../public/app.js) for timeouts and manual stops. [Chat errors](../public/style.css) now appear in red. |

| 2026-12-31 | Chat | Preserved prompts, partial replies and timeout notices in [saved chats](../agent/thread-store.js). Prevented [reopening the active chat](../public/app.js) from clearing a live reply. |

| 2026-12-31 | Wiki links | Made relative source citations clickable in the [wiki editor](../editor/markdown.mjs) and [Markdown previews](../public/reading.js). Added support for relative wiki page links in the editor. |

| 2026-12-31 | Source citations | Updated [AI guidance](../GEMINI.md) and added [automatic source links](../agent/source-links.js) to replies and wiki writes. The [wiki tool](../agent/wiki-tools.js) checks changed Sources fields before saving. |

| 2026-12-31 | Code blocks | Added a [language menu and live syntax highlighting](../editor/code-block.mjs) with [colours for light and dark themes](../editor/code-block.css). |

| 2026-12-31 | Code block titles | Added [editable titles](../editor/code-block.mjs) that save with Markdown and [styled the title as a tab](../editor/code-block.css) beside a separate language menu. |

| 2026-12-31 | Code block appearance | Removed the borders and rounded the [title tab’s join with the code area](../editor/code-block.css). |

| 2026-12-31 | Code block titles | Widened the [title tab](../editor/code-block.css) and switched its text to the default sans-serif font. |

| 2026-12-31 | Code block controls | Restored the [compact monospace title tab](../editor/code-block.css) and reduced the language selector’s corner radius to 4px. |

| 2026-12-31 | Code block titles | Expanded the [title tab](../editor/code-block.css) to fill the space beside the language menu and switched to the default sans-serif font. |

| 2026-12-31 | Code block spacing | Set the [language selector](../editor/code-block.css) corner radius and the gap beside the title to 8px each. |

| 2026-12-31 | Code block titles | Removed the [title tab’s focus highlight](../editor/code-block.css). |

| 2026-12-31 | Dropdown menus | Matched the [Sources options](../public/style.css) and [code language picker](../editor/code-block.css) to the rounded rows and hover highlight in the slash menu. |

| 2026-12-31 | Dropdown arrows | Reused the [Sources arrow](../public/style.css) and its open state in the code language selector. |

| 2026-12-31 | Language menu | Made the [language list](../editor/code-block.mjs) scroll inside the [picker](../editor/code-block.css) so it uses the [slash menu scrollbar](../public/style.css). |

| 2026-12-31 | Scrollbar spacing | Added [5px of top and right padding](../editor/code-block.css) to keep the language scrollbar clear of the rounded corner. |

| 2026-12-31 | Scrollbar spacing | Matched the [bottom inset](../editor/code-block.css) to the 5px top and right insets. |

| 2026-12-31 | Slash menu | Added a [5px gap](../public/style.css) between options and the scrollbar. |

| 2026-12-31 | Code languages | Added [Seti icons](../editor/code-block.css) to the [language selector](../editor/code-block.mjs) and bundled the [font licence](../public/seti/LICENSE.txt). |

| 2026-12-31 | Code languages | [Moved icons closer to labels and increased the gap before the arrow](../editor/code-block.css). |

| 2026-12-31 | Code languages | Increased the [gap before the arrow](../editor/code-block.css) to 15px. |

| 2026-12-31 | Inline code | Made [inline code and math](../editor/wiki-editor.js) share the same highlighted input and keyboard controls. |

| 2026-12-31 | Inline code | Applied the [monospace font](../public/style.css) as soon as the inline code input opens. |

| 2026-12-31 | Inline code | Matched [inline code typography](../public/style.css) to regular code blocks during and after entry. |

| 2026-12-31 | Inline code | Added a [language selector](../editor/inline-language.mjs) on hover and focus and saved each snippet’s language for [syntax highlighting](../editor/code-block.mjs). |

| 2026-12-31 | Inline code | Removed the prompt from the [language selector](../editor/inline-language.mjs) and matched [code colours](../editor/code-block.css) in both themes. |

| 2026-12-31 | Inline code | Centred the [language selector](../editor/inline-language.mjs) and increased [padding](../public/style.css) during and after entry. |

| 2026-12-31 | Inline editing | Added [Right Arrow](../editor/wiki-editor.js) to finish inline math or code and kept [following text](../editor/markdown.mjs) outside code formatting. Added [paragraph tests](../test/wiki-editor.test.mjs). |

| 2026-12-31 | Inline code | The [language selector](../editor/inline-language.mjs) recentres when the [popup width](../editor/code-block.css) changes. |

| 2026-12-31 | Inline editing | Added [Left Arrow and click controls](../editor/wiki-editor.js) to [reopen inline math and code](../editor/markdown.mjs). Added [tests](../test/wiki-editor.test.mjs) for editing, cancellation and navigation. |

| 2026-12-31 | Inline editing | Added an [editing outline](../public/style.css) and [caret spacing](../editor/wiki-editor.js) at inline boundaries. Tested [arrow navigation](../test/wiki-editor.test.mjs) and typing in Chrome. |

| 2026-12-31 | Inline editing | Removed the [editing outline](../public/style.css) from inline math and code while keeping caret spacing. |

| 2026-12-31 | Tables | Added [8 px of space above horizontal scrollbars](../public/style.css) in editable and rendered tables. |

| 2026-12-31 | Tables | Set the [horizontal table scrollbar cursor](../public/style.css) to a pointing hand for hovering and dragging. |

| 2026-12-31 | Wiki editor | Added [block insertion and drag handles](../editor/block-controls.mjs) in the [left margin](../public/style.css) and [tests for insertion, movement and undo](../test/wiki-editor.test.mjs). |

| 2027-01-01 | Wiki editor | Muted the [block controls and drop line](../public/style.css) in both themes and reduced the line to one pixel. |

| 2027-01-01 | Wiki editor | Set the [drop line](../public/style.css) to 2px and used the active theme’s border colour. |

| 2027-01-01 | Wiki editor | Added a [block menu](../editor/block-controls.mjs) between the add and move controls and [tested duplication, deletion and undo](../test/wiki-editor.test.mjs). |

| 2027-01-01 | Wiki editor | Replaced the [block menu’s three dots](../editor/block-controls.mjs) with a downward chevron. |

| 2027-01-01 | Wiki editor | Added the [Turn into submenu](../editor/block-controls.mjs) for [text block conversions](../editor/turn-into.mjs) and [tested Markdown round trips and undo](../test/wiki-editor.test.mjs). |

| 2027-01-01 | Wiki editor | Matched [block menu spacing and focus highlights](../public/style.css) to the other dropdowns. |

| 2027-01-01 | Wiki editor | Added a [searchable page picker](../editor/block-controls.mjs) to move blocks between pages and [tested save conflicts and recovery](../test/wiki-autosave.test.js). |

| 2027-01-01 | Wiki editor | Replaced the Move to dialog with a [searchable submenu](../editor/block-controls.mjs) and [subtle focus highlights](../public/style.css). |

| 2027-01-01 | Wiki editor | Added [5 px of space](../public/style.css) between page rows and the Move to scrollbar. |

| 2027-01-01 | Wiki editor | Matched the [Move to search clear icon](../public/style.css) to the active theme’s text colour. |

| 2027-01-01 | Wiki editor | Made the [Move to search box](../editor/block-controls.mjs) take focus when the submenu opens on hover. |

| 2027-01-01 | Wiki editor | Added an [automatically focused search box](../editor/wiki-editor.js) to the Wiki link command and kept inline link completion available. |

| 2027-01-01 | Wiki editor | Unified the [wiki link search menu](../editor/wiki-editor.js) for `/link` and `[[` while preserving manual completion with `]]`. |

| 2027-01-01 | Wiki editor | Removed routine [autosave messages](../public/app.js) and kept the retry prompt for failed saves. |

| 2027-01-02 | Phase 1.2 | Separated [full wiki reads and AI excerpts](../agent/wiki-tools.js), guarded against incomplete replacements and tested [reading notes on large pages](../test/reading.test.js). |

| 2027-01-02 | Phase 1.3 | Updated [wiki writes](../agent/wiki-tools.js) to preserve the index during routine edits, aligned [agent instructions](../GEMINI.md) with automatic logging and corrected [chat activity](../public/app.js). |

**AI declaration**: This wiki page was updated using GPT-6 from OpenAI through Codex on 2027-01-02. The update records the changes to index handling, operation logging and chat activity.
