import {
  ArrowRightLeft,
  ChevronsDownUp,
  Copy,
  Scaling,
  ImageMinus,
  ScanText,
  Split,
  Crop,
  RefreshCw,
  Stamp,
  FileImage,
  Signature,
  Scissors,
  Film,
  FolderOpen,
  ScanLine,
  Tag,
  QrCode,
  FolderArchive,
  FileSearch,
  Files,
} from "lucide-react";
export type Params = Record<string, string>;
export type Step = { id: string; p: Params };
export type Field = [string, string, string, string[]?];
const format: Field = [
  "format",
  "Output format",
  "jpg",
  ["jpg", "png", "webp"],
];
const size: Field = ["maxKB", "Maximum KB", "200"];
const position: Field = [
  "position",
  "Position",
  "Bottom right",
  ["Bottom right", "Bottom left", "Center", "Top left", "Top right", "Custom"],
];
const tools: [string, string, typeof Crop, string, Field[], string][] = [
  [
    "convert",
    "Convert",
    ArrowRightLeft,
    "blue",
    [format],
    "Images to JPG, PNG or WebP. Transparent areas become white in JPG.",
  ],
  [
    "compress",
    "Compress",
    ChevronsDownUp,
    "purple",
    [
      size,
      ["minKB", "Minimum KB", "0"],
      [
        "skip",
        "Already within range",
        "Compress everything",
        ["Compress everything", "Keep originals"],
      ],
      ["format", "Image format", "jpg", ["jpg", "webp"]],
    ],
    "Images or PDFs. May reduce dimensions. PDFs become flattened image pages and lose links, forms and selectable text.",
  ],
  ["merge", "Merge PDF", Copy, "red", [], "Combines PDFs in file order."],
  [
    "resize",
    "Resize",
    Scaling,
    "green",
    [
      ["width", "Width (px)", "800"],
      ["height", "Height (px, 0 = auto)", "0"],
      ["fit", "Fit", "Contain", ["Contain", "Cover", "Stretch"]],
    ],
    "Use zero on one axis to preserve proportions. Contain adds white margins.",
  ],
  [
    "remove",
    "Remove background",
    ImageMinus,
    "teal",
    [["tolerance", "Color tolerance (0–255)", "40"]],
    "For plain backgrounds. Clears matching pixels connected to the edges using the top-left color.",
  ],
  [
    "text",
    "Extract text",
    ScanText,
    "orange",
    [],
    "English OCR on images or scanned PDF pages. Reads embedded PDF text first.",
  ],
  [
    "split",
    "Split PDF",
    Split,
    "purple",
    [["pages", "Pages (all or 1,3-5)", "all"]],
    "Exports selected pages as separate PDFs.",
  ],
  [
    "crop",
    "Crop",
    Crop,
    "blue",
    [
      ["x", "Left (px)", "0"],
      ["y", "Top (px)", "0"],
      ["width", "Width (px)", "200"],
      ["height", "Height (px)", "200"],
    ],
    "Crop a rectangle from the original image.",
  ],
  [
    "rotate",
    "Rotate",
    RefreshCw,
    "orange",
    [["degrees", "Clockwise", "90", ["90", "180", "270"]]],
    "Rotate images or all pages of a PDF.",
  ],
  [
    "watermark",
    "Watermark",
    Stamp,
    "purple",
    [
      ["text", "Watermark text", "Draft"],
      position,
      ["opacity", "Opacity %", "45"],
    ],
    "Adds a text watermark to images or every PDF page.",
  ],
  [
    "pdf",
    "Images to PDF",
    FileImage,
    "red",
    [],
    "One image per page, in file order.",
  ],
  [
    "sign",
    "Sign PDF",
    Signature,
    "blue",
    [["text", "Typed signature", ""], ["page", "Page", "1"], position],
    "Adds a visual signature only. No digital certification.",
  ],
  [
    "trim",
    "Trim video",
    Scissors,
    "green",
    [
      ["start", "Start (seconds)", "0"],
      ["end", "End (seconds)", "5"],
    ],
    "Silent clips only. Exports MP4. Maximum 60 seconds.",
  ],
  [
    "gif",
    "Create GIF",
    Film,
    "pink",
    [
      ["fps", "Frames per second", "4"],
      ["width", "Width (px)", "480"],
    ],
    "Combine still images in order into a looping GIF.",
  ],
  [
    "unzip",
    "Unzip",
    FolderOpen,
    "blue",
    [],
    "Extracts ZIP contents as individual files. Folder paths are flattened.",
  ],
  [
    "scan",
    "Scan",
    ScanLine,
    "purple",
    [["threshold", "Black & white threshold (0–255)", "165"]],
    "Clean up a document photo into a black and white PNG.",
  ],
  [
    "rename",
    "Rename",
    Tag,
    "teal",
    [["pattern", "Name pattern", "file-{index}"]],
    "Keeps original extensions. Use {index} and {name} for batches.",
  ],
  [
    "qr",
    "QR code",
    QrCode,
    "purple",
    [
      ["text", "Text or URL", ""],
      ["width", "Width (px)", "512"],
    ],
    "Generate a PNG without uploading files.",
  ],
  [
    "zip",
    "Create ZIP",
    FolderArchive,
    "blue",
    [["name", "Archive name", "files"]],
    "Bundle all files in one ZIP.",
  ],
  [
    "inspect",
    "Inspect",
    FileSearch,
    "green",
    [],
    "Report file sizes, detected signatures and image dimensions as JSON.",
  ],
  [
    "render",
    "PDF to images",
    Files,
    "orange",
    [format, ["scale", "Render scale", "2"]],
    "Render each page as an image.",
  ],
];
const names: Record<string, string> = {
  convert: "Convert image formats",
  compress: "Compress image",
  resize: "Resize image",
  crop: "Crop image",
  rotate: "Rotate image",
  watermark: "Add watermark",
  text: "Extract text (OCR)",
  scan: "Scan document",
  rename: "Bulk rename files",
  qr: "Generate QR code",
};
tools.forEach((t) => {
  t[1] = names[t[0]] || t[1];
});
tools[0][4].push(["quality", "Output quality (%)", "92"]);
tools.find((t) => t[0] === "trim")![5] =
  "Export a selected clip as MP4, retaining audio when present.";
import { additions } from "./directory";
const summaries: Record<string, string> = {
  convert: "Save an image as JPG, PNG or WebP.",
  compress: "Shrink a photo to fit a size limit.",
  resize: "Set the width and height in pixels.",
  remove: "Make a plain background transparent.",
  text: "Read text from images and scanned pages.",
  watermark: "Place a text mark over your image.",
  rotate: "Turn an image in quarter turns.",
  sign: "Place a typed signature on a page.",
  rename: "Name a batch of files with one pattern.",
  qr: "Turn text or a link into a scannable image.",
  organise: "Reorder, insert or remove pages.",
  obscure: "Soften or pixelate the whole image.",
  pdfCompress: "Flatten pages to reduce file size.",
  protect: "Encrypt a PDF with passwords.",
  wordPDF: "Save Word document text as PDF pages.",
  excelPDF: "Print worksheet values to a PDF.",
  slidesPDF: "Save slide text as one PDF page per slide.",
  inspect: "Check file size, type and dimensions.",
  vCompress: "Shrink a video to a target size.",
  archive: "Switch between ZIP and TAR archives.",
};
import { allSpecialties as specialties } from "./suite-catalog";
import { expansion } from "./expansion";
const colours: Record<string, string> = {
  Images: "green",
  Text: "blue",
  Data: "green",
  Developer: "teal",
  Design: "pink",
  Calculators: "purple",
  PDFs: "red",
  Videos: "purple",
  Audio: "teal",
  GIFs: "pink",
  Documents: "blue",
  "Files and utilities": "orange",
};
for (const { id, label, Icon, group, fields, hint } of [
  ...expansion,
  ...specialties,
])
  additions.push([id, label, Icon, colours[group], [...fields], hint]);
export const orderedTools = [
  "sprite",
  "stitch",
  "photoSheet",
  "printSheet",
  "docDiff",
  "collage",
  "compareImages",
  "makeWebp",
  "makeApng",
  "pdfCompare",
  "merge",
  "pdf",
  "gif",
  "combine",
  "aMerge",
  "vMerge",
];
export function inputOrder(value: string, count: number) {
  const order =
    value === "Original"
      ? Array.from({ length: count }, (_, i) => i)
      : value.split(",").map((n) => Number(n) - 1);
  if (
    order.length !== count ||
    new Set(order).size !== count ||
    order.some((i) => !Number.isInteger(i) || i < 0 || i >= count)
  )
    return null;
  return order;
}
for (const tool of [...tools, ...additions]) {
  if (orderedTools.includes(tool[0]))
    tool[4].push(["inputOrder", "File order", "Original"]);
  if (tool[0] === "pdfMark")
    tool[4].push(["position", "Position", "Center", position[3]]);
  if (tool[4].includes(position) || tool[0] === "pdfMark") {
    tool[4].push(
      ["leftPct", "Horizontal (%)", "50"],
      ["topPct", "Vertical (%)", "50"],
    );
  }
}
export const catalog = [...tools, ...additions].map(
  ([id, label, Icon, color, fields, hint]) => ({
    id,
    label,
    Icon,
    color,
    fields,
    hint,
    description: summaries[id] ?? hint.split(". ")[0].replace(/\.?$/, "."),
  }),
);
const byId = new Map(catalog.map((tool) => [tool.id, tool]));
export function spec(id: string) {
  const t = byId.get(id);
  if (!t) throw Error("Unknown tool");
  return t;
}
export function step(id: string, p: Params = {}): Step {
  const params: Params = {};
  for (const [key, , value, options] of spec(id).fields) {
    const v = Object.hasOwn(p, key) ? String(p[key]) : value;
    if (
      v.length >
        (["data", "cues"].includes(key)
          ? 2000000
          : key === "values"
            ? 32000
            : 2000) ||
      (options && !options.includes(v))
    )
      throw Error("Check " + key);
    params[key] = v;
  }
  return { id, p: params };
}

export function videoToGif() {
  return [step("vFrames", { fps: "5" }), step("gif", { fps: "5" })];
}

const searchAliases: Record<string, string[]> = {
  mockup: ["device mockup", "phone mockup", "browser mockup"],
  mosaic: ["pixelate area", "censor image", "redact screenshot"],
  beautify: ["auto trim screenshot"],
  zipExplorer: ["browse zip"],
  pdfKeyword: ["PDF page extractor by keyword"],
  fileSizes: ["file size analyzer"],
  versions: ["multiple versions", "export versions"],
  screenshot: [
    "code screenshot",
    "screenshot editor",
    "annotate screenshot",
    "social post maker",
    "twitter post",
    "x post",
    "facebook post",
    "instagram post",
    "youtube thumbnail screenshot",
    "screenshot",
  ],
  convert: ["png to jpg", "png to jpeg"],
  merge: ["merge pdfs", "combine pdfs", "join pdfs"],
  split: ["split pdfs"],
  pdf: ["image to pdf", "jpg to pdf", "jpeg to pdf", "png to pdf"],
  pdfCompress: ["compress pdfs"],
  resize: ["resize photo", "resize photos"],
  text: ["extract text from pdf", "pdf to text"],
  tiles: ["sprite sheet splitter", "split sprite sheet"],
  favicon: ["favicon", "make favicon"],
  uuid: ["uuid"],
  base64: ["image to base64", "encode image to base64"],
  examPhoto: ["exam photo", "resize exam photo"],
  examSign: ["exam signature"],
  passport: ["passport photo"],
  social: ["resize for social media"],
  invoice: ["invoice"],
  barcode: ["barcode"],
  avatar: ["profile picture"],
  youtube: ["youtube thumbnail"],
  pixelArt: ["pixel art"],
  perspective: ["perspective correction"],
  rawPhoto: ["convert raw photo"],
  hdr: ["hdr to sdr"],
  appIcons: [
    "app icons",
    "android and ios app icon generator",
    "android app icon generator",
    "ios app icon generator",
  ],
  svgOpt: ["svg optimizer"],
  jsonFormat: ["format json", "validate json"],
  minify: ["html/css/js minifier", "javascript minifier"],
  urlCodec: ["url decoder", "url encoder", "encode url", "decode url"],
  regex: ["regex tester"],
  vcard: ["contact card qr generator", "digital contact card qr generator"],
  videoSheet: ["video contact sheet generator"],
  profile: ["color profile converter"],
  cmyk: ["cmyk/rgb converter"],
  handOCR: ["handwriting"],
  vertical: ["vertical video formatter"],
  from64: ["base64 decoder"],
  wifi: ["wifi qr", "wifi qr code", "wi-fi qr code generator"],
  responsive: ["responsive website image generator"],
  vector: ["raster to svg vectorisation", "vectorize image"],
  exif: ["exif"],
  pdfA: ["pdfa"],
  slides: ["pdf to pptx"],
  vFrames: ["video to image sequence", "video to png"],
  vBorder: ["add borders"],
  aFade: ["fade in / fade out"],
  gLoop: ["change loop count"],
  makeApng: ["apng"],
  csvExcel: ["csv to xlsx"],
  excelCsv: ["xlsx to csv"],
  checksum: ["sha-256"],
};
function searchTerm(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replaceAll("colour", "color")
    .replaceAll("isation", "ization")
    .replaceAll("iser", "izer")
    .replaceAll("ise ", "ize ")
    .replaceAll("grey", "gray");
}
export function namedTool(name: string) {
  const term = searchTerm(name);
  return (
    catalog.find((t) => searchTerm(t.label) === term) ??
    catalog.find((t) =>
      searchAliases[t.id]?.some((alias) => searchTerm(alias) === term),
    )
  );
}
export type DirectoryTool = ReturnType<typeof spec> & { preset?: () => Step[] };
export function searchTools(ids: string[], query: string): DirectoryTool[] {
  const needle = searchTerm(query);
  if (/^(video|mp4) to (animated )?gif$/.test(needle)) {
    return ids.includes("vFrames")
      ? [
          {
            ...spec("vFrames"),
            label: "Video to GIF",
            description: "Extract frames and turn them into a GIF.",
            preset: videoToGif,
          },
        ]
      : [];
  }
  return ids
    .map(spec)
    .filter(
      (tool) =>
        !needle ||
        searchTerm(tool.label).includes(needle) ||
        searchAliases[tool.id]?.some((name) =>
          searchTerm(name).includes(needle),
        ),
    );
}
