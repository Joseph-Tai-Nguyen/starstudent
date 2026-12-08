import { HERSHEY_GLYPHS, type GlyphStroke, type TraceGlyph } from "./glyphs.generated";

function withAccent(baseChar: string, extraStrokes: GlyphStroke[]): TraceGlyph {
  const base = HERSHEY_GLYPHS[baseChar];
  if (!base) return { width: 50, strokes: extraStrokes };
  return {
    width: base.width,
    strokes: [...base.strokes, ...extraStrokes],
  };
}

function centerX(baseChar: string): number {
  return (HERSHEY_GLYPHS[baseChar]?.width ?? 50) / 2;
}

/**
 * French accented characters composed from base Hershey Futura Light glyphs
 * plus clean single-line accent strokes (acute, grave, circumflex, cedilla).
 */
export const GLYPH_OVERRIDES: Readonly<Record<string, TraceGlyph>> = {
  é: withAccent("e", [[[centerX("e") + 7, 21], [centerX("e") - 4, 30]]]),
  è: withAccent("e", [[[centerX("e") - 6, 21], [centerX("e") + 5, 30]]]),
  ê: withAccent("e", [[[centerX("e") - 10, 30], [centerX("e"), 21], [centerX("e") + 10, 30]]]),
  à: withAccent("a", [[[centerX("a") - 6, 21], [centerX("a") + 5, 30]]]),
  â: withAccent("a", [[[centerX("a") - 10, 30], [centerX("a"), 21], [centerX("a") + 10, 30]]]),
  // For î, replace the tittle dot (stroke 0) with a clean circumflex above the stem (stroke 1).
  î: {
    width: HERSHEY_GLYPHS.i?.width ?? 23,
    strokes: [
      ...(HERSHEY_GLYPHS.i?.strokes.slice(1) ?? []),
      [[centerX("i") - 9, 29], [centerX("i"), 20], [centerX("i") + 9, 29]],
    ],
  },
  ô: withAccent("o", [[[centerX("o") - 10, 30], [centerX("o"), 21], [centerX("o") + 10, 30]]]),
  ù: withAccent("u", [[[centerX("u") - 6, 21], [centerX("u") + 5, 30]]]),
  ç: withAccent("c", [
    [
      [centerX("c"), 76],
      [centerX("c") + 2, 83],
      [centerX("c") + 6, 86],
      [centerX("c") + 3, 91],
      [centerX("c") - 4, 91],
    ],
  ]),
  É: withAccent("E", [[[centerX("E") + 7, 4], [centerX("E") - 4, 12]]]),
  È: withAccent("E", [[[centerX("E") - 6, 4], [centerX("E") + 5, 12]]]),
  Ê: withAccent("E", [[[centerX("E") - 10, 12], [centerX("E"), 4], [centerX("E") + 10, 12]]]),
  À: withAccent("A", [[[centerX("A") - 6, 4], [centerX("A") + 5, 12]]]),
  Î: withAccent("I", [[[centerX("I") - 9, 12], [centerX("I"), 4], [centerX("I") + 9, 12]]]),
  Ô: withAccent("O", [[[centerX("O") - 10, 12], [centerX("O"), 4], [centerX("O") + 10, 12]]]),
  Ù: withAccent("U", [[[centerX("U") - 6, 4], [centerX("U") + 5, 12]]]),
  Ç: withAccent("C", [
    [
      [centerX("C"), 76],
      [centerX("C") + 2, 83],
      [centerX("C") + 6, 86],
      [centerX("C") + 3, 91],
      [centerX("C") - 4, 91],
    ],
  ]),
};

export function getTraceGlyph(char: string): TraceGlyph | null {
  return GLYPH_OVERRIDES[char] ?? HERSHEY_GLYPHS[char] ?? null;
}

export type PadLayout = {
  strokes: Array<Array<[number, number]>>;
  lines: {
    topY: number;
    midY: number;
    baseY: number;
  };
};

/**
 * Lay out a single letter or short word centered inside a primary-school
 * writing pad canvas (e.g. 1000 x 440), returning guide strokes and rule Y coordinates.
 */
export function layoutTraceText(text: string, padWidth: number, padHeight: number): PadLayout {
  const chars = Array.from(text);
  const glyphs = chars.map((ch) => getTraceGlyph(ch)).filter((g): g is TraceGlyph => g !== null);

  const spacing = chars.length > 1 ? 10 : 0;
  const totalUnitW =
    glyphs.reduce((sum, g) => sum + g.width, 0) + Math.max(0, glyphs.length - 1) * spacing;

  // Vertical scale uses full 0..100 glyph box with clean margin; clamp horizontally for multi-letter words.
  const maxScaleY = (padHeight * 0.88) / 100;
  const maxScaleX = totalUnitW > 0 ? (padWidth * 0.84) / totalUnitW : maxScaleY;
  const scale = Math.min(maxScaleY, maxScaleX);

  const renderedW = totalUnitW * scale;
  const startX = (padWidth - renderedW) / 2;
  const offsetY = (padHeight - 100 * scale) / 2;

  const strokes: Array<Array<[number, number]>> = [];
  let cursor = 0;

  for (const g of glyphs) {
    for (const s of g.strokes) {
      strokes.push(s.map(([x, y]) => [startX + (cursor + x) * scale, offsetY + y * scale]));
    }
    cursor += g.width + spacing;
  }

  return {
    strokes,
    lines: {
      topY: offsetY + 16 * scale,
      midY: offsetY + 36 * scale,
      baseY: offsetY + 76 * scale,
    },
  };
}
