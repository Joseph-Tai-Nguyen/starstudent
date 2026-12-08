import { describe, expect, it } from "vitest";
import { appendPracticeScore, getLevelSuggestion, parseMathProfile, recordSprintBest } from "./profile";

describe("math adaptive profile", () => {
  it("suggests moving up after 3 rounds >= 90% at the current level", () => {
    let p = parseMathProfile(null);
    p = appendPracticeScore(p, 1, 90);
    p = appendPracticeScore(p, 1, 100);
    expect(getLevelSuggestion(p, 1)).toBeNull();
    p = appendPracticeScore(p, 1, 90);
    expect(getLevelSuggestion(p, 1)).toEqual({
      kind: "up",
      targetLevel: 2,
      message: "You aced 3 quests in a row! Ready to try Level 2?",
    });
  });

  it("does not suggest moving above Level 5", () => {
    let p = parseMathProfile(null);
    p = appendPracticeScore(p, 5, 100);
    p = appendPracticeScore(p, 5, 100);
    p = appendPracticeScore(p, 5, 100);
    expect(getLevelSuggestion(p, 5)).toBeNull();
  });

  it("suggests stepping down gently after 2 rounds < 50% when above Level 1", () => {
    let p = parseMathProfile(null);
    p = appendPracticeScore(p, 3, 40);
    p = appendPracticeScore(p, 3, 30);
    expect(getLevelSuggestion(p, 3)?.kind).toBe("down");
    expect(getLevelSuggestion(p, 3)?.targetLevel).toBe(2);
    expect(getLevelSuggestion(p, 1)).toBeNull();
  });

  it("keeps the highest sprint personal best per level", () => {
    let p = parseMathProfile(null);
    p = recordSprintBest(p, 2, 14);
    p = recordSprintBest(p, 2, 10);
    expect(p.sprintBests["2"]).toBe(14);
    p = recordSprintBest(p, 2, 18);
    expect(p.sprintBests["2"]).toBe(18);
  });
});
