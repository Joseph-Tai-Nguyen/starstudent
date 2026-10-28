"use client";

import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { createReward, updateReward } from "./actions";

type RewardValues = {
  id: string;
  title: string;
  description: string;
  star_cost: number;
  requires_approval: boolean;
};

export function RewardForm({ reward }: { reward?: RewardValues }) {
  const fn = reward ? updateReward.bind(null, reward.id) : createReward;
  const { state, pending, formRef, onSubmit, errors } = useFormAction(fn, { resetOnSuccess: !reward });
  const id = (name: string) => `${name}-${reward?.id ?? "new"}`;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id={id("title")} label="Reward" hint="Something your family agrees on." errors={errors?.title}>
        <input
          {...fieldProps(id("title"), errors, "title")}
          defaultValue={reward?.title}
          maxLength={80}
          required
          className={inputClasses}
        />
      </Field>
      <Field id={id("description")} label="Details (optional)" errors={errors?.description}>
        <input
          {...fieldProps(id("description"), errors, "description")}
          defaultValue={reward?.description}
          maxLength={300}
          className={inputClasses}
        />
      </Field>
      <Field id={id("starCost")} label="Cost in stars" errors={errors?.starCost}>
        <input
          {...fieldProps(id("starCost"), errors, "starCost")}
          type="number"
          inputMode="numeric"
          min={1}
          max={10000}
          defaultValue={reward?.star_cost ?? 10}
          required
          className={`${inputClasses} max-w-32`}
        />
      </Field>
      <label className="flex items-start gap-3 font-semibold">
        <input
          type="checkbox"
          name="requiresApproval"
          defaultChecked={reward?.requires_approval ?? true}
          className="mt-1 h-5 w-5"
        />
        <span>
          Needs a grown-up&apos;s OK
          <span className="block text-sm font-normal text-ink-soft">
            When unchecked, stars are spent as soon as your child asks.
          </span>
        </span>
      </label>
      <SubmitButton pending={pending}>{reward ? "Save reward" : "Add reward"}</SubmitButton>
    </form>
  );
}
