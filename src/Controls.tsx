import { generates } from "./suite-catalog";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Plus,
  Search,
  type LucideIcon,
} from "lucide-react";
import { groups } from "./directory";
import { spec } from "./tools";

type InputProps = ComponentProps<"input">;

export function TextInput(props: InputProps) {
  return <input className="control-text" {...props} />;
}

export function Toggle(props: InputProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      className="control-toggle"
      {...props}
    />
  );
}

export function Slider({
  min = 0,
  max = 100,
  value,
  defaultValue,
  onChange,
  ...props
}: InputProps) {
  const [current, setCurrent] = useState(defaultValue ?? min);
  const progress = (+(value ?? current) - +min) / (+max - +min);
  return (
    <input
      {...props}
      type="range"
      min={min}
      max={max}
      value={value ?? current}
      className="control-slider"
      style={
        {
          "--fill": Math.max(0, Math.min(1, progress || 0)) * 100 + "%",
        } as CSSProperties
      }
      onChange={(event) => {
        if (value === undefined) setCurrent(event.target.value);
        onChange?.(event);
      }}
    />
  );
}

type Choice = {
  value: string;
  label: string;
  group?: string;
  Icon?: LucideIcon;
};
type PickerProps = {
  label: string;
  options: Choice[];
  value?: string;
  onSelect: (value: string) => void;
  searchLabel?: string;
  disabled?: boolean;
  className?: string;
};

// A portal keeps menus outside clipped editors. Modal dialogs need their
// own portal target so that the browser doesn't make the menu inert.
export function Picker({
  label,
  options,
  value,
  onSelect,
  searchLabel,
  disabled,
  className = "",
}: PickerProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pointer = useRef(false);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find((o) => o.value === value);
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) =>
        (o.label + " " + (o.group ?? "")).toLowerCase().includes(needle),
      )
    : options;

  function show(
    index = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    ),
  ) {
    pointer.current = false;
    setActive(index);
    setQuery("");
    setMounted(true);
    setOpen(true);
  }

  function close(restore = false) {
    typed.current.text = "";
    setOpen(false);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }

  function choose(option: Choice) {
    close(true);
    onSelect(option.value);
  }

  useLayoutEffect(() => {
    if (!mounted) return;
    if (!open) {
      const timer = window.setTimeout(
        () => setMounted(false),
        matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140,
      );
      return () => clearTimeout(timer);
    }
    const anchor = trigger.current!;
    const menu = popup.current!;
    const viewport = window.visualViewport;
    function position() {
      const box = anchor.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0,
        top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? innerWidth,
        height = viewport?.height ?? innerHeight;
      const w = Math.min(
        width - 20,
        Math.max(box.width, searchLabel ? 320 : 190),
      );
      const below = top + height - box.bottom - 16;
      const above = box.top - top - 16;
      const desired = searchLabel
        ? 360
        : Math.min(320, options.length * 44 + 14);
      const up = below < desired && above > below;
      const available = Math.min(
        height - 20,
        Math.max(150, up ? above : below),
      );
      menu.style.width = w + "px";
      menu.style.maxHeight = Math.min(desired, available) + "px";
      if (searchLabel && up) menu.style.height = menu.style.maxHeight;
      else menu.style.height = "auto";
      menu.style.left =
        Math.max(left + 10, Math.min(box.left, left + width - w - 10)) + "px";
      const y = up ? box.top - 6 - menu.offsetHeight : box.bottom + 6;
      menu.style.top =
        Math.max(top + 10, Math.min(y, top + height - menu.offsetHeight - 10)) +
        "px";
    }
    function outside(e: Event) {
      const target = e.target as Node;
      if (!menu.contains(target) && !anchor.contains(target)) close();
    }
    function scroll(e: Event) {
      if (!menu.contains(e.target as Node)) position();
    }
    position();
    (search.current ?? anchor).focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    observer.observe(menu);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [mounted, open, searchLabel, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = list.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (el && !pointer.current) el.scrollIntoView({ block: "nearest" });
  }, [active, open, query]);

  function keys(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
    pointer.current = false;
    const fromSearch = e.target === search.current;
    const last = shown.length - 1;
    if (e.key === "Tab" && open) {
      close(fromSearch);
      return;
    }
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      close(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!open) show();
      else
        setActive(
          Math.max(
            0,
            Math.min(last, active + (e.key === "ArrowDown" ? 1 : -1)),
          ),
        );
    } else if (open && !fromSearch && (e.key === "Home" || e.key === "End")) {
      setActive(e.key === "Home" ? 0 : last);
    } else if (open && (e.key === "Enter" || (!fromSearch && e.key === " "))) {
      if (shown[active]) choose(shown[active]);
    } else if (!searchLabel && e.key.length === 1 && e.key !== " ") {
      const now = performance.now();
      const text =
        (now - typed.current.at < 650 ? typed.current.text : "") +
        e.key.toLowerCase();
      typed.current = { text, at: now };
      const i = options.findIndex((o) =>
        o.label.toLowerCase().startsWith(text),
      );
      if (i >= 0) show(i);
    } else return;
    e.preventDefault();
  }

  const current = open && shown[active] ? id + "-" + active : undefined;
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={"control-picker " + className}
        role={searchLabel ? undefined : "combobox"}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={searchLabel ? undefined : current}
        disabled={disabled}
        onKeyDown={keys}
        onClick={() => (open ? close() : show())}
      >
        {searchLabel && <Plus size={16} />}
        <span>{selected?.label ?? label}</span>
        <ChevronDown size={16} />
      </button>
      {mounted &&
        createPortal(
          <div
            ref={popup}
            className="control-menu"
            data-open={open}
            inert={!open}
            onKeyDown={keys}
          >
            {searchLabel && (
              <div className="control-find">
                <Search size={17} />
                <TextInput
                  ref={search}
                  role="combobox"
                  aria-expanded={open}
                  aria-controls={id}
                  aria-activedescendant={current}
                  aria-autocomplete="list"
                  autoComplete="off"
                  aria-label={searchLabel}
                  placeholder="Find a tool…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                    if (list.current) list.current.scrollTop = 0;
                  }}
                />
              </div>
            )}
            <div
              id={id}
              ref={list}
              role="listbox"
              aria-label={open ? label + " options" : undefined}
            >
              {shown.map((option, i) => {
                const { Icon, group } = option;
                return (
                  <div key={option.value} role="presentation">
                    {group && group !== shown[i - 1]?.group && (
                      <div className="control-group">{group}</div>
                    )}
                    <div
                      role="option"
                      id={id + "-" + i}
                      aria-selected={value === option.value}
                      data-active={active === i}
                      onPointerMove={(e) => {
                        if (e.pointerType === "mouse") {
                          pointer.current = true;
                          setActive(i);
                        }
                      }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(option)}
                    >
                      {Icon && <Icon size={17} />}
                      <span>{option.label}</span>
                      {option.value === value && <Check size={16} />}
                    </div>
                  </div>
                );
              })}
            </div>
            {!shown.length && <div role="status">No matching tools.</div>}
          </div>,
          trigger.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}

const tools = Object.entries(groups).flatMap(([group, ids]) =>
  ids.map((value) => {
    const { label, Icon } = spec(value);
    return { label, value, group, Icon };
  }),
);
const nextTools = tools.filter((o) => !generates(o.value));

export function ToolPicker({
  onSelect,
  count,
}: {
  onSelect: (id: string) => void;
  count?: number;
}) {
  const bookmark = count === undefined;
  const full = !bookmark && count >= 12;
  return (
    <Picker
      className={bookmark ? "" : "add-next"}
      label={bookmark ? "Add a tool" : full ? "12 step limit" : "Add step"}
      options={bookmark ? tools : nextTools}
      disabled={full}
      onSelect={onSelect}
      searchLabel={bookmark ? "Find a tool to bookmark" : "Find a tool to add"}
    />
  );
}
