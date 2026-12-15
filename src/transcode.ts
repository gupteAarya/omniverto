import { FFmpeg } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { check, num } from "./image";
import type { Params } from "./tools";
type Info = { duration: number; w: number; h: number; a: boolean };
const mime: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  gif: "image/gif",
  png: "image/png",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
};
export async function transcode(
  files: File[],
  id: string,
  p: Params,
  report: (index: number, file: File) => void,
) {
  const ff = new FFmpeg(),
    outputs: File[] = [];
  const exec = async (args: string[]) =>
    check(
      (await ff.exec(["-y", "-loglevel", "error", ...args], 120000)) === 0,
      "Could not process this media. Check the codec, dimensions and clip length.",
    );
  const take = async (path: string, name: string) => {
    const data = (await ff.readFile(path)) as Uint8Array;
    await ff.deleteFile(path);
    return new File([new Uint8Array(data)], name, {
      type: mime[path.split(".").pop()!],
    });
  };
  const probe = async (path: string): Promise<Info> => {
    await ff.ffprobe([
      "-v",
      "error",
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      "-o",
      "probe.json",
      path,
    ]);
    const data = JSON.parse(
      (await ff.readFile("probe.json", "utf8")) as string,
    );
    await ff.deleteFile("probe.json");
    const v = data.streams?.find((s: any) => s.codec_type === "video"),
      a = data.streams?.some((s: any) => s.codec_type === "audio") || false;
    const duration = Number(data.format?.duration || v?.duration);
    check(
      duration > 0 && duration <= 600 && (!v || v.width * v.height <= 8400000),
      "Use media up to 10 minutes and 8 MP per frame.",
    );
    return { duration, w: v?.width || 0, h: v?.height || 0, a };
  };
  try {
    await ff.load({
      coreURL: new URL(coreURL, location.href).href,
      wasmURL: new URL(wasmURL, location.href).href,
    });
    const merging = id === "aMerge" || id === "vMerge";
    if (merging)
      check(files.length >= 2 && files.length <= 20, "Choose 2–20 clips.");
    const segments: string[] = [];
    for (const [i, f] of files.entries()) {
      report(i, f);
      const input = "in" + i;
      await ff.writeFile(input, new Uint8Array(await f.arrayBuffer()));
      const { w, h, a, duration } = await probe(input),
        name = f.name.replace(/\.[^.]+$/, "");
      const aud = id.startsWith("a") || id === "vAudio",
        gif = id.startsWith("g");
      check(
        aud ? a : w > 0,
        aud ? "No audio track found." : "No video frames found.",
      );
      if (gif)
        check(
          String.fromCharCode(
            ...new Uint8Array(await f.slice(0, 3).arrayBuffer()),
          ) === "GIF",
          "Choose an animated GIF.",
        );
      let format = aud
        ? p.format || "mp3"
        : gif && id !== "gVideo"
          ? "gif"
          : p.format || "mp4";
      let vf = "",
        af = "",
        max = 0;
      const before: string[] = [],
        after: string[] = [];
      if (["trim", "aTrim"].includes(id)) {
        const s = Number(p.start),
          e = Number(p.end);
        check(
          Number.isFinite(s) && s >= 0 && e > s && e <= duration + 0.05,
          "Choose a range within the file.",
        );
        before.push("-ss", String(s));
        after.push("-t", String(e - s));
      }
      if (id.endsWith("Crop")) {
        const x = num(p.x),
          y = num(p.y),
          cw = num(p.width, 1),
          ch = num(p.height, 1);
        check(
          x + cw <= w && y + ch <= h,
          "Crop exceeds " + w + " × " + h + ".",
        );
        vf = "crop=" + [cw, ch, x, y].join(":");
      }
      if (id.endsWith("Resize")) vf = "scale=" + num(p.width, 2, 4096) + ":-2";
      if (id === "vRotate")
        vf =
          p.degrees === "180"
            ? "hflip,vflip"
            : "transpose=" + (p.degrees === "90" ? 1 : 2);
      if (id.endsWith("Speed")) {
        if (!aud) vf = "setpts=PTS/" + p.rate;
        af = "atempo=" + p.rate;
      }
      if (id === "aVolume") af = "volume=" + num(p.volume, 0, 400) / 100;
      if (id.endsWith("Frames")) {
        const step = id === "vFrames" ? num(p.fps, 1, 30) : 0;
        const pattern = "frame%04d.png";
        await exec([
          "-i",
          input,
          ...(step ? ["-vf", "fps=" + step] : ["-vsync", "0"]),
          "-frames:v",
          "121",
          pattern,
        ]);
        const frames = (await ff.listDir("/"))
          .map((e) => e.name)
          .filter((n) => /^frame\d+\.png$/.test(n))
          .sort();
        check(
          frames.length && frames.length <= 120,
          "Too many frames or empty output. Trim the clip or reduce frame rate.",
        );
        for (const frame of frames)
          outputs.push(await take(frame, name + "-" + frame));
        await ff.deleteFile(input);
        continue;
      }
      if (id.endsWith("Compress")) max = num(p.maxKB, 1, 100000) * 1000;
      if (id === "vMerge") {
        vf =
          "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25";
      }
      if (id === "aMerge") format = "wav";
      const target = merging ? "part" + i + "." + format : "output." + format;
      let success = false;
      for (let attempt = 0; attempt < (max ? 4 : 1); attempt++) {
        let extra: string[] = [];
        const bitrate = max
          ? Math.floor((((max * 8) / duration) * 0.88 * 0.72 ** attempt) / 1000)
          : 0;
        if (max && aud) {
          check(bitrate >= 8, "Requested audio size is too small.");
          extra.push("-b:a", Math.min(320, bitrate) + "k");
        }
        if (max && id === "vCompress") {
          const budget = bitrate - (a ? 32 : 0);
          check(budget >= 12, "Requested video size is too small.");
          extra.push(
            "-b:v",
            budget + "k",
            "-maxrate",
            budget + "k",
            "-bufsize",
            budget * 2 + "k",
            "-b:a",
            "32k",
          );
        }
        if (id === "gCompress")
          vf =
            "fps=" +
            [12, 8, 5, 3][attempt] +
            ",scale=" +
            Math.max(2, Math.round(w * 0.8 ** (attempt + 1))) +
            ":-1";
        const args = [...before, "-i", input];
        if (id === "vMerge" && !a)
          args.push("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo");
        if (aud) args.push("-vn", "-map", "0:a:0");
        else args.push("-map", "0:v:0");
        if (!aud && (gif || id === "vMute")) args.push("-an");
        else if (!aud)
          args.push("-map", id === "vMerge" && !a ? "1:a:0" : "0:a:0?");
        if (format === "mp4")
          vf = [vf, "pad=ceil(iw/2)*2:ceil(ih/2)*2"].filter(Boolean).join(",");
        if (vf) args.push("-vf", vf);
        if (af && (a || aud)) args.push("-af", af);
        if (format === "mp4")
          args.push(
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            ...(!max
              ? [
                  "-crf",
                  p.quality === "High"
                    ? "18"
                    : p.quality === "Small"
                      ? "32"
                      : "24",
                ]
              : []),
            "-c:a",
            "aac",
          );
        if (format === "webm")
          args.push(
            "-c:v",
            "libvpx",
            "-deadline",
            "realtime",
            "-b:v",
            p.quality === "High"
              ? "2M"
              : p.quality === "Small"
                ? "400k"
                : "900k",
            "-c:a",
            "libopus",
          );
        if (format === "gif") args.push("-loop", "0");
        if (merging)
          args.push("-ar", "44100", "-ac", "2", "-t", String(duration));
        await exec([...args, ...after, ...extra, target]);
        if (merging) {
          segments.push(target);
          success = true;
          break;
        }
        const out = await take(target, name + "." + format);
        if (!max || out.size <= max) {
          outputs.push(out);
          success = true;
          break;
        }
      }
      check(
        success,
        "Could not meet the requested size. Increase the KB limit.",
      );
      await ff.deleteFile(input);
    }
    if (merging) {
      await ff.writeFile(
        "list.txt",
        segments.map((n) => "file '" + n + "'").join("\n"),
      );
      const type = id === "aMerge" ? "wav" : "mp4";
      await exec([
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        "list.txt",
        "-c",
        "copy",
        "merged." + type,
      ]);
      outputs.push(await take("merged." + type, "merged." + type));
    }
    return outputs;
  } finally {
    ff.terminate();
  }
}
