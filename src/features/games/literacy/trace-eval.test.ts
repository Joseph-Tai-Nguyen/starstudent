import { describe, expect, it } from "vitest";
import { getTraceGlyph, layoutTraceText } from "./glyph-overrides";
import { evaluateTrace } from "./trace-eval";
import { getWritingPrompts } from "./writing-items";

describe("Hershey glyphs & French accent overrides", () => {
  it("provides valid single-line geometry for every EN and FR writing prompt", () => {
    for (const lang of ["en", "fr"] as const) {
      for (const level of [1, 2, 3] as const) {
        const prompts = getWritingPrompts(lang, level);
        expect(prompts.length).toBeGreaterThanOrEqual(12);
        for (const p of prompts) {
          for (const ch of Array.from(p.text)) {
            const g = getTraceGlyph(ch);
            expect(g, `Missing glyph for "${ch}" in ${lang} L${level}`).not.toBeNull();
            expect(g!.strokes.length).toBeGreaterThan(0);
          }
          const layout = layoutTraceText(p.text, 1000, 440);
          expect(layout.strokes.length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("trace evaluator", () => {
  const layout = layoutTraceText("A", 1000, 440);
  const guide = layout.strokes;

  it("passes when the child traces neatly starting near the start dot", () => {
    // Slightly jittered trace along the guide strokes
    const neat = guide.map((stroke) => stroke.map(([x, y]) => [x + 6, y - 5] as const));
    const res = evaluateTrace(guide, neat, 1);
    expect(res.passed).toBe(true);
    expect(res.reason).toBe("ok");
    expect(res.coveragePct).toBeGreaterThanOrEqual(90);
    expect(res.startedNearDot).toBe(true);
  });

  it("rejects full-canvas scribbling even if it covers the guide", () => {
    const scribble: Array<Array<readonly [number, number]>> = [];
    // Giant dense zig-zag across the entire 1000 x 440 pad
    const zig: Array<readonly [number, number]> = [];
    for (let y = 20; y <= 420; y += 25) {
      zig.push([40, y], [960, y]);
    }
    scribble.push(guide[0].slice(0, 2)); // even touches start dot
    scribble.push(zig);

    const res = evaluateTrace(guide, scribble, 1);
    expect(res.passed).toBe(false);
    expect(res.reason).toBe("off_path");
  });

  it("flags when a child traces accurately but does not start near the start dot", () => {
    // Reverse every stroke so no stroke begins at the top apex of 'A'
    const reversed = guide.map((stroke) => [...stroke].reverse());
    const res = evaluateTrace(guide, reversed, 1);
    expect(res.passed).toBe(false);
    expect(res.startedNearDot).toBe(false);
    expect(res.reason).toBe("start_dot");
  });

  it("fails cleanly on empty or tiny partial traces", () => {
    expect(evaluateTrace(guide, [], 1).reason).toBe("empty");
    const tiny = [guide[0].slice(0, 2)];
    const res = evaluateTrace(guide, tiny, 1);
    expect(res.passed).toBe(false);
    expect(res.reason).toBe("keep_going");
  });
});
