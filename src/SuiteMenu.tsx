import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  GripVertical,
  Pin,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { spec, catalog } from "./tools";
import {
  keys,
  defaults,
  personal,
  themes,
  type Suite,
  type Suites,
  type Theme,
} from "./suites";
import { TextInput, Picker } from "./Controls";
import "./suites.css";

export function SuiteButton({ s }: { s: Suites }) {
  const Icon = themes[s.active.theme].Icon;
  return (
    <button
      className="glass suite-switch"
      aria-label={"Tool Suites · " + s.active.name}
      aria-haspopup="dialog"
      aria-expanded={s.show}
      title={"Tool Suites · " + s.active.name}
      onClick={s.open}
    >
      <Icon size={17} />
      <span>{s.active.id === "general" ? "Tool Suites" : s.active.name}</span>
      <ChevronDown size={15} />
    </button>
  );
}
export function SuiteMenu({ s }: { s: Suites }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState(-1);
  function clearDrag() {
    setDrag("");
    setTarget(-1);
  }
  function rowAt(x: number, y: number) {
    const row = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-suite-row]");
    return row ? Number(row.dataset.suiteRow) : -1;
  }
  const [draft, edit] = useState<Suite | null>(null);
  const [deleting, confirm] = useState(false);
  const [drag, setDrag] = useState("");
  const custom = draft?.id.startsWith("custom-");
  const exists = s.all.some((t) => t.id === draft?.id);
  const error =
    draft &&
    (!draft.name.trim()
      ? "Enter a name."
      : s.all.some(
            (t) =>
              t.id !== draft.id &&
              t.name.toLowerCase() === draft.name.trim().toLowerCase(),
          )
        ? "That name is already in use."
        : "");
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const anchor = document.querySelector<HTMLButtonElement>(".suite-switch");
    function position() {
      if (!anchor || s.first) return;
      const box = anchor.getBoundingClientRect();
      el.style.setProperty("--suite-top", box.bottom + 10 + "px");
      el.style.setProperty(
        "--suite-right",
        Math.max(
          12,
          Math.min(innerWidth - box.right, innerWidth - el.offsetWidth - 12),
        ) + "px",
      );
    }
    position();
    const observer = new ResizeObserver(position);
    if (anchor) observer.observe(anchor);
    observer.observe(el);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      el.close();
    };
  }, [s.first]);
  useLayoutEffect(() => {
    dialog.current?.querySelector<HTMLElement>("h2")?.focus();
  }, [draft?.id]);
  function back() {
    confirm(false);
    edit(null);
  }
  function toggle(key: "pins" | "quick", id: string) {
    if (!draft) return;
    const list = draft[key];
    edit({
      ...draft,
      [key]: list.includes(id) ? list.filter((k) => k !== id) : [...list, id],
    });
  }
  function move(id: string, to: number) {
    if (!draft || !draft.tools.includes(id)) return;
    const tools = draft.tools.filter((k) => k !== id);
    tools.splice(to, 0, id);
    edit({
      ...draft,
      tools,
      pins: tools.filter((k) => draft.pins.includes(k)),
      quick: tools.filter((k) => draft.quick.includes(k)),
    });
  }
  return createPortal(
    <dialog
      className="suite-dialog"
      data-popup={!s.first}
      data-editing={!!draft}
      onClick={(e) => {
        if (
          s.first ||
          e.target !== e.currentTarget ||
          !matchMedia("(min-width:641px)").matches
        )
          return;
        const b = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          s.close();
      }}
      aria-labelledby="suite-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        draft ? back() : s.close();
      }}
    >
      <div className="suite-head">
        <div>
          <small>OMNIVERTO &nbsp; / &nbsp; TOOL SUITES</small>
          <h2 id="suite-title" tabIndex={-1}>
            {draft
              ? exists
                ? "Customise suite"
                : "Create a suite"
              : s.first
                ? "Choose your workspace"
                : "Tool Suites"}
          </h2>
        </div>
        {!s.first && !draft && (
          <button aria-label="Close suites" onClick={s.close}>
            <X size={20} />
          </button>
        )}
      </div>
      {!draft ? (
        <>
          <p>Choose what’s on Home. Everything stays available in All tools.</p>
          <div className="suite-options">
            {s.all.map((item) => {
              const { Icon, color, description } = themes[item.theme];
              return (
                <div
                  className="suite-choice"
                  data-active={item.id === s.active.id}
                  style={{ "--swatch": color } as React.CSSProperties}
                  key={item.id}
                >
                  <button
                    onClick={() => s.select(item.id)}
                    aria-label={"Use " + item.name}
                    aria-pressed={s.active.id === item.id}
                  >
                    <span className="suite-stamp">
                      <Icon size={24} />
                    </span>
                    <strong>
                      {item.name}{" "}
                      {s.active.id === item.id && <Check size={15} />}
                    </strong>
                    <span>
                      {item.id.startsWith("custom-")
                        ? item.tools.length +
                          " tools · " +
                          item.pins.length +
                          " pinned"
                        : description}
                    </span>
                  </button>
                  <button
                    title={"Customise " + item.name}
                    aria-label={"Customise " + item.name}
                    onClick={() => edit(item)}
                  >
                    <SlidersHorizontal size={17} />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="suite-bottom">
            <button
              onClick={() =>
                edit(personal("custom-" + crypto.randomUUID(), ""))
              }
            >
              <Plus size={17} />
              New suite
            </button>
            {s.first ? (
              <button onClick={s.close}>Skip for now</button>
            ) : (
              <button className="primary" onClick={s.close}>
                Done
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="suite-edit">
            {custom ? (
              <label>
                Suite name
                <TextInput
                  maxLength={36}
                  placeholder="My tools"
                  value={draft.name}
                  onChange={(e) => edit({ ...draft, name: e.target.value })}
                />
              </label>
            ) : (
              <strong>{draft.name}</strong>
            )}
            <div
              className="suite-colors"
              role="group"
              aria-label="Accent colour"
            >
              {keys.map((key) => (
                <button
                  key={key}
                  title={themes[key].name}
                  aria-label={themes[key].name + " colour"}
                  aria-pressed={draft.theme === key}
                  style={{ background: themes[key].color }}
                  onClick={() => edit({ ...draft, theme: key })}
                >
                  {draft.theme === key && <Check size={17} />}
                </button>
              ))}
            </div>
            <p>
              Drag to reorder or use the arrows. Pins appear first on Home. Pick
              up to three shortcuts below the prompt.
            </p>
            <div className="suite-add">
              <Picker
                label="Add a tool"
                searchLabel="Search all tools to add"
                options={catalog
                  .filter((t) => !draft.tools.includes(t.id))
                  .map((t) => ({ label: t.label, value: t.id, Icon: t.Icon }))}
                disabled={draft.tools.length === catalog.length}
                onSelect={(id) =>
                  edit({ ...draft, tools: [id, ...draft.tools] })
                }
              />
              <span>
                <Zap size={15} /> {draft.quick.length}/3
              </span>
            </div>
            <div className="suite-list">
              {draft.tools.map((id, i) => {
                const { Icon, label } = spec(id),
                  pinned = draft.pins.includes(id),
                  quick = draft.quick.includes(id);
                return (
                  <div
                    key={id}
                    data-suite-row={i}
                    data-drop-target={target === i}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", id);
                      setDrag(id);
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (drag) {
                        e.preventDefault();
                        setTarget(i);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      move(drag, i);
                      clearDrag();
                    }}
                  >
                    <span
                      className="suite-handle"
                      aria-hidden
                      onPointerDown={(e) => {
                        if (e.pointerType === "mouse") return;
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDrag(id);
                      }}
                      onPointerMove={(e) => {
                        if (!e.currentTarget.hasPointerCapture(e.pointerId))
                          return;
                        const list = e.currentTarget.closest(".suite-list")!;
                        const rect = list.getBoundingClientRect();
                        if (e.clientY < rect.top + 26) list.scrollBy(0, -12);
                        if (e.clientY > rect.bottom - 26) list.scrollBy(0, 12);
                        setTarget(rowAt(e.clientX, e.clientY));
                      }}
                      onPointerUp={(e) => {
                        if (!e.currentTarget.hasPointerCapture(e.pointerId))
                          return;
                        const at = rowAt(e.clientX, e.clientY);
                        if (at >= 0) move(id, at);
                        clearDrag();
                      }}
                      onPointerCancel={clearDrag}
                    >
                      <GripVertical size={16} />
                    </span>
                    <Icon size={18} />
                    <strong>{label}</strong>
                    <button
                      aria-label={"Pin " + label}
                      title="Pin to top"
                      aria-pressed={pinned}
                      onClick={() => toggle("pins", id)}
                    >
                      <Pin size={16} />
                    </button>
                    <button
                      aria-label={"Quick access " + label}
                      title="Quick access"
                      aria-pressed={quick}
                      disabled={!quick && draft.quick.length >= 3}
                      onClick={() => toggle("quick", id)}
                    >
                      <Zap size={16} />
                    </button>
                    <button
                      aria-label={"Move " + label + " up"}
                      disabled={!i}
                      onClick={() => move(id, i - 1)}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      aria-label={"Move " + label + " down"}
                      disabled={i === draft.tools.length - 1}
                      onClick={() => move(id, i + 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      aria-label={"Remove " + label}
                      title="Remove from suite"
                      onClick={() =>
                        edit({
                          ...draft,
                          tools: draft.tools.filter((k) => k !== id),
                          pins: draft.pins.filter((k) => k !== id),
                          quick: draft.quick.filter((k) => k !== id),
                        })
                      }
                    >
                      <X size={16} />
                    </button>
                  </div>
                );
              })}
              {!draft.tools.length && (
                <p>Add tools above to build your workspace.</p>
              )}
            </div>
          </div>
          {error && draft.name && <p role="alert">{error}</p>}
          <div className="suite-bottom">
            {deleting ? (
              <>
                <span>Delete {draft.name}?</span>
                <button onClick={() => confirm(false)}>Keep</button>
                <button
                  className="suite-danger"
                  onClick={() => s.remove(draft.id)}
                >
                  Confirm delete
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() =>
                    edit(
                      custom
                        ? personal(draft.id, draft.name)
                        : defaults(draft.id as Theme),
                    )
                  }
                >
                  <RotateCcw size={15} />
                  Reset
                </button>
                {custom && exists && (
                  <button
                    aria-label="Delete suite"
                    className="suite-danger"
                    onClick={() => confirm(true)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button onClick={back}>Cancel</button>
                <button
                  className="primary"
                  disabled={!!error}
                  onClick={() => s.save({ ...draft, name: draft.name.trim() })}
                >
                  Save & use
                </button>
              </>
            )}
          </div>
        </>
      )}
    </dialog>,
    document.body,
  );
}
