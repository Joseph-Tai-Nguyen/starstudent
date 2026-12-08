"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { PinPad } from "@/features/kid/kid-buttons";
import { grantGameTimeAction, type GrantTimeActionState } from "./actions";
import type { GameTimeStatus } from "./settings";

const EXTRA_CHOICES = [10, 15, 30] as const;

export function TimesUpScreen({
  childName,
  onUnlocked,
}: {
  childName: string;
  onUnlocked?: (status: GameTimeStatus) => void;
}) {
  const router = useRouter();
  const [showPin, setShowPin] = useState(false);
  const [minutes, setMinutes] = useState<number>(15);

  const handleSuccess = useCallback(
    (state: GrantTimeActionState) => {
      if (state.status) {
        onUnlocked?.(state.status);
      }
      router.refresh();
    },
    [onUnlocked, router],
  );

  return (
    <section
      aria-labelledby="times-up-heading"
      className="mx-auto max-w-xl rounded-3xl bg-white/10 p-6 text-center text-white shadow-xl backdrop-blur-sm sm:p-8"
    >
      <p aria-hidden="true" className="text-6xl">
        🌙
      </p>
      <h1 id="times-up-heading" className="mt-3 text-3xl font-black">
        Time&apos;s up for today!
      </h1>
      <p className="mt-2 text-lg font-semibold text-white/85">
        Awesome playing, {childName}! All your progress is saved so you can pick up right where you left off next time.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/kid" className={buttonClasses("star", "lg", "kid-touch min-h-14 text-lg")}>
          🗺️ Go to my missions
        </Link>
        <Link
          href="/kid/rewards"
          className={buttonClasses("secondary", "lg", "kid-touch min-h-14 text-lg")}
        >
          🎁 See my rewards
        </Link>
      </div>

      <div className="mt-8 border-t border-white/15 pt-6">
        {!showPin ? (
          <button
            type="button"
            onClick={() => setShowPin(true)}
            className="kid-touch rounded-2xl bg-white/10 px-5 py-3 text-base font-bold text-white/90 hover:bg-white/20"
          >
            🔒 Grown-up: Add more play time
          </button>
        ) : (
          <div className="space-y-4">
            <p className="text-base font-bold text-white/90">Choose extra time for today, then enter the parent PIN:</p>
            <div className="flex justify-center gap-2" role="radiogroup" aria-label="Extra minutes">
              {EXTRA_CHOICES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={minutes === m}
                  onClick={() => setMinutes(m)}
                  className={`kid-touch min-h-12 min-w-20 rounded-2xl px-4 text-lg font-black transition-colors ${
                    minutes === m
                      ? "bg-star text-sky-night"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  +{m} min
                </button>
              ))}
            </div>
            <PinPad<GrantTimeActionState>
              action={grantGameTimeAction}
              submitLabel={`Add +${minutes} min`}
              extraFields={{ minutes }}
              onSuccess={handleSuccess}
            />
            <button
              type="button"
              onClick={() => setShowPin(false)}
              className="kid-touch text-sm font-bold text-white/75 underline hover:text-white"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
