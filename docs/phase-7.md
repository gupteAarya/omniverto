# Phase 7 — Broader tools with one local editor

Omniverto grew from 178 to 404 website tools across 12 categories. The goal was 400. The count uses unique registry IDs and distinct tool routes. The 29 browser actions, Smart Upload and Verto are separate. Format settings, unit choices, presets and casing styles stay inside their parent tools.

## What the catalogue comparison suggests

- [Jellykit](https://jellykit.net/) is the closest match for local processing and chained tasks. Its [data](https://jellykit.net/data/) and [developer](https://jellykit.net/developer/) collections cover work beyond conversion. Omniverto has CSV to JSON and JSON formatting but lacks column cleanup, statistics and structural queries.
- [Text Fixer](https://www.textfixer.com/tools/) exposes everyday problems directly. A student should be able to paste a paragraph, remove hard wraps and copy the result without creating a text file.
- [CSVJSON](https://csvjson.com/) covers common delimited data exchanges. Support pasted spreadsheets, quoted cells, header validation and exports usable in a later step.
- [PDF24](https://tools.pdf24.org/en/) makes individual page operations easy to find. Go beyond basic merging and splitting with print preparation, page inspection and layout changes.
- [iLoveIMG](https://www.iloveimg.com/) already overlaps with our core resize and compression tools. Prioritise distinct transformations and colour work over extra resize presets.
- [Omni Calculator](https://www.omnicalculator.com/conversion) groups practical conversions. Use one entry per quantity with editable units, and support data from a previous step.

## Delivery order

1. Add paste, example, live result and copy support to the existing editor. Register tools through the shared catalogue, routes, suite defaults and engine.
2. Add text, developer and structured data operations. Handle invalid input and limit expensive processing.
3. Add design, calculation, image and PDF operations. Keep all work local.
4. Verify unique IDs and routes, execute every added operation, test representative results and cross-category chains, and check narrow layouts. Keep the existing Chrome extension count separate.


## What shipped

| Area | Added | Example task |
| --- | ---: | --- |
| Text | 51 | Clean pasted lecture notes and extract a transcript |
| Developer | 40 | Inspect a URL, restructure JSON or generate TypeScript |
| Data | 36 | Clean spreadsheet cells, group rows and chart the result |
| Calculators | 44 | Convert measurements in batches or summarise a dataset |
| Design | 17 | Check contrast and generate colour and type scales |
| Images | 22 | Apply a duotone effect or trim transparent borders |
| PDFs | 16 | Inspect page sizes, reset form answers and prepare two-sided prints |
| **Total** | **226** | **404 including the original catalogue** |

## Acceptance checks

1. In the General suite, search **Group and aggregate**. Try the example and confirm Blue totals 26 and Red totals 7. Change the last score from 9 to 10. Check that the preview, clipboard and CSV all show 27 for Blue.
2. Paste a table into **Trim spreadsheet cells**, then add **Group and aggregate**. The second tool should use the cleaned output. Repeat with a tab-separated input. An invalid column name should give a readable error.
3. Drop an image into **Duotone image**. Change the two colours, adjust the comparison slider and download a PNG. The original should be unchanged.
4. Use **PDF page size report** on a multi-page PDF. Check the number of records. Try **Insert note sheets** on the original and check the exported page count doubles.
5. On a phone, reach Design using the category arrows. On a laptop, switch suites and check that the full directory remains accessible. Ask Verto for **Typography scale** and **Scale numbers to a range** separately.
6. On the Smart Upload demo, try a file already meeting the requirements. Confirm **No changes needed**, then try a file that needs resizing. Both paths should offer a review before attachment.

## Added tools by category

The paths below are relative to the site root. Each opens the shared editor. See the [README](../README.md) for input limits and file handling.

### Text (51)

- Word and character count · `/tools/word-and-character-count/`
- Word frequency · `/tools/word-frequency/`
- Letter frequency · `/tools/letter-frequency/`
- Repeated phrases · `/tools/repeated-phrases/`
- Reading time · `/tools/reading-time/`
- Sentence length report · `/tools/sentence-length-report/`
- Long word finder · `/tools/long-word-finder/`
- Name initials · `/tools/name-initials/`
- Change text case · `/tools/change-text-case/`
- Remove accents · `/tools/remove-accents/`
- Normalise Unicode · `/tools/normalise-unicode/`
- Straighten quotes · `/tools/straighten-quotes/`
- Remove invisible characters · `/tools/remove-invisible-characters/`
- Remove emoji · `/tools/remove-emoji/`
- Remove punctuation · `/tools/remove-punctuation/`
- Extract numbers · `/tools/extract-numbers/`
- Clean whitespace · `/tools/clean-whitespace/`
- Tabs to spaces · `/tools/tabs-to-spaces/`
- Remove blank lines · `/tools/remove-blank-lines/`
- Wrap text · `/tools/wrap-text/`
- Remove hard line breaks · `/tools/remove-hard-line-breaks/`
- Convert line endings · `/tools/convert-line-endings/`
- Repair split words · `/tools/repair-split-words/`
- Remove duplicate lines · `/tools/remove-duplicate-lines/`
- Find duplicate lines · `/tools/find-duplicate-lines/`
- Sort lines · `/tools/sort-lines/`
- Reverse line order · `/tools/reverse-line-order/`
- Number lines · `/tools/number-lines/`
- Remove list markers · `/tools/remove-list-markers/`
- Select line range · `/tools/select-line-range/`
- Every nth line · `/tools/every-nth-line/`
- Filter lines · `/tools/filter-lines/`
- Add text to each line · `/tools/add-text-to-each-line/`
- Find and replace · `/tools/find-and-replace/`
- Delimited list to lines · `/tools/delimited-list-to-lines/`
- Join list items · `/tools/join-list-items/`
- Reverse characters · `/tools/reverse-characters/`
- Shorten text · `/tools/shorten-text/`
- Split text into chunks · `/tools/split-text-into-chunks/`
- Split into sentences · `/tools/split-into-sentences/`
- Vocabulary list · `/tools/vocabulary-list/`
- First letters of lines · `/tools/first-letters-of-lines/`
- Extract email addresses · `/tools/extract-email-addresses/`
- Extract web links · `/tools/extract-web-links/`
- Hashtag extractor · `/tools/hashtag-extractor/`
- Extract quotations · `/tools/extract-quotations/`
- Checklist maker · `/tools/checklist-maker/`
- Text to HTML paragraphs · `/tools/text-to-html-paragraphs/`
- Markdown outline · `/tools/markdown-outline/`
- SRT to WebVTT · `/tools/srt-to-webvtt/`
- Subtitles to transcript · `/tools/subtitles-to-transcript/`

### Developer (40)

- Base64 text codec · `/tools/base64-text-codec/`
- Hexadecimal byte converter · `/tools/hexadecimal-byte-converter/`
- Binary byte converter · `/tools/binary-byte-converter/`
- Decimal byte converter · `/tools/decimal-byte-converter/`
- Unicode code points · `/tools/unicode-code-points/`
- UTF-8 byte counter · `/tools/utf-8-byte-counter/`
- JSON string escape · `/tools/json-string-escape/`
- HTML entity encoder · `/tools/html-entity-encoder/`
- Regex literal escape · `/tools/regex-literal-escape/`
- URL slug maker · `/tools/url-slug-maker/`
- Variable name converter · `/tools/variable-name-converter/`
- URL inspector · `/tools/url-inspector/`
- Tracking parameter remover · `/tools/tracking-parameter-remover/`
- Campaign URL builder · `/tools/campaign-url-builder/`
- Relative URL resolver · `/tools/relative-url-resolver/`
- Query string to JSON · `/tools/query-string-to-json/`
- JSON to query string · `/tools/json-to-query-string/`
- XML sitemap maker · `/tools/xml-sitemap-maker/`
- HTML link list · `/tools/html-link-list/`
- Markdown link inventory · `/tools/markdown-link-inventory/`
- Sort JSON keys · `/tools/sort-json-keys/`
- JSON pointer lookup · `/tools/json-pointer-lookup/`
- Flatten JSON · `/tools/flatten-json/`
- List JSON keys · `/tools/list-json-keys/`
- JSON to TypeScript · `/tools/json-to-typescript/`
- Select JSON fields · `/tools/select-json-fields/`
- Sort JSON records · `/tools/sort-json-records/`
- Index JSON by key · `/tools/index-json-by-key/`
- JSON to NDJSON · `/tools/json-to-ndjson/`
- NDJSON to JSON · `/tools/ndjson-to-json/`
- Remove null properties · `/tools/remove-null-properties/`
- Lines to JSON array · `/tools/lines-to-json-array/`
- Environment file to JSON · `/tools/environment-file-to-json/`
- CSS variables from JSON · `/tools/css-variables-from-json/`
- CSS colour inventory · `/tools/css-colour-inventory/`
- Robots file maker · `/tools/robots-file-maker/`
- Git ignore list · `/tools/git-ignore-list/`
- Number base converter · `/tools/number-base-converter/`
- Semantic version inspector · `/tools/semantic-version-inspector/`
- CSS pixel and rem converter · `/tools/css-pixel-and-rem-converter/`

### Data (36)

- Trim spreadsheet cells · `/tools/trim-spreadsheet-cells/`
- Remove duplicate rows · `/tools/remove-duplicate-rows/`
- Find repeated keys · `/tools/find-repeated-keys/`
- Remove empty columns · `/tools/remove-empty-columns/`
- Find incomplete rows · `/tools/find-incomplete-rows/`
- Fill missing cells · `/tools/fill-missing-cells/`
- Fill down a column · `/tools/fill-down-a-column/`
- Select CSV columns · `/tools/select-csv-columns/`
- Rename a column · `/tools/rename-a-column/`
- Sort CSV rows · `/tools/sort-csv-rows/`
- Filter CSV rows · `/tools/filter-csv-rows/`
- Transpose table · `/tools/transpose-table/`
- Add row IDs · `/tools/add-row-ids/`
- Extract row range · `/tools/extract-row-range/`
- Split a column · `/tools/split-a-column/`
- Combine columns · `/tools/combine-columns/`
- Group and aggregate · `/tools/group-and-aggregate/`
- Column value counts · `/tools/column-value-counts/`
- Cross-tabulation · `/tools/cross-tabulation/`
- Unpivot columns · `/tools/unpivot-columns/`
- CSV column profile · `/tools/csv-column-profile/`
- Find numeric outliers · `/tools/find-numeric-outliers/`
- Running total · `/tools/running-total/`
- Rank rows · `/tools/rank-rows/`
- Column percentage share · `/tools/column-percentage-share/`
- Column arithmetic · `/tools/column-arithmetic/`
- Mask a column · `/tools/mask-a-column/`
- Spreadsheet formula guard · `/tools/spreadsheet-formula-guard/`
- CSV to TSV · `/tools/csv-to-tsv/`
- TSV to CSV · `/tools/tsv-to-csv/`
- Change CSV delimiter · `/tools/change-csv-delimiter/`
- CSV to Markdown table · `/tools/csv-to-markdown-table/`
- CSV to HTML table · `/tools/csv-to-html-table/`
- CSV to XML · `/tools/csv-to-xml/`
- CSV to JSON matrix · `/tools/csv-to-json-matrix/`
- CSV bar chart · `/tools/csv-bar-chart/`

### Calculators (44)

- Length converter · `/tools/length-converter/`
- Area converter · `/tools/area-converter/`
- Volume converter · `/tools/volume-converter/`
- Mass converter · `/tools/mass-converter/`
- Speed converter · `/tools/speed-converter/`
- Duration converter · `/tools/duration-converter/`
- Angle converter · `/tools/angle-converter/`
- Pressure converter · `/tools/pressure-converter/`
- Energy converter · `/tools/energy-converter/`
- Power converter · `/tools/power-converter/`
- Frequency converter · `/tools/frequency-converter/`
- Force converter · `/tools/force-converter/`
- Density converter · `/tools/density-converter/`
- Torque converter · `/tools/torque-converter/`
- Acceleration converter · `/tools/acceleration-converter/`
- Storage converter · `/tools/storage-converter/`
- Bandwidth converter · `/tools/bandwidth-converter/`
- Typography converter · `/tools/typography-converter/`
- Temperature converter · `/tools/temperature-converter/`
- Fuel economy converter · `/tools/fuel-economy-converter/`
- Descriptive statistics · `/tools/descriptive-statistics/`
- Percentile calculator · `/tools/percentile-calculator/`
- Standard deviation · `/tools/standard-deviation/`
- Moving average · `/tools/moving-average/`
- Scale numbers to a range · `/tools/scale-numbers-to-a-range/`
- Weighted average · `/tools/weighted-average/`
- Linear regression · `/tools/linear-regression/`
- Percentage change · `/tools/percentage-change/`
- Proportion solver · `/tools/proportion-solver/`
- Ratio simplifier · `/tools/ratio-simplifier/`
- Least common multiple · `/tools/least-common-multiple/`
- Roman numeral converter · `/tools/roman-numeral-converter/`
- Scientific notation · `/tools/scientific-notation/`
- Round numbers · `/tools/round-numbers/`
- Quadratic equation solver · `/tools/quadratic-equation-solver/`
- Right triangle solver · `/tools/right-triangle-solver/`
- Download time estimator · `/tools/download-time-estimator/`
- Video file size estimator · `/tools/video-file-size-estimator/`
- Days between dates · `/tools/days-between-dates/`
- Add days to a date · `/tools/add-days-to-a-date/`
- Weekday counter · `/tools/weekday-counter/`
- ISO week number · `/tools/iso-week-number/`
- Time zone converter · `/tools/time-zone-converter/`
- Seconds to timecode · `/tools/seconds-to-timecode/`

### Design (17)

- HEX to RGB and HSL · `/tools/hex-to-rgb-and-hsl/`
- RGB to HEX · `/tools/rgb-to-hex/`
- Colour contrast checker · `/tools/colour-contrast-checker/`
- Colour mixer · `/tools/colour-mixer/`
- Tints and shades · `/tools/tints-and-shades/`
- Colour harmonies · `/tools/colour-harmonies/`
- Palette swatch sheet · `/tools/palette-swatch-sheet/`
- CSS palette generator · `/tools/css-palette-generator/`
- Palette contrast matrix · `/tools/palette-contrast-matrix/`
- CSS gradient maker · `/tools/css-gradient-maker/`
- HEX alpha calculator · `/tools/hex-alpha-calculator/`
- Print dimensions to pixels · `/tools/print-dimensions-to-pixels/`
- Aspect ratio calculator · `/tools/aspect-ratio-calculator/`
- Typography scale · `/tools/typography-scale/`
- Layout grid calculator · `/tools/layout-grid-calculator/`
- Fluid type calculator · `/tools/fluid-type-calculator/`
- Screen pixel density · `/tools/screen-pixel-density/`

### Images (22)

- Grayscale image · `/tools/grayscale-image/`
- Sepia photograph · `/tools/sepia-photograph/`
- Duotone image · `/tools/duotone-image/`
- Posterise image · `/tools/posterise-image/`
- Gamma correction · `/tools/gamma-correction/`
- Extract colour channel · `/tools/extract-colour-channel/`
- Swap colour channels · `/tools/swap-colour-channels/`
- Make a colour transparent · `/tools/make-a-colour-transparent/`
- Replace image colour · `/tools/replace-image-colour/`
- Image opacity · `/tools/image-opacity/`
- Photo vignette · `/tools/photo-vignette/`
- Solarise image · `/tools/solarise-image/`
- Ordered dithering · `/tools/ordered-dithering/`
- Edge detection · `/tools/edge-detection/`
- Trim transparent margins · `/tools/trim-transparent-margins/`
- Flatten transparency · `/tools/flatten-transparency/`
- Round image corners · `/tools/round-image-corners/`
- Repeat image pattern · `/tools/repeat-image-pattern/`
- Mirror reflection · `/tools/mirror-reflection/`
- Straighten photograph · `/tools/straighten-photograph/`
- Draw image grid · `/tools/draw-image-grid/`
- Image drop shadow · `/tools/image-drop-shadow/`

### PDFs (16)

- PDF page size report · `/tools/pdf-page-size-report/`
- PDF properties viewer · `/tools/pdf-properties-viewer/`
- PDF form field inventory · `/tools/pdf-form-field-inventory/`
- Clear PDF document info · `/tools/clear-pdf-document-info/`
- Reset PDF form answers · `/tools/reset-pdf-form-answers/`
- Set PDF fields read-only · `/tools/set-pdf-fields-read-only/`
- Insert blank PDF pages · `/tools/insert-blank-pdf-pages/`
- Insert note sheets · `/tools/insert-note-sheets/`
- PDF cover page · `/tools/pdf-cover-page/`
- PDF page border · `/tools/pdf-page-border/`
- Expand PDF margins · `/tools/expand-pdf-margins/`
- Restore PDF crop boxes · `/tools/restore-pdf-crop-boxes/`
- Add ruled lines to PDF · `/tools/add-ruled-lines-to-pdf/`
- Odd or even PDF pages · `/tools/odd-or-even-pdf-pages/`
- Reorder duplex scans · `/tools/reorder-duplex-scans/`
- PDF section labels · `/tools/pdf-section-labels/`
