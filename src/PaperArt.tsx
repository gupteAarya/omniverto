import { memo, type CSSProperties } from "react";
import { groups } from "./directory";
import type { catalog } from "./tools";

const motions: Record<string, string> = {
  convert: "exchange",
  compress: "fold",
  resize: "grow",
  crop: "frame",
  rotate: "turn",
  flip: "mirror",
  remove: "cutout",
  watermark: "stamp",
  text: "read",
  combine: "join",
  upscale: "grow",
  obscure: "blur",
  editor: "color",
  strip: "lift",
  merge: "join",
  split: "split",
  pdfCompress: "fold",
  pdf: "stack",
  render: "spread",
  sign: "write",
  pdfEdit: "write",
  organise: "exchange",
  protect: "lock",
  unlock: "lift",
  pdfRotate: "turn",
  pdfMark: "stamp",
  vConvert: "exchange",
  vCompress: "fold",
  trim: "snip",
  vCrop: "frame",
  vResize: "grow",
  vMerge: "join",
  vRotate: "turn",
  vAudio: "pulse",
  vFrames: "spread",
  vSpeed: "fast",
  vMute: "mute",
  aConvert: "exchange",
  aCompress: "fold",
  aTrim: "snip",
  aMerge: "join",
  aVolume: "pulse",
  aSpeed: "fast",
  gif: "stack",
  gCompress: "fold",
  gResize: "grow",
  gCrop: "frame",
  gVideo: "fast",
  gFrames: "spread",
  wordPDF: "exchange",
  pdfWord: "lift",
  excelPDF: "stack",
  pdfExcel: "spread",
  slidesPDF: "stack",
  scan: "read",
  zip: "fold",
  unzip: "split",
  archive: "exchange",
  rename: "write",
  qr: "stamp",
  qrRead: "read",
  inspect: "grow",
};
const families = Object.entries(groups);
const hues = [211, 355, 267, 184, 322, 222, 35];
function Landscape() {
  return (
    <svg viewBox="0 0 100 78" preserveAspectRatio="none">
      <circle cx="72" cy="19" r="10" fill="#fff9e9" />
      <path
        fill="hsl(var(--ink) 63% 78%)"
        d="M0 45 19 32 42 44 64 29 100 46V78H0Z"
      />
      <path
        fill="hsl(var(--ink) 61% 62%)"
        d="M0 53 23 39 49 54 74 36 100 50V78H0Z"
      />
      <path
        fill="hsl(var(--ink) 57% 49%)"
        d="M0 48 17 56 37 46 58 60 86 44 100 52V78H0Z"
      />
      <path
        fill="hsl(var(--ink) 65% 32%)"
        d="M0 69 27 56 54 68 78 53 100 64V78H0Z"
      />
    </svg>
  );
}
export const PaperArt = memo(function PaperArt({
  tool,
}: {
  tool: (typeof catalog)[number];
}) {
  const { id, Icon } = tool;
  const family = families.findIndex(([, ids]) => ids.includes(id));
  const photo = family === 0 && id !== "text";
  const custom = [
    "convert",
    "compress",
    "resize",
    "flip",
    "combine",
    "remove",
  ].includes(id);
  const hue =
    (
      {
        resize: 266,
        crop: 154,
        convert: 275,
        combine: 22,
        obscure: 258,
      } as Record<string, number>
    )[id] ?? hues[family];
  const label = ["OCR", "PDF", "MP4", "AUDIO", "GIF", "DOC", "ZIP"][family];
  return (
    <div
      aria-hidden="true"
      className={"art family-" + family}
      data-motion={motions[id]}
      style={{ "--ink": hue } as CSSProperties}
    >
      <div className="object">
        <div className="sheet back">{photo && <Landscape />}</div>
        <div className="sheet front">
          {photo ? (
            <Landscape />
          ) : (
            <>
              <b>
                {family === 6 && !["zip", "unzip", "archive"].includes(id)
                  ? "FILE"
                  : label}
              </b>
              <i />
            </>
          )}
        </div>
        {id === "remove" && (
          <div className="flower">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} style={{ rotate: i * 60 + "deg" }} />
            ))}
          </div>
        )}
        {!custom && (
          <div className="operation">
            <Icon strokeWidth={2.2} />
          </div>
        )}
      </div>
    </div>
  );
});
