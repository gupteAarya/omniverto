# omniverto

All the tools you could possibly need, in one place.

A browser-local React and TypeScript file workspace. Choose a tool, drop files, or describe a workflow. Review each step and press **Run**. Use **Recent** to recover downloads until the tab reloads. Closing the tab discards session history.

## Review a workflow

Selected files appear in the input bar. Use the left chevron to move an attachment earlier, or the × to remove it. Submit an instruction to build a workflow above the bar. Expand a numbered row to adjust its parameters. Use **Add step** to extend the workflow. Running highlights the current operation and places downloads in the same card.

On compatible devices Chrome streams tool selections as they become available. Quick commands use local rules and reveal the parsed steps in order. The planning display summarizes operations and settings. No file processing starts until you press **Run**.

## Run locally

Use Node.js 22.12+ and npm. From the repository root run `npm ci`, then `npm run dev` and open the address Vite prints. For the optimized bundle run `npm run build` followed by `npm run preview`. No credentials, backend, sign-in, or external file uploads are required. The build copies English OCR assets from npm into an ignored directory. Large processors load on demand.

Try adding two PNGs and entering “Resize to 800 pixels wide, convert to JPG under 200 KB, rename them product-1 and zip everything”. Review the plan, run it and inspect the ZIP. Choose **Use results** to start another workflow with those outputs.

## Chrome extension

Build the app, open `chrome://extensions`, enable Developer mode, and load the unpacked `dist/` directory. Select the relevant instructions on a webpage and click omniverto. The toolbar action reads selected text on that click and opens a new extension tab. Only select non-sensitive requirements. The text travels in the URL fragment, which the app clears on launch. The extension does not scan fields, attach documents or submit forms.

## Tests

Build before running `npm test`. Playwright uses installed Google Chrome, a temporary profile and the production preview on 127.0.0.1:4173. To include video, GIF and audio tests, set the FFMPEG environment variable to the path of an installed FFmpeg executable. The application itself uses bundled WebAssembly. Test fixtures are generated locally. The language model contract test uses a stub.

## Files and exports

Drop files, paste clipboard files, or use **Add files**. Click an attachment to preview it. Images, browser-playable audio/video, text and PDFs have previews. Office documents and archives display file details. Only formats supported by each encoder are offered. File size targets use decimal KB and can fail if the target is infeasible.

DOCX, XLSX and PPTX export text or worksheet values into printable PDF pages. These conversions do not reproduce complex layouts, images, graphs or animations. PDF to Word produces editable paragraphs. PDF to Excel infers cells from extracted spacing. Review these outputs before use. Archive conversion accepts ZIP and regular uncompressed USTAR files and flattens directory structure.

## Implementation

- `src/tools.ts` and `src/directory.ts` define 62 tools and their editable inputs. All seven categories appear on the homepage.
- `src/agent.ts` maps quick commands or Chrome LanguageModel JSON to registered steps. The model requires a compatible device and may need a download. Quick commands recognize a limited vocabulary and can omit unsupported requests. Always check the preview. No arbitrary code runs from model output.
- `src/engine.ts` applies steps to a batch in order. Images, PDFs, documents, video, GIFs and audio have dedicated modules. Inspect checks common binary signatures. Downloads are created with object URLs.
- `public/extension.js` is the Manifest V3 toolbar entry. Website and extension share one build.
- GSAP animates tool entry. Reduced-motion settings are respected.

## Prototype boundaries

- JPG, PNG and WebP image export. Most image edits return PNG. Choose conversion last when the output format matters. Compression may shrink dimensions unless a resize or crop precedes it. KB uses 1,000 bytes.
- Background removal uses connected edge colors. Scan applies a black-and-white threshold. Crop uses pixel coordinates. OCR is English. PDF text overlays use standard Latin fonts. Signatures are typed visual marks only.
- PDF compression can flatten pages, losing forms, selectable text, signatures, metadata and attachments. Keep originals and verify readability. PDF rendering caps pages and total pixels. Protect uses AES-256, and Unlock requires the authorised owner password. PDF editing adds text overlays. Organise uses file:page references to combine, reorder or omit pages.
- GIF creation accepts 2–40 still images. Media processing accepts up to ten minutes per input and eight megapixels per frame. Video tools preserve audio unless mute or frame extraction is selected. Batch input is limited to 100 MB and 200 files. ZIP extraction flattens paths and skips empty files. Use trusted files. Memory limits vary by browser.
- Some processing runs on the main thread. Local AI, browsers other than desktop Chrome, and extension installation need additional device testing. No secondary model download or cloud fallback is configured.
- Review bundled library and codec licensing, especially FFmpeg core, before distributing publicly.
