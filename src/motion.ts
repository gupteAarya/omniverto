import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";

// Give spatial changes a quick response and a long, gentle settle.
export const settleEase = (t: number) =>
  1 - (1 + 7 * t) * Math.exp(-7 * t) + t * 8 * Math.exp(-7);
export const reduceMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useMenuIndicator(view: string) {
  const menuRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const updateRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const indicator = indicatorRef.current;
    if (!menu || !indicator) return;

    let lastTarget = "";
    let initialized = false;
    const context = gsap.context(() => {}, menu);
    const runUpdate = context.add("updateIndicator", () => {
      const selected = menu.querySelector<HTMLElement>("[aria-current]");
      // Read layout offsets so the button's pressed transform cannot move the target.
      const target = selected
        ? {
            x: selected.offsetLeft,
            y: selected.offsetTop,
            width: selected.offsetWidth,
            opacity: 1,
          }
        : { opacity: 0 };
      const key = JSON.stringify(target);
      if (key === lastTarget) return;
      lastTarget = key;

      gsap.killTweensOf(indicator);
      if (initialized && !reduceMotion()) {
        gsap.to(indicator, { ...target, duration: 0.62, ease: settleEase });
      } else {
        gsap.set(indicator, target);
      }
      initialized = true;
    });
    const update = () => runUpdate();
    updateRef.current = update;
    const observer = new ResizeObserver(update);
    observer.observe(menu);
    return () => {
      observer.disconnect();
      updateRef.current = null;
      context.revert();
    };
  }, []);

  useLayoutEffect(() => updateRef.current?.(), [view]);
  return { menuRef, indicatorRef };
}

const itemSelector = "[data-grid-motion]";
type Item = { element: HTMLElement; bounds: DOMRect };

function visibleItems(grid: HTMLElement) {
  const viewport = grid.getBoundingClientRect();
  const entries = Array.from(grid.querySelectorAll<HTMLElement>(itemSelector))
    .map((element) => ({ element, bounds: element.getBoundingClientRect() }))
    .filter(
      ({ bounds }) =>
        bounds.bottom > viewport.top && bounds.top < viewport.bottom,
    );
  return new Map(
    entries.map((item) => [item.element.dataset.gridMotion!, item]),
  );
}

export function useGridMotion(
  filters: string[],
  query: string,
  enabled: boolean,
) {
  const gridRef = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, Item> | null>(null);
  const animation = useRef<gsap.Context | null>(null);

  function captureGrid() {
    const grid = gridRef.current;
    if (grid && !reduceMotion()) previous.current = visibleItems(grid);
  }

  useLayoutEffect(() => {
    return () => {
      animation.current?.revert();
      previous.current = null;
    };
  }, [enabled]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    const before = previous.current;
    previous.current = null;
    animation.current?.revert();
    animation.current = null;
    if (!grid || !before || reduceMotion()) return;

    const after = visibleItems(grid);
    const remaining = new Set(
      Array.from(
        grid.querySelectorAll<HTMLElement>(itemSelector),
        (element) => element.dataset.gridMotion,
      ),
    );
    const viewport = grid.getBoundingClientRect();
    const departing = [...before].filter(([key]) => !remaining.has(key));

    animation.current = gsap.context(() => {
      const entering: HTMLElement[] = [];
      for (const [key, { element, bounds }] of after) {
        const origin = before.get(key)?.bounds;
        if (!origin) {
          entering.push(element);
          continue;
        }
        const x = origin.left - bounds.left;
        const y = origin.top - bounds.top;
        if (Math.abs(x) > 1 || Math.abs(y) > 1) {
          gsap.set(element, { transition: "none" });
          gsap.from(element, {
            x,
            y,
            duration: 0.32,
            ease: settleEase,
            clearProps: "transform,transition",
          });
        }
      }
      if (entering.length) {
        gsap.set(entering, { transition: "none" });
        gsap.from(entering, {
          opacity: 0,
          y: 8,
          duration: 0.23,
          stagger: { amount: 0.09 },
          ease: "power2.out",
          clearProps: "opacity,transform,transition",
        });
      }
      if (!departing.length) return;

      // Keep only visual copies of disappearing rows, clipped to the scroll viewport.
      const layer = document.createElement("div");
      layer.className = "grid-exits";
      layer.inert = true;
      layer.setAttribute("aria-hidden", "true");
      layer.style.top = grid.scrollTop + "px";
      layer.style.height = grid.clientHeight + "px";
      for (const [, { element, bounds }] of departing) {
        const copy = element.cloneNode(true) as HTMLElement;
        copy.removeAttribute("id");
        copy.removeAttribute("data-tool");
        copy.removeAttribute("data-grid-motion");
        copy
          .querySelectorAll("[id]")
          .forEach((node) => node.removeAttribute("id"));
        Object.assign(copy.style, {
          position: "absolute",
          margin: "0",
          left: bounds.left - viewport.left + "px",
          top: bounds.top - viewport.top + "px",
          width: bounds.width + "px",
          height: bounds.height + "px",
          transform: "none",
        });
        layer.append(copy);
      }
      grid.append(layer);
      gsap.to(layer, {
        opacity: 0,
        duration: 0.15,
        ease: "power1.out",
        onComplete: () => layer.remove(),
      });
      return () => layer.remove();
    }, grid);
  }, [filters, query]);

  return { gridRef, captureGrid };
}

export function useHomeDrift(
  ref: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
  paused: boolean,
) {
  const pauseRequested = useRef(paused);
  useLayoutEffect(() => {
    pauseRequested.current = paused;
  }, [paused]);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!enabled || !grid) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const speed = { value: 0 };
      let position = grid.scrollTop;
      let last = position;
      let direction = 1;
      let hovered = !!grid.querySelector(".tile:hover");
      let focused = grid.contains(document.activeElement);
      let manualUntil = 0;
      let running: boolean | undefined;
      function tick(_time: number, delta: number) {
        const observed = grid!.scrollTop;
        if (observed !== last) {
          position = observed;
          gsap.set(grid!.children, { clearProps: "transform" });
          manualUntil = performance.now() + 900;
        }
        const active =
          !pauseRequested.current &&
          !hovered &&
          !focused &&
          !document.hidden &&
          performance.now() >= manualUntil;
        if (running !== active) {
          running = active;
          gsap.to(speed, {
            value: active ? 1 : 0,
            duration: active ? 0.85 : pauseRequested.current ? 0.75 : 0.32,
            ease: "sine.inOut",
            overwrite: true,
          });
        }
        if (!speed.value) {
          last = observed;
          return;
        }
        const limit = grid!.scrollHeight - grid!.clientHeight;
        if (
          limit > 0 &&
          speed.value &&
          observed === last &&
          performance.now() >= manualUntil
        ) {
          const distance = Math.max(0, Math.min(position, limit - position));
          const pace = Math.min(1, Math.sqrt((distance + 1) / 48));
          position = gsap.utils.clamp(
            0,
            limit,
            position +
              direction * pace * speed.value * Math.min(delta, 50) * 0.032,
          );
          if (position >= limit) direction = -1;
          if (position <= 0) direction = 1;
          grid!.scrollTop = position;
          const fraction = position - grid!.scrollTop;
          gsap.set(grid!.children, { y: -fraction, force3D: true });
        }
        last = grid!.scrollTop;
      }
      const hover = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const node =
          event.type === "pointerout" ? event.relatedTarget : event.target;
        hovered =
          node instanceof Element &&
          grid.contains(node) &&
          !!node.closest(".tile");
      };
      const focus = (event: FocusEvent) => {
        const node =
          event.type === "focusout" ? event.relatedTarget : event.target;
        focused = node instanceof Node && grid.contains(node);
      };
      grid.addEventListener("pointerover", hover);
      grid.addEventListener("pointerout", hover);
      grid.addEventListener("focusin", focus);
      grid.addEventListener("focusout", focus);
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        gsap.killTweensOf(speed);
        gsap.set(grid.children, { clearProps: "transform" });
        grid.removeEventListener("pointerover", hover);
        grid.removeEventListener("pointerout", hover);
        grid.removeEventListener("focusin", focus);
        grid.removeEventListener("focusout", focus);
      };
    });
    return () => media.revert();
  }, [enabled, ref]);
}
