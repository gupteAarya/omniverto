import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { activeTab } from "./page";

export async function record(
  tool: string,
  done: (file: File) => void,
  fail: (e: unknown) => void,
) {
  const gif = tool === "gif",
    mic = tool === "mic";
  let stream: MediaStream;
  if (mic) stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  else {
    if (!(await chrome.permissions.request({ permissions: ["tabCapture"] })))
      throw Error("Tab capture permission is needed for recording.");
    const tab = await activeTab();
    const id = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tab.id,
    });
    const constraints = {
      mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: id },
    } as MediaTrackConstraints;
    stream = await navigator.mediaDevices.getUserMedia(
      gif ? { video: constraints } : { audio: constraints },
    );
  }
  let timer: number | undefined,
    limit: number | undefined,
    context: AudioContext | undefined;
  const clean = () => {
    clearInterval(timer);
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop());
    void context?.close();
  };
  try {
    let stop: () => void;
    if (gif) {
      const video = document.createElement("video");
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement("canvas");
      const scale = Math.min(
        1,
        640 / video.videoWidth,
        640 / video.videoHeight,
      );
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const encoder = GIFEncoder();
      function frame() {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const palette = quantize(data, 128);
        encoder.writeFrame(
          applyPalette(data, palette),
          canvas.width,
          canvas.height,
          { palette, delay: 125, repeat: 0 },
        );
      }
      frame();
      timer = window.setInterval(() => {
        try {
          frame();
        } catch (e) {
          clean();
          fail(e);
        }
      }, 125);
      stop = () => {
        clean();
        video.srcObject = null;
        encoder.finish();
        done(
          new File([new Uint8Array(encoder.bytes())], "tab.gif", {
            type: "image/gif",
          }),
        );
      };
    } else {
      if (!mic) {
        context = new AudioContext();
        context.createMediaStreamSource(stream).connect(context.destination);
        await context.resume();
      }
      const recorder = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        clean();
        const file = new File(
          chunks,
          mic ? "microphone.webm" : "tab-audio.webm",
          { type: "audio/webm" },
        );
        if (file.size) done(file);
        else fail(Error("No audio captured."));
      };
      recorder.start(1000);
      stop = () => {
        if (recorder.state !== "inactive") recorder.stop();
      };
    }
    let stopped = false;
    const finish = () => {
      if (!stopped) {
        stopped = true;
        try {
          stop();
        } catch (e) {
          clean();
          fail(e);
        }
      }
    };
    stream
      .getTracks()
      .forEach((track) => track.addEventListener("ended", finish));
    limit = window.setTimeout(finish, gif ? 15000 : 600000);
    return finish;
  } catch (e) {
    clean();
    throw e;
  }
}
