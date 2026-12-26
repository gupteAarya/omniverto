import {
  FolderTree,
  FolderSearch,
  ScanText,
  ChartPie,
  AudioLines,
  PanelsTopLeft,
  MonitorSmartphone,
  Grid2X2,
  Split,
} from "lucide-react";
import type { Specialty } from "../suite-catalog";
import { screenshot } from "../screenshots/model";
const files = "Files and utilities";
function tool(
  id: string,
  label: string,
  Icon: Specialty["Icon"],
  hint: string,
  group: string,
  suite: string,
  inputs: string,
  output: string,
  art: string,
  fields: Specialty["fields"] = [],
): Specialty {
  return {
    id,
    label,
    Icon,
    hint,
    group,
    suite,
    inputs: inputs.split(" "),
    output,
    art,
    fields,
  };
}
export const extras = [
  tool(
    "zipExplorer",
    "ZIP explorer",
    FolderSearch,
    "Browse a ZIP and extract just the files you choose.",
    files,
    "developer",
    "zip",
    "unknown",
    "folder",
    [["values", "Selected entries", "all"]],
  ),
  tool(
    "folderTree",
    "Folder tree generator",
    FolderTree,
    "Turn a folder into an indented text directory.",
    files,
    "developer",
    "any",
    "text",
    "terminal",
    [["style", "Branches", "Lines", ["Lines", "Indent"]]],
  ),
  tool(
    "fileSizes",
    "File size analyser",
    ChartPie,
    "Rank files by size and save a CSV breakdown.",
    files,
    "business",
    "any",
    "csv",
    "table",
  ),
  tool(
    "pdfKeyword",
    "Extract PDF pages by keyword",
    ScanText,
    "Keep pages containing a word or phrase in the PDF text layer.",
    "PDFs",
    "student",
    "pdf",
    "pdf",
    "pdf",
    [
      ["keyword", "Find text", ""],
      ["match", "Match", "Ignore case", ["Ignore case", "Case sensitive"]],
    ],
  ),
  tool(
    "silence",
    "Audio silence detector",
    AudioLines,
    "Review quiet intervals, then save a report or cut the selected pauses.",
    "Audio",
    "creator",
    "audio",
    "csv",
    "wave",
    [
      ["db", "Below (dBFS)", "-40"],
      ["seconds", "Minimum pause (seconds)", "0.5"],
      ["mode", "Output", "Report", ["Report", "Trim to WAV"]],
      ["values", "Pauses to remove", "all"],
    ],
  ),
  tool(
    "beautify",
    "Screenshot beautifier",
    PanelsTopLeft,
    "Trim uniform margins and add a clean background with a soft shadow.",
    "Images",
    "creator",
    "image svg",
    "image",
    "snapshot",
    [
      ["tolerance", "Edge tolerance", "16"],
      ["padding", "Padding (px)", "48"],
      ["paper", "Background", "Sky", ["Sky", "Lilac", "Peach", "White", "Ink"]],
    ],
  ),
  ...(["mosaic", "mockup"] as const).map((id) => ({
    ...screenshot,
    id,
    label: id === "mosaic" ? "Image mosaic censor" : "Image mockup generator",
    Icon: id === "mosaic" ? Grid2X2 : MonitorSmartphone,
    group: "Images",
    inputs: ["image", "svg"],
    hint:
      id === "mosaic"
        ? "Drag a pixelation box over each area. Use solid redaction for private details."
        : "Place an image in a phone, laptop, desktop, browser or print frame.",
    fields: screenshot.fields.map(
      ([key, label, v, options]) =>
        [
          key,
          label,
          key === "layout" ? (id === "mockup" ? "Laptop" : "Raw") : v,
          options,
        ] as Specialty["fields"][number],
    ),
  })),
  tool(
    "versions",
    "Multiple outputs",
    Split,
    "Make independent versions from the same files. Review each version before running.",
    files,
    "creator",
    "any",
    "unknown",
    "application-card",
    [["values", "Versions", "[]"]],
  ),
];
export const extraIds = new Set(extras.map((t) => t.id));
export const shotEditors = new Set(["screenshot", "mockup", "mosaic"]);
