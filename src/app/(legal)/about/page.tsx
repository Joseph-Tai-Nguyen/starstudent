import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <h1>About {site.name}</h1>

      <p>
        {site.name} started as a small personal project. I built it for my own family and a few friends, just for fun
        and completely free.
      </p>

      <h2>How it began</h2>
      <p>
        The idea came from my daughter. Whenever she came home as the class Star Student, after being a great helper
        for her teacher, she couldn&apos;t wait to tell us. The same happy pride showed up when she got a little
        encouragement for finishing her homework, or when she pitched in with the housework to help her mom.
      </p>
      <p>
        Those small moments of being noticed made a big difference. I wanted a simple way to keep that feeling going at
        home: a few missions each day, a star when they&apos;re done, and something fun to look forward to.
      </p>

      <h2>You&apos;re welcome to join</h2>
      <p>
        If you found us and would like to try it with your children, please feel free. There&apos;s no cost, no ads,
        and no catch. <Link href="/sign-up">Create a family account</Link> to get started.
      </p>

      <h2>Running on free plans</h2>
      <p>
        Right now the app is hosted on the free tiers of Vercel and Supabase. That keeps it free for everyone, but it
        also means it may sometimes be a little slow to wake up, and some limits apply. Thank you for your patience!
      </p>

      <h2>Our hope</h2>
      <p>
        I hope {site.name} helps children build good habits, feel proud of their effort, and enjoy a wonderful
        childhood.
      </p>

      <p className="pt-2 font-semibold">— {site.owner}</p>

      <p className="text-sm text-ink-soft">
        Questions or ideas? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. See also our{" "}
        <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>.
      </p>
    </>
  );
}
