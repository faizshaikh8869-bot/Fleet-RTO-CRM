"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";

type Theme = "light" | "dark";

const STORAGE_KEY = "fleet-rto-theme";
const listeners = new Set<() => void>();
let currentTheme: Theme = "light";

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Theme {
  return currentTheme;
}

function getServerSnapshot(): Theme {
  return "light";
}

function applyTheme(next: Theme) {
  currentTheme = next;
  document.documentElement.classList.toggle("dark", next === "dark");
  listeners.forEach((listener) => listener());
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    let stored: string | null = null;

    try {
      stored = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private or embedded contexts.
    }

    applyTheme(stored === "dark" ? "dark" : "light");
  }, []);

  function handleToggle() {
    const next: Theme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(next);

    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isDark}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 font-label text-label-md text-[var(--muted-foreground)] transition-colors duration-state-change ease-state-change hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
    >
      <Icon name={isDark ? "sun" : "moon"} className="h-[18px] w-[18px]" />
      <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
    </button>
  );
}
