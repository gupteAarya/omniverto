import { FFmpeg } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { check, read, encode, num } from "./image";
import type { Params } from "./tools";
export async function media(files: File[], gif: boolean, p: Params) {
  const ff = new FFmpeg();
  try {
    await ff.load({
      coreURL: new URL(coreURL, globalThis.document?.baseURI ?? location.href)
        .href,
      wasmURL: new URL(wasmURL, globalThis.document?.baseURI ?? location.href)
        .href,
    });
    let args: string[];
    if (gif) {
      check(files.length >= 2 && files.length <= 40, "Choose 2–40 images.");
      for (const [i, f] of files.entries()) {
        const c = await read(f);
        check(
          c.canvas.width * c.canvas.height <= 4000000,
          "Use images under 4 MP for GIFs.",
        );
        await ff.writeFile(
          i + ".png",
          new Uint8Array(await (await encode(c)).arrayBuffer()),
        );
      }
      const width = num(p.width, 16, 1024);
      args = [
        "-framerate",
        String(num(p.fps, 1, 30)),
        "-i",
        "%d.png",
        "-vf",
        "scale=" +
          width +
          ":" +
          width +
          ":force_original_aspect_ratio=decrease,pad=" +
          width +
          ":" +
          width +
          ":(ow-iw)/2:(oh-ih)/2:color=white",
        "-loop",
        "0",
        "out.gif",
      ];
    } else {
      check(files.length === 1, "Select one silent video.");
      const a = Number(p.start),
        b = Number(p.end);
      check(
        p.start && a >= 0 && b > a && b - a <= 60,
        "Select a valid range up to 60 seconds.",
      );
      await ff.writeFile("input", new Uint8Array(await files[0].arrayBuffer()));
      const errors: string[] = [];
      ff.on("log", (e) => errors.push(e.message));
      await ff.ffprobe([
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-of",
        "json",
        "-o",
        "probe.json",
        "input",
      ]);
      check(
        (await ff.listDir("/")).some((e) => e.name === "probe.json"),
        "Cannot inspect this clip. " + errors.slice(-3).join(" "),
      );
      const data = JSON.parse(
        (await ff.readFile("probe.json", "utf8")) as string,
      );
      check(
        data.streams.every((s: any) => s.codec_type !== "audio"),
        "Use a silent clip without an audio track.",
      );
      const v = data.streams.find((s: any) => s.codec_type === "video");
      check(
        v &&
          v.width * v.height <= 2200000 &&
          b <= Number(data.format.duration) + 0.02,
        "Use a clip up to 1080p and an end time within the clip.",
      );
      args = [
        "-ss",
        String(a),
        "-i",
        "input",
        "-t",
        String(b - a),
        "-an",
        "-vf",
        "pad=ceil(iw/2)*2:ceil(ih/2)*2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        "out.mp4",
      ];
    }
    check(
      (await ff.exec(args, 120000)) === 0,
      "Video processing failed. Try a smaller file.",
    );
    return new Blob(
      [
        new Uint8Array(
          (await ff.readFile(gif ? "out.gif" : "out.mp4")) as Uint8Array,
        ),
      ],
      { type: gif ? "image/gif" : "video/mp4" },
    );
  } finally {
    ff.terminate();
  }
}
