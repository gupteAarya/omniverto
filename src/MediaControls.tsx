import { useEffect, useState, type RefObject } from "react";
import {
  Maximize,
  Minimize,
  Play,
  Pause,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Slider } from "./Controls";

function clock(value: number) {
  const seconds = Math.floor(value);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function MediaControls({
  media,
  video,
  silent,
  editingVolume,
  waveform,
}: {
  media: RefObject<HTMLMediaElement | null>;
  video: boolean;
  silent?: boolean;
  editingVolume?: boolean;
  waveform?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [full, setFull] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState(false);
  useEffect(() => {
    const el = media.current!;
    function sync() {
      setPlaying(!el.paused);
      setPosition(el.currentTime);
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
      setVolume(el.muted ? 0 : el.volume);
      setFull(document.fullscreenElement === el.parentElement);
    }
    const events = [
      "play",
      "pause",
      "durationchange",
      "timeupdate",
      "volumechange",
      "emptied",
      "seeked",
    ];
    sync();
    events.forEach((name) => el.addEventListener(name, sync));
    document.addEventListener("fullscreenchange", sync);
    return () => {
      events.forEach((name) => el.removeEventListener(name, sync));
      document.removeEventListener("fullscreenchange", sync);
    };
  }, [media]);
  function toggle() {
    const el = media.current!;
    setError(false);
    if (el.paused) void el.play().catch(() => setError(true));
    else el.pause();
  }
  return (
    <>
      <div className="transport" role="group" aria-label="Playback controls">
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={toggle}
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <span>
          {clock(position)} / {duration ? clock(duration) : "–:––"}
        </span>
        {!waveform && (
          <Slider
            aria-label="Playback position"
            max={duration}
            step=".01"
            disabled={!duration}
            value={position}
            aria-valuetext={clock(position)}
            onChange={(e) => {
              media.current!.currentTime = +e.target.value;
              setPosition(+e.target.value);
            }}
          />
        )}
        {!silent && (
          <div className="sound-controls">
            <button
              type="button"
              aria-label={volume ? "Mute playback" : "Unmute playback"}
              onClick={() => {
                const el = media.current!;
                if (!el.volume) el.volume = 1;
                el.muted = !!volume;
              }}
            >
              {volume ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            {!editingVolume && (
              <Slider
                aria-label="Playback volume"
                value={volume}
                max={1}
                step=".01"
                aria-valuetext={Math.round(volume * 100) + "%"}
                onChange={(e) => {
                  const el = media.current!;
                  el.volume = +e.target.value;
                  el.muted = false;
                }}
              />
            )}
          </div>
        )}
        {video && document.fullscreenEnabled && (
          <button
            type="button"
            aria-label={full ? "Exit full screen" : "Full screen"}
            onClick={() => {
              const action = full
                ? document.exitFullscreen()
                : media.current!.parentElement!.requestFullscreen();
              void action.catch(() => setError(true));
            }}
          >
            {full ? <Minimize size={17} /> : <Maximize size={17} />}
          </button>
        )}
      </div>
      {error && (
        <p role="status">
          This browser couldn’t play the file or switch screen modes.
        </p>
      )}
    </>
  );
}
