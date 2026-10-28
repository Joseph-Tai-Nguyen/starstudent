"use client";

import { useEffect, useState } from "react";
import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { COMMON_TIME_ZONES } from "@/lib/dates";
import { useFormAction } from "@/components/ui/use-form-action";
import { changeParentPin, createFamily, updateDisplayName, updateFamilySettings } from "./actions";

function TimezoneSelect({ defaultValue, errors }: { defaultValue?: string; errors?: Record<string, string[]> }) {
  const [value, setValue] = useState(defaultValue ?? "UTC");
  // Pre-select the browser's timezone for new families.
  useEffect(() => {
    if (!defaultValue) {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a browser-only value
      if (detected) setValue(detected);
    }
  }, [defaultValue]);
  const options = COMMON_TIME_ZONES.includes(value) ? COMMON_TIME_ZONES : [value, ...COMMON_TIME_ZONES];
  return (
    <select
      {...fieldProps("timezone", errors)}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      className={inputClasses}
    >
      {options.map((tz) => (
        <option key={tz} value={tz}>
          {tz.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}

function PinInputs({ errors }: { errors?: Record<string, string[]> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="pin" label="Parent PIN" hint="4–6 digits. Used to leave a child's view." errors={errors?.pin}>
        <input
          {...fieldProps("pin", errors)}
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          pattern="[0-9]*"
          maxLength={6}
          required
          className={inputClasses}
        />
      </Field>
      <Field id="pinConfirm" label="Confirm PIN" errors={errors?.pinConfirm}>
        <input
          {...fieldProps("pinConfirm", errors)}
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          pattern="[0-9]*"
          maxLength={6}
          required
          className={inputClasses}
        />
      </Field>
    </div>
  );
}

export function CreateFamilyForm() {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(createFamily);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id="name" label="Family name" hint="For example, “The Rivera Family”." errors={errors?.name}>
        <input {...fieldProps("name", errors)} required maxLength={80} className={inputClasses} />
      </Field>
      <Field id="timezone" label="Timezone" hint="Decides when each day starts for missions and reports." errors={errors?.timezone}>
        <TimezoneSelect errors={errors} />
      </Field>
      <PinInputs errors={errors} />
      <SubmitButton pending={pending} className="w-full" pendingLabel="Creating…">
        Create family
      </SubmitButton>
    </form>
  );
}

export function FamilySettingsForm({
  name,
  timezone,
  canEdit,
}: {
  name: string;
  timezone: string;
  canEdit: boolean;
}) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(updateFamilySettings);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <fieldset disabled={!canEdit} className="space-y-4">
        <Field id="name" label="Family name" errors={errors?.name}>
          <input {...fieldProps("name", errors)} defaultValue={name} required maxLength={80} className={inputClasses} />
        </Field>
        <Field id="timezone" label="Timezone" errors={errors?.timezone}>
          <TimezoneSelect defaultValue={timezone} errors={errors} />
        </Field>
        <SubmitButton pending={pending}>Save family settings</SubmitButton>
      </fieldset>
    </form>
  );
}

export function ChangePinForm() {
  const { state, pending, formRef, onSubmit } = useFormAction(changeParentPin, { resetOnSuccess: true });
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <PinInputs errors={state.fieldErrors} />
      <SubmitButton pending={pending}>Update PIN</SubmitButton>
    </form>
  );
}

export function DisplayNameForm({ displayName }: { displayName: string }) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(updateDisplayName);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id="displayName" label="Your name" errors={errors?.displayName}>
        <input
          {...fieldProps("displayName", errors)}
          defaultValue={displayName}
          maxLength={80}
          required
          className={inputClasses}
        />
      </Field>
      <SubmitButton pending={pending}>Save name</SubmitButton>
    </form>
  );
}
