import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-extrabold">Forgot your password?</h1>
      <div className="space-y-4 text-ink-soft">
        <p>
          The system can&apos;t send emails, so passwords can&apos;t be reset by email. You can only change your
          password after you sign in successfully, from <strong>Settings → Password</strong>.
        </p>
        <p>
          If you can&apos;t sign in, email{" "}
          <a href={`mailto:${site.contactEmail}`} className="font-bold text-sky-dusk underline-offset-2 hover:underline">
            {site.contactEmail}
          </a>{" "}
          from the address you signed up with and we&apos;ll help.
        </p>
        <p className="text-center text-sm">
          <Link href="/sign-in" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </>
  );
}
