"use client";

import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";

/**
 * Issue #86 — web equivalent of the mobile/office apps' SuccessTick/
 * SuccessCheck (mobile/src/components/SuccessTick.tsx,
 * office/src/components/SuccessCheck.tsx). Same imperative API so a reader
 * familiar with either of those recognizes this immediately:
 * `<SuccessCheck ref={successRef} />`, then
 * `successRef.current?.play(onDone)` in place of navigating away bare.
 * Pure CSS (see globals.css's "success-check" rules), no animation library
 * — consistent with this codebase's existing motion approach (`.animate-
 * rise`, the dialog's `content-in`/`overlay-in`), and already covered by
 * the global prefers-reduced-motion wildcard.
 */
export type SuccessCheckHandle = {
  play: (onDone?: () => void) => void;
};

const HOLD_MS = 550;
const FADE_MS = 180;

export const SuccessCheck = forwardRef<SuccessCheckHandle>((_props, ref) => {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const onDoneRef = useRef<(() => void) | undefined>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useImperativeHandle(ref, () => ({
    play: (onDone) => {
      timers.current.forEach(clearTimeout);
      onDoneRef.current = onDone;
      setClosing(false);
      setVisible(true);
      timers.current = [
        setTimeout(() => setClosing(true), HOLD_MS),
        setTimeout(() => {
          setVisible(false);
          setClosing(false);
          onDoneRef.current?.();
          onDoneRef.current = undefined;
        }, HOLD_MS + FADE_MS),
      ];
    },
  }));

  if (!visible) return null;

  return (
    <div className={`success-check-backdrop${closing ? " success-check-backdrop-out" : ""}`}>
      <div className="success-check-card">
        <CheckCircleIcon className="success-check-icon" />
      </div>
    </div>
  );
});
SuccessCheck.displayName = "SuccessCheck";
