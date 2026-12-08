import { describe, expect, it } from "vitest";
import { buildReadingRound, READING_ROUND_LENGTH } from "./rounds";
import type { LiteracyLang, ReadingLevel } from "./datasets/types";

describe("reading round generator", () => {
  const langs: LiteracyLang[] = ["en", "fr"];
  const levels: ReadingLevel[] = [1, 2, 3];

  it("is deterministic for the same lang, level, and seed", () => {
    for (const lang of langs) {
      for (const level of levels) {
        expect(buildReadingRound(lang, level, 7777)).toEqual(buildReadingRound(lang, level, 7777));
      }
    }
  });

  it("produces 8 well-formed items for every language and level", () => {
    for (const lang of langs) {
      for (const level of levels) {
        const round = buildReadingRound(lang, level, 2026);
        expect(round).toHaveLength(READING_ROUND_LENGTH);
        for (const item of round) {
          if (item.kind === "listen") {
            expect(item.options).toHaveLength(4);
            expect(item.options.some((o) => o.id === item.target.id)).toBe(true);
            expect(new Set(item.options.map((o) => o.id)).size).toBe(4);
          } else if (item.kind === "build") {
            const tileChars = item.tiles.map((t) => t.char);
            for (const ch of Array.from(item.target.word)) {
              const idx = tileChars.indexOf(ch);
              expect(idx).toBeGreaterThanOrEqual(0);
              tileChars.splice(idx, 1);
            }
          } else {
            expect(item.choices).toHaveLength(4);
            expect(item.choices).toContain(item.sentence.answer);
            expect(new Set(item.choices).size).toBe(4);
          }
        }
      }
    }
  });
});
