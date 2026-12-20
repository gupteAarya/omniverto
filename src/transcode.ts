import { FFmpeg } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { check, num } from "./image";
import type { Params } from "./tools";
import { json, colour } from "./export-helpers";
import { canvas, encode } from "./image";
import { fileKind } from "./workflow";
function value(s: string, min: number, max: number) {
  const n = Number(s);
  check(
    Number.isFinite(n) && n >= min && n <= max,
    "Choose a value between " + min + " and " + max + ".",
  );
  return n;
}
type Info = {
  duration: number;
  w: number;
  h: number;
  a: boolean;
  data: Record<string, unknown>;
};
const mime: Record<string, string> = {
  srt: "application/x-subrip",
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
    if (id !== "vInfo")
      check(
        duration > 0 &&
          duration <= 600 &&
          (!v || v.width * v.height <= 8400000),
        "Use media up to 10 minutes and 8 MP per frame.",
      );
    return { data, duration, w: v?.width || 0, h: v?.height || 0, a };
  };
  try {
    await ff.load({
      coreURL: new URL(coreURL, globalThis.document?.baseURI ?? location.href)
        .href,
      wasmURL: new URL(wasmURL, globalThis.document?.baseURI ?? location.href)
        .href,
    });
    const pair = ["vSub", "vMix", "vReplace"].includes(id);
    if (pair) {
      const video = files.find((f) => fileKind(f) === "video"),
        second = files.find(
          (f) => fileKind(f) === (id === "vSub" ? "srt" : "audio"),
        );
      check(
        files.length === 2 && video && second,
        id === "vSub"
          ? "Choose one video and one .srt file."
          : "Choose one video and one audio file.",
      );
      await ff.writeFile(
        id === "vSub" ? "track.srt" : "track",
        new Uint8Array(await second.arrayBuffer()),
      );
      files = [video];
    }
    const merging = id === "aMerge" || id === "vMerge";
    if (merging)
      check(files.length >= 2 && files.length <= 20, "Choose 2–20 clips.");
    const segments: string[] = [];
    for (const [i, f] of files.entries()) {
      report(i, f);
      const input = "in" + i;
      await ff.writeFile(input, new Uint8Array(await f.arrayBuffer()));
      const { w, h, a, duration, data } = await probe(input),
        name = f.name.replace(/\.[^.]+$/, "");
      if (id === "videoThumb" || id === "videoSheet") {
        const args: string[] = [];
        if (id === "videoThumb")
          args.push("-ss", String(value(p.time, 0, duration)), "-i", input);
        else {
          const x = num(p.cols, 1, 10),
            y = num(p.rows, 1, 10);
          args.push(
            "-i",
            input,
            "-vf",
            "fps=" +
              (x * y) / duration +
              ",scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2,tile=" +
              x +
              "x" +
              y,
          );
        }
        await exec([...args, "-frames:v", "1", "frame.png"]);
        check(
          (await ff.listDir("/")).some((entry) => entry.name === "frame.png"),
          "No frame at this time. Select an earlier frame.",
        );
        outputs.push(await take("frame.png", name + "-" + id + ".png"));
        await ff.deleteFile(input);
        continue;
      }
      if (id === "vInfo") {
        outputs.push(json(data, name + "-metadata"));
        await ff.deleteFile(input);
        continue;
      }
      if (id === "vSub" || id === "vExtractSub" || id === "aWave") {
        const ext = id === "vSub" ? "mp4" : id === "aWave" ? "png" : "srt";
        if (id === "vExtractSub")
          check(
            (data.streams as { codec_type: string }[]).some(
              (s) => s.codec_type === "subtitle",
            ),
            "This video has no embedded subtitle track.",
          );
        const args =
          id === "vSub"
            ? [
                "-i",
                "track.srt",
                "-map",
                "0:v:0",
                "-map",
                "0:a?",
                "-map",
                "1:s:0",
                "-c:v",
                "libx264",
                "-preset",
                "ultrafast",
                "-c:a",
                "aac",
                "-c:s",
                "mov_text",
                "-disposition:s:0",
                "default",
              ]
            : id === "aWave"
              ? [
                  "-filter_complex",
                  "[0:a:0]showwavespic=s=1600x400:colors=0x128eac",
                  "-frames:v",
                  "1",
                ]
              : ["-map", "0:s:0", "-c:s", "srt"];
        await exec(["-i", input, ...args, "out." + ext]);
        outputs.push(await take("out." + ext, name + "." + ext));
        await ff.deleteFile(input);
        continue;
      }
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
      if (id === "vReverse") {
        // The reverse filter buffers every decoded frame. Seek from the back
        // in bounded slices, then reverse the soundtrack once to avoid seams.
        const stream = (
          data.streams as {
            codec_type: string;
            avg_frame_rate?: string;
            duration?: string;
          }[]
        ).find((s) => s.codec_type === "video")!;
        const [n, d] = (stream.avg_frame_rate ?? "0/0").split("/").map(Number);
        const seconds = Number(stream.duration) || duration;
        const count = Math.ceil((seconds * w * h * (n / d || 30)) / 48000000);
        check(
          count > 0 && count <= 120,
          "Trim or resize this video before reversing. Try up to 90 seconds at 1080p and 30 fps.",
        );
        if (count === 1) {
          vf = "reverse";
          if (a) af = "areverse";
        } else {
          const slices: string[] = [];
          for (let j = count - 1; j >= 0; j--) {
            const path = "slice" + j + ".mp4";
            await exec([
              "-ss",
              String((j * seconds) / count),
              "-t",
              String(seconds / count),
              "-i",
              input,
              "-map",
              "0:v:0",
              "-vf",
              "reverse,pad=ceil(iw/2)*2:ceil(ih/2)*2",
              "-c:v",
              "libx264",
              "-preset",
              "ultrafast",
              "-pix_fmt",
              "yuv420p",
              path,
            ]);
            slices.push(path);
          }
          await ff.writeFile(
            "slices.txt",
            slices.map((path) => "file '" + path + "'").join("\n"),
          );
          await exec([
            "-f",
            "concat",
            "-i",
            "slices.txt",
            ...(a
              ? [
                  "-i",
                  input,
                  "-map",
                  "0:v:0",
                  "-map",
                  "1:a:0",
                  "-af",
                  "areverse",
                  "-c:a",
                  "aac",
                ]
              : []),
            "-c:v",
            "copy",
            "reverse.mp4",
          ]);
          outputs.push(await take("reverse.mp4", name + ".mp4"));
          for (const path of [...slices, "slices.txt", input])
            await ff.deleteFile(path);
          continue;
        }
      }
      if (id === "vertical") {
        const [x, y] = p.size.split("×");
        vf =
          "scale=" +
          x +
          ":" +
          y +
          ":force_original_aspect_ratio=" +
          (p.fit === "Cover" ? "increase,crop=" : "decrease,pad=") +
          x +
          ":" +
          y +
          (p.fit === "Cover" ? "" : ":(ow-iw)/2:(oh-ih)/2") +
          ",setsar=1";
      }
      if (id === "vLoop") {
        const times = num(p.times, 2, 30);
        check(times * duration <= 600, "Limit the loop to 10 minutes.");
        before.push("-stream_loop", String(times - 1));
      }
      if (id === "vSteady") vf = "deshake";
      if (id === "vBorder") {
        const n = num(p.border, 1, 1024);
        check((w + n * 2) * (h + n * 2) <= 8400000, "Reduce the border size.");
        vf =
          "pad=iw+" +
          n * 2 +
          ":ih+" +
          n * 2 +
          ":" +
          n +
          ":" +
          n +
          ":0x" +
          colour(p.colour).slice(1);
      }
      if (id === "vMark") {
        const c = canvas(w, h);
        (await import("./animation")).caption(c, p);
        await ff.writeFile(
          "label.png",
          new Uint8Array(await (await encode(c)).arrayBuffer()),
        );
      }
      if (id === "aFade") {
        const start = value(p.fadeIn, 0, duration),
          end = value(p.fadeOut, 0, duration);
        check(start + end > 0, "Choose at least one fade.");
        af = [
          start ? "afade=t=in:st=0:d=" + start : "",
          end ? "afade=t=out:st=" + (duration - end) + ":d=" + end : "",
        ]
          .filter(Boolean)
          .join(",");
      }
      if (id === "aReverse") af = "areverse";
      if (id === "aNormal")
        af =
          "loudnorm=I=" +
          value(p.lufs, -60, -5) +
          ":TP=-1.5:LRA=11,aresample=44100";
      if (id === "aMono") after.push("-ac", "1");
      if (id === "aPitch") {
        const factor = 2 ** (value(p.pitch, -12, 12) / 12);
        af =
          "aresample=44100,asetrate=" +
          Math.round(44100 * factor) +
          ",aresample=44100,atempo=" +
          1 / factor;
      }
      if (id === "aEq")
        af = [
          ["bass", 120],
          ["mid", 1000],
          ["treble", 8000],
        ]
          .map(
            ([key, hz]) =>
              "equalizer=f=" + hz + ":t=q:w=1:g=" + value(p[key], -20, 20),
          )
          .join(",");
      if (id === "aTags")
        after.push(
          "-map_metadata",
          "-1",
          "-metadata",
          "title=" + p.title,
          "-metadata",
          "artist=" + p.artist,
          "-metadata",
          "album=" + p.album,
        );
      if (id === "aSilence") {
        const threshold = value(p.db, -100, -1) + "dB";
        af =
          "silenceremove=start_periods=1:start_threshold=" +
          threshold +
          ":stop_periods=-1:stop_duration=" +
          value(p.seconds, 0.01, 60) +
          ":stop_threshold=" +
          threshold;
      }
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
        if (pair) {
          args.push("-i", "track", "-map", "0:v:0");
          const gain = id === "vMix" ? num(p.volume, 0, 400) / 100 : 1;
          const mix =
            id === "vMix" && a
              ? "[new];[0:a:0][new]amix=inputs=2:duration=longest:normalize=0"
              : "";
          args.push(
            "-filter_complex",
            "[1:a:0]volume=" + gain + ",apad" + mix + "[sound]",
            "-map",
            "[sound]",
            "-t",
            String(duration),
          );
        } else if (id === "vMark") {
          args.push(
            "-i",
            "label.png",
            "-filter_complex",
            "[0:v][1:v]overlay=0:0,pad=ceil(iw/2)*2:ceil(ih/2)*2[marked]",
            "-map",
            "[marked]",
            "-map",
            "0:a:0?",
          );
        } else if (aud) args.push("-vn", "-map", "0:a:0");
        else args.push("-map", "0:v:0");
        if (!aud && (gif || id === "vMute")) args.push("-an");
        else if (!aud && !pair && id !== "vMark")
          args.push("-map", id === "vMerge" && !a ? "1:a:0" : "0:a:0?");
        if (format === "mp4")
          vf = [vf, "pad=ceil(iw/2)*2:ceil(ih/2)*2"].filter(Boolean).join(",");
        if (vf && id !== "vMark") args.push("-vf", vf);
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
