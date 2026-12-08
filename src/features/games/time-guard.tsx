"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { gameHeartbeatAction } from "./actions";
import type { GameTimeStatus } from "./settings";
import { formatRemainingTime, HEARTBEAT_INTERVAL_MS, isWindDown, remainingPercent } from "./time";
import { TimesUpScreen } from "./times-up";

type FlushHandler = () => Promise<void> | void;

type GameTimeContextValue = {
  status: GameTimeStatus;
  displayRemaining: number | null;
  registerFlushHandler: (fn: FlushHandler) => () => void;
};

const GameTimeContext = createContext<GameTimeContextValue | null>(null);

export function useGameTime() {
  return useContext(GameTimeContext);
}

/**
 * Keeps server-measured game usage synced every 30 s while visible, displays
 * a gentle remaining-time bar & 2-minute wind-down reminder, and flushes the
 * active game's state before showing the calm "Time's up" screen.
 */
export function GameTimeProvider({
  initialStatus,
  childName,
  children,
}: {
  initialStatus: GameTimeStatus;
  childName: string;
  children: ReactNode;
}) {
  const serverKey = `${initialStatus.usage_date}:${initialStatus.limit_seconds ?? "u"}:${initialStatus.bonus_minutes}:${initialStatus.locked}`;
  const [prevServerKey, setPrevServerKey] = useState(serverKey);
  const [status, setStatus] = useState<GameTimeStatus>(initialStatus);
  const [displayRemaining, setDisplayRemaining] = useState<number | null>(initialStatus.remaining_seconds);
  const flushRef = useRef<Set<FlushHandler>>(new Set());
  const lockingRef = useRef(false);

  // Sync if server re-rendered with updated settings or extra granted time.
  if (serverKey !== prevServerKey) {
    setPrevServerKey(serverKey);
    setStatus(initialStatus);
    setDisplayRemaining(initialStatus.remaining_seconds);
  }

  useEffect(() => {
    if (!status.locked) {
      lockingRef.current = false;
    }
  }, [status.locked]);

  const registerFlushHandler = useCallback((fn: FlushHandler) => {
    flushRef.current.add(fn);
    return () => {
      flushRef.current.delete(fn);
    };
  }, []);

  const flushAll = useCallback(async () => {
    const handlers = Array.from(flushRef.current);
    await Promise.allSettled(handlers.map((h) => Promise.resolve(h())));
  }, []);

  const sendHeartbeat = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    const res = await gameHeartbeatAction();
    if (!res.ok) return;
    if (res.status.locked && !lockingRef.current) {
      lockingRef.current = true;
      await flushAll();
    }
    setStatus(res.status);
    setDisplayRemaining(res.status.remaining_seconds);
  }, [flushAll]);

  // Heartbeat loop while unlocked and visible.
  useEffect(() => {
    if (status.locked) return;
    let cancelled = false;

    const beat = () => {
      if (!cancelled) void sendHeartbeat();
    };

    // Start the server clock promptly on mount.
    beat();
    const interval = window.setInterval(beat, HEARTBEAT_INTERVAL_MS);

    const onVisChange = () => {
      if (document.visibilityState === "visible") {
        beat();
      } else {
        void flushAll();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [status.locked, sendHeartbeat, flushAll]);

  // Smooth 1-second local countdown between heartbeats (server stays authoritative).
  useEffect(() => {
    if (status.locked || status.limit_seconds === null) return;
    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setDisplayRemaining((prev) => {
        if (prev === null) return null;
        const next = Math.max(0, prev - 1);
        if (next === 0 && !lockingRef.current) {
          lockingRef.current = true;
          void flushAll().then(() => sendHeartbeat());
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [status.locked, status.limit_seconds, flushAll, sendHeartbeat]);

  const handleUnlocked = useCallback((nextStatus: GameTimeStatus) => {
    lockingRef.current = false;
    setStatus(nextStatus);
    setDisplayRemaining(nextStatus.remaining_seconds);
  }, []);

  const hasLimit = status.limit_seconds !== null;
  const pct = remainingPercent({
    limit_seconds: status.limit_seconds,
    remaining_seconds: displayRemaining,
  });
  const windDown = isWindDown(displayRemaining);

  return (
    <GameTimeContext.Provider value={{ status, displayRemaining, registerFlushHandler }}>
      {hasLimit && !status.locked ? (
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-2.5 text-white">
            <span aria-hidden="true" className="text-xl">
              ⏳
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
                <span>Play time today</span>
                <span>{formatRemainingTime(displayRemaining)}</span>
              </div>
              <div
                role="progressbar"
                aria-label="Play time remaining today"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/20"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    windDown ? "bg-amber-300" : "bg-star"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          {windDown ? (
            <p
              role="status"
              className="rounded-2xl bg-star-soft px-4 py-2.5 text-center text-sm font-extrabold text-amber-950"
            >
              🌙 Almost time for a break — your progress saves automatically!
            </p>
          ) : null}
        </div>
      ) : null}

      {status.locked ? (
        <TimesUpScreen childName={childName} onUnlocked={handleUnlocked} />
      ) : (
        children
      )}
    </GameTimeContext.Provider>
  );
}
