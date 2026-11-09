import type { ReactNode } from "react";
import type { ActionState } from "@/lib/errors";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 text-ink-soft">{description}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white/60 p-6 text-center">
      <p className="font-bold text-ink">{title}</p>
      {children ? <div className="mt-2 text-ink-soft">{children}</div> : null}
    </div>
  );
}

export function FormMessage({ state }: { state: ActionState | undefined }) {
  if (state?.error) {
    return (
      <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
        {state.error}
      </p>
    );
  }
  if (state?.message) {
    return (
      <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
        {state.message}
      </p>
    );
  }
  return null;
}

/**
 * The app can't send email (no mail provider on the current hosting plan), so a
 * forgotten password can't be reset by email. Shown wherever that matters.
 */
export function PasswordReminder({ className = "" }: { className?: string }) {
  return (
    <p role="note" className={`rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ${className}`}>
      <strong>Remember your password:</strong> the system can&apos;t send emails to reset it. You can only change your
      password after you sign in successfully (Settings → Password).
    </p>
  );
}

export function StarCount({
  value,
  size = "md",
  label,
}: {
  value: number;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const sizes = { sm: "text-sm px-2 py-0.5", md: "text-base px-2.5 py-1", lg: "text-2xl px-4 py-2" };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-star-soft font-extrabold text-amber-900 ${sizes[size]}`}
      aria-label={label ?? `${value} ${value === 1 ? "star" : "stars"}`}
    >
      <span aria-hidden="true">★</span>
      <span aria-hidden="true">{value}</span>
    </span>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warn" | "good" | "muted" }) {
  const tones = {
    neutral: "bg-indigo-50 text-indigo-800",
    warn: "bg-amber-50 text-amber-800",
    good: "bg-emerald-50 text-emerald-800",
    muted: "bg-stone-100 text-stone-600",
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}
