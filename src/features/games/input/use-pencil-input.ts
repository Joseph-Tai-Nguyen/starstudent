"use client";

import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export type PencilSample = {
  x: number;
  y: number;
  pressure: number;
  isPen: boolean;
};

type UsePencilInputOptions = {
  /** Logical canvas width & height that samples are mapped into. */
  workWidth: number;
  workHeight: number;
  onStart: (sample: PencilSample) => void;
  onMove: (samples: PencilSample[]) => void;
  onEnd: () => void;
  disabled?: boolean;
};

/**
 * Shared Pointer Events hook optimized for iPad Pro + Apple Pencil.
 * - Maps client coordinates into fixed logical canvas space.
 * - Feature-detects getCoalescedEvents() for 120 Hz ProMotion smoothness.
 * - Auto-enables Palm Rejection ("Pencil only") once an Apple Pencil touches
 *   the surface, while letting users toggle back to finger drawing anytime.
 */
export function usePencilInput({
  workWidth,
  workHeight,
  onStart,
  onMove,
  onEnd,
  disabled = false,
}: UsePencilInputOptions) {
  const [penDetected, setPenDetected] = useState(false);
  const [pencilOnly, setPencilOnly] = useState(false);
  const activePointerId = useRef<number | null>(null);

  const toSample = useCallback(
    (
      el: HTMLElement,
      clientX: number,
      clientY: number,
      pressure: number,
      pointerType: string,
    ): PencilSample => {
      const rect = el.getBoundingClientRect();
      const x = rect.width > 0 ? ((clientX - rect.left) / rect.width) * workWidth : 0;
      const y = rect.height > 0 ? ((clientY - rect.top) / rect.height) * workHeight : 0;
      const isPen = pointerType === "pen";
      return {
        x: Math.max(0, Math.min(workWidth, x)),
        y: Math.max(0, Math.min(workHeight, y)),
        pressure: isPen ? (pressure > 0 ? pressure : 0.5) : 0.5,
        isPen,
      };
    },
    [workWidth, workHeight],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (disabled) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      const isPen = e.pointerType === "pen";
      if (isPen && !penDetected) {
        setPenDetected(true);
        setPencilOnly(true);
      }

      // Palm rejection: ignore finger/palm touches when Pencil-only mode is on.
      if (pencilOnly && e.pointerType === "touch") return;
      if (activePointerId.current !== null) return;

      e.preventDefault();
      activePointerId.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      const sample = toSample(e.currentTarget, e.clientX, e.clientY, e.pressure, e.pointerType);
      onStart(sample);
    },
    [disabled, penDetected, pencilOnly, toSample, onStart],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (disabled || activePointerId.current !== e.pointerId) return;
      e.preventDefault();

      const el = e.currentTarget;
      const nativeEvt = e.nativeEvent as PointerEvent & {
        getCoalescedEvents?: () => PointerEvent[];
      };
      const coalesced =
        typeof nativeEvt.getCoalescedEvents === "function" ? nativeEvt.getCoalescedEvents() : null;

      if (coalesced && coalesced.length > 0) {
        const samples = coalesced.map((ce) =>
          toSample(el, ce.clientX, ce.clientY, ce.pressure, ce.pointerType),
        );
        onMove(samples);
      } else {
        onMove([toSample(el, e.clientX, e.clientY, e.pressure, e.pointerType)]);
      }
    },
    [disabled, toSample, onMove],
  );

  const finishPointer = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      onEnd();
    },
    [onEnd],
  );

  return {
    penDetected,
    pencilOnly,
    setPencilOnly,
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishPointer,
      onPointerCancel: finishPointer,
    },
  };
}
