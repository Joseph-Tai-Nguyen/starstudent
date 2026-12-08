"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/kid", label: "Missions", icon: "🗺️", exact: true },
  { href: "/kid/games", label: "Play & Learn", icon: "🎮", exact: false },
  { href: "/kid/rewards", label: "Rewards", icon: "🎁", exact: false },
] as const;

export function KidNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Child" className="mx-auto mt-4 flex w-full max-w-5xl gap-2 px-4 sm:gap-3">
      {TABS.map((t) => {
        const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`kid-touch flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-2 py-3 text-center text-base font-extrabold transition-colors sm:text-lg ${
              active
                ? "bg-star text-sky-night shadow-md"
                : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            <span aria-hidden="true">{t.icon}</span>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
