"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/reviews", label: "Reviews", icon: "✅" },
  { href: "/missions", label: "Missions", icon: "🗺️" },
  { href: "/children", label: "Children", icon: "🧒" },
  { href: "/rewards", label: "Rewards", icon: "🎁" },
] as const;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PendingDot({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-star px-1.5 text-xs font-black text-sky-night">
      {count > 99 ? "99+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** Top navigation on wide screens, bottom tab bar on phones. */
export function AdultNav({ pendingCount }: { pendingCount: number }) {
  const pathname = usePathname();
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(pathname, l.href) ? "page" : undefined}
            className="rounded-lg px-3 py-2 font-bold text-white/80 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white"
          >
            {l.label}
            {l.href === "/reviews" ? <PendingDot count={pendingCount} /> : null}
          </Link>
        ))}
      </nav>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(pathname, l.href) ? "page" : undefined}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold text-ink-soft aria-[current=page]:text-sky-dusk"
              >
                <span aria-hidden="true" className="relative text-lg">
                  {l.icon}
                  {l.href === "/reviews" && pendingCount > 0 ? (
                    <span className="absolute -right-2 -top-1 h-2.5 w-2.5 rounded-full bg-star ring-2 ring-white" />
                  ) : null}
                </span>
                {l.label}
                {l.href === "/reviews" && pendingCount > 0 ? (
                  <span className="sr-only">, {pendingCount} waiting</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
