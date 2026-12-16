# Requested Feature Audit

Checked against the registered tools and processing code on 16 December 2026. The app currently registers 62 tools. This audit covers the 70 proposed additions, without adding new processing features.

**Available** means an existing tool or supported chain provides the requested result. **Partial** means related functionality exists with significant limits. **Pending** means the requested feature has no current implementation exposed to users.

## Images

| Feature | Status | Current coverage |
| --- | --- | --- |
| Raster to SVG vectorisation | Pending | |
| Replace background | Pending | Plain background removal exists, replacement does not. |
| Image splitter | Pending | |
| Collage maker | Partial | Combine images joins originals horizontally or vertically. No collage templates or positioning. |
| Add border and padding | Partial | Resize with Contain can add white margins. No dedicated border or padding settings. |
| Image comparison | Pending | |
| Change DPI | Pending | |
| Colour palette extractor | Pending | |
| Image metadata viewer | Partial | Inspect reports name, bytes, detected/reported type and dimensions. No EXIF/IPTC viewer. |
| Image colour picker | Pending | |
| Colour inversion | Pending | |
| Image histogram | Pending | |

## PDFs

| Feature | Status | Current coverage |
| --- | --- | --- |
| Searchable PDF (OCR) | Pending | OCR exports text but does not add a searchable text layer to a PDF. |
| Redact PDF | Pending | Text overlays do not remove underlying content. |
| Crop PDF | Pending | |
| Add page numbers | Pending | |
| Extract embedded images | Pending | PDF to images renders pages, not embedded image objects. |
| Extract text from PDF | Available | Extract text accepts PDFs and exports text, with OCR for scans. |
| Fill PDF forms | Pending | |
| Flatten PDF | Partial | Compression rasterises pages when needed. No explicit form-flattening tool. |
| Compare PDFs | Pending | |
| Remove blank pages | Pending | Manual page removal exists. No blank-page detection. |
| PDF grayscale | Pending | |
| Resize PDF pages | Pending | |
| PDF metadata editor | Pending | |
| PDF repair | Pending | |
| PDF to PDF/A | Pending | |
| PDF to PowerPoint | Pending | |

## Videos

| Feature | Status | Current coverage |
| --- | --- | --- |
| Reverse video | Pending | |
| Add subtitles | Pending | |
| Extract subtitles | Pending | |
| Add audio to video | Pending | |
| Replace video audio | Pending | |
| Video watermark | Pending | |
| Loop video | Pending | |
| Video to GIF | Available | Extract frames followed by Create GIF. Frame count and memory limits apply. |
| Video to image sequence | Available | Extract frames exports PNGs at a chosen frame rate, up to 120 per input. |
| Add borders | Pending | |
| Video metadata viewer | Pending | Generic Inspect lacks video duration, streams, codec and container metadata. |
| Video stabilisation | Pending | |

## Audio

| Feature | Status | Current coverage |
| --- | --- | --- |
| Fade in / fade out | Pending | |
| Reverse audio | Pending | |
| Normalise volume | Pending | Adjust volume changes gain without automatic normalisation. |
| Remove silence | Pending | |
| Audio equaliser | Pending | |
| Stereo to mono | Pending | |
| Change audio pitch | Pending | Playback speed preserves pitch. |
| Audio metadata editor | Pending | |
| Audio waveform generator | Partial | Waveforms appear in the audio editor for decodable inputs up to 15 MB. No waveform export. |

## GIFs and animation

| Feature | Status |
| --- | --- |
| Reverse GIF | Pending |
| Change GIF speed | Pending |
| Rotate GIF | Pending |
| Add text to GIF | Pending |
| Edit GIF frames | Pending |
| Change loop count | Pending |
| GIF to animated WebP | Pending |
| Animated WebP maker | Pending |
| Animated PNG maker | Pending |

Still-image tools do not count as animation tools because they do not preserve and process the full animation.

## Documents and files

| Feature | Status | Current coverage |
| --- | --- | --- |
| Markdown to PDF | Pending | |
| HTML to PDF | Pending | |
| HTML to image | Pending | |
| CSV to Excel | Pending | |
| Excel to CSV | Pending | |
| JSON to CSV | Pending | |
| CSV to JSON | Pending | |
| Password-protected ZIP | Pending | ZIP creation has no encryption option. |
| File checksum generator | Pending | |
| File type detector | Partial | Inspect detects signatures for PDF, ZIP, PNG, JPG, GIF, WebP and BMP. Other types return unknown. |
| Find duplicate files | Pending | |
| File metadata inspector | Partial | Inspect exports basic file properties, not rich format-specific metadata. |

Of the 70 additions, 3 are available, 7 have partial coverage and 60 are pending.
