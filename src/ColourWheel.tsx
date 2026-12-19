import { useState, type PointerEvent } from "react";
import "./colour-wheel.css";

function hsv(value: string) {
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(value.slice(i, i + 2), 16) / 255,
  );
  const v = Math.max(r, g, b),
    d = v - Math.min(r, g, b);
  const h = !d
    ? 0
    : v === r
      ? (g - b) / d
      : v === g
        ? 2 + (b - r) / d
        : 4 + (r - g) / d;
  return { h: (h * 60 + 360) % 360, s: v ? d / v : 0, v };
}
function hex(h: number, s: number, v: number) {
  return (
    "#" +
    [5, 3, 1]
      .map((n) => {
        const k = (n + h / 60) % 6;
        return Math.round(
          255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))),
        )
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}
export function ColourWheel({
  value,
  change,
  label = "Colour",
}: {
  value: string;
  change: (hex: string) => void;
  label?: string;
}) {
  const { h, s, v } = hsv(/^#[\da-f]{6}$/i.test(value) ? value : "#ffffff");
  function move(e: PointerEvent<HTMLDivElement>) {
    const { left, top, width, height } =
      e.currentTarget.getBoundingClientRect();
    const x = (2 * (e.clientX - left)) / width - 1,
      y = (2 * (e.clientY - top)) / height - 1;
    change(
      hex(
        ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
        Math.min(1, Math.hypot(x, y)),
        v || 1,
      ),
    );
  }
  const angle = (h * Math.PI) / 180;
  return (
    <div className="wheel-editor">
      <div
        className="colour-wheel"
        role="slider"
        tabIndex={0}
        aria-label={label + " wheel"}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(h)}
        aria-valuetext={value + " · " + Math.round(s * 100) + "% saturation"}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
        }}
        onKeyDown={(e) => {
          if (
            !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
          )
            return;
          e.preventDefault();
          const turn =
            e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          change(
            hex(
              (h + turn * (e.shiftKey ? 15 : 3) + 360) % 360,
              turn
                ? s || 1
                : Math.min(
                    1,
                    Math.max(0, s + (e.key === "ArrowUp" ? 0.05 : -0.05)),
                  ),
              v || 1,
            ),
          );
        }}
      >
        <span style={{ opacity: 1 - v }} />
        <i
          style={{
            background: value,
            left: 50 + 50 * s * Math.sin(angle) + "%",
            top: 50 - 50 * s * Math.cos(angle) + "%",
          }}
        />
      </div>
      <label>
        Brightness
        <input
          type="range"
          min="0"
          max="255"
          aria-label={label + " brightness"}
          value={Math.round(v * 255)}
          onChange={(e) => change(hex(h, s, +e.target.value / 255))}
        />
      </label>
    </div>
  );
}
export function SampleColour({ value }: { value: string }) {
  const [hex, set] = useState(value);
  const [message, notify] = useState("");
  return (
    <div>
      <ColourWheel
        value={hex}
        change={(v) => {
          set(v);
          notify("");
        }}
      />
      <button
        type="button"
        className="pill"
        onClick={() =>
          navigator.clipboard.writeText(hex).then(
            () => notify("Copied"),
            () => notify("Copy manually"),
          )
        }
      >
        {message || "Copy"} {hex}
      </button>
    </div>
  );
}
