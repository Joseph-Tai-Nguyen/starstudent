"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { exitChildView, requestReward, submitMission } from "./actions";

export function DidItButton({ assignmentId }: { assignmentId: string }) {
  const { state, pending, onSubmit } = useFormAction(submitMission.bind(null, assignmentId));
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <SubmitButton pending={pending} variant="star" size="lg" pendingLabel="Sending…" className="w-full sm:w-auto">
        I did it! ✨
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function AskRewardButton({ rewardId, label }: { rewardId: string; label: string }) {
  const { state, pending, onSubmit } = useFormAction(requestReward.bind(null, rewardId));
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <SubmitButton pending={pending} variant="star" pendingLabel="Asking…" aria-label={`Ask for ${label}`}>
        Ask for this
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Large keypad for entering the parent PIN on phones and tablets. */
export function PinPad() {
  const { state, pending, onSubmit } = useFormAction(exitChildView);
  const [pin, setPin] = useState("");
  const press = (d: string) => setPin((p) => (p.length < 6 ? p + d : p));

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xs space-y-4">
      <input type="hidden" name="pin" value={pin} />
      <div
        aria-live="polite"
        aria-label={`${pin.length} digits entered`}
        className="flex h-14 items-center justify-center gap-3 rounded-2xl bg-white/10"
      >
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`h-4 w-4 rounded-full ${i < pin.length ? "bg-star" : "bg-white/30"}`}
          />
        ))}
      </div>
      <FormMessage state={state} />
      <div className="grid grid-cols-3 gap-3">
        {KEYS.map((k) => (
          <Button key={k} type="button" variant="secondary" size="lg" onClick={() => press(k)} className="text-2xl">
            {k}
          </Button>
        ))}
        <Button type="button" variant="ghost" size="lg" onClick={() => setPin("")} className="text-white hover:bg-white/10 hover:text-white">
          Clear
        </Button>
        <Button type="button" variant="secondary" size="lg" onClick={() => press("0")} className="text-2xl">
          0
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          onClick={() => setPin((p) => p.slice(0, -1))}
          aria-label="Delete last digit"
          className="text-white hover:bg-white/10 hover:text-white"
        >
          ⌫
        </Button>
      </div>
      <SubmitButton pending={pending} variant="star" size="lg" className="w-full" disabled={pin.length < 4 || pending} pendingLabel="Checking…">
        Unlock grown-up mode
      </SubmitButton>
    </form>
  );
}
