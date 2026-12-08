import { describe, expect, it } from "vitest";
import { getMathQuestion, type MathLevel } from "./engine";

describe("math engine", () => {
  const levels: MathLevel[] = [1, 2, 3, 4, 5];

  it("is deterministic for the same seed, level, and index", () => {
    for (const level of levels) {
      const a = getMathQuestion(level, 123456, 3);
      const b = getMathQuestion(level, 123456, 3);
      expect(a).toEqual(b);
    }
  });

  it("produces 4 unique non-negative choices containing the exact answer across all 5 levels", () => {
    for (const level of levels) {
      for (let i = 0; i < 20; i++) {
        const q = getMathQuestion(level, 98765 + i * 7, i);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        for (const c of q.choices) {
          expect(c).toBeGreaterThanOrEqual(0);
        }
        expect(q.prompt.length).toBeGreaterThan(0);
        expect(q.spokenPrompt.length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps Level 1 visual ten-frames within 1..10", () => {
    for (let i = 0; i < 40; i++) {
      const q = getMathQuestion(1, 4242, i);
      if (q.visual?.kind === "tenframe_add") {
        expect(q.visual.a + q.visual.b).toBe(q.answer);
        expect(q.visual.a + q.visual.b).toBeLessThanOrEqual(10);
      }
      if (q.visual?.kind === "tenframe_sub") {
        expect(q.visual.total - q.visual.remove).toBe(q.answer);
        expect(q.visual.total).toBeLessThanOrEqual(10);
      }
    }
  });
});
