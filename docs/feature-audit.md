# Requested feature coverage

This audit covers the original 178 tools through the Tool Suites expansion. [Phase 7](phase-7.md) adds another 226. The [suite guide](../README.md#tool-suites) covers the additional 49 tools. Of the 70 items in this checklist, 67 have dedicated new tools and three use earlier tools. This table shows what to select in **All tools** and the scope of each export. See the [README](../README.md) for limits.

The Chrome tests in [expansion.spec.ts](../tests/expansion.spec.ts) use generated files. Set FFMPEG to include the media cases.

## Images

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Raster to SVG vectorisation | Raster to SVG | Trace an image into coloured vector paths. Best for logos and flat art. |
| Replace background | Replace background | Replace a plain edge-connected background with a colour. |
| Image splitter | Image splitter | Cut into equal tiles and save each as a PNG. |
| Collage maker | Collage maker | Arrange photos in a square-tile grid. Each photo fills its tile. |
| Add border and padding | Add border and padding | Frame your image with a border and inner padding. |
| Image comparison | Image comparison | Compare two images in order. Black means identical in Difference view. |
| Change DPI | Change DPI | Set PNG print resolution without resizing pixels. |
| Colour palette extractor | Colour palette extractor | Save the dominant colours and their hex codes as a palette. |
| Image metadata viewer | Image metadata viewer | Read EXIF, IPTC, GPS and image dimensions as JSON. |
| Image colour picker | Image colour picker | Click a pixel to get its hex and RGBA values. |
| Colour inversion | Colour inversion | Invert RGB colours and preserve transparency. |
| Image histogram | Image histogram | Plot red, green and blue intensities as a PNG. |

## PDFs

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Searchable PDF (OCR) | Searchable PDF (OCR) | Add an invisible English text layer to scanned pages. |
| Redact PDF | Redact PDF | Permanently black out a rectangle on one page. Rebuilds all pages as images. Check the result before sharing. |
| Crop PDF | Crop PDF | Keep a rectangle on one page. Exports raster pages. |
| Add page numbers | Add page numbers | Number pages along the bottom. |
| Extract embedded images | Extract embedded images | Save embedded raster images as PNG files. |
| Extract text from PDF | Extract text (OCR) | Export text from PDFs, with English OCR for scanned pages. |
| Fill PDF forms | Fill PDF forms | Fill standard text, checkbox, dropdown and radio fields. |
| Flatten PDF | Flatten PDF | Bake visible content into static pages. Text and forms become pixels. |
| Compare PDFs | Compare PDFs | Highlight visible differences between two PDFs in pink. |
| Remove blank pages | Remove blank pages | Drop pages with no pixels darker than the threshold. |
| PDF grayscale | PDF grayscale | Render every page in shades of grey. |
| Resize PDF pages | Resize PDF pages | Fit visible pages into a new paper size. Default is A4. |
| PDF metadata editor | PDF metadata editor | Change document title, author and subject. |
| PDF repair | PDF repair | Rebuild pages that can still be rendered. Text, links and forms become pixels. |
| PDF to PDF/A | PDF to PDF/A | Create image-only PDF/A-2b with an embedded sRGB profile. Validate before archival submission. |
| PDF to PowerPoint | PDF to PowerPoint | Export one image slide per page to PPTX. |

## Videos

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Reverse video | Reverse video | Reverse video and sound. Trim long clips first (about 90 seconds at 1080p, 30 fps). |
| Add subtitles | Add subtitles | Add one SRT file to one video as a switchable MP4 subtitle track. |
| Extract subtitles | Extract subtitles | Save the first embedded text subtitle track as SRT. |
| Add audio to video | Add audio to video | Mix one audio file with a video’s original sound. |
| Replace video audio | Replace video audio | Use one audio file as the new soundtrack. |
| Video watermark | Video watermark | Position a text watermark over the video. |
| Loop video | Loop video | Repeat a video and its sound in one MP4. |
| Video to GIF | Extract frames → Create GIF | Set the same frame rate in both steps. The command “video to GIF” adds both at 5 fps. |
| Video to image sequence | Extract frames | Export up to 120 PNGs per input at a chosen frame rate. |
| Add borders | Add video borders | Add an equal border on all sides. |
| Video metadata viewer | Video metadata viewer | Read duration, codec, streams, dimensions and tags as JSON. |
| Video stabilisation | Video stabilisation | Reduce camera shake with motion estimation. |

## Audio

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Fade in / fade out | Audio fade in and out | Ease into and out of a track. |
| Reverse audio | Reverse audio | Play your track backwards. |
| Normalise volume | Normalise volume | Balance loudness to a target level. |
| Remove silence | Remove silence | Cut quiet gaps in a recording. |
| Audio equaliser | Audio equaliser | Adjust low, middle and high frequencies. |
| Stereo to mono | Stereo to mono | Mix the channels into a single channel. |
| Change audio pitch | Change audio pitch | Shift pitch while keeping the original tempo. |
| Audio metadata editor | Audio metadata editor | Write title, artist and album tags to MP3. |
| Audio waveform generator | Audio waveform generator | Export a waveform as a wide PNG image. |

## GIFs and animation

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Reverse GIF | Reverse GIF | Play the frames backwards. |
| Change GIF speed | Change GIF speed | Speed up or slow down the animation. |
| Rotate GIF | Rotate GIF | Rotate every frame together. |
| Add text to GIF | Add text to GIF | Position a caption across all frames. |
| Edit GIF frames | Edit GIF frames | Reorder, repeat or omit frames. Enter numbers like 3,1,2. |
| Change loop count | Change GIF loop count | Set the number of repeats after the first play. |
| GIF to animated WebP | GIF to animated WebP | Save the animation as a smaller WebP where possible. |
| Animated WebP maker | Animated WebP maker | Animate two or more images fitted to the first frame. |
| Animated PNG maker | Animated PNG maker | Combine images into a lossless APNG. |

## Documents and files

| Requested feature | Tool or steps | What it does |
| --- | --- | --- |
| Markdown to PDF | Markdown to PDF | Print formatted Markdown. Uses local text and tables. |
| HTML to PDF | HTML to PDF | Print static, sanitised HTML without external resources. |
| HTML to image | HTML to image | Save static HTML text and tables as PNG. |
| CSV to Excel | CSV to Excel | Convert CSV rows to an XLSX worksheet. |
| Excel to CSV | Excel to CSV | Export a worksheet’s stored values to CSV. |
| JSON to CSV | JSON to CSV | Convert a JSON array of objects to a CSV table. |
| CSV to JSON | CSV to JSON | Use a header row with distinct column names. |
| Password-protected ZIP | Password-protected ZIP | Bundle files with AES-256 encryption. Use an AES-compatible extractor. |
| File checksum generator | File checksum generator | Calculate a SHA checksum for each file. |
| File type detector | File type detector | Identify formats by their contents, even after renaming. |
| Find duplicate files | Find duplicate files | Group exact copies by SHA-256 without deleting files. |
| File metadata inspector | File metadata inspector | Read file properties, signatures and available format details. |
