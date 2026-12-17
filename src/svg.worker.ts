import { optimize } from "svgo/browser";

// Keep SVG tree and selector parsing off the UI thread.
self.onmessage = ({ data: { text, precision } }) => {
  try {
    const result = optimize(text, {
      multipass: true,
      floatPrecision: precision,
      plugins: ["preset-default", "removeScripts"],
    });
    self.postMessage({ svg: result.data });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
