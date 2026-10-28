import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-sky-night text-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-extrabold">
            <span className="text-star" aria-hidden="true">★</span> Mission Stars
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <article className="space-y-4 leading-relaxed [&_h1]:text-3xl [&_h1]:font-extrabold [&_h2]:pt-4 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:pt-2 [&_h3]:text-lg [&_h3]:font-extrabold [&_li]:ml-5 [&_ul>li]:list-disc [&_ol>li]:list-decimal [&_li]:pl-1 [&_a]:font-bold [&_a]:text-sky-dusk [&_a]:underline">
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
