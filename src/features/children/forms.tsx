"use client";

import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { COLOR_LABELS, colorClasses } from "@/components/child-avatar";
import { AVATARS, CHILD_COLORS } from "@/lib/validation";
import { adjustStars, createChild, updateChild } from "./actions";

type ChildValues = { id: string; display_name: string; avatar: string; color: string };

export function ChildForm({ child }: { child?: ChildValues }) {
  const fn = child ? updateChild.bind(null, child.id) : createChild;
  const { state, pending, formRef, onSubmit, errors } = useFormAction(fn, { resetOnSuccess: !child });
  const prefix = child ? "edit" : "new";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id={`${prefix}-displayName`} label="Name or nickname" hint="No surname needed." errors={errors?.displayName}>
        <input
          {...fieldProps(`${prefix}-displayName`, errors, "displayName")}
          defaultValue={child?.display_name}
          maxLength={40}
          required
          className={inputClasses}
        />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a, i) => (
            <label key={a} className="cursor-pointer">
              <input
                type="radio"
                name="avatar"
                value={a}
                defaultChecked={child ? child.avatar === a : i === 0}
                className="peer sr-only"
              />
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-white text-2xl peer-checked:border-sky-dusk peer-checked:bg-indigo-50 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sky-dusk">
                <span aria-hidden="true">{a}</span>
                <span className="sr-only">Avatar {i + 1}</span>
              </span>
            </label>
          ))}
        </div>
        {errors?.avatar ? <p className="mt-1 text-sm font-semibold text-rose-700">{errors.avatar.join(" ")}</p> : null}
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {CHILD_COLORS.map((c, i) => (
            <label key={c} className="cursor-pointer">
              <input
                type="radio"
                name="color"
                value={c}
                defaultChecked={child ? child.color === c : i === 0}
                className="peer sr-only"
              />
              <span
                className={`flex min-h-10 items-center rounded-full px-3 text-sm font-bold ring-2 peer-checked:outline peer-checked:outline-3 peer-checked:outline-sky-dusk peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sky-dusk ${colorClasses(c)}`}
              >
                {COLOR_LABELS[c]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <SubmitButton pending={pending}>{child ? "Save profile" : "Add child"}</SubmitButton>
    </form>
  );
}

export function AdjustStarsForm({ childId }: { childId: string }) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(adjustStars.bind(null, childId), {
    resetOnSuccess: true,
  });
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <fieldset className="flex gap-4">
        <legend className="sr-only">Add or remove</legend>
        <label className="flex items-center gap-2 font-semibold">
          <input type="radio" name="direction" value="add" defaultChecked className="h-4 w-4" /> Add stars
        </label>
        <label className="flex items-center gap-2 font-semibold">
          <input type="radio" name="direction" value="remove" className="h-4 w-4" /> Remove stars
        </label>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Field id="amount" label="Stars" errors={errors?.amount}>
          <input
            {...fieldProps("amount", errors)}
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            required
            className={inputClasses}
          />
        </Field>
        <Field id="reason" label="Reason" hint="Kept in the star history." errors={errors?.reason}>
          <input {...fieldProps("reason", errors)} maxLength={200} required className={inputClasses} />
        </Field>
      </div>
      <SubmitButton pending={pending} variant="secondary">
        Record adjustment
      </SubmitButton>
    </form>
  );
}
