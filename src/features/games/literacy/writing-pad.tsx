"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import type { GameLanguage } from "@/lib/validation";
import { completeGameRoundAction, saveGameProgressAction } from "../actions";
import { pressureToWidth } from "../coloring/stroke-codec";
import { usePencilInput, type PencilSample } from "../input/use-pencil-input";
import type { CompleteRoundResult } from "../settings";
import { isSpeechSupported, speakText, stopSpeech } from "../speech";
import { useGameTime } from "../time-guard";
import { clampReadingLevel, type LiteracyLang, type ReadingLevel } from "./datasets/types";
import { layoutTraceText } from "./glyph-overrides";
import { evaluateTrace, type Point2D, type TraceEvalResult } from "./trace-eval";
import { getWritingPrompts, WRITING_ROUND_LENGTH } from "./writing-items";

const PAD_W = 1000;
const PAD_H = 440;

const INK_COLORS = [
  { hex: "#3b3486", label: "Indigo" },
  { hex: "#db2777", label: "Berry" },
  { hex: "#059669", label: "Emerald" },
] as const;

type TracedStroke = Array<{ x: number; y: number; p: number; isPen: boolean }>;

export type SavedWritingState = {
  index: number;
  roundDone: number;
  mastered: string[];
};

type SavedWritingMap = Partial<Record<`${LiteracyLang}-${ReadingLevel}`, SavedWritingState>>;

function parseSavedWriting(raw: unknown): SavedWritingState {
  if (!raw || typeof raw !== "object") return { index: 0, roundDone: 0, mastered: [] };
  const o = raw as Record<string, unknown>;
  const index = Math.max(0, Math.floor(Number(o.index) || 0));
  const roundDone = Math.max(0, Math.min(WRITING_ROUND_LENGTH - 1, Math.floor(Number(o.roundDone) || 0)));
  const mastered = Array.isArray(o.mastered)
    ? o.mastered.filter((x): x is string => typeof x === "string").slice(0, 60)
    : [];
  return { index, roundDone, mastered };
}

const COPY = {
  en: {
    back: "← Play & Learn",
    title: "✏️ Writing & Tracing",
    levels: ["L1 · ABC", "L2 · abc", "L3 · Words"],
    listen: "🔊 Listen",
    clear: "Try again",
    next: "Next →",
    roundProgress: (done: number, total: number) => `Round: ${done} of ${total}`,
    passed: "Awesome writing! 🌟",
    startDot: "Start at the glowing yellow dot 1! ⭐",
    offPath: "Try staying close to the dotted lines! ✏️",
    keepGoing: "Keep tracing the dotted lines — you're doing great!",
    empty: "Start at dot 1 and trace with your Apple Pencil or finger!",
    doneTitle: "Writing Set Complete!",
    playMore: "Keep tracing 🔄",
    backHub: "Back to Play & Learn",
    saving: "Saving your trophy…",
    pickLabel: "Jump to any letter or word:",
  },
  fr: {
    back: "← Jouer et apprendre",
    title: "✏️ Écriture & Tracé",
    levels: ["N1 · ABC", "N2 · abc", "N3 · Mots"],
    listen: "🔊 Écouter",
    clear: "Effacer",
    next: "Suivant →",
    roundProgress: (done: number, total: number) => `Série : ${done} sur ${total}`,
    passed: "Super écriture ! 🌟",
    startDot: "Commence au point jaune 1 ! ⭐",
    offPath: "Essaie de rester près des pointillés ! ✏️",
    keepGoing: "Continue de suivre les pointillés — bravo !",
    empty: "Commence au point 1 avec ton Apple Pencil ou ton doigt !",
    doneTitle: "Série d'écriture terminée !",
    playMore: "Continuer 🔄",
    backHub: "Retour aux jeux",
    saving: "Enregistrement du trophée…",
    pickLabel: "Choisis une lettre ou un mot :",
  },
} as const;

function renderStrokes(ctx: CanvasRenderingContext2D, strokes: readonly TracedStroke[], color: string) {
  ctx.clearRect(0, 0, PAD_W, PAD_H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  for (const s of strokes) {
    if (s.length === 0) continue;
    if (s.length === 1) {
      const r = pressureToWidth(16, s[0].p, s[0].isPen) / 2;
      ctx.beginPath();
      ctx.arc(s[0].x, s[0].y, r, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    for (let i = 1; i < s.length; i++) {
      ctx.lineWidth = pressureToWidth(16, s[i].p, s[i].isPen);
      ctx.beginPath();
      ctx.moveTo(s[i - 1].x, s[i - 1].y);
      ctx.lineTo(s[i].x, s[i].y);
      ctx.stroke();
    }
  }
}

export function WritingPad({
  preferredLanguage,
  initialLang,
  initialLevel,
  savedStates,
  dailyBonusCap,
}: {
  preferredLanguage: GameLanguage;
  initialLang: LiteracyLang;
  initialLevel: ReadingLevel;
  savedStates: Partial<Record<`${LiteracyLang}-${ReadingLevel}`, unknown>>;
  dailyBonusCap: number;
}) {
  const gameTime = useGameTime();
  const [lang, setLang] = useState<LiteracyLang>(initialLang);
  const [level, setLevel] = useState<ReadingLevel>(initialLevel);
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);

  const [savedMap, setSavedMap] = useState<SavedWritingMap>(() => {
    const out: SavedWritingMap = {};
    for (const [k, v] of Object.entries(savedStates)) {
      out[k as `${LiteracyLang}-${ReadingLevel}`] = parseSavedWriting(v);
    }
    return out;
  });

  const activeKey: `${LiteracyLang}-${ReadingLevel}` = `${lang}-${level}`;
  const currentSaved = useMemo(
    () => savedMap[activeKey] ?? { index: 0, roundDone: 0, mastered: [] },
    [savedMap, activeKey],
  );

  const prompts = useMemo(() => getWritingPrompts(lang, level), [lang, level]);
  const promptIndex = currentSaved.index % prompts.length;
  const prompt = prompts[promptIndex];
  const layout = useMemo(() => layoutTraceText(prompt.text, PAD_W, PAD_H), [prompt.text]);

  const [strokes, setStrokes] = useState<TracedStroke[]>([]);
  const [evalResult, setEvalResult] = useState<TraceEvalResult | null>(null);
  const [itemPassed, setItemPassed] = useState(false);
  const [roundComplete, setRoundComplete] = useState(false);
  const [roundResult, setRoundResult] = useState<CompleteRoundResult | null>(null);
  const [savingRound, setSavingRound] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveStrokeRef = useRef<TracedStroke | null>(null);
  const strokesRef = useRef(strokes);
  const stateRef = useRef({ lang, level, currentSaved });

  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);

  useEffect(() => {
    stateRef.current = { lang, level, currentSaved };
  }, [lang, level, currentSaved]);

  const canSpeak = useMemo(() => isSpeechSupported(), []);
  const t = COPY[lang];

  const clearPad = useCallback(() => {
    setStrokes([]);
    setEvalResult(null);
    setItemPassed(false);
    const ctx = canvasRef.current?.getContext("2d");
    ctx?.clearRect(0, 0, PAD_W, PAD_H);
  }, []);

  const persistState = useCallback(
    async (l: LiteracyLang, lvl: ReadingLevel, next: SavedWritingState) => {
      const key: `${LiteracyLang}-${ReadingLevel}` = `${l}-${lvl}`;
      setSavedMap((prev) => ({ ...prev, [key]: next }));
      const pct = Math.min(99, Math.round((next.roundDone / WRITING_ROUND_LENGTH) * 100));
      await saveGameProgressAction({
        gameType: l === "fr" ? "writing_fr" : "writing_en",
        itemKey: `pad-l${lvl}`,
        progressPercent: pct,
        state: next,
      });
    },
    [],
  );

  // Flush progress on Time's Up
  useEffect(() => {
    if (!gameTime) return;
    return gameTime.registerFlushHandler(async () => {
      const cur = stateRef.current;
      await saveGameProgressAction({
        gameType: cur.lang === "fr" ? "writing_fr" : "writing_en",
        itemKey: `pad-l${cur.level}`,
        progressPercent: Math.min(99, Math.round((cur.currentSaved.roundDone / WRITING_ROUND_LENGTH) * 100)),
        state: cur.currentSaved,
      });
    });
  }, [gameTime]);

  useEffect(() => () => stopSpeech(), []);

  // Redraw ink canvas if ink color changes
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) renderStrokes(ctx, strokes, inkColor);
  }, [strokes, inkColor]);

  const handleStart = useCallback(
    (sample: PencilSample) => {
      if (roundComplete) return;
      const pt = { x: sample.x, y: sample.y, p: sample.pressure, isPen: sample.isPen };
      liveStrokeRef.current = [pt];
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) renderStrokes(ctx, [...strokesRef.current, [pt]], inkColor);
    },
    [roundComplete, inkColor],
  );

  const handleMove = useCallback(
    (samples: PencilSample[]) => {
      const live = liveStrokeRef.current;
      if (!live) return;
      for (const s of samples) {
        live.push({ x: s.x, y: s.y, p: s.pressure, isPen: s.isPen });
      }
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) renderStrokes(ctx, [...strokesRef.current, live], inkColor);
    },
    [inkColor],
  );

  const handleEnd = useCallback(() => {
    const live = liveStrokeRef.current;
    if (!live) return;
    liveStrokeRef.current = null;
    const nextStrokes = [...strokesRef.current, live];
    setStrokes(nextStrokes);

    const userPolylines: Point2D[][] = nextStrokes.map((s) => s.map((pt) => [pt.x, pt.y] as const));
    const res = evaluateTrace(layout.strokes, userPolylines, level);
    setEvalResult(res);

    if (res.passed && !itemPassed) {
      setItemPassed(true);
      if (canSpeak) speakText(prompt.spoken, lang);

      const cur = stateRef.current.currentSaved;
      const mastered = cur.mastered.includes(prompt.id) ? cur.mastered : [...cur.mastered, prompt.id];
      const nextRoundDone = cur.roundDone + 1;
      const nextIndex = (promptIndex + 1) % prompts.length;

      if (nextRoundDone >= WRITING_ROUND_LENGTH) {
        const finalState: SavedWritingState = { index: nextIndex, roundDone: 0, mastered };
        setSavingRound(true);
        setRoundComplete(true);
        void (async () => {
          // Ensure row is in_progress before completing
          await persistState(lang, level, { index: nextIndex, roundDone: WRITING_ROUND_LENGTH - 1, mastered });
          const completeRes = await completeGameRoundAction({
            gameType: lang === "fr" ? "writing_fr" : "writing_en",
            itemKey: `pad-l${level}`,
            score: mastered.length,
            total: WRITING_ROUND_LENGTH,
            level,
            mode: "writing",
            state: finalState,
          });
          setSavedMap((prev) => ({ ...prev, [`${lang}-${level}`]: finalState }));
          if (completeRes.ok) setRoundResult(completeRes.result);
          setSavingRound(false);
        })();
      } else {
        void persistState(lang, level, { index: promptIndex, roundDone: nextRoundDone, mastered });
      }
    }
  }, [layout.strokes, level, itemPassed, canSpeak, prompt.spoken, prompt.id, lang, promptIndex, prompts.length, persistState]);

  const pencil = usePencilInput({
    workWidth: PAD_W,
    workHeight: PAD_H,
    onStart: handleStart,
    onMove: handleMove,
    onEnd: handleEnd,
    disabled: roundComplete,
  });

  const goToPrompt = (nextIdx: number) => {
    clearPad();
    setRoundComplete(false);
    setRoundResult(null);
    const nextState: SavedWritingState = { ...currentSaved, index: nextIdx % prompts.length };
    void persistState(lang, level, nextState);
  };

  const switchLang = (nextLang: LiteracyLang) => {
    stopSpeech();
    clearPad();
    setRoundComplete(false);
    setRoundResult(null);
    setLang(nextLang);
  };

  const switchLevel = (nextLvl: ReadingLevel) => {
    stopSpeech();
    clearPad();
    setRoundComplete(false);
    setRoundResult(null);
    setLevel(nextLvl);
  };

  const hintMessage = !evalResult
    ? t.empty
    : evalResult.passed
      ? t.passed
      : evalResult.reason === "off_path"
        ? t.offPath
        : evalResult.reason === "start_dot"
          ? t.startDot
          : t.keepGoing;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/kid/games"
          className="kid-touch inline-flex min-h-12 items-center gap-1.5 rounded-2xl bg-white/15 px-4 text-base font-extrabold text-white hover:bg-white/25"
        >
          {t.back}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {preferredLanguage === "both" ? (
            <div className="flex rounded-2xl bg-white/10 p-1" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => switchLang("en")}
                aria-pressed={lang === "en"}
                className={`kid-touch min-h-11 rounded-xl px-3.5 text-sm font-black sm:text-base ${
                  lang === "en" ? "bg-star text-sky-night shadow" : "text-white hover:bg-white/15"
                }`}
              >
                EN · English
              </button>
              <button
                type="button"
                onClick={() => switchLang("fr")}
                aria-pressed={lang === "fr"}
                className={`kid-touch min-h-11 rounded-xl px-3.5 text-sm font-black sm:text-base ${
                  lang === "fr" ? "bg-star text-sky-night shadow" : "text-white hover:bg-white/15"
                }`}
              >
                FR · Français
              </button>
            </div>
          ) : null}

          <div className="flex gap-1" role="group" aria-label="Writing level">
            {([1, 2, 3] as const).map((lvl, idx) => (
              <button
                key={lvl}
                type="button"
                onClick={() => switchLevel(clampReadingLevel(lvl))}
                aria-pressed={level === lvl}
                className={`kid-touch min-h-11 rounded-xl px-3 text-sm font-black ${
                  level === lvl ? "bg-star text-sky-night shadow" : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {t.levels[idx]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Round Complete Banner */}
      {roundComplete ? (
        <section className="rounded-3xl bg-white p-6 text-center shadow-xl sm:p-8">
          <p aria-hidden="true" className="text-6xl">
            🏆
          </p>
          <h2 className="mt-2 text-3xl font-black text-ink">{t.doneTitle}</h2>
          <p className="mt-1 text-lg font-extrabold text-sky-dusk">
            {lang === "fr"
              ? `Tu as tracé ${WRITING_ROUND_LENGTH} lettres ou mots !`
              : `You traced ${WRITING_ROUND_LENGTH} letters & words!`}
          </p>

          {savingRound ? (
            <p className="mt-4 font-bold text-ink-soft">{t.saving}</p>
          ) : roundResult?.bonus_requested ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-star-soft p-4 text-base font-extrabold text-amber-950">
              ⭐{" "}
              {lang === "fr"
                ? `Bonus envoyé ! Un adulte le validera bientôt (${roundResult.today_requests} sur ${roundResult.daily_cap} aujourd'hui).`
                : `Bonus star sent! A grown-up will check it soon (${roundResult.today_requests} of ${roundResult.daily_cap} today).`}
            </p>
          ) : roundResult?.cap_reached ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-indigo-50 p-4 text-base font-bold text-sky-night">
              🏅{" "}
              {lang === "fr"
                ? `Trophée gagné ! Tu as atteint tes ${roundResult.daily_cap} demandes bonus du jour.`
                : `Trophy earned! You've sent all ${roundResult.daily_cap} bonus requests for today.`}
            </p>
          ) : dailyBonusCap === 0 ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-emerald-50 p-4 text-base font-bold text-emerald-900">
              🏅 {lang === "fr" ? "Super écriture ! Trophée enregistré." : "Awesome writing! Trophy saved."}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setRoundComplete(false);
                setRoundResult(null);
                clearPad();
              }}
              className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}
            >
              {t.playMore}
            </button>
            <Link href="/kid/games" className={buttonClasses("secondary", "lg", "kid-touch min-h-14 text-lg")}>
              {t.backHub}
            </Link>
          </div>
        </section>
      ) : (
        /* Main Writing Pad Card */
        <section className="rounded-3xl bg-white p-4 shadow-xl sm:p-6">
          {/* Prompt Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="text-4xl sm:text-5xl">
                {prompt.emoji}
              </span>
              <div>
                <h1 className="text-2xl font-black text-ink sm:text-3xl">{prompt.label}</h1>
                <p className="text-sm font-bold text-ink-soft">
                  {t.roundProgress(currentSaved.roundDone, WRITING_ROUND_LENGTH)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canSpeak ? (
                <button
                  type="button"
                  onClick={() => speakText(prompt.spoken, lang)}
                  className="kid-touch min-h-12 rounded-2xl bg-indigo-50 px-4 text-base font-extrabold text-sky-night hover:bg-indigo-100"
                >
                  {t.listen}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => pencil.setPencilOnly((v) => !v)}
                aria-pressed={pencil.pencilOnly}
                className={`kid-touch min-h-12 rounded-2xl px-3.5 text-sm font-extrabold ${
                  pencil.pencilOnly
                    ? "bg-star text-sky-night"
                    : "border border-line bg-paper text-ink-soft hover:bg-stone-100"
                }`}
              >
                ✏️ {pencil.pencilOnly ? "Pencil only ON" : "Pencil + Finger"}
              </button>

              <div className="flex items-center gap-1.5" role="group" aria-label="Ink color">
                {INK_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={inkColor === c.hex}
                    onClick={() => setInkColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`kid-touch h-9 w-9 rounded-full border-2 ${
                      inkColor === c.hex ? "scale-110 border-star ring-2 ring-sky-night" : "border-white"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Lined Paper + Hershey Single-Line Guide + Pencil Canvas */}
          <div
            {...pencil.bind}
            role="application"
            aria-label={`Tracing pad for ${prompt.text}`}
            className="draw-surface relative mt-4 aspect-[1000/440] w-full overflow-hidden rounded-3xl border-2 border-indigo-200 bg-paper shadow-inner"
          >
            {/* Primary-school ruling + dotted Hershey guide strokes */}
            <svg
              viewBox={`0 0 ${PAD_W} ${PAD_H}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Primary-school guide lines */}
              <line x1="24" y1={layout.lines.topY} x2={PAD_W - 24} y2={layout.lines.topY} stroke="#93c5fd" strokeWidth="3" />
              <line
                x1="24"
                y1={layout.lines.midY}
                x2={PAD_W - 24}
                y2={layout.lines.midY}
                stroke="#93c5fd"
                strokeWidth="2.5"
                strokeDasharray="12 10"
              />
              <line x1="24" y1={layout.lines.baseY} x2={PAD_W - 24} y2={layout.lines.baseY} stroke="#f59e0b" strokeWidth="3.5" />

              {/* Dotted single-line guide strokes */}
              {layout.strokes.map((stroke, idx) => {
                const d = stroke
                  .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
                  .join(" ");
                return (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke={itemPassed ? "#10b981" : "#cbd5e1"}
                    strokeWidth="20"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={itemPassed ? undefined : "2 26"}
                    opacity={itemPassed ? 0.35 : 0.95}
                  />
                );
              })}

              {/* Glowing Start Dot on stroke 1 */}
              {layout.strokes[0]?.[0] ? (
                <g>
                  <circle
                    cx={layout.strokes[0][0][0]}
                    cy={layout.strokes[0][0][1]}
                    r="20"
                    fill="#f5b301"
                    opacity="0.35"
                  />
                  <circle
                    cx={layout.strokes[0][0][0]}
                    cy={layout.strokes[0][0][1]}
                    r="13"
                    fill="#f5b301"
                    stroke="#1d1a4a"
                    strokeWidth="2.5"
                  />
                  <text
                    x={layout.strokes[0][0][0]}
                    y={layout.strokes[0][0][1] + 5}
                    textAnchor="middle"
                    fill="#1d1a4a"
                    fontSize="14"
                    fontWeight="900"
                  >
                    1
                  </text>
                </g>
              ) : null}
            </svg>

            {/* Child's Apple Pencil / finger ink layer */}
            <canvas
              ref={canvasRef}
              width={PAD_W}
              height={PAD_H}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          </div>

          {/* Feedback + Action Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p
                role="status"
                className={`text-base font-extrabold ${
                  itemPassed ? "text-emerald-700" : "text-sky-night"
                }`}
              >
                {hintMessage}
              </p>
              <div
                role="progressbar"
                aria-label="Tracing accuracy"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={evalResult?.coveragePct ?? 0}
                className="h-3 max-w-xs overflow-hidden rounded-full bg-stone-100"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    itemPassed ? "bg-emerald-500" : "bg-star"
                  }`}
                  style={{ width: `${evalResult?.coveragePct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={clearPad}
                className={buttonClasses("secondary", "lg", "kid-touch min-h-14")}
              >
                🔄 {t.clear}
              </button>
              <button
                type="button"
                onClick={() => goToPrompt((promptIndex + 1) % prompts.length)}
                className={buttonClasses(itemPassed ? "star" : "primary", "lg", "kid-touch min-h-14 text-lg")}
              >
                {t.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Letter / Word Picker Tray */}
      <section className="rounded-3xl bg-white/10 p-4">
        <p className="mb-2.5 text-sm font-extrabold text-white/85">{t.pickLabel}</p>
        <div className="flex flex-wrap gap-2">
          {prompts.map((p, idx) => {
            const active = idx === promptIndex;
            const mastered = currentSaved.mastered.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => goToPrompt(idx)}
                aria-current={active ? "true" : undefined}
                className={`kid-touch min-h-11 min-w-11 rounded-xl px-3 text-base font-black transition-colors ${
                  active
                    ? "bg-star text-sky-night shadow"
                    : mastered
                      ? "bg-emerald-400/25 text-white ring-1 ring-emerald-300/60 hover:bg-emerald-400/35"
                      : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {p.text}
                {mastered ? <span className="ml-1 text-xs">✓</span> : null}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
