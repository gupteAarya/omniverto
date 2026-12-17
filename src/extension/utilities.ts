export function colour(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    delta = hi - lo,
    l = (hi + lo) / 510;
  const hue = !delta
    ? 0
    : 60 *
      (hi === r
        ? (g - b) / delta
        : hi === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta);
  const saturation = delta ? delta / 255 / (1 - Math.abs(2 * l - 1)) : 0;
  return [
    hex.toUpperCase(),
    `rgb(${r}, ${g}, ${b})`,
    `hsl(${Math.round(hue + 360) % 360}, ${Math.round(saturation * 100)}%, ${Math.round(l * 100)}%)`,
  ].join("\n");
}
export function contrast(a: string, b: string) {
  function light(hex: string) {
    return [1, 3, 5].reduce((sum, i, index) => {
      const n = parseInt(hex.slice(i, i + 2), 16) / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][index] *
          (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
  }
  const x = light(a),
    y = light(b),
    ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  return (
    ratio.toFixed(2) +
    ":1 · " +
    (ratio >= 7
      ? "AAA"
      : ratio >= 4.5
        ? "AA"
        : ratio >= 3
          ? "AA large text only"
          : "Below AA")
  );
}
export function convert(tool: string, input: string, mode: string) {
  if (tool === "count")
    return (
      input.trim().split(/\s+/u).filter(Boolean).length +
      " words · " +
      Array.from(input).length +
      " characters"
    );
  if (tool === "url")
    return mode === "Decode"
      ? decodeURIComponent(input)
      : encodeURIComponent(input);
  if (tool === "json")
    return JSON.stringify(JSON.parse(input), null, mode === "Compact" ? 0 : 2);
  if (tool === "base64") {
    if (mode === "Decode")
      return new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(atob(input), (c) => c.charCodeAt(0)),
      );
    let binary = "";
    for (const b of new TextEncoder().encode(input))
      binary += String.fromCharCode(b);
    return btoa(binary);
  }
  if (tool === "time") {
    const value = input.trim();
    const date = /^-?\d+$/.test(value)
      ? new Date(
          Number(value) * (value.replace("-", "").length <= 10 ? 1000 : 1),
        )
      : new Date(value);
    if (!Number.isFinite(date.getTime()))
      throw Error("Enter Unix seconds, milliseconds or an ISO date.");
    return (
      date.toISOString() +
      "\n" +
      date.toLocaleString() +
      "\n" +
      Math.floor(+date / 1000) +
      " seconds\n" +
      +date +
      " ms"
    );
  }
  if (tool === "format") {
    if (mode === "One line") return input.trim().replace(/\s+/g, " ");
    const lines = input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return (mode === "Unique lines" ? [...new Set(lines)] : lines).join("\n");
  }
  if (tool === "case") {
    if (mode === "UPPER") return input.toUpperCase();
    if (mode === "Title")
      return input
        .toLowerCase()
        .replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
    if (mode === "kebab-case")
      return input
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\d]+/gu, "-");
    return input.toLowerCase();
  }
  throw Error("Choose a text tool.");
}
export async function translate(
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
) {
  const API = (
    globalThis as typeof globalThis & {
      Translator?: {
        create: (options: {
          sourceLanguage: string;
          targetLanguage: string;
        }) => Promise<{
          translate: (s: string) => Promise<string>;
          destroy: () => void;
        }>;
      };
    }
  ).Translator;
  if (!API)
    throw Error(
      "On-device translation needs a desktop Chrome version with the Translator API.",
    );
  if (sourceLanguage === targetLanguage)
    throw Error("Select different languages.");
  const translator = await API.create({ sourceLanguage, targetLanguage });
  try {
    return await translator.translate(text);
  } finally {
    translator.destroy();
  }
}
export async function eye() {
  const Eye = (
    window as typeof window & {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    }
  ).EyeDropper;
  if (!Eye) throw Error("This browser does not support screen colour picking.");
  return (await new Eye().open()).sRGBHex;
}
