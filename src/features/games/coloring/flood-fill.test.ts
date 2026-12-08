import { describe, expect, it } from "vitest";
import { buildRegionMap, regionAt, renderFillsToBuffer } from "./flood-fill";

/** Create a synthetic white RGBA buffer and draw black vertical/horizontal walls. */
function makeGrid(w: number, h: number, drawWall: (x: number, y: number) => boolean) {
  const buf = new Uint8ClampedArray(w * h * 4);
  buf.fill(255);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (drawWall(x, y)) {
        const o = (y * w + x) * 4;
        buf[o] = 0;
        buf[o + 1] = 0;
        buf[o + 2] = 0;
        buf[o + 3] = 255;
      }
    }
  }
  return buf;
}

describe("coloring flood-fill engine", () => {
  it("separates enclosed regions and keeps fills inside walls", () => {
    // 20x20 grid with a closed black box from x=5..14, y=5..14
    const rgba = makeGrid(20, 20, (x, y) => {
      const onVert = (x === 5 || x === 14) && y >= 5 && y <= 14;
      const onHoriz = (y === 5 || y === 14) && x >= 5 && x <= 14;
      return onVert || onHoriz;
    });

    const map = buildRegionMap(rgba, 20, 20, { dilateRadius: 1 });
    const inside = regionAt(map, 10, 10);
    const outside = regionAt(map, 1, 1);

    expect(inside).toBeGreaterThan(0);
    expect(outside).toBeGreaterThan(0);
    expect(inside).not.toBe(outside);
    expect(regionAt(map, 5, 10)).toBe(0); // wall

    const out = renderFillsToBuffer(map, [{ x: 10, y: 10, color: "#ff0000" }]);
    // Inside pixel is red
    const inOff = (10 * 20 + 10) * 4;
    expect([out[inOff], out[inOff + 1], out[inOff + 2]]).toEqual([255, 0, 0]);
    // Outside pixel remains white
    const outOff = (1 * 20 + 1) * 4;
    expect([out[outOff], out[outOff + 1], out[outOff + 2]]).toEqual([255, 255, 255]);
  });

  it("seals 1-px gaps via dilation so paint does not leak out", () => {
    // Same closed box, but with a 1-px gap at (10, 5)
    const rgba = makeGrid(24, 24, (x, y) => {
      if (x === 10 && y === 5) return false; // 1-px gap
      const onVert = (x === 5 || x === 15) && y >= 5 && y <= 15;
      const onHoriz = (y === 5 || y === 15) && x >= 5 && x <= 15;
      return onVert || onHoriz;
    });

    const map = buildRegionMap(rgba, 24, 24, { dilateRadius: 1 });
    expect(regionAt(map, 10, 10)).not.toBe(regionAt(map, 1, 1));
  });

  it("lets later fills overwrite earlier fills on the same region", () => {
    const rgba = makeGrid(12, 12, () => false);
    const map = buildRegionMap(rgba, 12, 12, { dilateRadius: 0 });
    const out = renderFillsToBuffer(map, [
      { x: 4, y: 4, color: "#ff0000" },
      { x: 8, y: 8, color: "#00aa55" },
    ]);
    expect([out[0], out[1], out[2]]).toEqual([0, 170, 85]);
  });
});
