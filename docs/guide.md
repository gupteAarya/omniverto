# Omniverto user and developer guide

All the tools you could possibly need, in one place.

A browser-local React and TypeScript file workspace. Choose a tool, drop files, or tell Verto what you want to do. Review each step and press **Run**. Use **Recent** to recover downloads until the tab reloads. Closing the tab discards session history.

The tool links below open your [local development server](#run-locally) on port 5173.

## Direct tool links

Open `/tools/` to browse the catalogue or share a tool directly, for example `/tools/resize-image/`. The link opens the existing editor. A click in the grid keeps files and filters in the same tab. Opening a link in a new tab starts with an empty editor. Links contain no files, prompts or settings. Older links such as `?tool=resize` still work.

The production build generates static HTML from the catalogue for every tool. Serve directory indexes from `dist/` before any single-page fallback. Set `VITE_SITE_URL` to the public base URL, including any deployment subdirectory, before running `npm run build`. This adds absolute canonical links and `dist/sitemap.xml`. Local builds use relative links and omit the sitemap. When renaming a tool, keep its published path in `src/tool-routes.ts`.

## Text, data and file tools

The [Phase 7 catalogue](phase-7.md) lists the 226 additions and the competitive comparison. Browse 414 website tools across 12 categories. Use the arrows beside the categories or swipe to see more. The 29 browser actions and Smart Upload are counted separately.

Open **Group and aggregate** and select **Try an example**. The example totals are Blue 26 and Red 7. Edit the input to see a new result, then copy it or download a CSV. For your own data, paste text or attach a file. Clear pasted input before attaching files. To process a sequence, paste only into the first step. Later steps receive its output.

- Text operations read UTF-8 up to 512 KB per input. Text results are limited to eight million characters. Calculators use JavaScript number precision. Check rounding when converting very large or small values.
- Spreadsheet tools accept comma-separated records and pasted tab-separated rows. Use consistent widths and unique headers for named columns. The input limits are 25,000 rows including the header, 500 columns and 250,000 cells. Most operations preserve literal cell content. Use **Spreadsheet formula guard** before opening untrusted data in a spreadsheet app.
- The new image effects work on decoded images up to 12 megapixels and export PNG. SVG input is rasterised. Large images and multiple live edits can use substantial memory.
- New PDF inspection and print tools accept unlocked documents with 1 to 500 pages. Check rotated sheets, annotations and form appearances before printing. Editing can invalidate signatures. Clearing document info, setting read-only flags and hiding pages do not securely erase content.
- Processing runs in the browser. The examples are local. Use the exact tool title in Verto for a predictable match.

## Exports and multiple outputs

Use **Undo** and **Redo** for tool settings, annotation changes and step edits. The editor remembers up to 40 changes in the current session. Outside text fields use Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl+Y. File choices and downloads are outside this history.

**Output filename** keeps the file extension. For direct batch downloads it names the ZIP. In the results view you can rename each file before bundling. **Copy result** uses the browser clipboard for supported text, PNG, JPEG, WebP and BMP results. Image copies are PNG. Download the file to retain its encoded format. Browsers can restrict clipboard access.

Direct downloads show the rendered size when a complete preview is available. **Check size** runs the operation locally without downloading, so large jobs take time. The total shown before ZIP packaging excludes archive overhead and compression. Changing the settings invalidates the estimate.

Open [Multiple outputs](http://localhost:5173/tools/multiple-outputs/) or ask Verto to “Create 120px PNG and 240px PNG”. Each version receives the same input. Edit individual names and settings, then run the tool to get separate downloads, or add a final ZIP step. Try “Add a WebP version”, “Change output 2 to 480px JPG” or “Remove output 3”. For a shared edit, ask Verto to “Resize to 800px then export as JPG and WebP and zip”. For different sequences use `Outputs: resize to 300px then convert to JPG | convert to WebP`.

- Use 2–8 outputs with up to 6 operations each. Nested versions and operations using password, pasted data or custom selection fields are unavailable inside a version. The combined limit is 200 files and 100 MB. Bookmarks retain reusable settings and omit custom names.
- Destination sizes are starting points. Review crop, framing and any application requirements before sharing.

## Inspect files locally

- [ZIP explorer](http://localhost:5173/tools/zip-explorer/) lists files by path and lets you filter, download individual entries or extract a selection. Use a password-free archive with up to 200 entries and select up to 60 MB uncompressed. Extracted files use their base names.
- [Folder tree generator](http://localhost:5173/tools/folder-tree-generator/) exports a text tree. [File size analyser](http://localhost:5173/tools/file-size-analyser/) ranks files by bytes and exports CSV. Use **Choose folder** to preserve paths on supported browsers. These two tools use file metadata for up to 5,000 files. Empty directories are absent from the browser file list.
- [Extract PDF pages by keyword](http://localhost:5173/tools/extract-pdf-pages-by-keyword/) searches the text layer of a single unlocked PDF of up to 500 pages. Matching uses a substring with whitespace normalised and optional case sensitivity. Use Searchable PDF first for scans.
- [Audio silence detector](http://localhost:5173/tools/audio-silence-detector/) measures peak levels across channels in 10 ms windows. Listen around each pause, then export the detection report or remove selected pauses and save 16-bit WAV. The browser must decode the audio. The limit is 32 million decoded samples across all channels.
- [Screenshot beautifier](http://localhost:5173/tools/screenshot-beautifier/) detects margins using the top-left pixel as the background. Check the preview and adjust tolerance if similar colours disappear. [Image mockup generator](http://localhost:5173/tools/image-mockup-generator/) places artwork in phone, laptop, desktop, browser and print frames.

## Screenshot maker

Open [Screenshot maker](http://localhost:5173/tools/screenshot-maker/) under Design. Drop or paste one image, upload a text file, or type a code sample. On supported browsers **Capture** asks you to choose a screen, window or tab. It takes one frame, stops sharing and keeps the image on your device.

- **Raw** opens uploaded images at their original size. A crop changes the output to the cropped dimensions. **Frame** adds a background, rounded corners and an optional shadow. **Code** adds a window title and controls, with basic syntax colours for pasted code. Uploaded screenshots remain images.
- **Instagram**, **X**, **Facebook** and **YouTube** are editable visual mockups. Enter your own details. Crop away any old post controls first. These templates don't fetch account data, separate text from an image or publish posts.
- Choose **Fit** to keep the entire image or **Fill** to cover the frame. Zoom and drag to adjust the composition. Add up to 16 annotations including captions, numbered markers, freehand strokes, magnifiers, solid or dashed arrows, boxes and masks. Drag a caption's corner to resize it, toggle the yellow highlight, or use the sliders for precise placement.
- [Image mosaic censor](http://localhost:5173/tools/image-mosaic-censor/) and Screenshot maker let you move and resize pixelated or solid masks. Use **Redact** for private details. Mosaic can leave information recognisable. Recheck placement after cropping or changing templates. Redaction is drawn before magnification and again on the flattened PNG. The original file stays unchanged.
- **Download PNG** renders the visible artwork without the editing handles. Custom sizes allow 100–4,096 pixels per side up to 12 megapixels. Original images use the shared 24-megapixel canvas limit. Text files allow up to 24 KB, code up to 8,000 characters, and social captions up to 500 characters or 14 lines. Long content may need shortening. Bookmarks omit personal details, code and annotations.

## Tool Suites

New visitors see the welcome page. Search for a specific tool at the top, browse the complete catalogue, or select **Open Omniverto** to start in General immediately. Choose a suite whenever you like from the selector next to the main menu or the welcome page's suite section. Opening any direct tool link also establishes General for future visits if no suite was selected. Returning visitors go directly to their preferred start page. Use `?welcome` to revisit the introduction or `?workspace` to open the app. Home shows the selected collection. Category filters and **All tools** still reach the complete catalogue.

Select the sliders beside a suite to customise it. Add a tool, pin favourites, select up to three lightning shortcuts and drag rows or use the arrows to reorder them. **Reset** restores that collection. **Save & use** applies changes. **New suite** starts an empty collection with a name and theme of your choice. Only personal suites can be renamed or deleted. This browser stores each collection and the active choice locally.

| Suite | Examples and limits |
| --- | --- |
| General | Starts with the full library. The default shortcuts convert images, compress images and merge PDFs. |
| Developer | Use Image splitter for sprite sheets. App icons are PNG sizes. Favicons include a multi-size ICO. Base64 decoding exports a raster PNG. Use trusted SVGs. SVG optimisation strips scripts and rejects document types. Regular expressions have a two-second limit and return up to 1,000 matches. Choose the language for pasted minifier input. HTML minification is conservative. |
| Student & Applicant | Enter the dimensions and size limit from your form. Photo presets do not certify acceptance. Adjust the scanner’s four corners by dragging or with arrow keys. Booklets and multiple pages per sheet rasterise PDFs onto A4. English OCR works best with clear block letters. Check handwritten results, especially cursive. |
| Creator | Choose the crop position for social posts. Carousel slices are 1,080 pixels wide. Screenshot stitching uses a fixed vertical overlap. Edit one SRT at a time. Vertical video produces a cropped or padded MP4. |
| Photography & Design | LibRaw support depends on the sensor and codec. Start with half size for large images. Output is limited to 24 MP. HDR accepts standard Radiance RGBE up to 12 MP. Colour conversion uses browser sRGB or Display P3. Generic CMYK separation writes an uncompressed TIFF. RGB export accepts browser-decodable JPEGs and single-strip little-endian 8-bit CMYK TIFFs. Use a calibrated print workflow for press-specific profiles. |
| Business & Office | Scan supported linear barcodes from still images. QR codes expose their contents to anyone who scans them. PDF checks report detached CMS integrity and appended bytes only. They cannot establish signer identity, certificate trust or revocation. Document comparison uses extracted text. The spreadsheet viewer displays up to 200 rows and 40 columns, then exports the full selected sheet’s stored values to CSV. Invoices fit up to 17 line items. |

Generators start a sequence. Try **Gradient generator → Social media image resizer → Image to Base64**. Other tools can consume compatible results from earlier steps across suites. Bookmarks omit pasted source, edited subtitles, passwords, contact information and invoice parties and items. Enter those values again after opening a bookmark.

## Quick tools

SVG artwork can go straight into common image edits such as resizing, cropping, compression and conversion. Omniverto renders it locally as pixels. Resize draws at the requested resolution and exports PNG, so you can follow it with JPG conversion and ZIP. Use **SVG optimiser** to keep vector paths. Use self-contained artwork with explicit dimensions or a viewBox. External resources, scripts and custom XML entities are unsupported. Rendering is limited to 24 MP and 16,384 pixels per side.

After an upload, Home shows three shortcuts beside **View all tools**. They match the selected file types and batch size. A second PDF makes **Merge PDF** available. A video with an SRT file suggests **Add subtitles**. A video with an audio file suggests mixing or replacing its soundtrack. Other mixed batches get general file utilities.

For each file type, shortcuts favor tools used most often in successful runs in **Recents**, with newer runs breaking ties. Compatible tools from the active suite come next, followed by general suggestions. A batch counts once per tool. Clearing Recents or reloading the tab resets the ranking.

When image conversion, compression or resizing is suggested, the shortcut displays its output format or target and downloads in one click. **Edit** opens the relevant settings, a preview and the option to build steps. Image compression verifies each file against its size range, and resizing verifies the actual pixel dimensions. Home confirms the measured output and offers an adjustment when the size range or dimensions cannot be met. JPG fills transparent areas with white, compression may reduce dimensions, and batches are labelled as ZIP downloads. The original files stay attached to Home. For other shortcuts, choose **Download now** to run the suggested tool locally or **Build steps** to edit it and add more tools. The popup shows the last compatible settings from Recents when available, otherwise the defaults. Only supported numeric settings and fixed choices are reused. Tools requiring private details or manual setup open in the editor. Multiple outputs download in one ZIP and remain individually available in Recents.

### Use again

Upload files on Home or in All tools. **Use again** appears when a bookmark or recent sequence matches the upload. It shows the steps and their settings, with tools from your active suite ranked first. Identical plans appear once. Open **Bookmarks** to see why a saved sequence does not match the current selection. File type and batch size are checked up front where possible. Counts that depend on the contents of a PDF, archive or video are checked during processing.

Try “Resize to 800px, convert to JPG and zip” in Verto, run the steps and choose **Save steps**. Reload, attach a new batch, then choose **Use again → Run & download**. Direct replay supports combinations of image resize, format conversion, rotation, flip and ZIP. Other sequences open for review in the editor.

Save a finished sequence from its results or the bookmark button in **Recents**. Recents holds up to 20 output files in this tab. Clearing the list or reloading removes those suggestions. Bookmarks store tool IDs and reusable settings on this device. Free text, passwords, source data, custom file order, page selections, crop areas and trim points reset to defaults, including when older bookmarks are loaded. Review sensitive choices such as signatures and redactions on each new batch.

### Merge and split PDFs

Home reads PDF page counts locally. The merge shortcut shows the attachment order and the total number of pages. Use **Order** to drag documents or move them with the arrows. The split shortcut downloads all pages by default. **Pages** opens a visual page picker with selectable thumbnails, page ranges and a larger preview. Each selected page becomes a separate PDF, named using its original page number. Custom ranges apply to every attached PDF and must exist in each file. **All pages** includes the full contents of every file.

A merged result downloads as one PDF. A single selected page downloads as one PDF, and multiple pages download as a ZIP. Page counts are checked before starting each direct download. Original files remain attached so the selection and order can be corrected and downloaded again. Splitting supports up to 200 pages per source PDF. Encrypted PDFs must be unlocked first.

## Review and run steps

Add files and describe the result. For example, start with **Compress these images under 500 KB each**, then try **Also resize them to 1080px and zip everything**. **Actually make that 200 KB** updates the size target. You can skip compression for files already within range. Those files keep their current format, even if it differs from the selected compression format.

The assistant keeps a conversation for the open workflow. Try **Move step 2 before step 1**, **Remove ZIP**, **Step 2 quality to 75%** or **Start over, convert to WebP**. Undo and redo cover manual and prompted changes. On phones, use **Chat** and **Steps** to switch views. Review the settings before selecting **Run**. Results compare total input and output sizes. Bookmark a workflow to reuse its settings without its files, passwords or PDF form entries.

Single-step tools such as QR code, barcode and gradient generators and common image editors offer **Download** directly in the editor. The export uses the current settings, retains the source and adds the result to Recents. **Review result** opens the full result view if needed. With files attached, choose **Run & download** on a ready Verto plan to save the result immediately. Multiple outputs download as one ZIP. The individual results stay available in the editor. Choose **Review result**, **Run tool** or **Run all steps** when you want to inspect results before downloading. If a step needs a file and none is attached, Run opens the file picker. Verto flags PDF compression because it can flatten forms and remove selectable text.

Quick commands work locally without an account. Explicit supported requests are planned locally even when on-device AI is enabled. An unclear step in a compound request prompts for clarification, and unfamiliar single requests may use the on-device model when available. Confirm its proposed steps before running. The editor checks file types and suggests compatible alternatives. File extensions and reported types are hints. Invalid content, codecs and some incompatible settings are detected only during processing.

## Controls and motion

Home starts with tool cards behind the blurred header on larger screens. Scroll manually to browse the grid. Preferences persist in this browser.

Choose **Settings → Open All tools by default** to start in the directory. Omniverto offers this once after you open All tools on three separate page visits within seven days. Only this browser stores the visit times, which are cleared when the prompt appears or you set a preference.

Use **Add step** or **Add a tool** to search by tool or category. In a menu, use the arrow keys to move, Enter to choose and Escape to dismiss. The app bundles Inter locally.

## Edit files

Pick a tool on Home or All tools. Add files directly in the editor, drop them on the page or paste them. Closing the editor returns to the directory with your filters intact.

- Drag the crop corners to resize or move the selection from inside. Choose a preset ratio or enter your own. Click or drag to place a watermark or signature. Use the fields for exact measurements.
- Drag the yellow handles over the waveform or video frames, then choose **Play selection** to check the cut. Playback depends on browser codec support and trimming controls require a known duration. Waveforms are available for decodable audio up to 15 MB.
- Choose **Add step** to combine tools. Use **Your steps** on the right (along the bottom on phones) to select, move or remove a step. Editing a later step processes earlier steps locally. Select **Run all steps** to export.

Verto flags the first edit that needs input before you run the steps. For example, “Resize to 800px, convert to JPG and zip” runs without a second size prompt, while “Resize to 800px then crop” pauses on the resized image so you can choose the crop. Choose **Continue** to accept or **Stop** to return without exporting. A batch shares one set of settings. Reused steps start in the new upload order.

## Optional cloud planning

Cloud planning is off by default. To enable it for a web deployment, set `APP_ORIGIN` in `worker/wrangler.jsonc` to the exact web origin. Deploy the separate Worker with `npx wrangler deploy --config worker/wrangler.jsonc` from an authorized Cloudflare account. Set `VITE_PLANNER_URL` to the HTTPS Worker URL and rebuild the web app. Keep credentials out of Vite variables.

For unresolved requests, **Ask cloud AI** sends the current instructions, file kinds and up to 24 preferred tool IDs to the Worker. Suite names stay local. Omit sensitive details from the prompt. Files, previous messages and editor fields remain local. Requests use the operator’s Workers AI quota. Configure rate limits before public deployment. Origin checks alone do not prevent direct API calls.

## Run locally

Use Node.js 22.12+ and npm. From the repository root run `npm ci`, then `npm run dev` and open the address Vite prints. For the optimized bundle run `npm run build` followed by `npm run preview`. No credentials, backend, sign-in, or external file uploads are required. The build copies English OCR assets from npm into an ignored directory. Large processors load on demand.

Try adding two PNGs and entering “Resize to 800 pixels wide, convert to JPG under 200 KB, rename them product-1 and zip everything”. Review the plan, run it and inspect the ZIP. Choose **Use results** to start another workflow with those outputs.

## Chrome extension

On the website, choose **Chrome extension → Download ZIP**. Extract the archive into a permanent folder. Open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the extracted folder containing `manifest.json`. The animated **Install**, **Customise tools** and **Permissions** guides cover setup, preferences and granting access. In the panel, open **How to allow access** for help with a particular tool.

Each `npm run build` generates `dist/omniverto-chrome.zip` alongside the site. Deploy the entire `dist/` directory, including the ZIP. The development server builds the archive on demand. To update an unpacked installation, replace the contents of the same folder with a fresh extraction and click Reload on the Omniverto card in Chrome’s Extensions page.

Use desktop Chrome 116 or later. Click the Omniverto icon on each webpage to open the side panel and grant temporary access. No host access is granted at install. Optional permissions for specific embedded hosts persist until revoked. Protected pages, cross-origin frames and restricted media may be unavailable.

- Use **Settings** to pin, reorder or hide tools per suite and enable right-click actions. Alt+Shift+O opens the panel. Alt+Shift+1 and 2 open pinned tools. The third slot can be assigned manually. Check assignments in `chrome://extensions/shortcuts`. The panel shares suites with the bundled editor. A hosted website has separate browser storage.
- **Smart Upload** appears above Quick access and is highlighted in Student & Applicant. Open it on a form, select a field, choose a file and check the suggested format, pixel dimensions and decimal KB limits. When the original already fits, **No changes needed** means Smart Upload keeps its bytes and filename intact. The review table compares each detected requirement with the measured result. An amber difference calls for a check against the form. If the output misses your edited size or dimension limits, direct attachment stays unavailable. Use **Reset** to restore the detected settings. The preview updates automatically. Drag the divider or choose **Side by side**, adjust the settings and select **Attach** when ready. The site receives the file only on confirmation and may immediately upload it. Omniverto never submits the form. Use **Rescan** if the page changes.
  - To try it locally, run `npm run dev` and open [the practice form](http://127.0.0.1:5173/smart-upload-demo.html) in Chrome. Download its sample PNG, open the installed extension from the toolbar on that tab and choose **Smart Upload**. Select **Application photo** and choose the PNG. After attaching, look for **Pass** on the form. Repeat for the PDF and profile fields. Select **Add another field** and **Rescan** to test a signature. This page checks the attached bytes locally.

  - The [widget practice page](http://127.0.0.1:5173/smart-upload-widgets.html) checks a custom drop target, a hidden photo input inside an open shadow root and an embedded JPG form. Each displays **Pass** when the received image matches its requirements. Choose **Add test field**, then **Rescan** in the panel. Attach the sample to **Delayed clear**. The page clears the field and the panel should show **Attachment unconfirmed** with a download option.
- **Embedded forms** show the receiving host. Same-origin frames are scanned with the page. For a different host, expand **Check embedded forms** and allow only the recognised form provider. Chrome grants access for that host across tabs. Use **Revoke access** on the selected embedded field or remove the host under Chrome’s extension site access settings. Rescan after a form reloads or changes.
- **Custom widgets** can expose hidden file inputs, open shadow roots or recognisable drop areas. Smart Upload sends one file only to the selected document after confirmation. **Verified** means that the selected file input still held the reviewed file after a short delay. The site can still reject it later. Drop-only targets and fields that clear or replace the file show **Attachment unconfirmed**. Check the page before manually adding the file again. The extension never retries automatically. Closed shadow roots, opaque sandboxed frames, proprietary pickers, trusted-event restrictions and server-only rules may require manual selection. **Download prepared file** keeps a local copy available even when no accessible field is found.
- Supports JPG, PNG, WebP, BMP, GIF (still) and PDF inputs, with JPG, PNG, WebP or PDF output. Use single-page PDFs for image export. PDF compression flattens pages. PNG size targets may need manual resizing. Attaches one file at a time up to 20 MB, replacing the field’s previous selection.
- **Verto** opens with Alt+Shift+K or the panel button on a regular webpage. Use the panel search box or the launcher to type a request such as “Resize to 800px, convert to JPG and zip” and choose **Create steps with Verto**. Review or edit the steps in the bundled app before running. Exact tool names still launch directly. Use arrow keys and Enter to choose an action or Escape to close. The launcher follows the extension suite’s colours. Browser tools open in the panel and file tools open in the bundled editor. The launcher follows the suite’s pinned and hidden browser tools. JSON indentation, URL operations and Unix time units use the same settings and conversion logic as the website. Select **Milliseconds** for 13-digit Unix timestamps.
- **Before publishing**, set `VITE_SITE_URL` to the deployed HTTPS address and rebuild the ZIP. While the example address is configured, the website button opens the bundled app. You can also update the link locally under **Settings → Website address**.
- Select an element to inspect it or press Escape to cancel. The ruler also accepts a drag. Capture uses rendered pixels for cross-origin images, so keep the whole element visible. Full-page screenshots scroll the main document and restore its position. Sticky elements can repeat. Limits are 60 tiles, 64 megapixels and 32,760 pixels per side. Palette sampling looks at computed styles for up to 5,000 elements. Responsive preview reloads the URL in a sized window. Table export uses visible cell text without expanding merged cells. SVG export strips scripts and styles.
- **Colour picker** lets you sample the screen or choose a swatch, edit HEX or RGB, then copy one format or all three as plain text. Names are nearest CSS colours unless marked exact. The font inspector renders the declared family in the page using available fonts. Chrome may substitute missing weights or use a fallback font.
- Keep the panel open while recording. Microphone and tab audio use WebM up to ten minutes. GIF capture uses up to 640 pixels on the longer side at a target 8 fps for 15 seconds. Capture and microphone permissions are requested on use. Translation requires Chrome’s local Translator API and may download a language pack. OCR uses the bundled English model.
- **Send to Omniverto** opens the bundled All Tools editor. A local, single-use cache entry transfers the file. Unclaimed entries expire after ten minutes and are cleaned up on the next transfer. The selection shortcut sends up to 2,000 characters as instructions in a local URL fragment cleared on launch. No files are sent to the website button’s address.

## Tests

Build before running `npm test`. Install the extension test browser once with `npx playwright install chromium --no-shell`. Playwright uses installed Google Chrome, a temporary profile and the production preview on 127.0.0.1:4174. To include video, GIF and audio tests, set the FFMPEG environment variable to the path of an installed FFmpeg executable. The application itself uses bundled WebAssembly. Test fixtures are generated locally. The language model contract test uses a stub. Run `npm test -- tests/expansion.spec.ts` to check the new exports. The PDF/A test saves a sample as `archive.pdf` in the Playwright test output. Use `verapdf --format text -f 2b path/to/archive.pdf` to validate it independently.

## Files and exports

For [before-and-after previews](preview-coverage.md), drag the divider or focus it and use arrow keys. Home and End show the complete result and original respectively. **Side by side** displays both complete files. For text placement choose **Compare** after positioning. Video comparisons use the same percentage of each clip, which can show different moments after trimming. Use **Render preview** for expensive conversions. After processing, expand **Compare before and after**.

Drop files, paste clipboard files, or use **Add files**. Click an attachment to preview it. Images, browser-playable audio/video, text and PDFs have previews. Office documents and archives display file details. Only formats supported by each encoder are offered. File size targets use decimal KB and can fail if the target is infeasible.

DOCX, XLSX and PPTX export text or worksheet values into printable PDF pages. These conversions do not reproduce complex layouts, images, graphs or animations. PDF to Word produces editable paragraphs. PDF to Excel infers cells from extracted spacing. Review these outputs before use. Archive conversion accepts ZIP and regular uncompressed USTAR files and flattens directory structure.

## Expanded tools

The [feature checklist](feature-audit.md) maps all 70 requested operations to their tools. Search **All tools** for a name, or try “Change to 300 DPI then invert colors”, “Make this PDF searchable” or “Video to GIF”. The last shortcut opens **Extract frames** and **Create GIF** together.

- **Images** · Click the image to sample a colour. Compare two images side by side, with a split, or as a difference image. For a collage, choose columns, tile size, spacing and colour, then adjust the file order. SVG tracing samples up to 1,024 pixels on the longer edge and works best for simple graphics. Background replacement fills plain edge-connected backgrounds with a solid colour. DPI changes the PNG print resolution while preserving pixel dimensions.
- **PDFs** · Drag a rectangle to crop or redact one page per step. Check the exported copy before sharing. Redaction, cropping, flattening, grayscale, comparison, resizing, repair and archival export rebuild pages from pixels. This discards original text, form controls and links. Repair requires readable pages. PowerPoint exports one page image per slide. Searchable PDF adds an English OCR layer. Form filling supports standard AcroForm text, checkboxes, radio buttons and lists. Rendering is limited to 60 pages and 40 megapixels per document. Validate PDF/A-2b exports with veraPDF before archival submission.
- **Video and audio** · Add one SRT track to an MP4 or extract the first embedded text track as SRT. To mix or replace sound, select one video and one audio file. Reverse video processes short segments to limit memory use. Its limit depends on frame rate and dimensions, about 90 seconds at 1080p and 30 fps. For a one-sided audio fade, set the other duration to zero. Waveform export creates a PNG.
- **Animation** · Use frame thumbnails or type an order such as 3,1,2,2. GIF editing and animated WebP and PNG creation allow up to 200 frames and 32 megapixels in total. New animations fit the images inside the first frame. GIF edits can change palette and timing.
- **Documents** · Markdown and HTML under 2 MB render basic local text, headings and tables as page images. Scripts, supplied CSS and linked resources are excluded. Very wide or long layouts need splitting. CSV to JSON expects unique headers and equal column counts. JSON to CSV expects an array of objects. Excel to CSV reads stored values from one XLSX sheet. CSV exports escape formula-like values.
- **Files** · Password-protected ZIP uses AES-256 and needs an AES-compatible extractor. Filenames remain visible. Duplicate detection groups matching SHA-256 hashes without modifying files. Type detection checks signatures and may report unknown. Metadata can include personal information such as GPS coordinates.

## Implementation

- `src/tools.ts` registers 414 tools, including definitions in `src/directory.ts`, `src/expansion.ts`, `src/suite-catalog.ts` and `src/workbench/`. `src/suites.ts` uses their IDs for workspace membership. All twelve categories remain available in every suite.
- `src/agent.ts` maps quick commands or Chrome LanguageModel JSON to registered steps. The model requires a compatible device and may need a download. Quick commands recognize a limited vocabulary and ask for clarification when the complete request is unrecognized. The planner checks explicitly supported size limits and compatible input/output types before accepting a plan. No arbitrary code runs from model output.
- `src/engine.ts` applies steps to a batch in order. Images, PDFs, documents, video, GIFs and audio have dedicated modules. Inspect checks common binary signatures. Downloads are created with object URLs.
- `public/extension.js` handles Manifest V3 commands and context menus. `src/extension/` contains the side panel and capture logic. Website and extension share one build.
- GSAP animates tool entry. Reduced-motion settings are respected.

## Prototype boundaries

- JPG, PNG and WebP image export. Most image edits return PNG. Choose conversion last when the output format matters. Compression may shrink dimensions unless a resize or crop precedes it. KB uses 1,000 bytes.
- Background removal uses connected edge colors. Scan applies a black-and-white threshold. Crop uses pixel coordinates. OCR is English. PDF text overlays use standard Latin fonts. Signatures are typed visual marks only.
- PDF compression can flatten pages, losing forms, selectable text, signatures, metadata and attachments. Keep originals and verify readability. PDF rendering caps pages and total pixels. Protect uses AES-256, and Unlock requires the authorised owner password. PDF editing adds text overlays. Organise uses file:page references to combine, reorder or omit pages.
- GIF creation accepts 2–40 still images. Video-to-GIF planning extracts five frames per second by default. Trim longer clips to eight seconds or lower both frame rates. Media processing accepts up to ten minutes per input and eight megapixels per frame. Video tools preserve audio unless mute or frame extraction is selected. Batch input is limited to 100 MB and 200 files. ZIP extraction flattens paths and skips empty files. Use trusted files. Memory limits vary by browser.
- Some processing runs on the main thread. Local AI, browsers other than desktop Chrome, and extension installation need additional device testing. The optional Worker is tested with a simulated AI binding.
- Review bundled library and codec licensing, especially FFmpeg core, before distributing publicly.

## License

Omniverto’s own source code is available under the [MIT License](../LICENSE). Third-party libraries, fonts and other bundled assets retain their respective licenses.
