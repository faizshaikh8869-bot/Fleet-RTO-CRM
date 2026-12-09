"use client";

import { CheckCircleIcon, ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * #1658 - one small toast for "it happened" messages, with an optional Undo.
 *
 * - A line under the message runs out over `durationMs` (default 6 s). Hovering or focusing the toast pauses it, so
 *   there is time to read it or press Undo.
 * - `action` (Undo): runs `onClick`, closes the toast and cancels `onDone`.
 * - `onDone`: runs once when the toast ends any other way (timer ran out, or the X was pressed). Use it to commit
 *   something that was only pretended until now (a delete that can still be undone).
 * Reduce motion: no slide, and the line still counts down so people know when it ends.
 */
export type ToastInput = {
  message: string;
  tone?: "success" | "neutral" | "error";
  action?: { label: string; onClick: () => void };
  onDone?: () => void | Promise<void>;
  durationMs?: number;
};

type ToastItem = ToastInput & { id: number };

const ToastContext = React.createContext<((t: ToastInput) => void) | null>(null);

export function useToast(): (t: ToastInput) => void {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const nextId = React.useRef(1);

  const show = React.useCallback((t: ToastInput) => {
    setItems((prev) => [...prev, { ...t, id: nextId.current++ }]);
  }, []);
  const remove = React.useCallback((id: number) => setItems((prev) => prev.filter((x) => x.id !== id)), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2 max-sm:bottom-20"
      >
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onClose={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: (id: number) => void }) {
  const duration = item.durationMs ?? 6000;
  const [paused, setPaused] = React.useState(false);
  const remaining = React.useRef(duration);
  const startedAt = React.useRef<number | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const finished = React.useRef(false);

  const finish = React.useCallback(
    (viaAction: boolean) => {
      if (finished.current) return;
      finished.current = true;
      if (timer.current) clearTimeout(timer.current);
      onClose(item.id);
      if (!viaAction) void item.onDone?.();
    },
    [item, onClose],
  );

  // run the countdown; pausing keeps what is left and resuming continues from there
  React.useEffect(() => {
    if (paused) {
      if (startedAt.current !== null) remaining.current -= Date.now() - startedAt.current;
      startedAt.current = null;
      if (timer.current) clearTimeout(timer.current);
      return;
    }
    startedAt.current = Date.now();
    timer.current = setTimeout(() => finish(false), Math.max(0, remaining.current));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [paused, finish]);

  const Icon = item.tone === "error" ? ExclamationTriangleIcon : CheckCircleIcon;
  return (
    <div
      role="status"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      style={{ ["--toast-ms" as string]: `${duration}ms` }}
      className={cn(
        "toast-in pointer-events-auto overflow-hidden rounded-xl bg-[var(--foreground)] text-[var(--background)] shadow-border-elevated",
        paused && "toast-paused",
      )}
    >
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]">
        <Icon className={cn("h-4 w-4 shrink-0", item.tone === "error" ? "text-[var(--danger)]" : "text-[var(--success)]")} />
        <span className="min-w-0 flex-1">{item.message}</span>
        {item.action && (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick();
              finish(true);
            }}
            className="shrink-0 rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--background)] underline-offset-2 transition-colors hover:bg-white/15 hover:underline"
          >
            {item.action.label}
          </button>
        )}
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => finish(false)}
          className="shrink-0 rounded-md p-1 text-[var(--background)]/70 transition-colors hover:bg-white/15 hover:text-[var(--background)]"
        >
          <XMarkIcon className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="h-[2px] bg-white/15">
        <div className="toast-life h-full bg-[var(--accent)]" />
      </div>
    </div>
  );
}
