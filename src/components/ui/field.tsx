import type { ReactNode } from "react";

export const inputClasses =
  "block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink placeholder:text-stone-400 aria-[invalid=true]:border-rose-500";

/**
 * Label + control + hint/error wrapper. The control should set
 * aria-describedby={`${id}-help`} and aria-invalid when there is an error.
 */
export function Field({
  id,
  label,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold text-ink">
        {label}
      </label>
      {children}
      <div id={`${id}-help`}>
        {errors?.length ? (
          <p className="text-sm font-semibold text-rose-700">{errors.join(" ")}</p>
        ) : hint ? (
          <p className="text-sm text-ink-soft">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

export function fieldProps(id: string, errors?: Record<string, string[]>, key = id) {
  return {
    id,
    name: key,
    "aria-describedby": `${id}-help`,
    "aria-invalid": errors?.[key]?.length ? true : undefined,
  } as const;
}
