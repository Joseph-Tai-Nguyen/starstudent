"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { completeGameRoundAction, saveGameProgressAction } from "../actions";
import { MATH_LEVEL_INFO } from "../catalog";
import type { CompleteRoundResult } from "../settings";
import { isSpeechSupported, speakText, stopSpeech } from "../speech";
import { useGameTime } from "../time-guard";
import {
  clampMathLevel,
  getMathQuestion,
  PRACTICE_LENGTH,
  SPRINT_SECONDS,
  type MathLevel,
  type MathMode,
} from "./engine";
import {
  appendPracticeScore,
  getLevelSuggestion,
  recordSprintBest,
  type MathProfileState,
} from "./profile";
import { MathVisualAid } from "./visual-aids";

export type SavedPracticeState = {
  seed: number;
  index: number;
  correct: number;
  streak: number;
};

function parseSavedPractice(raw: unknown): SavedPracticeState | null {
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
    index >= PRACTICE_LENGTH ||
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

const ENCOURAGING_WIN = ["Awesome! 🌟", "Way to go! 🎉", "You got it! ⭐", "Super job! 🚀", "Brilliant! ✨"] as const;

export function MathChallenge({
  initialLevel,
  initialResume,
  initialProfile,
  savedQuests,
  dailyBonusCap,
}: {
  initialLevel: MathLevel;
  initialResume: boolean;
  initialProfile: MathProfileState;
  savedQuests: Partial<Record<MathLevel, unknown>>;
  dailyBonusCap: number;
}) {
  const gameTime = useGameTime();
  const [level, setLevel] = useState<MathLevel>(initialLevel);
  const [mode, setMode] = useState<MathMode>("practice");
  const [usePad, setUsePad] = useState<boolean>(initialLevel >= 3);
  const [profile, setProfile] = useState<MathProfileState>(initialProfile);

  // Parsed saved practice quests by level so switching levels can resume cleanly.
  const [quests, setQuests] = useState<Partial<Record<MathLevel, SavedPracticeState>>>(() => {
    const out: Partial<Record<MathLevel, SavedPracticeState>> = {};
    for (const lvl of [1, 2, 3, 4, 5] as MathLevel[]) {
      const parsed = parseSavedPractice(savedQuests[lvl]);
      if (parsed) out[lvl] = parsed;
    }
    return out;
  });

  // Active round state
  const [phase, setPhase] = useState<"ready" | "playing" | "done">(() =>
    initialResume && parseSavedPractice(savedQuests[initialLevel]) ? "playing" : "ready",
  );
  const [seed, setSeed] = useState<number>(() => {
    const existing = parseSavedPractice(savedQuests[initialLevel]);
    return initialResume && existing ? existing.seed : makeSeed();
  });
  const [qIndex, setQIndex] = useState<number>(() => {
    const existing = parseSavedPractice(savedQuests[initialLevel]);
    return initialResume && existing ? existing.index : 0;
  });
  const [correct, setCorrect] = useState<number>(() => {
    const existing = parseSavedPractice(savedQuests[initialLevel]);
    return initialResume && existing ? existing.correct : 0;
  });
  const [streak, setStreak] = useState<number>(() => {
    const existing = parseSavedPractice(savedQuests[initialLevel]);
    return initialResume && existing ? existing.streak : 0;
  });
  const [hadMissOnCurrent, setHadMissOnCurrent] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "good" | "try"; text: string } | null>(null);
  const [padValue, setPadValue] = useState("");
  const [sprintLeft, setSprintLeft] = useState<number>(SPRINT_SECONDS);
  const [roundResult, setRoundResult] = useState<CompleteRoundResult | null>(null);
  const [savingRound, setSavingRound] = useState(false);

  const canSpeak = useMemo(() => isSpeechSupported(), []);
  const question = useMemo(() => getMathQuestion(level, seed, qIndex), [level, seed, qIndex]);
  const levelInfo = MATH_LEVEL_INFO.find((l) => l.level === level) ?? MATH_LEVEL_INFO[0];
  const suggestion = useMemo(() => getLevelSuggestion(profile, level), [profile, level]);

  const practiceRef = useRef({ phase, mode, level, seed, qIndex, correct, streak });
  useEffect(() => {
    practiceRef.current = { phase, mode, level, seed, qIndex, correct, streak };
  }, [phase, mode, level, seed, qIndex, correct, streak]);

  const persistPractice = useCallback(
    async (lvl: MathLevel, state: SavedPracticeState) => {
      const pct = Math.min(99, Math.round((state.index / PRACTICE_LENGTH) * 100));
      setQuests((prev) => ({ ...prev, [lvl]: state }));
      await saveGameProgressAction({
        gameType: "math",
        itemKey: `practice-l${lvl}`,
        progressPercent: pct,
        state,
      });
    },
    [],
  );

  // Register flush handler with GameTimeProvider so Time's Up saves exact question.
  useEffect(() => {
    if (!gameTime) return;
    return gameTime.registerFlushHandler(async () => {
      const cur = practiceRef.current;
      if (cur.phase === "playing" && cur.mode === "practice" && cur.qIndex < PRACTICE_LENGTH) {
        await saveGameProgressAction({
          gameType: "math",
          itemKey: `practice-l${cur.level}`,
          progressPercent: Math.min(99, Math.round((cur.qIndex / PRACTICE_LENGTH) * 100)),
          state: { seed: cur.seed, index: cur.qIndex, correct: cur.correct, streak: cur.streak },
        });
      }
    });
  }, [gameTime]);

  useEffect(() => () => stopSpeech(), []);

  const finishSprint = useCallback(
    async (finalCorrect: number, curLevel: MathLevel, curSeed: number) => {
      setPhase("done");
      setSavingRound(true);
      const nextProfile = recordSprintBest(profile, curLevel, finalCorrect);
      setProfile(nextProfile);

      if (finalCorrect > 0) {
        await saveGameProgressAction({
          gameType: "math",
          itemKey: "profile",
          progressPercent: 100,
          state: nextProfile,
        });
        const res = await completeGameRoundAction({
          gameType: "math",
          itemKey: `sprint-l${curLevel}`,
          score: finalCorrect,
          level: curLevel,
          mode: "sprint",
          state: { seed: curSeed, score: finalCorrect },
        });
        if (res.ok) setRoundResult(res.result);
      } else {
        setRoundResult(null);
      }
      setSavingRound(false);
    },
    [profile],
  );

  // 1-second timer for Star Sprint
  useEffect(() => {
    if (phase !== "playing" || mode !== "sprint") return;
    const id = window.setInterval(() => {
      setSprintLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const cur = practiceRef.current;
          void finishSprint(cur.correct, cur.level, cur.seed);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, mode, finishSprint]);

  const startRound = async (nextMode: MathMode, nextLevel: MathLevel = level, resumeSaved = false) => {
    stopSpeech();
    setMode(nextMode);
    setLevel(nextLevel);
    setUsePad(nextLevel >= 3);
    setFeedback(null);
    setShowHint(false);
    setHadMissOnCurrent(false);
    setPadValue("");
    setRoundResult(null);

    if (nextMode === "practice") {
      const existing = resumeSaved ? quests[nextLevel] : null;
      const nextState: SavedPracticeState = existing ?? {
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
      await persistPractice(nextLevel, nextState);
    } else {
      const sprintSeed = makeSeed();
      setSeed(sprintSeed);
      setQIndex(0);
      setCorrect(0);
      setStreak(0);
      setSprintLeft(SPRINT_SECONDS);
      setPhase("playing");
      await saveGameProgressAction({
        gameType: "math",
        itemKey: `sprint-l${nextLevel}`,
        progressPercent: 1,
        state: { seed: sprintSeed },
      });
    }
  };

  const handleAnswer = async (value: number) => {
    if (phase !== "playing" || savingRound) return;

    if (value === question.answer) {
      const firstTry = !hadMissOnCurrent;
      const nextCorrect = mode === "sprint" || firstTry ? correct + 1 : correct;
      const nextStreak = streak + 1;
      const cheer = ENCOURAGING_WIN[nextStreak % ENCOURAGING_WIN.length];
      setFeedback({ tone: "good", text: nextStreak >= 3 ? `${cheer} ${nextStreak} in a row!` : cheer });
      setCorrect(nextCorrect);
      setStreak(nextStreak);
      setPadValue("");
      setShowHint(false);
      setHadMissOnCurrent(false);

      const nextIndex = qIndex + 1;

      if (mode === "practice" && nextIndex >= PRACTICE_LENGTH) {
        setPhase("done");
        setSavingRound(true);
        const pct = Math.round((nextCorrect / PRACTICE_LENGTH) * 100);
        const nextProfile = appendPracticeScore(profile, level, pct);
        setProfile(nextProfile);
        setQuests((prev) => {
          const copy = { ...prev };
          delete copy[level];
          return copy;
        });

        await saveGameProgressAction({
          gameType: "math",
          itemKey: "profile",
          progressPercent: 100,
          state: nextProfile,
        });
        const res = await completeGameRoundAction({
          gameType: "math",
          itemKey: `practice-l${level}`,
          score: nextCorrect,
          total: PRACTICE_LENGTH,
          level,
          mode: "practice",
          state: { seed, completed: PRACTICE_LENGTH, correct: nextCorrect },
        });
        if (res.ok) setRoundResult(res.result);
        setSavingRound(false);
        return;
      }

      setQIndex(nextIndex);
      if (mode === "practice") {
        void persistPractice(level, {
          seed,
          index: nextIndex,
          correct: nextCorrect,
          streak: nextStreak,
        });
      }
      return;
    }

    // Gentle retry on a miss (no shame, no red X)
    setStreak(0);
    setHadMissOnCurrent(true);
    setShowHint(true);
    setPadValue("");
    setFeedback({ tone: "try", text: "Almost there — give it another try! 💪" });
  };

  const savedForLevel = quests[level];
  const sprintBest = profile.sprintBests[String(level)] ?? 0;

  return (
    <div className="space-y-5">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kid/games"
          className="kid-touch inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-base font-extrabold text-white hover:bg-white/25"
        >
          ← Play &amp; Learn
        </Link>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Math level">
          {MATH_LEVEL_INFO.map((l) => (
            <button
              key={l.level}
              type="button"
              onClick={() => {
                setLevel(clampMathLevel(l.level));
                setPhase("ready");
                setFeedback(null);
              }}
              aria-pressed={level === l.level}
              className={`kid-touch min-h-11 rounded-xl px-3 text-sm font-black transition-colors sm:px-4 sm:text-base ${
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

      {/* Adaptive level nudge */}
      {suggestion && phase !== "playing" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-star-soft p-4 text-amber-950 shadow">
          <p className="text-base font-extrabold">
            {suggestion.kind === "up" ? "🚀 " : "🌈 "}
            {suggestion.message}
          </p>
          <button
            type="button"
            onClick={() => void startRound("practice", suggestion.targetLevel, false)}
            className={buttonClasses("primary", "md", "kid-touch")}
          >
            Try Level {suggestion.targetLevel}
          </button>
        </div>
      ) : null}

      {/* Ready / Mode Picker */}
      {phase === "ready" ? (
        <section className="rounded-3xl bg-white p-6 shadow-xl sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-wide text-sky-dusk">
                Level {levelInfo.level} · {levelInfo.name} ({levelInfo.ageHint})
              </p>
              <h1 className="mt-1 text-3xl font-black text-ink">🔢 Math Challenges</h1>
              <p className="mt-1 text-base font-semibold text-ink-soft">{levelInfo.summary}</p>
            </div>
            {sprintBest > 0 ? (
              <span className="rounded-2xl bg-star-soft px-4 py-2 text-sm font-black text-amber-950">
                🏆 Sprint best: {sprintBest}
              </span>
            ) : null}
          </div>

          {savedForLevel ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-indigo-50 p-4 ring-2 ring-indigo-200">
              <div>
                <p className="text-lg font-black text-sky-night">Continue your Practice Quest!</p>
                <p className="text-sm font-bold text-ink-soft">
                  Question {savedForLevel.index + 1} of {PRACTICE_LENGTH} · {savedForLevel.correct} right so far
                </p>
              </div>
              <button
                type="button"
                onClick={() => void startRound("practice", level, true)}
                className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}
              >
                ▶ Continue Quest
              </button>
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-3xl border-2 border-line bg-paper p-5">
              <p className="text-2xl font-black text-ink">🧭 Practice Quest</p>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                10 friendly questions with visual hints, read-aloud, and automatic save. Take your time!
              </p>
              <button
                type="button"
                onClick={() => void startRound("practice", level, false)}
                className={buttonClasses("primary", "lg", "kid-touch mt-4 min-h-14 w-full text-lg")}
              >
                {savedForLevel ? "Start a fresh quest" : "Start Practice Quest"}
              </button>
            </div>

            <div className="flex flex-col rounded-3xl border-2 border-line bg-paper p-5">
              <p className="text-2xl font-black text-ink">⚡ Star Sprint</p>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                60 seconds to beat your own personal best! Fast, fun, and just for you.
              </p>
              <button
                type="button"
                onClick={() => void startRound("sprint", level, false)}
                className={buttonClasses("star", "lg", "kid-touch mt-4 min-h-14 w-full text-lg")}
              >
                Start 60s Star Sprint
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Active Gameplay */}
      {phase === "playing" ? (
        <section className="rounded-3xl bg-white p-5 shadow-xl sm:p-7">
          {/* Progress header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl bg-indigo-50 px-3.5 py-1.5 text-base font-black text-sky-night">
                {mode === "practice"
                  ? `Question ${qIndex + 1} of ${PRACTICE_LENGTH}`
                  : `⚡ ${sprintLeft}s left`}
              </span>
              <span className="rounded-2xl bg-star-soft px-3.5 py-1.5 text-base font-black text-amber-950">
                ⭐ {correct} right
              </span>
              {streak >= 2 ? (
                <span className="rounded-2xl bg-emerald-50 px-3 py-1.5 text-sm font-black text-emerald-800">
                  🔥 {streak} streak
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {canSpeak ? (
                <button
                  type="button"
                  onClick={() => speakText(question.spokenPrompt, "en")}
                  className="kid-touch min-h-12 rounded-2xl bg-indigo-50 px-4 text-base font-extrabold text-sky-night hover:bg-indigo-100"
                >
                  🔊 Listen
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setUsePad((v) => !v)}
                className="kid-touch min-h-12 rounded-2xl border border-line bg-white px-3 text-sm font-bold text-ink-soft hover:bg-stone-50"
              >
                {usePad ? "4 Choices" : "Keypad"}
              </button>
            </div>
          </div>

          {mode === "practice" ? (
            <div
              role="progressbar"
              aria-label="Quest progress"
              aria-valuemin={0}
              aria-valuemax={PRACTICE_LENGTH}
              aria-valuenow={qIndex}
              className="mt-3 h-3 overflow-hidden rounded-full bg-stone-100"
            >
              <div
                className="h-full rounded-full bg-star transition-all duration-300"
                style={{ width: `${Math.round((qIndex / PRACTICE_LENGTH) * 100)}%` }}
              />
            </div>
          ) : null}

          {/* Question & Visual */}
          <div className="mt-6 space-y-5 text-center">
            <h2 className="text-3xl font-black text-ink sm:text-4xl">{question.prompt}</h2>

            {question.visual ? <MathVisualAid visual={question.visual} /> : null}

            {feedback ? (
              <p
                role="status"
                className={`mx-auto max-w-md rounded-2xl px-4 py-2.5 text-lg font-extrabold ${
                  feedback.tone === "good"
                    ? "bg-emerald-50 text-emerald-900"
                    : "bg-indigo-50 text-indigo-900"
                }`}
              >
                {feedback.text}
              </p>
            ) : null}

            {showHint ? (
              <p className="mx-auto max-w-md rounded-2xl bg-star-soft px-4 py-2.5 text-base font-bold text-amber-950">
                💡 {question.hint}
              </p>
            ) : mode === "practice" ? (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="kid-touch text-sm font-bold text-sky-dusk underline hover:text-sky-night"
              >
                💡 Need a hint?
              </button>
            ) : null}
          </div>

          {/* Answer Input: 4 Giant Tiles OR Big Tablet Keypad */}
          {!usePad ? (
            <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-4">
              {question.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => void handleAnswer(choice)}
                  className="kid-touch min-h-20 rounded-3xl border-2 border-line bg-paper text-3xl font-black text-ink shadow-sm transition-transform hover:border-sky-dusk hover:bg-indigo-50 active:scale-95 sm:min-h-24 sm:text-4xl"
                >
                  {choice}
                </button>
              ))}
            </div>
          ) : (
            <div className="mx-auto mt-6 max-w-sm space-y-3">
              <div
                aria-live="polite"
                className="flex h-16 items-center justify-center rounded-2xl border-2 border-sky-dusk/30 bg-paper text-4xl font-black text-ink"
              >
                {padValue || <span className="text-ink-soft/40">?</span>}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPadValue((p) => (p.length < 4 ? p + d : p))}
                    className="kid-touch min-h-14 rounded-2xl border border-line bg-white text-2xl font-black text-ink hover:bg-stone-50 active:scale-95"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPadValue((p) => p.slice(0, -1))}
                  aria-label="Backspace"
                  className="kid-touch min-h-14 rounded-2xl bg-stone-100 text-xl font-black text-ink"
                >
                  ⌫
                </button>
                <button
                  type="button"
                  onClick={() => setPadValue((p) => (p.length < 4 ? p + "0" : p))}
                  className="kid-touch min-h-14 rounded-2xl border border-line bg-white text-2xl font-black text-ink hover:bg-stone-50 active:scale-95"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={!padValue}
                  onClick={() => {
                    if (padValue) void handleAnswer(Number(padValue));
                  }}
                  className="kid-touch min-h-14 rounded-2xl bg-star text-xl font-black text-sky-night hover:bg-amber-400 disabled:opacity-50"
                >
                  Go!
                </button>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* Round Complete Celebration */}
      {phase === "done" ? (
        <section className="rounded-3xl bg-white p-6 text-center shadow-xl sm:p-8">
          <p aria-hidden="true" className="text-6xl">
            🏆
          </p>
          <h2 className="mt-2 text-3xl font-black text-ink">
            {mode === "practice" ? "Quest Complete!" : "Star Sprint Finished!"}
          </h2>
          <p className="mt-2 text-xl font-extrabold text-sky-dusk">
            {mode === "practice"
              ? `You solved ${correct} of ${PRACTICE_LENGTH} on the first try!`
              : `You answered ${correct} ${correct === 1 ? "question" : "questions"} right!`}
          </p>

          {savingRound ? (
            <p className="mt-4 text-base font-bold text-ink-soft">Saving your trophy…</p>
          ) : roundResult?.bonus_requested ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-star-soft p-4 text-base font-extrabold text-amber-950">
              ⭐ Bonus star sent! A grown-up will check it soon ({roundResult.today_requests} of{" "}
              {roundResult.daily_cap} bonuses today).
            </p>
          ) : roundResult?.cap_reached ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-indigo-50 p-4 text-base font-bold text-sky-night">
              🏅 You earned a trophy! You&apos;ve already sent all {roundResult.daily_cap} bonus requests for today —
              keep playing for fun!
            </p>
          ) : dailyBonusCap === 0 ? (
            <p className="mx-auto mt-4 max-w-md rounded-2xl bg-emerald-50 p-4 text-base font-bold text-emerald-900">
              🏅 Awesome practice! Trophy saved to your board.
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void startRound(mode, level, false)}
              className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}
            >
              Play again 🔄
            </button>
            {level < 5 ? (
              <button
                type="button"
                onClick={() => void startRound("practice", (level + 1) as MathLevel, false)}
                className={buttonClasses("primary", "lg", "kid-touch min-h-14 text-lg")}
              >
                Try Level {level + 1} 🚀
              </button>
            ) : null}
            <Link
              href="/kid/games"
              className={buttonClasses("secondary", "lg", "kid-touch min-h-14 text-lg")}
            >
              Back to Play &amp; Learn
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
