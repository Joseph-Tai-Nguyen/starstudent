"use client";

import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { saveGameSettings } from "./adult-actions";
import { MATH_LEVEL_INFO } from "./catalog";
import { READING_LEVEL_INFO } from "./literacy/datasets/types";
import type { ChildGameSettings } from "./settings";

const LIMIT_OPTIONS = [
  { value: "unlimited", label: "No limit" },
  { value: "15", label: "15 minutes" },
  { value: "20", label: "20 minutes" },
  { value: "30", label: "30 minutes" },
  { value: "45", label: "45 minutes" },
  { value: "60", label: "60 minutes" },
  { value: "90", label: "90 minutes" },
  { value: "120", label: "120 minutes" },
] as const;

function limitDefaultValue(minutes: number | null): string {
  return minutes === null ? "unlimited" : String(minutes);
}

export function GameSettingsForm({
  childId,
  settings,
}: {
  childId: string;
  settings: ChildGameSettings;
}) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(saveGameSettings.bind(null, childId));

  const weekdayOptions =
    settings.daily_limit_minutes !== null &&
    !LIMIT_OPTIONS.some((o) => o.value === String(settings.daily_limit_minutes))
      ? [
          ...LIMIT_OPTIONS,
          { value: String(settings.daily_limit_minutes), label: `${settings.daily_limit_minutes} minutes` },
        ]
      : LIMIT_OPTIONS;

  const weekendOptions =
    settings.weekend_limit_minutes !== null &&
    !LIMIT_OPTIONS.some((o) => o.value === String(settings.weekend_limit_minutes))
      ? [
          ...LIMIT_OPTIONS,
          { value: String(settings.weekend_limit_minutes), label: `${settings.weekend_limit_minutes} minutes` },
        ]
      : LIMIT_OPTIONS;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="dailyLimitMinutes"
          label="Weekday limit (Mon–Fri)"
          hint="Only time on Play & Learn counts."
          errors={errors?.dailyLimitMinutes}
        >
          <select
            {...fieldProps("dailyLimitMinutes", errors)}
            defaultValue={limitDefaultValue(settings.daily_limit_minutes)}
            className={inputClasses}
          >
            {weekdayOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="weekendLimitMinutes"
          label="Weekend limit (Sat–Sun)"
          hint="Missions & Rewards stay open."
          errors={errors?.weekendLimitMinutes}
        >
          <select
            {...fieldProps("weekendLimitMinutes", errors)}
            defaultValue={limitDefaultValue(settings.weekend_limit_minutes)}
            className={inputClasses}
          >
            {weekendOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="dailyBonusCap"
          label="Bonus requests per day"
          hint="Set to 0 for trophies only. You approve each one in Reviews."
          errors={errors?.dailyBonusCap}
        >
          <input
            {...fieldProps("dailyBonusCap", errors)}
            type="number"
            inputMode="numeric"
            min={0}
            max={10}
            defaultValue={settings.daily_bonus_cap}
            className={inputClasses}
          />
        </Field>

        <Field
          id="bonusStarValue"
          label="Stars per approved bonus"
          hint="Suggested amount (1–5) shown in Reviews."
          errors={errors?.bonusStarValue}
        >
          <input
            {...fieldProps("bonusStarValue", errors)}
            type="number"
            inputMode="numeric"
            min={1}
            max={5}
            defaultValue={settings.bonus_star_value}
            className={inputClasses}
          />
        </Field>
      </div>

      <Field
        id="mathLevel"
        label="Starting Math level"
        hint="Kids can also switch levels as they grow."
        errors={errors?.mathLevel}
      >
        <select
          {...fieldProps("mathLevel", errors)}
          defaultValue={String(settings.math_level)}
          className={inputClasses}
        >
          {MATH_LEVEL_INFO.map((l) => (
            <option key={l.level} value={String(l.level)}>
              Level {l.level} · {l.name} ({l.ageHint}) — {l.summary}
            </option>
          ))}
        </select>
      </Field>

      <Field
        id="preferredLanguage"
        label="Reading & writing language"
        hint="Choose English, Français, or both."
        errors={errors?.preferredLanguage}
      >
        <select
          {...fieldProps("preferredLanguage", errors)}
          defaultValue={settings.preferred_language}
          className={inputClasses}
        >
          <option value="both">English &amp; Français</option>
          <option value="en">English only</option>
          <option value="fr">Français only</option>
        </select>
      </Field>

      <Field
        id="readingLevel"
        label="Starting Reading & Writing level"
        hint="Kids can also explore other levels as they grow."
        errors={errors?.readingLevel}
      >
        <select
          {...fieldProps("readingLevel", errors)}
          defaultValue={String(settings.reading_level)}
          className={inputClasses}
        >
          {READING_LEVEL_INFO.map((l) => (
            <option key={l.level} value={String(l.level)}>
              Level {l.level} · {l.nameEn} ({l.ageHint}) — {l.summaryEn}
            </option>
          ))}
        </select>
      </Field>

      <SubmitButton pending={pending} variant="secondary">
        Save Play &amp; Learn settings
      </SubmitButton>
    </form>
  );
}
