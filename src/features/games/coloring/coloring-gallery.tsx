"use client";

import Link from "next/link";
import { useState } from "react";
import {
  COLORING_CATEGORIES,
  COLORING_PAGES,
  type ColoringCategoryId,
} from "./catalog";

export type ColoringProgressSummary = {
  status: string;
  progress_percent: number;
  completions_count: number;
};

export function ColoringGallery({
  progressByPage,
}: {
  progressByPage: Record<string, ColoringProgressSummary>;
}) {
  const [category, setCategory] = useState<ColoringCategoryId | "all">("all");

  const visiblePages =
    category === "all"
      ? COLORING_PAGES
      : COLORING_PAGES.filter((p) => p.category === category);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/kid/games"
            className="kid-touch inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2 text-sm font-extrabold text-white hover:bg-white/25"
          >
            ← Play &amp; Learn
          </Link>
          <h1 className="mt-3 text-3xl font-black text-white">🎨 Colouring Studio</h1>
          <p className="mt-0.5 text-base font-semibold text-white/80">
            Pick a category and tap any picture to start colouring!
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Colouring categories"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={category === "all"}
          onClick={() => setCategory("all")}
          className={`kid-touch min-h-12 rounded-2xl px-4 text-base font-extrabold transition-colors ${
            category === "all"
              ? "bg-star text-sky-night shadow"
              : "bg-white/15 text-white hover:bg-white/25"
          }`}
        >
          ✨ All ({COLORING_PAGES.length})
        </button>
        {COLORING_CATEGORIES.map((cat) => {
          const count = COLORING_PAGES.filter((p) => p.category === cat.id).length;
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat.id)}
              className={`kid-touch min-h-12 rounded-2xl px-4 text-base font-extrabold transition-colors ${
                active
                  ? "bg-star text-sky-night shadow"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {cat.icon} {cat.labelEn} ({count})
            </button>
          );
        })}
      </div>

      {/* Page Cards */}
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visiblePages.map((page) => {
          const prog = progressByPage[page.id];
          const isInProgress = prog?.status === "in_progress" && prog.progress_percent > 0;
          const isFinished = (prog?.completions_count ?? 0) > 0;
          const catMeta = COLORING_CATEGORIES.find((c) => c.id === page.category);

          return (
            <li key={page.id}>
              <Link
                href={`/kid/games/coloring/${page.id}`}
                className="kid-touch group flex h-full flex-col overflow-hidden rounded-3xl bg-white p-3 shadow-lg transition-transform hover:scale-[1.02]"
              >
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-paper p-2 ring-1 ring-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={page.file}
                    alt={page.titleEn}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
                  />
                  {isInProgress ? (
                    <span className="absolute right-2 top-2 rounded-full bg-star px-2.5 py-0.5 text-xs font-black text-sky-night shadow">
                      In progress
                    </span>
                  ) : isFinished ? (
                    <span className="absolute right-2 top-2 rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white shadow">
                      Finished ✨
                    </span>
                  ) : null}
                </div>
                <div className="mt-2.5 px-1">
                  <p className="truncate text-lg font-black text-ink">{page.titleEn}</p>
                  <p className="text-xs font-bold text-ink-soft">
                    {catMeta?.icon} {catMeta?.labelEn}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
