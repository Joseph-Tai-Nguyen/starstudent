"use client";

import Link from "next/link";
import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { requestPasswordReset, signIn, signUp, updatePassword } from "./actions";

export function SignInForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(signIn);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      {linkError && !state.error ? (
        <FormMessage state={{ error: "That link is invalid or has expired. Please try again." }} />
      ) : null}
      <FormMessage state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="email" label="Email" errors={errors?.email}>
        <input {...fieldProps("email", errors)} type="email" autoComplete="email" required className={inputClasses} />
      </Field>
      <Field id="password" label="Password" errors={errors?.password}>
        <input
          {...fieldProps("password", errors)}
          type="password"
          autoComplete="current-password"
          required
          className={inputClasses}
        />
      </Field>
      <SubmitButton pending={pending} className="w-full" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Forgot password?
        </Link>
        <Link href="/sign-up" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Create an account
        </Link>
      </div>
    </form>
  );
}

export function SignUpForm() {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(signUp);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id="displayName" label="Your name" hint="Shown to other adults in your family." errors={errors?.displayName}>
        <input {...fieldProps("displayName", errors)} autoComplete="name" required className={inputClasses} />
      </Field>
      <Field id="email" label="Email" errors={errors?.email}>
        <input {...fieldProps("email", errors)} type="email" autoComplete="email" required className={inputClasses} />
      </Field>
      <Field id="password" label="Password" hint="At least 8 characters." errors={errors?.password}>
        <input
          {...fieldProps("password", errors)}
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={inputClasses}
        />
      </Field>
      <p className="text-sm text-ink-soft">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Terms of Use
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
      <SubmitButton pending={pending} className="w-full" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(requestPasswordReset);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id="email" label="Email" errors={errors?.email}>
        <input {...fieldProps("email", errors)} type="email" autoComplete="email" required className={inputClasses} />
      </Field>
      <SubmitButton pending={pending} className="w-full" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/sign-in" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function UpdatePasswordForm() {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(updatePassword);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field id="password" label="New password" hint="At least 8 characters." errors={errors?.password}>
        <input
          {...fieldProps("password", errors)}
          type="password"
          autoComplete="new-password"
          required
          className={inputClasses}
        />
      </Field>
      <Field id="confirm" label="Confirm new password" errors={errors?.confirm}>
        <input
          {...fieldProps("confirm", errors)}
          type="password"
          autoComplete="new-password"
          required
          className={inputClasses}
        />
      </Field>
      <SubmitButton pending={pending} className="w-full">Update password</SubmitButton>
    </form>
  );
}
