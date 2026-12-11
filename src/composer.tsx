import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, File as FileIcon, X } from "lucide-react";
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { reduceMotion, settleEase } from "./motion";

gsap.registerPlugin(Flip);

function useAttachmentPreview(file: File) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    let localUrl = "";
    const show = (blob: Blob) => {
      if (!active) return;
      localUrl = URL.createObjectURL(blob);
      setUrl(localUrl);
    };
    if (/^(image|video)\//.test(file.type)) show(file);
    else if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      import("./pdf")
        .then(({ thumbnail }) => (active ? thumbnail(file) : undefined))
        .then((preview) => {
          if (preview) show(preview);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [file]);
  return url;
}

function AttachmentVisual({ file, url }: { file: File; url: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <FileIcon aria-hidden="true" size={22} />;
  if (file.type.startsWith("video/")) {
    return (
      <video
        src={url}
        muted
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }
  return <img src={url} alt="" onError={() => setFailed(true)} />;
}

function ExpandedPreview({
  file,
  url,
  anchor,
  open,
  onHidden,
}: {
  file: File;
  url: string;
  anchor: HTMLElement;
  open: boolean;
  onHidden: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [excerpt, setExcerpt] = useState("");
  useEffect(() => {
    if (!/^(text\/|application\/json)/.test(file.type)) return;
    let active = true;
    file
      .slice(0, 1400)
      .text()
      .then((text) => {
        if (active) setExcerpt(text);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [file]);

  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const width = card.offsetWidth;
      const height = card.offsetHeight;
      const gap = 10;
      const x = Math.max(gap, Math.min(rect.left, innerWidth - width - gap));
      const y =
        rect.bottom + height + gap * 2 <= innerHeight
          ? rect.bottom + gap
          : Math.max(gap, rect.top - height - gap);
      card.style.left = x + "px";
      card.style.top = y + "px";
      card.style.transformOrigin =
        Math.min(rect.width / 2, width / 2) +
        "px " +
        (y >= rect.bottom ? "top" : "bottom");
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(card);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  const entered = useRef(false);
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    if (reduceMotion()) {
      if (!open) onHidden();
      return;
    }
    if (!entered.current) {
      gsap.set(card, { opacity: 0, scale: 0.95 });
      entered.current = true;
    }
    const tween = gsap.to(card, {
      opacity: open ? 1 : 0,
      scale: open ? 1 : 0.96,
      duration: open ? 0.26 : 0.19,
      ease: open ? "power2.out" : "power1.in",
      onComplete: open ? undefined : onHidden,
    });
    return () => {
      tween.kill();
    };
  }, [open, onHidden]);

  const label = file.name.includes(".")
    ? file.name.split(".").pop()!.toUpperCase()
    : "File";
  return createPortal(
    <div className="attachment-preview" ref={ref} aria-hidden="true">
      <div className="attachment-preview-visual">
        {excerpt ? (
          <pre>{excerpt}</pre>
        ) : (
          <AttachmentVisual file={file} url={url} />
        )}
      </div>
      <strong>{file.name}</strong>
      <small>
        {label} ·{" "}
        {file.size >= 1e6
          ? (file.size / 1e6).toFixed(2) + " MB"
          : (file.size / 1000).toFixed(1) + " KB"}
      </small>
    </div>,
    document.body,
  );
}

function Attachment({
  file,
  disabled,
  onPreview,
  onRemove,
  onMove,
}: {
  file: File;
  disabled: boolean;
  onPreview: () => void;
  onRemove: () => void;
  onMove?: () => void;
}) {
  const url = useAttachmentPreview(file);
  const chip = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [retained, setRetained] = useState(false);
  const open = !disabled && (hovered || focused);
  const hidePreview = useCallback(() => setRetained(false), []);
  useLayoutEffect(() => {
    if (open) setRetained(true);
  }, [open]);

  useLayoutEffect(() => {
    if (!chip.current || reduceMotion()) return;
    const tween = gsap.from(chip.current, {
      opacity: 0,
      y: 5,
      scale: 0.97,
      delay: 0.035,
      duration: 0.23,
      ease: settleEase,
      clearProps: "opacity,transform",
    });
    return () => {
      tween.revert();
    };
  }, []);

  function dismiss() {
    setHovered(false);
    setFocused(false);
  }

  return (
    <div className="line attachment-chip" ref={chip}>
      <button
        type="button"
        className="attachment-trigger"
        title={"Preview " + file.name}
        aria-label={"Preview " + file.name}
        disabled={disabled}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") dismiss();
        }}
        onClick={() => {
          dismiss();
          onPreview();
        }}
      >
        <span className="attachment-thumb">
          <AttachmentVisual file={file} url={url} />
        </span>
        <span className="attachment-name">{file.name}</span>
      </button>
      {onMove && (
        <button
          type="button"
          disabled={disabled}
          aria-label="Move file earlier"
          onClick={onMove}
        >
          <ChevronLeft size={16} />
        </button>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-label="Remove file"
        title={"Remove " + file.name}
        onClick={onRemove}
      >
        <X size={16} />
      </button>
      {(open || retained) && chip.current && (
        <ExpandedPreview
          open={open}
          onHidden={hidePreview}
          anchor={chip.current}
          file={file}
          url={url}
        />
      )}
    </div>
  );
}

export function Composer({
  files,
  busy,
  onSubmit,
  onPreview,
  onFilesChange,
  children,
}: {
  files: File[];
  busy: boolean;
  onSubmit: () => void;
  onPreview: (file: File) => void;
  onFilesChange: (files: File[]) => void;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const height = useRef(0);
  const resizeTween = useRef<gsap.core.Tween | null>(null);
  const chipLayout = useRef<Flip.FlipState | null>(null);
  const chipTween = useRef<gsap.core.Timeline | null>(null);
  const keys = useRef(new WeakMap<File, number>());
  const nextKey = useRef(0);
  const occurrences = new Map<File, number>();

  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const observer = new ResizeObserver(() => {
      if (!resizeTween.current?.isActive()) height.current = form.offsetHeight;
    });
    observer.observe(form);
    return () => {
      observer.disconnect();
      resizeTween.current?.kill();
      chipTween.current?.progress(1).kill();
    };
  }, []);

  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const start = resizeTween.current?.isActive()
      ? form.offsetHeight
      : height.current;
    resizeTween.current?.kill();
    form.style.removeProperty("height");
    form.classList.remove("composer-resizing");
    const end = form.offsetHeight;
    height.current = end;
    const radius = files.length ? 24 : end / 2;
    const previousRadius = parseFloat(form.style.borderRadius) || radius;
    if (
      !start ||
      reduceMotion() ||
      (start === end && previousRadius === radius)
    ) {
      gsap.set(form, { borderRadius: radius });
      return;
    }
    form.classList.add("composer-resizing");
    resizeTween.current = gsap.fromTo(
      form,
      { height: start, borderRadius: previousRadius },
      {
        height: end,
        borderRadius: radius,
        duration: 0.52,
        ease: settleEase,
        clearProps: "height",
        onComplete: () => form.classList.remove("composer-resizing"),
      },
    );
  }, [files.length]);

  useLayoutEffect(() => {
    const state = chipLayout.current;
    chipLayout.current = null;
    const chips = formRef.current?.querySelectorAll(".attachment-chip");
    if (!state || !chips?.length || reduceMotion()) return;
    chipTween.current = Flip.from(state, {
      targets: chips,
      prune: true,
      scale: true,
      duration: 0.25,
      ease: settleEase,
    });
  }, [files]);

  function changeFiles(next: File[]) {
    const chips = formRef.current?.querySelectorAll(".attachment-chip");
    if (chips?.length && !reduceMotion())
      chipLayout.current = Flip.getState(chips);
    onFilesChange(next);
  }

  return (
    <form
      ref={formRef}
      className={"glass dock" + (files.length ? " has-files" : "")}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {!!files.length && (
        <div className="filelist" role="group" aria-label="Selected files">
          {files.map((file, index) => {
            if (!keys.current.has(file))
              keys.current.set(file, ++nextKey.current);
            const occurrence = occurrences.get(file) ?? 0;
            occurrences.set(file, occurrence + 1);
            return (
              <Attachment
                key={keys.current.get(file) + "-" + occurrence}
                file={file}
                disabled={busy}
                onPreview={() => onPreview(file)}
                onRemove={() =>
                  changeFiles(files.filter((_, i) => index !== i))
                }
                onMove={
                  index > 0
                    ? () => {
                        const next = files.slice();
                        [next[index - 1], next[index]] = [
                          next[index],
                          next[index - 1],
                        ];
                        changeFiles(next);
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
      <div className="entry">{children}</div>
    </form>
  );
}
