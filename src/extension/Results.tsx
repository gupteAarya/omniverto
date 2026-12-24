import { ColourWheel } from "../ColourWheel";
import { inject, specimen, type Tab } from "./page";
import { useState, useEffect } from "react";
import { Copy, Check, Pipette, Undo2 } from "lucide-react";
import names from "color-name";
import { colour } from "./utilities";
import type { Output } from "./actions";
import "./results.css";

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (values: number[]) =>
  "#" +
  values
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
export function colourName(hex: string) {
  const channels = rgb(hex);
  let best = Infinity,
    name = "";
  for (const [key, value] of Object.entries(names)) {
    const distance = channels.reduce(
      (sum, n, i) => sum + (value[i] - n) ** 2,
      0,
    );
    if (distance < best) {
      best = distance;
      name = key;
    }
  }
  const title = name
    .replace(
      /alice|antique|aquamarine|blanched|blue|cadet|cornflower|dark|deep|dim|dodger|floral|forest|ghost|goldenrod|green|hot|indian|lavender|lawn|lemon|light|lime|medium|midnight|mint|misty|navajo|old|olive|orange|pale|papaya|peach|powder|rebecca|rosy|royal|saddle|sandy|sea|sky|slate|spring|steel|white|yellow/g,
      " $& ",
    )
    .trim()
    .replace(/ +/g, " ")
    .replace(/\b\w/g, (s) => s.toUpperCase());
  return { title, exact: best === 0 };
}
export function CopyButton({
  value,
  label = "Copy all",
  compact = false,
}: {
  value: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, set] = useState("");
  return (
    <button
      className="copy-value"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Copy failed");
        }
        setTimeout(() => set(""), 1600);
      }}
    >
      {state === "Copied" ? <Check /> : <Copy />}
      {state || (!compact && label)}
    </button>
  );
}
function ColorEditor({ original }: { original: string }) {
  const [hex, change] = useState(original.toUpperCase());
  const [draft, edit] = useState(hex);
  const [r, g, b] = rgb(hex);
  const formats = colour(hex).split("\n");
  const name = colourName(hex);
  function update(value: string) {
    edit(value);
    if (/^#?[\da-f]{6}$/i.test(value))
      change("#" + value.replace("#", "").toUpperCase());
  }
  return (
    <div className="colour-editor">
      <div
        className="colour-hero"
        style={{
          backgroundColor: hex,
          color: 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#13141b" : "white",
        }}
      >
        <span>{name.exact ? "CSS colour" : "Nearest CSS colour"}</span>
        <strong>{name.title}</strong>
        <span>{hex}</span>
      </div>
      <ColourWheel value={hex} change={update} />
      <div className="tones" aria-label="Shades and tints">
        {[-0.78, -0.54, -0.26, 0, 0.25, 0.55, 0.8].map((n) => {
          const value = hexOf(
            rgb(original).map((v) => (n < 0 ? v * (1 + n) : v + (255 - v) * n)),
          );
          return (
            <button
              style={{ backgroundColor: value }}
              key={n}
              aria-pressed={value === hex}
              title={value}
              aria-label={"Use " + value}
              onClick={() => update(value)}
            />
          );
        })}
      </div>
      <div className="hues" aria-label="Colour palette">
        {[
          "#EF4444",
          "#FF8D26",
          "#FFE047",
          "#35B960",
          "#21B8BB",
          "#3772FF",
          "#8354DF",
          "#F060AB",
          "#171821",
          "#FFFFFF",
        ].map((v) => (
          <button
            aria-label={"Choose " + v}
            title={v}
            style={{ backgroundColor: v }}
            key={v}
            onClick={() => update(v)}
          />
        ))}
      </div>
      <div className="row">
        <label>
          HEX{" "}
          <input
            className="hex-entry"
            aria-label="HEX colour"
            spellCheck={false}
            value={draft}
            onChange={(e) => update(e.target.value)}
            onBlur={() => edit(hex)}
          />
        </label>
        <button
          aria-label="Reset colour"
          title="Reset colour"
          onClick={() => update(original)}
        >
          <Undo2 />
        </button>
        <CopyButton compact value={hex} label="Copy HEX" />
      </div>
      {["Red", "Green", "Blue"].map((channel, i) => {
        const stops = [0, 255].map((v) =>
          hexOf(rgb(hex).map((c, j) => (i === j ? v : c))),
        );
        return (
          <label className="channel" key={channel}>
            {channel}
            <input
              type="range"
              aria-label={channel}
              min="0"
              max="255"
              value={rgb(hex)[i]}
              style={{
                background: "linear-gradient(90deg," + stops.join(",") + ")",
              }}
              onChange={(e) =>
                update(
                  hexOf(
                    rgb(hex).map((v, j) => (i === j ? +e.target.value : v)),
                  ),
                )
              }
            />
            <output>{rgb(hex)[i]}</output>
          </label>
        );
      })}
      {formats.slice(1).map((v, i) => (
        <div key={i} className="row format-row">
          <code>{v}</code>
          <CopyButton compact value={v} label={i ? "Copy HSL" : "Copy RGB"} />
        </div>
      ))}
      <div className="row">
        <small>Plain text</small>
        <CopyButton value={formats.join("\n")} />
      </div>
    </div>
  );
}
export function Picker({
  pick,
  initial,
  busy,
}: {
  pick: () => void;
  initial: string;
  busy: boolean;
}) {
  return (
    <>
      <button className="secondary" disabled={busy} onClick={pick}>
        <Pipette />
        Pick from screen
      </button>
      <ColorEditor original={initial} />
    </>
  );
}
function Palette({ text }: { text: string }) {
  const [selected, set] = useState("");
  return (
    <>
      <div className="palette-board">
        {text.split("\n").map((c) => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = c;
          ctx.fillRect(0, 0, 1, 1);
          const hex = hexOf(
            Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)),
          );
          return (
            <button
              key={c}
              title={c}
              aria-label={"Edit " + c}
              onClick={() => set(hex)}
            >
              <i style={{ backgroundColor: c }} />
              {hex}
            </button>
          );
        })}
      </div>
      {selected && <ColorEditor key={selected} original={selected} />}
    </>
  );
}
export function ResultPreview({ id, out }: { id: string; out: Output }) {
  const text = out.text ?? "";
  const lines = out.date
    ? [
        out.date.toISOString(),
        out.date.toLocaleString(),
        String(+out.date / 1000),
        String(+out.date),
      ]
    : text.split("\n");
  function body() {
    if (id === "palette") return <Palette text={text} />;
    if (id === "font")
      return (
        <>
          {out.fontTab && <FontSample tab={out.fontTab} family={lines[0]} />}
          <b>{lines[0]}</b>
          <div className="type-tags">
            {lines.slice(1).map((line, i) => (
              <span key={i}>
                {i === 4 && <i style={{ backgroundColor: line }} />}
                {line}
              </span>
            ))}
          </div>
        </>
      );
    if (out.rows)
      return (
        <div className="preview-table">
          <table>
            <tbody>
              {out.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    if (id === "gradient")
      return (
        <>
          {!/(url|image-set|cross-fade)\s*\(/i.test(text) && (
            <div
              className="gradient-example"
              style={{ backgroundImage: text }}
            />
          )}
          <code>{text}</code>
        </>
      );
    if (id === "svg") return <strong>SVG artwork</strong>;
    if (id === "count")
      return (
        <div className="word-count">
          {text.split(" · ").map((s) => (
            <span key={s}>
              <strong>{s.split(" ")[0]}</strong>
              {s.split(" ")[1]}
            </span>
          ))}
        </div>
      );
    if (["seo", "image", "ruler", "links", "time"].includes(id))
      return (
        <dl>
          {lines.map((line, i) => {
            const split = line.indexOf(": ");
            const key =
              id === "links"
                ? String(i + 1)
                : id === "time"
                  ? ["UTC", "Local time", "Seconds", "Milliseconds"][i]
                  : split < 0
                    ? "Source"
                    : line.slice(0, split);
            return (
              <div key={i}>
                <dt>{key}</dt>
                <dd>
                  {split < 0 || id === "links" || id === "time"
                    ? line
                    : line.slice(split + 2)}
                </dd>
              </div>
            );
          })}
        </dl>
      );
    if (id === "json")
      return (
        <pre>
          {text
            .split(/("(?:[^"\\]|\\.)*"|\b(?:true|false|null|\d+)\b)/g)
            .map((part, i) => (
              <span key={i} className={i % 2 ? "token" : ""}>
                {part}
              </span>
            ))}
        </pre>
      );
    return <div className="reading">{text}</div>;
  }
  return (
    <section className="result-preview">
      <div className="row">
        <h2>
          {id === "font"
            ? "Typeface"
            : id === "palette"
              ? "Page colours"
              : "Result"}
        </h2>
        {out.date && <code>{text}</code>}
        <CopyButton value={text} label={out.date ? "Copy result" : undefined} />
      </div>
      {body()}
    </section>
  );
}

function FontSample({ tab, family }: { tab: Tab; family: string }) {
  const [example, edit] = useState("");
  const [samples, set] = useState<string[]>([]);
  const [error, warn] = useState(false);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        inject(tab, specimen, [family, example]).then(
          (v) => {
            if (live) {
              set(v);
              warn(false);
            }
          },
          () => {
            if (live) {
              warn(true);
              set([]);
            }
          },
        ),
      120,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [example, family, tab]);
  return (
    <>
      <label className="font-example">
        Example text
        <input
          placeholder="Type to try this font"
          maxLength={120}
          value={example}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      {error && <p>Inspect the font again on the original tab.</p>}
      <div className="type-specimen">
        {samples.map((src, i) => (
          <div key={i}>
            <small>
              {
                [
                  "Light · 300 · 20 px",
                  "Regular · 400 · 26 px",
                  "Bold · 700 · 34 px",
                ][i]
              }
            </small>
            <img src={src} alt={example || family} />
          </div>
        ))}
      </div>
    </>
  );
}
