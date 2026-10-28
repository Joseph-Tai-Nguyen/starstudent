import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center bg-sky-night px-4 py-10">
      <Link href="/" className="mb-8 text-xl font-extrabold text-white">
        <span className="text-star" aria-hidden="true">★</span> Mission Stars
      </Link>
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-8">{children}</div>
      <SiteFooter tone="dark" className="mt-auto pt-10" />
    </main>
  );
}
