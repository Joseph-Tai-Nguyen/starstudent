"use client";

import type { MathVisual } from "./engine";

export function MathVisualAid({ visual }: { visual: MathVisual }) {
  if (visual.kind === "count") {
    return (
      <div
        aria-label={`${visual.count} items to count`}
        className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-3 rounded-2xl bg-sky-50 p-4"
      >
        {Array.from({ length: visual.count }).map((_, i) => (
          <span key={i} aria-hidden="true" className="select-none text-4xl sm:text-5xl">
            {visual.icon}
          </span>
        ))}
      </div>
    );
  }

  if (visual.kind === "tenframe_add" || visual.kind === "tenframe_sub") {
    const cells = Array.from({ length: 10 }, (_, idx) => {
      if (visual.kind === "tenframe_add") {
        if (idx < visual.a) return "a";
        if (idx < visual.a + visual.b) return "b";
        return "empty";
      }
      if (idx < visual.total - visual.remove) return "a";
      if (idx < visual.total) return "removed";
      return "empty";
    });
    return (
      <div className="mx-auto max-w-sm rounded-2xl bg-paper p-3 ring-2 ring-line">
        <div
          aria-label={
            visual.kind === "tenframe_add"
              ? `Ten-frame showing ${visual.a} gold dots and ${visual.b} blue dots`
              : `Ten-frame showing ${visual.total} dots with ${visual.remove} crossed out`
          }
          className="grid grid-cols-5 gap-2"
        >
          {cells.map((state, i) => (
            <div
              key={i}
              className="flex aspect-square items-center justify-center rounded-xl border-2 border-line bg-white"
            >
              {state === "a" ? (
                <span className="h-8 w-8 rounded-full bg-star shadow-inner sm:h-10 sm:w-10" />
              ) : state === "b" ? (
                <span className="h-8 w-8 rounded-full bg-sky-dusk shadow-inner sm:h-10 sm:w-10" />
              ) : state === "removed" ? (
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-amber-200/70 sm:h-10 sm:w-10">
                  <span className="h-0.5 w-8 rotate-45 bg-ink-soft" />
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visual.kind === "place_value") {
    return (
      <div
        aria-label={`${visual.tens} tens rods and ${visual.ones} ones blocks`}
        className="mx-auto flex max-w-md flex-wrap items-end justify-center gap-4 rounded-2xl bg-indigo-50/70 p-4"
      >
        <div className="flex items-end gap-1.5">
          {Array.from({ length: visual.tens }).map((_, i) => (
            <div
              key={i}
              className="flex h-20 w-4 flex-col justify-between rounded bg-sky-dusk p-0.5"
              title="10"
            >
              {Array.from({ length: 5 }).map((__, seg) => (
                <span key={seg} className="block h-px bg-white/40" />
              ))}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: visual.ones }).map((_, i) => (
            <span key={i} className="h-4 w-4 rounded bg-star ring-1 ring-amber-500" title="1" />
          ))}
        </div>
      </div>
    );
  }

  if (visual.kind === "array") {
    return (
      <div
        aria-label={`${visual.rows} rows of ${visual.cols} stars`}
        className="mx-auto inline-flex flex-col gap-2 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200"
      >
        {Array.from({ length: visual.rows }).map((_, r) => (
          <div key={r} className="flex justify-center gap-2">
            {Array.from({ length: visual.cols }).map((__, c) => (
              <span key={c} aria-hidden="true" className="text-2xl sm:text-3xl">
                ⭐
              </span>
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Fraction pie visual
  const { numerator, denominator } = visual;
  const slices = Array.from({ length: denominator }, (_, i) => {
    const startAngle = (i / denominator) * 2 * Math.PI - Math.PI / 2;
    const endAngle = ((i + 1) / denominator) * 2 * Math.PI - Math.PI / 2;
    const x1 = 50 + 44 * Math.cos(startAngle);
    const y1 = 50 + 44 * Math.sin(startAngle);
    const x2 = 50 + 44 * Math.cos(endAngle);
    const y2 = 50 + 44 * Math.sin(endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    const d = `M 50 50 L ${x1.toFixed(2)} ${y1.toFixed(2)} A 44 44 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
    return { d, filled: i < numerator };
  });

  return (
    <div className="mx-auto flex justify-center">
      <svg
        viewBox="0 0 100 100"
        className="h-28 w-28"
        role="img"
        aria-label={`${numerator} of ${denominator} equal parts shaded`}
      >
        {slices.map((s, idx) => (
          <path
            key={idx}
            d={s.d}
            fill={s.filled ? "#f5b301" : "#ffffff"}
            stroke="#1f1d33"
            strokeWidth="2.5"
          />
        ))}
      </svg>
    </div>
  );
}
