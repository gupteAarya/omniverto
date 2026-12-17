import { check } from "./image";
export const stem = (file: File) => file.name.replace(/\.[^.]+$/, "");
export function output(
  data: Blob | string | Uint8Array,
  name: string,
  type?: string,
) {
  return new File(
    [data instanceof Uint8Array ? new Uint8Array(data) : data],
    name,
    {
      type:
        type ?? (data instanceof Blob ? data.type : "application/octet-stream"),
    },
  );
}
export function json(data: unknown, name: string) {
  return output(
    JSON.stringify(
      data,
      (_, value) => (typeof value === "bigint" ? String(value) : value),
      2,
    ),
    name + ".json",
    "application/json",
  );
}
export function colour(value: string) {
  check(/^#[\da-f]{6}$/i.test(value), "Enter a hex colour like #ffe531.");
  return value;
}
export const hex = (v: ArrayLike<number>) =>
  "#" +
  Array.from(v)
    .slice(0, 3)
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
export function integer(value: number, size = 4, little = false) {
  const b = new Uint8Array(size);
  for (let i = 0; i < size; i++)
    b[little ? i : size - 1 - i] = (value >>> (8 * i)) & 255;
  return b;
}
export function join(...pieces: Uint8Array[]) {
  const b = new Uint8Array(pieces.reduce((n, a) => n + a.length, 0));
  let off = 0;
  for (const a of pieces) {
    b.set(a, off);
    off += a.length;
  }
  return b;
}
export const ascii = (s: string) => new TextEncoder().encode(s);
export function pngChunk(tag: string, data: Uint8Array) {
  const bytes = join(ascii(tag), data);
  let crc = -1;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return join(integer(data.length), bytes, integer(~crc));
}
export async function imageInfo(file: File) {
  const { default: exifr } = await import("exifr");
  return (
    (await exifr
      .parse(file, { iptc: true, xmp: true, icc: true, translateValues: true })
      .catch(() => undefined)) ?? {}
  );
}
