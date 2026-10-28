import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonClasses } from "@/components/ui/button";
import { getCurrentUser, getChildViewId } from "@/lib/auth/session";

const STEPS = [
  { icon: "🗺️", title: "Plan missions", body: "Set up everyday tasks with a star value and a simple schedule." },
  { icon: "✅", title: "Kids check in", body: "Children tap “I did it!” from their own simple view." },
  { icon: "⭐", title: "You review", body: "Approve with a kind note and stars land in their jar." },
  { icon: "🎁", title: "Swap for rewards", body: "Stars go toward rewards your family chooses together." },
];

export default async function Home() {
  if (await getCurrentUser()) {
    redirect((await getChildViewId()) ? "/kid" : "/dashboard");
  }

  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-sky-night text-white">
        <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
          <nav className="flex items-center justify-between">
            <span className="text-lg font-extrabold">
              <span className="text-star" aria-hidden="true">★</span> Mission Stars
            </span>
            <Link href="/sign-in" className="rounded-lg px-3 py-2 font-bold text-white/90 hover:bg-white/10">
              Sign in
            </Link>
          </nav>
          <div className="mt-14 max-w-2xl">
            <h1 className="text-4xl font-black leading-tight sm:text-5xl">
              Everyday routines, turned into missions worth celebrating.
            </h1>
            <p className="mt-4 text-lg text-white/80">
              Mission Stars helps families agree on helpful habits, notice the effort, and reward it — with a
              grown-up in the loop for every star.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sign-up" className={buttonClasses("star", "lg")}>
                Create your family
              </Link>
              <Link href="/sign-in" className={buttonClasses("ghost", "lg", "text-white hover:bg-white/10 hover:text-white")}>
                I have an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-extrabold">How it works</h2>
          <Link href="/guide" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
            Read the full guide →
          </Link>
        </div>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-line bg-white p-5">
              <span className="text-3xl" aria-hidden="true">{s.icon}</span>
              <h3 className="mt-3 font-extrabold">
                {i + 1}. {s.title}
              </h3>
              <p className="mt-1 text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-sm text-ink-soft">
          Kids don&apos;t need an email or their own account. No ads, no public leaderboards.
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          A free family project —{" "}
          <Link href="/about" className="font-bold text-sky-dusk underline-offset-2 hover:underline">
            read how it started
          </Link>
          .
        </p>
      </section>
      <SiteFooter className="mt-auto border-t border-line" />
    </main>
  );
}
