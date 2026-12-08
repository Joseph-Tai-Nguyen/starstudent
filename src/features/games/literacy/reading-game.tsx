"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import type { GameLanguage } from "@/lib/validation";
import { completeGameRoundAction, saveGameProgressAction } from "../actions";
import type { CompleteRoundResult } from "../settings";
import { isSpeechSupported, speakText, stopSpeech } from "../speech";
import { useGameTime } from "../time-guard";
import {
  clampReadingLevel,
  READING_LEVEL_INFO,
  type LiteracyLang,
  type ReadingLevel,
} from "./datasets/types";
import { buildReadingRound, READING_ROUND_LENGTH } from "./rounds";

export type SavedReadingState = {
  seed: number;
  index: number;
  correct: number;
  streak: number;
};

type SavedMap = Partial<Record<`${LiteracyLang}-${ReadingLevel}`, SavedReadingState>>;

function parseSavedReading(raw: unknown): SavedReadingState | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const seed = Number(o.seed);
  const index = Number(o.index);
  const correct = Number(o.correct);
  const streak = Number(o.streak);
  if (
    !Number.isFinite(seed) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= READING_ROUND_LENGTH ||
    !Number.isInteger(correct) ||
    correct < 0
  ) {
    return null;
  }
  return { seed, index, correct, streak: Number.isInteger(streak) && streak >= 0 ? streak : 0 };
}

function makeSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000) + 1;
}

const COPY = {
  en: {
    back: "← Play & Learn",
    title: "📚 Reading Challenges",
    continueTitle: "Continue your reading round!",
    continueBtn: "▶ Continue",
    startFresh: "Start a fresh round",
    startBtn: "Start Reading Round",
    listenBtn: "🔊 Listen",
    hintBtn: "💡 Sound it out",
    clearBtn: "Clear letters",
    listenPrompt: "Tap the picture that matches this word:",
    buildPrompt: "Tap the letters to spell this word:",
    sentencePrompt: "Pick the word that finishes the sentence:",
    tryAgain: "Almost there — give it another try! 💪",
    wins: ["Awesome! 🌟", "Great reading! 🎉", "You got it! ⭐", "Super job! 🚀"],
    doneTitle: "Reading Round Complete!",
    playAgain: "Play again 🔄",
    nextLevel: "Try Level",
    saving: "Saving your trophy…",
    backHub: "Back to Play & Learn",
    wordCounter: (cur: number, total: number) => `Word ${cur} of ${total}`,
    rightCount: (n: number) => `⭐ ${n} right`,
    streakLabel: (n: number) => `🔥 ${n} streak`,
  },
  fr: {
    back: "← Jouer et apprendre",
    title: "📚 Défis de lecture",
    continueTitle: "Continue ta partie de lecture !",
    continueBtn: "▶ Continuer",
    startFresh: "Nouvelle partie",
    startBtn: "Commencer la lecture",
    listenBtn: "🔊 Écouter",
    hintBtn: "💡 Indice syllabes",
    clearBtn: "Effacer",
    listenPrompt: "Touche l'image qui correspond à ce mot :",
    buildPrompt: "Touche les lettres pour écrire ce mot :",
    sentencePrompt: "Choisis le mot qui complète la phrase :",
    tryAgain: "Presque — essaie encore ! 💪",
    wins: ["Bravo ! 🌟", "Super lecture ! 🎉", "Bien joué ! ⭐", "Génial ! 🚀"],
    doneTitle: "Défi de lecture terminé !",
    playAgain: "Rejouer 🔄",
    nextLevel: "Essayer Niveau",
    saving: "Enregistrement du trophée…",
    backHub: "Retour aux jeux",
    wordCounter: (cur: number, total: number) => `Mot ${cur} sur ${total}`,
    rightCount: (n: number) => `⭐ ${n} réussi${n > 1 ? "s" : ""}`,
    streakLabel: (n: number) => `🔥 ${n} de suite`,
  },
} as const;

export function ReadingGame({
  preferredLanguage,
  initialLang,
  initialLevel,
  initialResume,
  savedRounds,
  dailyBonusCap,
}: {
  preferredLanguage: GameLanguage;
  initialLang: LiteracyLang;
  initialLevel: ReadingLevel;
  initialResume: boolean;
  savedRounds: Partial<Record<`${LiteracyLang}-${ReadingLevel}`, unknown>>;
  dailyBonusCap: number;
}) {
  const gameTime = useGameTime();
  const [lang, setLang] = useState<LiteracyLang>(initialLang);
  const [level, setLevel] = useState<ReadingLevel>(initialLevel);

  const [saved, setSaved] = useState<SavedMap>(() => {
    const out: SavedMap = {};
    for (const [k, v] of Object.entries(savedRounds)) {
      const parsed = parseSavedReading(v);
      if (parsed) out[k as `${LiteracyLang}-${ReadingLevel}`] = parsed;
    }
    return out;
  });

  const initialKey: `${LiteracyLang}-${ReadingLevel}` = `${initialLang}-${initialLevel}`;
  const initialExisting = initialResume ? parseSavedReading(savedRounds[initialKey]) : null;

  const [phase, setPhase] = useState<"ready" | "playing" | "done">(initialExisting ? "playing" : "ready");
  const [seed, setSeed] = useState<number>(initialExisting?.seed ?? makeSeed());
  const [qIndex, setQIndex] = useState<number>(initialExisting?.index ?? 0);
  const [correct, setCorrect] = useState<number>(initialExisting?.correct ?? 0);
  const [streak, setStreak] = useState<number>(initialExisting?.streak ?? 0);

  const [hadMiss, setHadMiss] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "good" | "try"; text: string } | null>(null);
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([]);
  const [roundResult, setRoundResult] = useState<CompleteRoundResult | null>(null);
  const [savingRound, setSavingRound] = useState(false);

  const canSpeak = useMemo(() => isSpeechSupported(), []);
  const roundItems = useMemo(() => buildReadingRound(lang, level, seed), [lang, level, seed]);
  const item = roundItems[Math.min(qIndex, roundItems.length - 1)];
  const t = COPY[lang];
  const levelInfo = READING_LEVEL_INFO.find((l) => l.level === level) ?? READING_LEVEL_INFO[0];

  const liveRef = useRef({ phase, lang, level, seed, qIndex, correct, streak });
  useEffect(() => {
    liveRef.current = { phase, lang, level, seed, qIndex, correct, streak };
  }, [phase, lang, level, seed, qIndex, correct, streak]);

  const persistProgress = useCallback(
    async (l: LiteracyLang, lvl: ReadingLevel, state: SavedReadingState) => {
      const key: `${LiteracyLang}-${ReadingLevel}` = `${l}-${lvl}`;
      setSaved((prev) => ({ ...prev, [key]: state }));
      const pct = Math.min(99, Math.round((state.index / READING_ROUND_LENGTH) * 100));
      await saveGameProgressAction({
        gameType: l === "fr" ? "reading_fr" : "reading_en",
        itemKey: `round-l${lvl}`,
        progressPercent: pct,
        state,
      });
    },
    [],
  );

  useEffect(() => {
    if (!gameTime) return;
    return gameTime.registerFlushHandler(async () => {
      const cur = liveRef.current;
      if (cur.phase === "playing" && cur.qIndex < READING_ROUND_LENGTH) {
        await saveGameProgressAction({
          gameType: cur.lang === "fr" ? "reading_fr" : "reading_en",
          itemKey: `round-l${cur.level}`,
          progressPercent: Math.min(99, Math.round((cur.qIndex / READING_ROUND_LENGTH) * 100)),
          state: { seed: cur.seed, index: cur.qIndex, correct: cur.correct, streak: cur.streak },
        });
      }
    });
  }, [gameTime]);

  useEffect(() => () => stopSpeech(), []);

  const startRound = async (nextLang: LiteracyLang, nextLevel: ReadingLevel, resumeSaved: boolean) => {
    stopSpeech();
    setLang(nextLang);
    setLevel(nextLevel);
    setFeedback(null);
    setShowHint(false);
    setHadMiss(false);
    setSelectedTileIds([]);
    setRoundResult(null);

    const key: `${LiteracyLang}-${ReadingLevel}` = `${nextLang}-${nextLevel}`;
    const existing = resumeSaved ? saved[key] : null;
    const nextState: SavedReadingState = existing ?? {
      seed: makeSeed(),
      index: 0,
      correct: 0,
      streak: 0,
    };

    setSeed(nextState.seed);
    setQIndex(nextState.index);
    setCorrect(nextState.correct);
    setStreak(nextState.streak);
    setPhase("playing");
    await persistProgress(nextLang, nextLevel, nextState);
  };

  const handleCorrectAnswer = async (spokenCelebrate?: string) => {
    const firstTry = !hadMiss;
    const nextCorrect = firstTry ? correct + 1 : correct;
    const nextStreak = streak + 1;
    const cheer = t.wins[nextStreak % t.wins.length];

    setFeedback({ tone: "good", text: nextStreak >= 3 ? `${cheer} ${t.streakLabel(nextStreak)}` : cheer });
    setCorrect(nextCorrect);
    setStreak(nextStreak);
    setHadMiss(false);
    setShowHint(false);
    setSelectedTileIds([]);

    if (canSpeak && spokenCelebrate) {
      speakText(spokenCelebrate, lang);
    }

    const nextIndex = qIndex + 1;
    if (nextIndex >= READING_ROUND_LENGTH) {
      setPhase("done");
      setSavingRound(true);
      const key: `${LiteracyLang}-${ReadingLevel}` = `${lang}-${level}`;
      setSaved((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      const res = await completeGameRoundAction({
        gameType: lang === "fr" ? "reading_fr" : "reading_en",
        itemKey: `round-l${level}`,
        score: nextCorrect,
        total: READING_ROUND_LENGTH,
        level,
        mode: "reading",
        state: { seed, completed: READING_ROUND_LENGTH, correct: nextCorrect },
      });
      if (res.ok) setRoundResult(res.result);
      setSavingRound(false);
      return;
    }

    setQIndex(nextIndex);
    void persistProgress(lang, level, {
      seed,
      index: nextIndex,
      correct: nextCorrect,
      streak: nextStreak,
    });
  };

  const handleMiss = () => {
    setStreak(0);
    setHadMiss(true);
    setShowHint(true);
    setFeedback({ tone: "try", text: t.tryAgain });
  };

  const handlePickTile = (tileId: string) => {
    if (phase !== "playing" || savingRound || item.kind !== "build") return;
    if (selectedTileIds.includes(tileId)) return;

    const targetLen = Array.from(item.target.word).length;
    const nextSelected = [...selectedTileIds, tileId];
    setSelectedTileIds(nextSelected);

    if (nextSelected.length === targetLen) {
      const built = nextSelected
        .map((id) => item.tiles.find((tile) => tile.id === id)?.char ?? "")
        .join("");
      if (built === item.target.word) {
        void handleCorrectAnswer(item.target.word);
      } else {
        handleMiss();
        window.setTimeout(() => setSelectedTileIds([]), 450);
      }
    }
  };

  const handleRemoveSlot = (slotIdx: number) => {
    setSelectedTileIds((prev) => prev.filter((_, idx) => idx !== slotIdx));
  };

  const currentSaved = saved[`${lang}-${level}`];

  return (
    <div className="space-y-5">
      {/* Top Bar: Back + Language Toggle + Level Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kid/games"
          className="kid-touch inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-base font-extrabold text-white hover:bg-white/25"
        >
          {t.back}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {preferredLanguage === "both" ? (
            <div className="flex rounded-2xl bg-white/10 p-1" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setLang("en");
                  setPhase("ready");
                  setFeedback(null);
                }}
                aria-pressed={lang === "en"}
                className={`kid-touch min-h-11 rounded-xl px-3.5 text-sm font-black transition-colors sm:text-base ${
                  lang === "en" ? "bg-star text-sky-night shadow" : "text-white hover:bg-white/15"
                }`}
              >
                EN · English
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setLang("fr");
                  setPhase("ready");
                  setFeedback(null);
                }}
                aria-pressed={lang === "fr"}
                className={`kid-touch min-h-11 rounded-xl px-3.5 text-sm font-black transition-colors sm:text-base ${
                  lang === "fr" ? "bg-star text-sky-night shadow" : "text-white hover:bg-white/15"
                }`}
              >
                FR · Français
              </button>
            </div>
          ) : null}

          <div className="flex items-center gap-1.5" role="group" aria-label="Reading level">
            {READING_LEVEL_INFO.map((l) => (
              <button
                key={l.level}
                type="button"
                onClick={() => {
                  setLevel(clampReadingLevel(l.level));
                  setPhase("ready");
                  setFeedback(null);
                }}
                aria-pressed={level === l.level}
                className={`kid-touch min-h-11 rounded-xl px-3.5 text-sm font-black transition-colors sm:text-base ${
                  level === l.level
                    ? "bg-star text-sky-night shadow"
                    : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                L{l.level}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ready Screen */}
      {phase === "ready" ? (
        <section className="rounded-3xl bg-white p-6 shadow-xl sm:p-8">
          <p className="text-sm font-extrabold uppercase tracking-wide text-sky-dusk">
            {lang === "fr" ? `Niveau ${levelInfo.level} · ${levelInfo.nameFr}` : `Level ${levelInfo.level} · ${levelInfo.nameEn}`}{" "}
            ({levelInfo.ageHint})
          </p>
          <h1 className="mt-1 text-3xl font-black text-ink">{t.title}</h1>
          <p className="mt-1 text-base font-semibold text-ink-soft">
            {lang === "fr" ? levelInfo.summaryFr : levelInfo.summaryEn}
          </p>

          {currentSaved ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-indigo-50 p-4 ring-2 ring-indigo-200">
              <div>
                <p className="text-lg font-black text-sky-night">{t.continueTitle}</p>
                <p className="text-sm font-bold text-ink-soft">
                  {t.wordCounter(currentSaved.index + 1, READING_ROUND_LENGTH)} · {t.rightCount(currentSaved.correct)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void startRound(lang, level, true)}
                className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}
              >
                {t.continueBtn}
              </button>
            </div>
          ) : null}

          <div className="mt-6">
            <button
              type="button"
              onClick={() => void startRound(lang, level, false)}
              className={buttonClasses(currentSaved ? "primary" : "star", "lg", "kid-touch min-h-14 w-full text-lg sm:w-auto")}
            >
              {currentSaved ? t.startFresh : t.startBtn}
            </button>
          </div>
        </section>
      ) : null}

      {/* Active Gameplay */}
      {phase === "playing" && item ? (
        <section className="rounded-3xl bg-white p-5 shadow-xl sm:p-7">
          {/* Progress header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-2xl bg-indigo-50 px-3.5 py-1.5 text-base font-black text-sky-night">
                {t.wordCounter(qIndex + 1, READING_ROUND_LENGTH)}
              </span>
              <span className="rounded-2xl bg-star-soft px-3.5 py-1.5 text-base font-black text-amber-950">
                {t.rightCount(correct)}
              </span>
              {streak >= 2 ? (
                <span className="rounded-2xl bg-emerald-50 px-3 py-1.5 text-sm font-black text-emerald-800">
                  {t.streakLabel(streak)}
                </span>
              ) : null}
            </div>

            {canSpeak ? (
              <button
                type="button"
                onClick={() => {
                  if (item.kind === "listen") speakText(item.target.word, lang);
                  else if (item.kind === "build") speakText(item.target.spokenExample, lang);
                  else speakText(item.sentence.template.replace("___", "..."), lang);
                }}
                className="kid-touch min-h-12 rounded-2xl bg-indigo-50 px-5 text-base font-extrabold text-sky-night hover:bg-indigo-100"
              >
                {t.listenBtn}
              </button>
            ) : null}
          </div>

          <div
            role="progressbar"
            aria-label="Reading progress"
            aria-valuemin={0}
            aria-valuemax={READING_ROUND_LENGTH}
            aria-valuenow={qIndex}
            className="mt-3 h-3 overflow-hidden rounded-full bg-stone-100"
          >
            <div
              className="h-full rounded-full bg-star transition-all duration-300"
              style={{ width: `${Math.round((qIndex / READING_ROUND_LENGTH) * 100)}%` }}
            />
          </div>

          {feedback ? (
            <p
              role="status"
              className={`mx-auto mt-4 max-w-md rounded-2xl px-4 py-2.5 text-center text-lg font-extrabold ${
                feedback.tone === "good" ? "bg-emerald-50 text-emerald-900" : "bg-indigo-50 text-indigo-900"
              }`}
            >
              {feedback.text}
            </p>
          ) : null}

          {/* Activity 1: Listen & Match */}
          {item.kind === "listen" ? (
            <div className="mt-6 space-y-5 text-center">
              <p className="text-base font-bold text-ink-soft">{t.listenPrompt}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span className="text-4xl font-black tracking-wide text-ink sm:text-5xl">
                  {item.target.word}
                </span>
              </div>
              {showHint ? (
                <p className="mx-auto inline-block rounded-2xl bg-star-soft px-4 py-2 text-lg font-extrabold text-amber-950">
                  💡 {item.target.hint}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="kid-touch text-sm font-bold text-sky-dusk underline"
                >
                  {t.hintBtn}
                </button>
              )}

              <div className="mx-auto grid max-w-xl grid-cols-2 gap-4 pt-2">
                {item.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (opt.id === item.target.id) {
                        void handleCorrectAnswer(item.target.word);
                      } else {
                        handleMiss();
                      }
                    }}
                    className="kid-touch flex min-h-28 flex-col items-center justify-center rounded-3xl border-2 border-line bg-paper p-4 shadow-sm transition-transform hover:border-sky-dusk hover:bg-indigo-50 active:scale-95 sm:min-h-32"
                  >
                    <span aria-hidden="true" className="text-5xl sm:text-6xl">
                      {opt.emoji}
                    </span>
                    <span className="sr-only">{opt.word}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Activity 2: Build the Word */}
          {item.kind === "build" ? (
            <div className="mt-6 space-y-5 text-center">
              <p className="text-base font-bold text-ink-soft">{t.buildPrompt}</p>
              <div className="flex flex-col items-center gap-2">
                <span aria-hidden="true" className="text-6xl sm:text-7xl">
                  {item.target.emoji}
                </span>
                {showHint ? (
                  <p className="rounded-2xl bg-star-soft px-4 py-1.5 text-lg font-extrabold text-amber-950">
                    💡 {item.target.hint}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="kid-touch text-sm font-bold text-sky-dusk underline"
                  >
                    {t.hintBtn}
                  </button>
                )}
              </div>

              {/* Letter Answer Slots */}
              <div className="flex flex-wrap justify-center gap-2">
                {Array.from(item.target.word).map((_, slotIdx) => {
                  const tileId = selectedTileIds[slotIdx];
                  const tile = tileId ? item.tiles.find((x) => x.id === tileId) : null;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={!tile}
                      onClick={() => handleRemoveSlot(slotIdx)}
                      aria-label={tile ? `Remove ${tile.char}` : `Empty letter ${slotIdx + 1}`}
                      className={`kid-touch flex h-16 w-14 items-center justify-center rounded-2xl border-2 text-3xl font-black transition-colors sm:h-18 sm:w-16 ${
                        tile
                          ? "border-sky-dusk bg-indigo-50 text-sky-night"
                          : "border-dashed border-ink-soft/40 bg-paper text-transparent"
                      }`}
                    >
                      {tile?.char ?? "_"}
                    </button>
                  );
                })}
              </div>

              {/* Scrambled Letter Tiles */}
              <div className="mx-auto flex max-w-xl flex-wrap justify-center gap-3 pt-2">
                {item.tiles.map((tile) => {
                  const used = selectedTileIds.includes(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={used}
                      onClick={() => handlePickTile(tile.id)}
                      className={`kid-touch flex min-h-16 min-w-14 items-center justify-center rounded-2xl border-2 px-4 text-3xl font-black shadow-sm transition-transform active:scale-95 ${
                        used
                          ? "border-line bg-stone-100 text-stone-300"
                          : "border-line bg-white text-ink hover:border-star hover:bg-star-soft"
                      }`}
                    >
                      {tile.char}
                    </button>
                  );
                })}
              </div>

              {selectedTileIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedTileIds([])}
                  className="kid-touch text-sm font-bold text-ink-soft underline hover:text-ink"
                >
                  {t.clearBtn}
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Activity 3: Finish the Sentence */}
          {item.kind === "sentence" ? (
            <div className="mt-6 space-y-5 text-center">
              <p className="text-base font-bold text-ink-soft">{t.sentencePrompt}</p>
              <p aria-hidden="true" className="text-6xl">
                {item.sentence.emoji}
              </p>
              <p className="mx-auto max-w-2xl text-2xl font-black leading-relaxed text-ink sm:text-3xl">
                {item.sentence.template.split("___")[0]}
                <span className="mx-1 inline-block min-w-24 rounded-2xl border-2 border-dashed border-sky-dusk bg-indigo-50 px-3 py-0.5 text-sky-dusk">
                  ?
                </span>
                {item.sentence.template.split("___")[1]}
              </p>

              <div className="mx-auto grid max-w-xl grid-cols-2 gap-4 pt-2">
                {item.choices.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => {
                      if (word === item.sentence.answer) {
                        void handleCorrectAnswer(item.sentence.spokenFull);
                      } else {
                        handleMiss();
                      }
                    }}
                    className="kid-touch min-h-18 rounded-3xl border-2 border-line bg-paper px-4 text-2xl font-black text-ink shadow-sm transition-transform hover:border-sky-dusk hover:bg-indigo-50 active:scale-95 sm:text-3xl"
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Round Complete Celebration */}
      {phase === "done" ? (
        <section className="rounded-3xl bg-white p-6 text-center shadow-xl sm:p-8">
          <p aria-hidden="true" className="text-6xl">
            🏆
          </p>
          <h2 className="mt-2 text-3xl font-black text-ink">{t.doneTitle}</h2>
          <p className="mt-2 text-xl font-extrabold text-sky-dusk">
            {lang === "fr"
              ? `${correct} sur ${READING_ROUND_LENGTH} du premier coup !`
              : `You got ${correct} of ${READING_ROUND_LENGTH} on the first try!`}
          </p>

          {savingRound ? (
            <p className="mt-4 text-base font-bold text-ink-soft">{t.saving}</p>
          ) : roundResult?.bonus_requested ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-star-soft p-4 text-base font-extrabold text-amber-950">
              ⭐{" "}
              {lang === "fr"
                ? `Bonus envoyé ! Un adulte le validera bientôt (${roundResult.today_requests} sur ${roundResult.daily_cap} aujourd'hui).`
                : `Bonus star sent! A grown-up will check it soon (${roundResult.today_requests} of ${roundResult.daily_cap} bonuses today).`}
            </p>
          ) : roundResult?.cap_reached ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-indigo-50 p-4 text-base font-bold text-sky-night">
              🏅{" "}
              {lang === "fr"
                ? `Bravo ! Tu as déjà atteint tes ${roundResult.daily_cap} demandes bonus du jour — continue pour le plaisir !`
                : `Trophy earned! You've already sent all ${roundResult.daily_cap} bonus requests for today — keep reading for fun!`}
            </p>
          ) : dailyBonusCap === 0 ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-emerald-50 p-4 text-base font-bold text-emerald-900">
              🏅 {lang === "fr" ? "Super lecture ! Trophée enregistré." : "Awesome reading! Trophy saved."}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void startRound(lang, level, false)}
              className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}
            >
              {t.playAgain}
            </button>
            {level < 3 ? (
              <button
                type="button"
                onClick={() => void startRound(lang, (level + 1) as ReadingLevel, false)}
                className={buttonClasses("primary", "lg", "kid-touch min-h-14 text-lg")}
              >
                {t.nextLevel} {level + 1} 🚀
              </button>
            ) : null}
            <Link href="/kid/games" className={buttonClasses("secondary", "lg", "kid-touch min-h-14 text-lg")}>
              {t.backHub}
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
