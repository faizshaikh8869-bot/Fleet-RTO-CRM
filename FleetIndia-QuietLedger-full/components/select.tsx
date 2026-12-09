"use client";

import { CheckIcon, ChevronUpDownIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import * as React from "react";

import { cn } from "@/lib/utils";

import { commitNativeValue, HIDDEN_NATIVE, mergeRefs, watchNativeValue } from "./native-value";

type Option = { value: string; label: string; disabled: boolean };
type Snapshot = { options: Option[]; value: string; label: string; key: string };

const EMPTY: Snapshot = { options: [], value: "", label: "", key: "" };
/** Lists longer than this get a filter box. */
const SEARCH_FROM = 12;

function snapshot(el: HTMLSelectElement): Snapshot {
  const options = Array.from(el.options, (o) => ({ value: o.value, label: o.text, disabled: o.disabled }));
  const selected = el.selectedIndex >= 0 ? el.options[el.selectedIndex] : null;
  const value = selected?.value ?? "";
  const label = selected?.text ?? "";
  return { options, value, label, key: JSON.stringify([options, value, label]) };
}

/**
 * Our dropdown (#1319). Same API as a native <select> — `value` / `defaultValue`,
 * `onChange(e)` with `e.target.value`, `<option>` children, `name`, `required`,
 * react-hook-form `register` — but the list opens in our design instead of the
 * browser's. Long master lists with search-as-you-type use <Combobox>.
 */
const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, id, disabled, title, "aria-label": ariaLabel, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const nativeRef = React.useRef<HTMLSelectElement | null>(null);
    const triggerRef = React.useRef<HTMLButtonElement | null>(null);
    const listRef = React.useRef<HTMLDivElement | null>(null);
    const [snap, setSnap] = React.useState<Snapshot>(EMPTY);
    const [open, setOpen] = React.useState(false);
    const [active, setActive] = React.useState(-1);
    const listId = React.useId();
    const [query, setQuery] = React.useState("");
    const typeahead = React.useRef({ text: "", at: 0 });
    const setRefs = React.useMemo(() => mergeRefs(nativeRef, ref), [ref]);

    const read = React.useCallback(() => {
      const el = nativeRef.current;
      if (!el) return;
      const next = snapshot(el);
      setSnap((prev) => (prev.key === next.key ? prev : next));
    }, []);

    React.useLayoutEffect(() => {
      const el = nativeRef.current;
      if (!el) return;
      const stop = watchNativeValue(el, read);
      const observer = new MutationObserver(read);
      observer.observe(el, { childList: true, subtree: true, characterData: true, attributes: true });
      return () => {
        stop();
        observer.disconnect();
      };
    }, [read]);
    // A controlled `value` is applied by React through option.selected, which no
    // listener sees — re-read after every render (cheap, and a no-op when equal).
    React.useLayoutEffect(read);

    const visible = React.useMemo(() => {
      const q = query.trim().toLowerCase();
      return snap.options
        .map((option, index) => ({ option, index }))
        .filter(({ option }) => !q || option.label.toLowerCase().includes(q));
    }, [snap.options, query]);

    const pick = (index: number) => {
      const el = nativeRef.current;
      const option = snap.options[index];
      if (!el || !option || option.disabled) return;
      commitNativeValue(el, option.value);
      setOpen(false);
      triggerRef.current?.focus();
    };

    const openList = () => {
      if (disabled) return;
      setQuery("");
      const current = snap.options.findIndex((o) => o.value === snap.value && !o.disabled);
      setActive(current >= 0 ? current : snap.options.findIndex((o) => !o.disabled));
      setOpen(true);
    };

    const move = (from: number, step: number) => {
      const indexes = visible.filter((v) => !v.option.disabled).map((v) => v.index);
      if (!indexes.length) return from;
      const at = indexes.indexOf(from);
      if (at < 0) return step > 0 ? indexes[0] : indexes[indexes.length - 1];
      return indexes[Math.min(indexes.length - 1, Math.max(0, at + step))];
    };

    const jumpTo = (key: string) => {
      const now = Date.now();
      const t = typeahead.current;
      t.text = now - t.at < 700 ? t.text + key.toLowerCase() : key.toLowerCase();
      t.at = now;
      const found = snap.options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(t.text));
      return found;
    };

    React.useEffect(() => {
      if (open) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
    }, [open, active]);

    const onTriggerKey = (e: React.KeyboardEvent) => {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const found = jumpTo(e.key);
        if (found >= 0 && nativeRef.current) commitNativeValue(nativeRef.current, snap.options[found].value);
      }
    };

    const onListKey = (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") setActive((a) => move(a, 1));
      else if (e.key === "ArrowUp") setActive((a) => move(a, -1));
      else if (e.key === "Home") setActive(move(-1, 1));
      else if (e.key === "End") setActive(move(-1, -1));
      else if (e.key === "Enter" || (e.key === " " && snap.options.length <= SEARCH_FROM)) pick(active);
      else if (e.key === "Tab") setOpen(false);
      else if (e.key.length === 1 && snap.options.length <= SEARCH_FROM && !e.metaKey && !e.ctrlKey) {
        const found = jumpTo(e.key);
        if (found >= 0) setActive(found);
      } else return;
      if (e.key !== "Tab") e.preventDefault();
    };

    const searchable = snap.options.length > SEARCH_FROM;
    const selected = snap.options.find((o) => o.value === snap.value);

    return (
      <PopoverPrimitive.Root open={open} onOpenChange={(o) => (o ? openList() : setOpen(false))}>
        <PopoverPrimitive.Anchor asChild>
          <div
            className={cn(
              "relative flex h-10 w-full items-center rounded-lg border border-[var(--input)] sm:h-9 bg-[var(--surface)] text-[13px] transition-colors hover:border-[var(--border-strong)] focus-within:border-[var(--muted-foreground)]",
              open && "border-[var(--muted-foreground)]",
              ariaInvalid && ariaInvalid !== "false" && "border-[var(--danger)]",
              disabled && "cursor-not-allowed opacity-60 hover:border-[var(--input)]",
              className,
            )}
          >
            <select
              ref={setRefs}
              disabled={disabled}
              tabIndex={-1}
              aria-hidden
              className={HIDDEN_NATIVE}
              onFocus={() => triggerRef.current?.focus()}
              {...props}
            >
              {children}
            </select>
            <PopoverPrimitive.Trigger asChild>
              <button
                ref={triggerRef}
                type="button"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                id={id}
                title={title}
                disabled={disabled}
                aria-label={ariaLabel}
                aria-invalid={ariaInvalid}
                aria-haspopup="listbox"
                onKeyDown={onTriggerKey}
                className="relative flex h-full w-full min-w-0 items-center gap-2 rounded-[inherit] bg-transparent pl-2.5 pr-1.5 text-left outline-none disabled:cursor-not-allowed"
              >
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    (!snap.label || selected?.disabled) && "text-[var(--muted-foreground)]",
                  )}
                >
                  {snap.label || "\u00a0"}
                </span>
                <ChevronUpDownIcon
                  className={cn("h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)] transition-transform duration-[180ms] ease-[cubic-bezier(0.2,0.7,0.2,1)]", open && "scale-y-[-1]")}
                />
              </button>
            </PopoverPrimitive.Trigger>
          </div>
        </PopoverPrimitive.Anchor>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              (searchable ? listRef.current?.parentElement?.querySelector("input") : listRef.current)?.focus();
            }}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="z-50 min-w-[var(--radix-popover-trigger-width)] max-w-[min(28rem,calc(100vw-16px))] rounded-lg bg-[var(--surface)] p-1 text-[13px] text-[var(--foreground)] shadow-border-elevated outline-none animate-popover"
          >
            {searchable && (
              <div className="-mx-1 -mt-1 mb-1 flex items-center gap-1.5 border-b border-[var(--border)] px-2.5">
                <MagnifyingGlassIcon className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && active < 0) {
                      e.preventDefault();
                      const first = visible.find((v) => !v.option.disabled);
                      if (first) pick(first.index);
                      return;
                    }
                    onListKey(e);
                  }}
                  placeholder="Search…"
                  className="h-8 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--muted-foreground)]"
                />
              </div>
            )}
            <div
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={id}
              onKeyDown={onListKey}
              className="max-h-[min(18rem,var(--radix-popover-content-available-height))] overflow-y-auto outline-none"
            >
              {visible.length === 0 && (
                <div className="px-2 py-3 text-center text-[var(--muted-foreground)]">No matches</div>
              )}
              {visible.map(({ option, index }) => (
                <div
                  key={`${index}-${option.value}`}
                  role="option"
                  aria-selected={option === selected}
                  aria-disabled={option.disabled || undefined}
                  data-active={index === active}
                  onMouseMove={() => !option.disabled && index !== active && setActive(index)}
                  onClick={() => pick(index)}
                  className={cn(
                    "flex cursor-pointer select-none items-center gap-2 rounded-md py-1.5 pl-2 pr-3 transition-colors duration-100",
                    index === active && "bg-[var(--muted)]",
                    option === selected && "font-medium",
                    option.disabled && "cursor-not-allowed opacity-40",
                  )}
                >
                  <CheckIcon
                    className={cn("h-3.5 w-3.5 shrink-0 text-[var(--accent)] transition-opacity duration-150", option === selected ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">{option.label || "\u00a0"}</span>
                </div>
              ))}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    );
  },
);
Select.displayName = "Select";

export { Select };
