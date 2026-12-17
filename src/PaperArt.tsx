import { memo, type CSSProperties } from "react";
import { specialty } from "./suite-catalog";
import { extraById } from "./expansion";
import { scenes } from "./paper-scenes";
import parts from "./paper-parts.svg";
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
};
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
  const extra = extraById.get(id) ?? specialty.get(id);
  if (extra)
    return (
      <div
        className="art paper-scene new-art"
        data-motion={id}
        aria-hidden="true"
      >
        <svg viewBox="-60 -48 120 96" focusable="false">
          <g transform="translate(-6 -3) rotate(-10) scale(.95)">
            <use
              href={parts + "#" + extra.art}
              style={
                {
                  "--move": "translate(-5px,-3px) rotate(-6deg)",
                } as CSSProperties
              }
            />
          </g>
          <g transform="translate(24 18)">
            <rect x="-21" y="-21" width="42" height="42" rx="12" fill="white" />
            <Icon
              x="-14"
              y="-14"
              width="28"
              height="28"
              strokeWidth="2.2"
              color={
                (
                  {
                    blue: "#276ac3",
                    purple: "#7142cf",
                    orange: "#bf6e08",
                    red: "#db304b",
                    teal: "#068993",
                    green: "#098c58",
                    pink: "#d62f7b",
                  } as Record<string, string>
                )[tool.color]
              }
            />
          </g>
        </svg>
      </div>
    );
  const scene = scenes[id];
  if (scene)
    return (
      <div className="art paper-scene" aria-hidden="true" data-motion={id}>
        <svg viewBox="-60 -48 120 96" focusable="false">
          {scene.map(({ shape, placement, motion }, i) => (
            <g key={i} transform={placement}>
              <use
                href={parts + "#" + shape}
                style={
                  motion ? ({ "--move": motion } as CSSProperties) : undefined
                }
              />
            </g>
          ))}
        </svg>
      </div>
    );
  const photo = id !== "text";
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
    )[id] ?? 211;

  return (
    <div
      aria-hidden="true"
      className="art family-0"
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
              <b>OCR</b>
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
