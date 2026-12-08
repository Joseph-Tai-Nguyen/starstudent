import { describe, expect, it } from "vitest";
import {
  decodePoints,
  encodePoints,
  PACK_TARGET_BYTES,
  packColoringState,
  pressureToWidth,
  simplifyPoints,
  unpackColoringState,
  type ColoringAction,
  type StrokePoint,
} from "./stroke-codec";

describe("coloring stroke codec", () => {
  it("round-trips delta-encoded points accurately", () => {
    const pts: StrokePoint[] = [
      { x: 100, y: 200, p: 0.25 },
      { x: 112, y: 205, p: 0.5 },
      { x: 145, y: 260, p: 0.9 },
    ];
    const encoded = encodePoints(pts);
    const decoded = decodePoints(encoded);
    expect(decoded).toEqual(pts);
  });

  it("simplifies collinear points while keeping endpoints", () => {
    const line: StrokePoint[] = Array.from({ length: 50 }, (_, i) => ({
      x: i * 10,
      y: 100,
      p: 0.5,
    }));
    const simple = simplifyPoints(line, 1.5);
    expect(simple.length).toBe(2);
    expect(simple[0].x).toBe(0);
    expect(simple[1].x).toBe(490);
  });

  it("modulates width with Apple Pencil pressure and keeps fingers steady", () => {
    const light = pressureToWidth(16, 0.1, true);
    const heavy = pressureToWidth(16, 0.95, true);
    expect(heavy).toBeGreaterThan(light * 1.8);
    expect(pressureToWidth(16, 0.1, false)).toBe(16);
    expect(pressureToWidth(16, 0.95, false)).toBe(16);
  });

  it("round-trips mixed fill and stroke actions", () => {
    const actions: ColoringAction[] = [
      { kind: "fill", fill: { x: 300, y: 400, color: "#f5b301" } },
      {
        kind: "stroke",
        stroke: {
          tool: "crayon",
          color: "#3b3486",
          size: 18,
          points: [
            { x: 10, y: 20, p: 0.5 },
            { x: 80, y: 90, p: 0.75 },
          ],
        },
      },
    ];
    const packed = packColoringState(actions);
    expect(unpackColoringState(packed)).toEqual(actions);
  });

  it("keeps a very dense synthetic drawing strictly under the 64 KB budget", () => {
    const dense: ColoringAction[] = [
      { kind: "fill", fill: { x: 200, y: 200, color: "#ef4444" } },
    ];
    // 180 long squiggly strokes (~18,000 raw points)
    for (let s = 0; s < 180; s++) {
      const points: StrokePoint[] = [];
      for (let i = 0; i < 100; i++) {
        points.push({
          x: (s * 7 + i * 11) % 1200,
          y: (s * 13 + Math.round(Math.sin(i * 0.6) * 40 + 450)) % 900,
          p: 0.3 + ((i % 10) / 20),
        });
      }
      dense.push({
        kind: "stroke",
        stroke: { tool: "marker", color: "#2563eb", size: 14, points },
      });
    }

    const packed = packColoringState(dense);
    const bytes = new TextEncoder().encode(JSON.stringify(packed)).byteLength;
    expect(bytes).toBeLessThanOrEqual(PACK_TARGET_BYTES);
    expect(unpackColoringState(packed).length).toBeGreaterThan(0);
  });
});
