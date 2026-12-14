import { useLayoutEffect, useRef, type ReactNode } from "react";
import { MousePointer2, Sparkles, ArrowDown, Files } from "lucide-react";
import type { Clarification } from "./agent";
import { gsap } from "gsap";
import { reduceMotion } from "./motion";

export type RequestOrigin = { rect: DOMRect; prompt: string };

export function AgentWorkspace({
  issue,
  onConfirm,
  onRevise,
  origin,
  children,
  composer,
  count,
  source,
  progress,
  files,
}: {
  issue: Clarification | null;
  onConfirm: (suggestion: string) => void;
  onRevise: () => void;
  origin: RequestOrigin;
  children: ReactNode;
  composer: ReactNode;
  count: number;
  source: string;
  progress: string;
  files: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current!;
    const header = root.parentElement!.querySelector("header")!;
    const position = () =>
      root.style.setProperty(
        "--agent-top",
        header.getBoundingClientRect().bottom + 14 + "px",
      );
    position();
    const observer = new ResizeObserver(position);
    observer.observe(header);
    window.addEventListener("resize", position);
    const ctx = gsap.context(() => {
      if (reduceMotion()) return;
      const box = root.querySelector(".flow-board")!.getBoundingClientRect();
      const rail = root.querySelector(".request-rail")!.getBoundingClientRect();
      const start = origin.rect;
      const timeline = gsap.timeline({ defaults: { ease: "power3.inOut" } });
      // Start at the actual composer bounds, including any attached files.
      timeline
        .fromTo(
          ".request-rail",
          {
            x: start.left - rail.left,
            y: start.top - rail.top,
            transformOrigin: "top left",
            scaleX: start.width / rail.width,
            scaleY: start.height / rail.height,
          },
          {
            x: 0,
            y: 0,
            scaleX: 1,
            duration: 0.54,
            ease: "back.out(1.12)",
          },
          0,
        )
        .to(
          ".request-rail",
          {
            scaleY: 1,
            duration: 0.52,
            ease: "power3.out",
            clearProps: "transform,transformOrigin",
          },
          0.39,
        )
        .fromTo(
          ".travel-prompt",
          { opacity: 1, x: start.x - rail.x, y: start.y - rail.y },
          { x: 0, y: 0, duration: 0.54, ease: "back.out(1.12)" },
          0,
        )
        .to(".travel-prompt", { opacity: 0, duration: 0.16 }, 0.38)
        .from(".request-rail .dock", { opacity: 0, duration: 0.26 }, 0.53)
        .from(".request-body", { opacity: 0, y: 12, duration: 0.3 }, 0.56)
        .fromTo(
          ".flow-board",
          {
            clipPath: `inset(${box.height / 2 - 27}px ${box.width - 54}px ${box.height / 2 - 27}px 0px round 27px)`,
          },
          {
            clipPath: "inset(0px 0px 0px 0px round 26px)",
            duration: 0.76,
            clearProps: "clipPath",
          },
          0.17,
        )
        .fromTo(
          ".agent-pointer",
          { x: 36, y: box.height / 2 + 7, opacity: 0 },
          { opacity: 1, duration: 0.16 },
          0,
        )
        .to(
          ".agent-pointer",
          { x: box.width - 18, y: box.height - 20, duration: 0.76 },
          0.17,
        )
        .to(".agent-pointer", { opacity: 0, scale: 0.65, duration: 0.25 }, 0.96)
        .from(
          ".flow-board > .workflow",
          { opacity: 0, y: 9, duration: 0.26, clearProps: "opacity,transform" },
          0.78,
        );
    }, root);
    return () => {
      ctx.revert();
      observer.disconnect();
      window.removeEventListener("resize", position);
    };
  }, []);
  return (
    <div ref={ref} className="agent-stage">
      <div className="board-wrap">
        <div className="flow-board">{children}</div>
        <div className="agent-pointer" aria-hidden="true">
          <MousePointer2 fill="currentColor" />
          <b>AI</b>
        </div>
      </div>
      <div className="rail-wrap">
        <div className="travel-prompt" aria-hidden="true">
          <Sparkles size={20} />
          <span>{origin.prompt}</span>
        </div>
        <aside className="request-rail" aria-label="Request">
          <div className="request-body">
            <h3>
              <Sparkles size={19} /> Your request
            </h3>
            <p>{origin.prompt}</p>
            <div className="plan-record">
              <strong>{source}</strong>
              <span>
                <Files size={16} />
                {files
                  ? files + " file" + (files === 1 ? "" : "s") + " attached"
                  : "No files attached"}
              </span>
              <span>
                <ArrowDown size={16} />
                {progress ||
                  (!count
                    ? "Waiting for your instructions"
                    : count +
                      " step" +
                      (count === 1 ? "" : "s") +
                      " in this workflow")}
              </span>
            </div>
          </div>
          {issue && (
            <div className="agent-question">
              <div role="alert">{issue.reason}</div>
              {issue.suggestion && (
                <strong>Did you mean “{issue.suggestion}”?</strong>
              )}
              <div className="reply-options">
                {issue.suggestion && (
                  <button
                    onClick={() =>
                      onConfirm(issue.command ?? issue.suggestion!)
                    }
                  >
                    Yes, use this
                  </button>
                )}
                <button onClick={onRevise}>
                  {issue.suggestion ? "No, let me clarify" : "Edit request"}
                </button>
              </div>
            </div>
          )}
          {composer}
        </aside>
      </div>
    </div>
  );
}
