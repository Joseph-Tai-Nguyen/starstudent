import Link from "next/link";
import { site } from "@/lib/site";

export function SiteFooter({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const colors = tone === "dark" ? "text-white/60 [&_a]:text-white/80 [&_a:hover]:text-white" : "text-ink-soft [&_a:hover]:text-ink";
  return (
    <footer className={`px-4 py-6 text-center text-sm ${colors} ${className}`}>
      <p>
        © {new Date().getFullYear()} {site.owner}. All rights reserved.
      </p>
      <nav aria-label="Site" className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 font-semibold">
        <Link href="/about" className="underline-offset-2 hover:underline">
          About
        </Link>
        <Link href="/guide" className="underline-offset-2 hover:underline">
          How to use
        </Link>
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="underline-offset-2 hover:underline">
          Terms
        </Link>
      </nav>
    </footer>
  );
}
