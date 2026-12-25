# Omniverto improvement plan

**Status** — The latest work expands the catalogue in [Phase 7](phase-7.md). The earlier label “Phase A” maps to Phase 1 in this plan.

## Two ways to finish a task

| Path | When it fits | Example | What the user controls |
| --- | --- | --- | --- |
| Quick | The requested output is clear and the settings are ready. | Resize to 800 px, convert to JPG and zip. | See what will happen, then choose **Run & download** or inspect the steps first. |
| Guided | The result needs judgment, missing information or a consequential choice. | Crop a portrait, place a signature or compress a PDF that contains forms. | See what needs attention, edit it in context, then continue with the same files and settings. |

The number of steps does not determine the path. A three-step conversion can be quick. A single crop may need guidance. A user can always edit a ready plan. Downloads and form attachments require a deliberate action.

## Phase 1 — Remove repeat confirmations

**Implemented and pushed to GitHub.** Verto remembers explicit choices during editing, including choices that match a default. It flags the first unresolved visual edit, offers direct download on eligible plans and warns about PDF compression. Quick tools that require setup go straight to the editor. The opening animation is shorter and the Run action stays accessible on narrow screens.

Keep these cases as regression checks throughout the remaining phases.

- A 320 × 180 PNG resized to 800 px, converted to JPG and zipped yields one 800 × 450 JPEG without another width prompt.
- Resize followed by an unspecified crop opens the crop editor on the resized image. Stopping preserves the plan.
- Batch download retains the individual results. A generator can run without an attachment.

## Phase 2 — Make everyday tasks obvious

Home offers compatible shortcuts. Phase 2 makes the expected results visible before running each shortcut.

1. **2.1 — PNG to JPG on Home. Pushed to GitHub.** The conversion shortcut advertises the output format and starts the download in one click. Edit opens a format picker, a preview and Build steps. JPEG warns that transparency becomes white. Batch downloads are labelled as ZIP, and successful conversions update the shortcut to reuse the latest compatible format.
2. **2.2 — Compression and resizing. Pushed to GitHub.** Shortcuts display a per-image size range or resize dimensions and download in one click. Edit opens the relevant settings and Build steps. Each result is checked against its requested byte or pixel target before download, and Home displays the measured result. If a target fails, the editor offers a revised size limit or a proportional target within the supported dimensions. The same principle applies to single-step image editors and selected generators, where Download becomes the primary action and a full result review is optional.
3. **2.3 — Merge and split PDFs. Pushed to GitHub.** Home shows the ordered source filenames and PDF page counts before export. Order opens the merge editor, with drag and arrow controls. Pages opens the split editor, with selectable page thumbnails, typed ranges and a larger preview. Exports validate their page counts, retain original page numbers in filenames and download a ZIP for multiple results. Original documents stay available for corrections.
4. **2.4 — First visit and tool discovery. Pushed to GitHub.** Landing-page search opens individual editors or an existing multi-step preset directly, and carries broader searches to All tools. Every new visitor can begin in General immediately, including visitors who follow a direct tool link. Suite selection is available on demand. Saved Home and All tools preferences are honoured on subsequent visits, and direct visits to the directory contribute to the start-page suggestion. Specific tool links do not count toward that suggestion.

**Exit check** — For each ready shortcut, one explicit action after upload starts the advertised download. A tool that needs a choice opens the relevant control in one action. No generic choice dialog comes first. Existing Verto and manual editing remain available.

## Phase 3 — Make results easy to verify and fix

1. Show requested and actual format, dimensions, bytes, duration or page count where relevant. Distinguish estimated previews from final output.
2. Keep the primary download action within reach. For a batch, make it clear which files succeeded and which need attention.
3. Preserve the original and settings on failure. Offer a specific next step and retry only failed items where processing is independent. Treat a merge as one combined job.

**Exit check** — A user can verify a size limit, change it and export again without re-uploading. A corrupt image in a batch does not cost the user the successful conversions.

## Phase 4 — Improve Verto’s decisions

**Implemented locally.** A fixed benchmark covers common media and document operations, unsupported clauses, exact parameter values, prompt-first and file-first starts, and edit preservation. Explicit supported requests use the local parser with or without AI. Unknown compound requests require clarification, while unfamiliar single requests can fall back to the enabled model and present a proposal for confirmation. The planner checks file types, size and time constraints, and private fields. Browser tests simulate both local-model availability states.

1. Build a fixed set of everyday requests covering clear instructions, missing inputs, follow-up corrections and incompatible steps. Include file-first and prompt-first starts.
2. Compare the expected operations, their order and the resulting files. Route clear supported commands locally. When clarification is necessary, ask about the missing choice and retain earlier edits.
3. Check the same cases with local AI available and unavailable. Keep private fields out of prompts and saved presets.

**Exit check** — Every baseline request either produces the expected result or asks the expected question. “Actually make that 200 KB” keeps the chosen format, crop and other steps. No unsupported request silently produces a different output.

## Phase 5 — Make repeated work faster

**Implemented locally.** Home and All tools surface compatible saved and recent steps through **Use again**. The picker shows settings, distinguishes bookmarks from tab history and prioritises the active suite. Supported image and ZIP sequences offer direct download. File-specific decisions go through the editor. The regression test opens a saved Verto plan after reload and checks the new ZIP entries, JPEG dimensions and pixel colours.

1. Bring compatible bookmarks and recent settings into the flow after upload. Use the active suite to rank suggestions while keeping the full catalogue accessible.
2. Show exactly which settings will be reused. Ask again for file-specific choices such as a signature, redaction or crop area.
3. Make a successful sequence easy to save and run on new files. Keep session-only Recents distinct from locally saved bookmarks.

**Exit check** — A saved resize → JPG → ZIP sequence works on a new batch after reload. Incompatible files get a clear explanation. No previous file contents or private fields appear in the new task.

## Phase 6 — Carry the same behavior into Chrome

1. Use the same labels, settings and results in the Verto launcher, extension panel and website.
2. In Smart Upload, show each detected form requirement beside the prepared result. Let the user correct it and compare before attaching.
3. Distinguish a verified attachment from an attempt that the site cannot confirm. Keep manual download available. Check standard, custom and embedded widgets without submitting forms.

**Exit check** — The selected field receives the reviewed file once, only after confirmation. Unsupported controls have a usable fallback. The extension website button points to the deployed address before release.

## Phase 7 — Fill gaps in the tool catalogue

1. Compare overlapping products and prioritise common tasks missing from Omniverto.
2. Add local tools to the shared editor and expose them through search, categories, suites, direct links and Verto.
3. Make pasted data as easy to use as uploaded files. Include examples, live results and a way to copy the output.

**Exit check** — At least 400 distinct website tools with unique routes. Execute each addition and test representative outputs, including chained steps and phone layouts. See the [comparison, inventory and manual checks](phase-7.md).

## How to judge each change

Use the same locally generated files before and after. Record the starting screen, actions after upload, repeat questions, time to usable controls, processing time and correctness of the downloaded file. Count taps, clicks and keyboard activations equally. Record required safety decisions separately. Compare timings on the same device with the same inputs.

For every slice, check a laptop, a narrow phone, keyboard navigation and reduced motion. Keep file processing local by default. Preserve the Paper Studio design, suite accents and yellow brand highlight. Add a regression test, run the production build and report remaining limitations. Review one slice at a time before expanding the scope.
