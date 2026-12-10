import { check } from "./image";
export async function tar(files: File[], name: string) {
  const out: BlobPart[] = [];
  for (const f of files) {
    const b = new Uint8Array(512),
      enc = new TextEncoder();
    const put = (i: number, s: string) => b.set(enc.encode(s), i);
    check(
      enc.encode(f.name).length <= 99,
      "TAR filenames must fit in 99 bytes.",
    );
    put(0, f.name);
    put(100, "0000644");
    put(108, "0000000");
    put(116, "0000000");
    put(124, f.size.toString(8).padStart(11, "0"));
    put(136, "00000000000");
    put(148, "        ");
    put(156, "0");
    put(257, "ustar");
    put(263, "00");
    put(
      148,
      b
        .reduce((a, v) => a + v, 0)
        .toString(8)
        .padStart(6, "0") + "\0 ",
    );
    out.push(b, f, new Uint8Array((512 - (f.size % 512)) % 512));
  }
  out.push(new Uint8Array(1024));
  return new File(out, name + ".tar", { type: "application/x-tar" });
}
export async function untar(f: File) {
  const b = new Uint8Array(await f.arrayBuffer()),
    dec = new TextDecoder(),
    files = [];
  for (let i = 0; i + 512 <= b.length;) {
    const head = b.subarray(i, i + 512),
      str = (i: number, n: number) =>
        dec.decode(head.subarray(i, i + n)).split("\0")[0];
    if (head.every((x) => x === 0)) break;
    check(str(257, 5) === "ustar", "Choose ZIP or uncompressed USTAR.");
    const sum = head.reduce((a, v, j) => a + (j >= 148 && j < 156 ? 32 : v), 0);
    check(sum === parseInt(str(148, 8), 8), "Invalid TAR checksum.");
    const n = parseInt(str(124, 12), 8),
      name = str(0, 100);
    check(
      Number.isFinite(n) &&
        n >= 0 &&
        i + 512 + n <= b.length &&
        files.length < 200,
      "Invalid TAR size or entry limit.",
    );
    if ([0, 48].includes(head[156]))
      files.push(
        new File(
          [b.slice(i + 512, i + 512 + n)],
          name.split("/").pop() || "file",
        ),
      );
    else
      check(head[156] === 53, "Only regular files and folders are supported.");
    i += 512 + Math.ceil(n / 512) * 512;
  }
  check(files.length, "No files found in archive.");
  return files;
}
