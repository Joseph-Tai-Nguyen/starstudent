"use client";

import { useState } from "react";
import { ChildAvatar } from "@/components/child-avatar";
import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { saveMission } from "./actions";

const WEEKDAYS = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 0, short: "Sun", long: "Sunday" },
];

export type MissionFormValues = {
  id: string;
  title: string;
  description: string;
  star_value: number;
  recurrence: "once" | "daily" | "weekly";
  weekdays: number[];
  start_on: string;
  end_on: string | null;
  is_active: boolean;
  child_ids: string[];
};

type ChildOption = { id: string; display_name: string; avatar: string; color: string };

export function MissionForm({
  mission,
  childOptions,
  today,
}: {
  mission?: MissionFormValues;
  childOptions: ChildOption[];
  today: string;
}) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(saveMission.bind(null, mission?.id ?? null));
  const [recurrence, setRecurrence] = useState(mission?.recurrence ?? "once");

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormMessage state={state} />

      <Field id="title" label="Mission" hint="Short and specific, like “Put toys in the bin”." errors={errors?.title}>
        <input {...fieldProps("title", errors)} defaultValue={mission?.title} maxLength={80} required className={inputClasses} />
      </Field>

      <Field id="description" label="Details (optional)" errors={errors?.description}>
        <textarea
          {...fieldProps("description", errors)}
          defaultValue={mission?.description}
          maxLength={500}
          rows={3}
          className={inputClasses}
        />
      </Field>

      <Field id="starValue" label="Stars" hint="Suggested reward. You can change it when approving." errors={errors?.starValue}>
        <input
          {...fieldProps("starValue", errors)}
          type="number"
          inputMode="numeric"
          min={1}
          max={100}
          defaultValue={mission?.star_value ?? 3}
          required
          className={`${inputClasses} max-w-32`}
        />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">How often?</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["once", "One time"],
              ["daily", "Every day"],
              ["weekly", "Certain days"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="recurrence"
                value={value}
                checked={recurrence === value}
                onChange={() => setRecurrence(value)}
                className="peer sr-only"
              />
              <span className="flex min-h-11 items-center rounded-xl border-2 border-line bg-white px-4 font-bold peer-checked:border-sky-dusk peer-checked:bg-indigo-50 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sky-dusk">
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {recurrence === "weekly" ? (
        <fieldset aria-describedby="weekdays-help">
          <legend className="mb-1.5 text-sm font-bold">On these days</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => (
              <label key={d.value} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="weekdays"
                  value={d.value}
                  defaultChecked={mission?.weekdays.includes(d.value)}
                  className="peer sr-only"
                />
                <span className="flex h-11 w-14 items-center justify-center rounded-xl border-2 border-line bg-white font-bold peer-checked:border-sky-dusk peer-checked:bg-indigo-50 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sky-dusk">
                  <span aria-hidden="true">{d.short}</span>
                  <span className="sr-only">{d.long}</span>
                </span>
              </label>
            ))}
          </div>
          <p id="weekdays-help" className="mt-1 text-sm font-semibold text-rose-700">
            {errors?.weekdays?.join(" ")}
          </p>
        </fieldset>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="startOn"
          label={recurrence === "once" ? "Due on" : "Starts on"}
          errors={errors?.startOn}
        >
          <input
            {...fieldProps("startOn", errors)}
            type="date"
            min={mission ? undefined : today}
            defaultValue={mission?.start_on ?? today}
            required
            className={inputClasses}
          />
        </Field>
        {recurrence !== "once" ? (
          <Field id="endOn" label="Ends on (optional)" hint="Leave empty to keep it going." errors={errors?.endOn}>
            <input {...fieldProps("endOn", errors)} type="date" defaultValue={mission?.end_on ?? ""} className={inputClasses} />
          </Field>
        ) : null}
      </div>

      <fieldset aria-describedby="childIds-help">
        <legend className="mb-1.5 text-sm font-bold">For</legend>
        {childOptions.length === 0 ? (
          <p className="text-ink-soft">Add a child profile first.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {childOptions.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="childIds"
                  value={c.id}
                  defaultChecked={mission ? mission.child_ids.includes(c.id) : childOptions.length === 1}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-line bg-white py-1 pl-1 pr-4 font-bold peer-checked:border-sky-dusk peer-checked:bg-indigo-50 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-sky-dusk">
                  <ChildAvatar avatar={c.avatar} color={c.color} size="sm" />
                  {c.display_name}
                </span>
              </label>
            ))}
          </div>
        )}
        <p id="childIds-help" className="mt-1 text-sm font-semibold text-rose-700">
          {errors?.childIds?.join(" ")}
        </p>
      </fieldset>

      <label className="flex items-center gap-3 font-semibold">
        <input type="checkbox" name="isActive" defaultChecked={mission?.is_active ?? true} className="h-5 w-5" />
        Active (uncheck to pause without deleting)
      </label>

      <SubmitButton pending={pending} size="lg">
        {mission ? "Save mission" : "Create mission"}
      </SubmitButton>
    </form>
  );
}
