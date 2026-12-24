export function formatJSON(input: string, spaces: number) {
  return JSON.stringify(JSON.parse(input), null, spaces);
}

export function convertURL(input: string, mode: string) {
  return mode === "Decode"
    ? decodeURIComponent(input)
    : encodeURIComponent(input);
}

export function convertTimestamp(input: string, unit: string) {
  const value = input.trim();
  const factor = unit === "Milliseconds" ? 1 : 1000;
  const numeric = /^-?\d+(\.\d+)?$/.test(value);
  const date = new Date(numeric ? Number(value) * factor : Date.parse(value));
  if (!Number.isFinite(+date))
    throw Error(
      numeric
        ? "Timestamp is out of range."
        : "Use a Unix timestamp or ISO date.",
    );
  return { date, text: numeric ? date.toISOString() : String(+date / factor) };
}
