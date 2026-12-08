import Link from "next/link";
import { describeContinueItem, MATH_LEVEL_INFO } from "@/features/games/catalog";
import { GamePageGate } from "@/features/games/game-page-gate";
import { isGameType, resolveGameSettings } from "@/features/games/settings";
import { requireChildView } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Play & Learn" };

export default async function KidGamesHubPage() {
  const { workspace, child } = await requireChildView();
  const supabase = await createClient();
  const today = todayInTimeZone(workspace.timezone);

  const [settingsRes, progressRes, bonusRes] = await Promise.all([
    supabase
      .from("child_game_settings")
      .select(
        "daily_limit_minutes, weekend_limit_minutes, bonus_star_value, daily_bonus_cap, preferred_language, math_level, reading_level",
      )
      .eq("child_id", child.id)
      .maybeSingle(),
    supabase
      .from("child_game_progress")
      .select("id, game_type, item_key, status, progress_percent, completions_count, best_score, updated_at")
      .eq("child_id", child.id)
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase
      .from("game_bonus_requests")
      .select("id, status, stars_awarded")
      .eq("child_id", child.id)
      .eq("requested_on", today),
  ]);

  const settings = resolveGameSettings(settingsRes.data);
  const allProgress = progressRes.data ?? [];
  const inProgress = allProgress
    .filter(
      (p) =>
        p.status === "in_progress" &&
        p.item_key !== "profile" &&
        !p.item_key.startsWith("sprint-") &&
        isGameType(p.game_type),
    )
    .slice(0, 4);

  const mathCompletions = allProgress
    .filter((p) => p.game_type === "math" && p.item_key !== "profile")
    .reduce((sum, p) => sum + p.completions_count, 0);
  const coloringCompletions = allProgress
    .filter((p) => p.game_type === "coloring")
    .reduce((sum, p) => sum + p.completions_count, 0);
  const readingCompletions = allProgress
    .filter((p) => p.game_type === "reading_en" || p.game_type === "reading_fr")
    .reduce((sum, p) => sum + p.completions_count, 0);
  const writingCompletions = allProgress
    .filter((p) => p.game_type === "writing_en" || p.game_type === "writing_fr")
    .reduce((sum, p) => sum + p.completions_count, 0);

  const todayBonuses = bonusRes.data ?? [];
  const pendingCount = todayBonuses.filter((b) => b.status === "pending").length;
  const approvedStarsToday = todayBonuses
    .filter((b) => b.status === "approved")
    .reduce((sum, b) => sum + (b.stars_awarded ?? 0), 0);

  const mathLevelInfo = MATH_LEVEL_INFO.find((l) => l.level === settings.math_level) ?? MATH_LEVEL_INFO[0];

  return (
    <GamePageGate>
      <div className="space-y-6">
        {/* Header + Bonus Status */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-black text-white">Play &amp; Learn 🎮</h1>
            <p className="mt-0.5 text-base font-semibold text-white/80">
              Pick a game to play and earn trophies!
            </p>
          </div>

          {settings.daily_bonus_cap > 0 ? (
            <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-extrabold text-white">
              <span>
                ⭐ Today&apos;s bonuses: {todayBonuses.length} of {settings.daily_bonus_cap}
              </span>
              {pendingCount > 0 ? (
                <span className="ml-2 rounded-full bg-star px-2 py-0.5 text-xs font-black text-sky-night">
                  {pendingCount} waiting for grown-up
                </span>
              ) : null}
              {approvedStarsToday > 0 ? (
                <span className="ml-2 text-star">+{approvedStarsToday} approved!</span>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Continue where you left off */}
        {inProgress.length > 0 ? (
          <section aria-labelledby="continue-heading" className="space-y-3">
            <h2 id="continue-heading" className="text-xl font-black text-white">
              Continue where you left off
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {inProgress.map((item) => {
                if (!isGameType(item.game_type)) return null;
                const card = describeContinueItem(item.game_type, item.item_key, item.progress_percent);
                return (
                  <li key={item.id}>
                    <Link
                      href={card.href}
                      className="kid-touch flex items-center gap-4 rounded-3xl bg-star-soft p-4 text-amber-950 shadow-lg transition-transform hover:scale-[1.01]"
                    >
                      <span aria-hidden="true" className="text-4xl">
                        {card.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-black">{card.title}</p>
                        <p className="text-sm font-bold text-amber-900/80">{card.subtitle}</p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="rounded-2xl bg-star px-4 py-2 text-base font-black text-sky-night"
                      >
                        ▶
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {/* Shipped Games */}
        <section aria-labelledby="games-heading" className="space-y-3">
          <h2 id="games-heading" className="text-xl font-black text-white">
            Choose a game
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Link
              href="/kid/games/math"
              className="kid-touch group flex flex-col rounded-3xl bg-white p-6 shadow-xl transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="text-5xl">
                  🔢
                </span>
                {mathCompletions > 0 ? (
                  <span className="rounded-full bg-star-soft px-3 py-1 text-sm font-black text-amber-950">
                    🏆 {mathCompletions} {mathCompletions === 1 ? "trophy" : "trophies"}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-4 text-2xl font-black text-ink">Math Challenges</h3>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                Counting, ten-frames, puzzles, and 60-second Star Sprints! Starting at Level {mathLevelInfo.level} (
                {mathLevelInfo.name}).
              </p>
              <span className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-star px-5 text-lg font-black text-sky-night group-hover:bg-amber-400">
                Play Math →
              </span>
            </Link>

            <Link
              href="/kid/games/coloring"
              className="kid-touch group flex flex-col rounded-3xl bg-white p-6 shadow-xl transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="text-5xl">
                  🎨
                </span>
                {coloringCompletions > 0 ? (
                  <span className="rounded-full bg-star-soft px-3 py-1 text-sm font-black text-amber-950">
                    🏆 {coloringCompletions} {coloringCompletions === 1 ? "picture" : "pictures"}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-4 text-2xl font-black text-ink">Colouring Studio</h3>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                Tap-to-fill paint bucket, crayons, rainbow brush, and Apple Pencil drawing across Animals, Fairy Tales,
                Vehicles, and Dinos!
              </p>
              <span className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-star px-5 text-lg font-black text-sky-night group-hover:bg-amber-400">
                Start Colouring →
              </span>
            </Link>

            <Link
              href="/kid/games/reading"
              className="kid-touch group flex flex-col rounded-3xl bg-white p-6 shadow-xl transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="text-5xl">
                  📚
                </span>
                {readingCompletions > 0 ? (
                  <span className="rounded-full bg-star-soft px-3 py-1 text-sm font-black text-amber-950">
                    🏆 {readingCompletions} {readingCompletions === 1 ? "trophy" : "trophies"}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-4 text-2xl font-black text-ink">Reading Challenges</h3>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                {settings.preferred_language === "fr"
                  ? "Écoute, syllabes, mots avec accents et petites phrases en français !"
                  : settings.preferred_language === "en"
                    ? "Listen & match, word building tiles, and fun beginner sentences in English!"
                    : "Listen & match, word-building tiles, and short stories in English & Français!"}
              </p>
              <span className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-star px-5 text-lg font-black text-sky-night group-hover:bg-amber-400">
                Start Reading →
              </span>
            </Link>

            <Link
              href="/kid/games/writing"
              className="kid-touch group flex flex-col rounded-3xl bg-white p-6 shadow-xl transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between gap-3">
                <span aria-hidden="true" className="text-5xl">
                  ✏️
                </span>
                {writingCompletions > 0 ? (
                  <span className="rounded-full bg-star-soft px-3 py-1 text-sm font-black text-amber-950">
                    🏆 {writingCompletions} {writingCompletions === 1 ? "trophy" : "trophies"}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-4 text-2xl font-black text-ink">Writing &amp; Tracing</h3>
              <p className="mt-1 flex-1 text-base font-semibold text-ink-soft">
                {settings.preferred_language === "fr"
                  ? "Trace les lettres, les accents et les premiers mots avec ton Apple Pencil !"
                  : settings.preferred_language === "en"
                    ? "Trace uppercase letters, lowercase letters, and first words with Apple Pencil or finger!"
                    : "Trace ABCs, French accents, and first words with Apple Pencil in English & Français!"}
              </p>
              <span className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-star px-5 text-lg font-black text-sky-night group-hover:bg-amber-400">
                Start Writing →
              </span>
            </Link>
          </div>
        </section>
      </div>
    </GamePageGate>
  );
}
