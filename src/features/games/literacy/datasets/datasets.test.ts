import { describe, expect, it } from "vitest";
import { ENGLISH_DATASET } from "./english";
import { FRENCH_DATASET } from "./french";
import type { LiteracyDataset } from "./types";

function verifyDataset(ds: LiteracyDataset) {
  it(`${ds.lang}: has valid unique Level 1 and Level 2 words`, () => {
    for (const list of [ds.level1, ds.level2]) {
      expect(list.length).toBeGreaterThanOrEqual(20);
      const ids = new Set<string>();
      const words = new Set<string>();
      for (const item of list) {
        expect(item.id.length).toBeGreaterThan(0);
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);

        expect(item.word.trim()).toBe(item.word);
        expect(item.word.length).toBeGreaterThanOrEqual(2);
        expect(words.has(item.word)).toBe(false);
        words.add(item.word);

        expect(item.emoji.length).toBeGreaterThan(0);
        expect(item.hint.length).toBeGreaterThan(0);
        expect(item.spokenExample.length).toBeGreaterThan(0);
      }
    }
  });

  it(`${ds.lang}: has valid Level 3 sentences with unique choices`, () => {
    expect(ds.level3.length).toBeGreaterThanOrEqual(12);
    const ids = new Set<string>();
    for (const s of ds.level3) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      expect(s.template).toContain("___");
      expect(s.emoji.length).toBeGreaterThan(0);
      expect(s.spokenFull.toLowerCase()).toContain(s.answer.toLowerCase());
      const allChoices = [s.answer, ...s.distractors];
      expect(new Set(allChoices).size).toBe(4);
    }
  });
}

describe("literacy datasets", () => {
  verifyDataset(ENGLISH_DATASET);
  verifyDataset(FRENCH_DATASET);

  it("includes Canadian-French vocabulary and accented characters", () => {
    const allFrWords = [...FRENCH_DATASET.level1, ...FRENCH_DATASET.level2].map((w) => w.word);
    expect(allFrWords.join(" ")).toMatch(/[éèêîçàâ]/);
    expect(allFrWords).toContain("autobus");
    expect(allFrWords).toContain("érable");
    expect(allFrWords).toContain("castor");
  });
});
