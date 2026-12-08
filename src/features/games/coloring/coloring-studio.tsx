"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { completeGameRoundAction, saveGameProgressAction } from "../actions";
import { usePencilInput, type PencilSample } from "../input/use-pencil-input";
import type { CompleteRoundResult } from "../settings";
import { useGameTime } from "../time-guard";
import type { ColoringPageEntry } from "./catalog";
import { buildRegionMap, regionAt, renderFillsToBuffer, WORK_H, WORK_W, type FillSeed, type RegionMap } from "./flood-fill";
import {
  packColoringState,
  pressureToWidth,
  simplifyPoints,
  unpackColoringState,
  type ColoringAction,
  type ColoringStroke,
  type StrokePoint,
  type StrokeTool,
} from "./stroke-codec";

type ActiveTool = "fill" | StrokeTool;

const PALETTE = [
  { hex: "#ef4444", name: "Red" },
  { hex: "#f97316", name: "Orange" },
  { hex: "#facc15", name: "Sun Yellow" },
  { hex: "#84cc16", name: "Lime" },
  { hex: "#10b981", name: "Emerald" },
  { hex: "#06b6d4", name: "Aqua" },
  { hex: "#3b82f6", name: "Sky Blue" },
  { hex: "#6366f1", name: "Indigo" },
  { hex: "#a855f7", name: "Purple" },
  { hex: "#ec4899", name: "Pink" },
  { hex: "#fda4af", name: "Peach Pink" },
  { hex: "#fcd34d", name: "Warm Gold" },
  { hex: "#92400e", name: "Brown" },
  { hex: "#d6b892", name: "Sand" },
  { hex: "#64748b", name: "Slate" },
  { hex: "#ffffff", name: "White" },
] as const;

const SIZES = [
  { label: "S", size: 10 },
  { label: "M", size: 22 },
  { label: "L", size: 38 },
] as const;

const TOOLS: ReadonlyArray<{ id: ActiveTool; icon: string; label: string }> = [
  { id: "fill", icon: "🪣", label: "Fill" },
  { id: "crayon", icon: "🖍️", label: "Crayon" },
  { id: "marker", icon: "🖌️", label: "Marker" },
  { id: "rainbow", icon: "🌈", label: "Rainbow" },
  { id: "eraser", icon: "🧽", label: "Eraser" },
];

const SAVE_DEBOUNCE_MS = 10_000;

/** Draw a single stroke onto the stroke canvas context. */
function drawStroke(ctx: CanvasRenderingContext2D, stroke: ColoringStroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000000";
    ctx.globalAlpha = 1;
  } else {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = stroke.tool === "crayon" ? 0.82 : 0.96;
  }

  if (pts.length === 1) {
    const r = pressureToWidth(stroke.size, pts[0].p, true) / 2;
    ctx.fillStyle = stroke.tool === "rainbow" ? "hsl(0, 92%, 55%)" : stroke.color;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const width = pressureToWidth(stroke.size, curr.p, true);
    ctx.lineWidth = width;
    if (stroke.tool === "rainbow") {
      const hue = (i * 14) % 360;
      ctx.strokeStyle = `hsl(${hue}, 92%, 55%)`;
    } else if (stroke.tool !== "eraser") {
      ctx.strokeStyle = stroke.color;
    }

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();

    // Subtle crayon texture grain
    if (stroke.tool === "crayon") {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = Math.max(2, width * 0.45);
      ctx.beginPath();
      ctx.moveTo(prev.x + 1.5, prev.y - 1.5);
      ctx.lineTo(curr.x - 1.5, curr.y + 1.5);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function ColoringStudio({
  page,
  initialState,
  dailyBonusCap,
}: {
  page: ColoringPageEntry;
  initialState: unknown;
  dailyBonusCap: number;
}) {
  const gameTime = useGameTime();
  const [tool, setTool] = useState<ActiveTool>("fill");
  const [color, setColor] = useState<string>(PALETTE[0].hex);
  const [brushSize, setBrushSize] = useState<number>(SIZES[1].size);

  const [actions, setActions] = useState<ColoringAction[]>(() => unpackColoringState(initialState));
  const [redoStack, setRedoStack] = useState<ColoringAction[]>([]);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [saveLabel, setSaveLabel] = useState<string>("");
  const [doneResult, setDoneResult] = useState<CompleteRoundResult | null>(null);
  const [finishing, setFinishing] = useState(false);

  const fillCanvasRef = useRef<HTMLCanvasElement>(null);
  const strokeCanvasRef = useRef<HTMLCanvasElement>(null);
  const lineCanvasRef = useRef<HTMLCanvasElement>(null);
  const regionMapRef = useRef<RegionMap | null>(null);

  const liveStrokeRef = useRef<{
    tool: StrokeTool;
    color: string;
    size: number;
    points: StrokePoint[];
    isPen: boolean;
  } | null>(null);

  const actionsRef = useRef(actions);
  const dirtyRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    actionsRef.current = actions;
  }, [actions]);

  const flushSave = useCallback(async () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const current = actionsRef.current;
    const packed = packColoringState(current);
    const pct = Math.min(95, Math.max(5, current.length * 8));
    setSaveLabel("Saving…");
    const res = await saveGameProgressAction({
      gameType: "coloring",
      itemKey: page.id,
      progressPercent: current.length === 0 ? 0 : pct,
      state: packed,
    });
    setSaveLabel(res.ok ? "Saved ✓" : "");
  }, [page.id]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveLabel("");
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void flushSave();
    }, SAVE_DEBOUNCE_MS);
  }, [flushSave]);

  // Register flush with Time Guard + visibilitychange
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") void flushSave();
    };
    document.addEventListener("visibilitychange", onVis);
    const unregister = gameTime?.registerFlushHandler(flushSave);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      unregister?.();
      if (debounceTimerRef.current !== null) window.clearTimeout(debounceTimerRef.current);
    };
  }, [gameTime, flushSave]);

  // Replay all fill + stroke actions onto the two drawing canvases (zero bitmap undo stacks!)
  const replayAll = useCallback((list: readonly ColoringAction[]) => {
    const map = regionMapRef.current;
    const fillCanvas = fillCanvasRef.current;
    const strokeCanvas = strokeCanvasRef.current;
    if (!map || !fillCanvas || !strokeCanvas) return;

    const fills: FillSeed[] = [];
    const strokes: ColoringStroke[] = [];
    for (const act of list) {
      if (act.kind === "fill") fills.push(act.fill);
      else strokes.push(act.stroke);
    }

    const fillCtx = fillCanvas.getContext("2d");
    if (fillCtx) {
      const buf = renderFillsToBuffer(map, fills);
      fillCtx.putImageData(new ImageData(new Uint8ClampedArray(buf), WORK_W, WORK_H), 0, 0);
    }

    const strokeCtx = strokeCanvas.getContext("2d");
    if (strokeCtx) {
      strokeCtx.clearRect(0, 0, WORK_W, WORK_H);
      for (const s of strokes) {
        drawStroke(strokeCtx, s);
      }
    }
  }, []);

  // Load line art into the top multiply canvas and build the region map once.
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const lineCanvas = lineCanvasRef.current;
      if (!lineCanvas) return;
      const ctx = lineCanvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      // White background + centered contain framing with comfortable margins
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, WORK_W, WORK_H);
      const pad = 32;
      const maxW = WORK_W - pad * 2;
      const maxH = WORK_H - pad * 2;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const dx = (WORK_W - drawW) / 2;
      const dy = (WORK_H - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const imageData = ctx.getImageData(0, 0, WORK_W, WORK_H);
      regionMapRef.current = buildRegionMap(imageData.data, WORK_W, WORK_H, {
        darkThreshold: 185,
        dilateRadius: 1,
      });

      setReady(true);
      replayAll(actionsRef.current);
    };
    img.onerror = () => {
      if (!cancelled) setLoadError(true);
    };
    img.src = page.file;
    return () => {
      cancelled = true;
    };
  }, [page.file, replayAll]);

  // Replay whenever undo/redo/clear changes actions after initial load.
  useEffect(() => {
    if (ready) replayAll(actions);
  }, [actions, ready, replayAll]);

  const handleStart = useCallback(
    (sample: PencilSample) => {
      if (!ready) return;
      setConfirmClear(false);

      if (tool === "fill") {
        const map = regionMapRef.current;
        if (!map) return;
        const rid = regionAt(map, sample.x, sample.y);
        if (rid === 0) return;
        const nextAction: ColoringAction = {
          kind: "fill",
          fill: { x: Math.round(sample.x), y: Math.round(sample.y), color },
        };
        setActions((prev) => [...prev, nextAction]);
        setRedoStack([]);
        scheduleSave();
        return;
      }

      const pt: StrokePoint = {
        x: sample.x,
        y: sample.y,
        p: sample.isPen ? sample.pressure : 0.5,
      };
      liveStrokeRef.current = {
        tool,
        color,
        size: brushSize,
        points: [pt],
        isPen: sample.isPen,
      };

      const ctx = strokeCanvasRef.current?.getContext("2d");
      if (ctx) {
        drawStroke(ctx, { tool, color, size: brushSize, points: [pt] });
      }
    },
    [ready, tool, color, brushSize, scheduleSave],
  );

  const handleMove = useCallback((samples: PencilSample[]) => {
    const live = liveStrokeRef.current;
    if (!live) return;
    const ctx = strokeCanvasRef.current?.getContext("2d");
    for (const s of samples) {
      const prev = live.points[live.points.length - 1];
      const nextPt: StrokePoint = {
        x: s.x,
        y: s.y,
        p: live.isPen ? s.pressure : 0.5,
      };
      live.points.push(nextPt);
      if (ctx && prev) {
        drawStroke(ctx, {
          tool: live.tool,
          color: live.color,
          size: live.size,
          points: [prev, nextPt],
        });
      }
    }
  }, []);

  const handleEnd = useCallback(() => {
    const live = liveStrokeRef.current;
    if (!live) return;
    liveStrokeRef.current = null;
    const simplified = simplifyPoints(live.points, 1.6);
    if (simplified.length === 0) return;

    const nextAction: ColoringAction = {
      kind: "stroke",
      stroke: {
        tool: live.tool,
        color: live.color,
        size: live.size,
        points: simplified,
      },
    };
    setActions((prev) => [...prev, nextAction]);
    setRedoStack([]);
    scheduleSave();
  }, [scheduleSave]);

  const pencil = usePencilInput({
    workWidth: WORK_W,
    workHeight: WORK_H,
    onStart: handleStart,
    onMove: handleMove,
    onEnd: handleEnd,
    disabled: !ready || finishing,
  });

  const handleUndo = () => {
    if (actions.length === 0) return;
    const last = actions[actions.length - 1];
    setActions((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
    scheduleSave();
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setActions((prev) => [...prev, restored]);
    scheduleSave();
  };

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    setActions([]);
    setRedoStack([]);
    scheduleSave();
  };

  const handleSavePicture = async () => {
    const fillC = fillCanvasRef.current;
    const strokeC = strokeCanvasRef.current;
    const lineC = lineCanvasRef.current;
    if (!fillC || !strokeC || !lineC) return;

    const out = document.createElement("canvas");
    out.width = WORK_W;
    out.height = WORK_H;
    const ctx = out.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, WORK_W, WORK_H);
    ctx.drawImage(fillC, 0, 0);
    ctx.drawImage(strokeC, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(lineC, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
    if (!blob) return;

    const fileName = `${page.id}-artwork.png`;
    const file = new File([blob], fileName, { type: "image/png" });

    // Prefer iPad Web Share sheet (Save Image -> Photos) when available
    if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: page.titleEn });
        return;
      } catch {
        // User cancelled share sheet or unsupported; fall through to download
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleFinish = async () => {
    if (finishing) return;
    setFinishing(true);
    const packed = packColoringState(actionsRef.current);

    // Ensure row is in_progress before completing (so reopened finished pages can complete again).
    await saveGameProgressAction({
      gameType: "coloring",
      itemKey: page.id,
      progressPercent: 95,
      state: packed,
    });
    dirtyRef.current = false;

    const res = await completeGameRoundAction({
      gameType: "coloring",
      itemKey: page.id,
      score: Math.max(1, actionsRef.current.length),
      mode: "coloring",
      state: packed,
    });
    if (res.ok) {
      setDoneResult(res.result);
    }
    setFinishing(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/kid/games/coloring"
            onClick={() => void flushSave()}
            className="kid-touch inline-flex min-h-12 items-center gap-1.5 rounded-2xl bg-white/15 px-4 text-base font-extrabold text-white hover:bg-white/25"
          >
            ← Gallery
          </Link>
          <div className="hidden sm:block">
            <h1 className="text-xl font-black text-white">{page.titleEn}</h1>
            {saveLabel ? <p className="text-xs font-bold text-white/75">{saveLabel}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => pencil.setPencilOnly((v) => !v)}
            aria-pressed={pencil.pencilOnly}
            className={`kid-touch min-h-12 rounded-2xl px-3.5 text-sm font-extrabold transition-colors ${
              pencil.pencilOnly
                ? "bg-star text-sky-night shadow"
                : "bg-white/15 text-white hover:bg-white/25"
            }`}
            title="Ignore finger touches while drawing with Apple Pencil"
          >
            ✏️ {pencil.pencilOnly ? "Pencil only ON" : "Pencil + Finger"}
          </button>

          <button
            type="button"
            onClick={() => void handleSavePicture()}
            disabled={!ready}
            className="kid-touch min-h-12 rounded-2xl bg-white/15 px-3.5 text-sm font-extrabold text-white hover:bg-white/25 disabled:opacity-50"
          >
            📸 Save picture
          </button>

          <button
            type="button"
            onClick={() => void handleFinish()}
            disabled={!ready || finishing || actions.length === 0}
            className={buttonClasses("star", "md", "kid-touch min-h-12 text-base")}
          >
            {finishing ? "Saving…" : "I'm done! ✨"}
          </button>
        </div>
      </div>

      {/* Completion Celebration Banner */}
      {doneResult ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-star-soft p-4 text-amber-950 shadow-lg"
        >
          <p className="text-base font-extrabold">
            🎨 Beautiful artwork!{" "}
            {doneResult.bonus_requested
              ? `Bonus star sent for a grown-up to check (${doneResult.today_requests} of ${doneResult.daily_cap} today)!`
              : doneResult.cap_reached
                ? `Trophy earned! (You've already sent all ${doneResult.daily_cap} bonus requests for today.)`
                : dailyBonusCap === 0
                  ? "Trophy saved!"
                  : "Great colouring!"}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDoneResult(null)}
              className={buttonClasses("secondary", "sm", "kid-touch")}
            >
              Keep colouring
            </button>
            <Link href="/kid/games/coloring" className={buttonClasses("primary", "sm", "kid-touch")}>
              Pick another page
            </Link>
          </div>
        </div>
      ) : null}

      {/* Studio Workspace: Landscape iPad Pro 11" side rails + giant 4:3 canvas */}
      <div className="grid items-start gap-3 lg:grid-cols-[5.5rem_1fr_7.5rem]">
        {/* Left Tool Rail (top row on portrait/phone) */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-3xl bg-white/10 p-2.5 lg:flex-col">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              aria-pressed={tool === t.id}
              className={`kid-touch flex min-h-14 min-w-14 flex-col items-center justify-center rounded-2xl px-2 text-xs font-extrabold transition-colors lg:w-full ${
                tool === t.id
                  ? "bg-star text-sky-night shadow"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              <span aria-hidden="true" className="text-2xl leading-none">
                {t.icon}
              </span>
              <span className="mt-1">{t.label}</span>
            </button>
          ))}

          {tool !== "fill" ? (
            <div className="flex gap-1 lg:w-full lg:justify-between">
              {SIZES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setBrushSize(s.size)}
                  aria-pressed={brushSize === s.size}
                  className={`kid-touch flex h-10 w-10 items-center justify-center rounded-xl text-xs font-black lg:flex-1 ${
                    brushSize === s.size
                      ? "bg-white text-sky-night"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex gap-1.5 lg:mt-2 lg:w-full lg:flex-col">
            <button
              type="button"
              onClick={handleUndo}
              disabled={actions.length === 0}
              aria-label="Undo"
              className="kid-touch min-h-12 min-w-12 rounded-2xl bg-white/15 px-2 text-base font-black text-white hover:bg-white/25 disabled:opacity-40 lg:w-full"
            >
              ↩️
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo"
              className="kid-touch min-h-12 min-w-12 rounded-2xl bg-white/15 px-2 text-base font-black text-white hover:bg-white/25 disabled:opacity-40 lg:w-full"
            >
              ↪️
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={actions.length === 0}
              className={`kid-touch min-h-12 rounded-2xl px-2 text-xs font-black disabled:opacity-40 lg:w-full ${
                confirmClear
                  ? "bg-rose-500 text-white"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {confirmClear ? "Sure?" : "🗑️"}
            </button>
          </div>
        </div>

        {/* Center 3-Layer Canvas */}
        <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-4 ring-white/20">
          <div
            {...pencil.bind}
            className="draw-surface relative aspect-[4/3] w-full cursor-crosshair bg-white"
            role="application"
            aria-label={`Colouring canvas for ${page.titleEn}`}
          >
            {/* Layer 1: Paint-bucket fills */}
            <canvas
              ref={fillCanvasRef}
              width={WORK_W}
              height={WORK_H}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            {/* Layer 2: Freehand Apple Pencil / finger strokes */}
            <canvas
              ref={strokeCanvasRef}
              width={WORK_W}
              height={WORK_H}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            {/* Layer 3: Crisp black line-art on top with multiply blend */}
            <canvas
              ref={lineCanvasRef}
              width={WORK_W}
              height={WORK_H}
              className="pointer-events-none absolute inset-0 h-full w-full mix-blend-multiply"
            />

            {!ready && !loadError ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-lg font-extrabold text-sky-night">
                Getting your page ready… 🎨
              </div>
            ) : null}
            {loadError ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center text-lg font-bold text-rose-700">
                Couldn&apos;t load this colouring page. Try another one!
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Color Palette Rail (bottom dock on portrait/phone) */}
        <div
          aria-label="Colour palette"
          className="grid grid-cols-8 gap-2 rounded-3xl bg-white/10 p-2.5 lg:grid-cols-2"
        >
          {PALETTE.map((swatch) => {
            const selected = color === swatch.hex && tool !== "eraser" && tool !== "rainbow";
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.name}
                aria-pressed={selected}
                onClick={() => {
                  setColor(swatch.hex);
                  if (tool === "eraser" || tool === "rainbow") setTool("fill");
                }}
                style={{ backgroundColor: swatch.hex }}
                className={`kid-touch aspect-square min-h-11 w-full rounded-full border-2 transition-transform active:scale-95 ${
                  selected
                    ? "scale-110 border-star ring-4 ring-white"
                    : "border-white/70 hover:scale-105"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Attribution footer (subtle, kid-friendly) */}
      <p className="text-center text-xs font-semibold text-white/60">
        Illustration: {page.author} ({page.license})
      </p>
    </div>
  );
}
