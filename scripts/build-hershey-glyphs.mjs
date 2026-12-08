#!/usr/bin/env node
/**
 * Build single-line tracing glyphs (A-Z, a-z, 0-9) from the public Hershey
 * Futura Light (futural.jhf) single-line vector font.
 *
 * Node built-ins only — never imported by the Next.js app runtime.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_PATH = path.join(ROOT, "src", "features", "games", "literacy", "glyphs.generated.ts");

const SOURCE_URL = "https://raw.githubusercontent.com/kamalmostafa/hershey-fonts/master/hershey-fonts/futural.jhf";

/**
 * Parse a .jhf file (ASCII 32..126, 95 glyphs, possibly wrapped across lines).
 * Each glyph record starts with 5-char glyph id, 3-char vertex count (including
 * left/right margin pair), followed by count*2 ASCII coordinate characters.
 */
function parseJhf(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const records = [];
  let current = "";

  for (const line of lines) {
    if (!line.trim()) continue;
    // New glyph starts with 5 digits/spaces followed by 3 digits/spaces
    if (/^[\d ]{5}[\d ]{3}/.test(line) && current.length >= 10) {
      records.push(current);
      current = line;
    } else {
      current += line;
    }
  }
  if (current.length >= 10) records.push(current);

  const glyphs = {};
  for (let i = 0; i < records.length; i++) {
    const ch = String.fromCharCode(32 + i);
    const rec = records[i];
    const count = Number(rec.slice(5, 8).trim());
    const data = rec.slice(8);
    if (!Number.isFinite(count) || count < 1 || data.length < 2) continue;

    const left = data.charCodeAt(0) - 82;
    const right = data.charCodeAt(1) - 82;

    const strokes = [];
    let stroke = [];
    for (let k = 1; k < count; k++) {
      const pos = k * 2;
      if (pos + 1 >= data.length) break;
      const cx = data[pos];
      const cy = data[pos + 1];
      if (cx === " " && cy === "R") {
        if (stroke.length > 0) {
          strokes.push(stroke);
          stroke = [];
        }
      } else {
        stroke.push([data.charCodeAt(pos) - 82, data.charCodeAt(pos + 1) - 82]);
      }
    }
    if (stroke.length > 0) strokes.push(stroke);

    glyphs[ch] = { left, right, strokes };
  }
  return glyphs;
}

/**
 * Normalize Hershey coordinates into a clean 0..100 vertical coordinate system:
 *   top cap line = 16, midline (x-height) = 44, baseline = 76, descender = 94
 * Hershey Futura Light has cap top at y=-12, x-height at y=-5, baseline at y=+9,
 * descender at y=+16 (total cap height = 21 units).
 */
function normalizeGlyph(raw) {
  const CAP_TOP = -12;
  const BASELINE = 9;
  const TARGET_TOP = 16;
  const TARGET_BASE = 76;
  const scale = (TARGET_BASE - TARGET_TOP) / (BASELINE - CAP_TOP); // 60 / 21 ≈ 2.857

  const width = Math.max(18, Math.round((raw.right - raw.left) * scale));
  const strokes = raw.strokes
    .map((pts) =>
      pts.map(([x, y]) => [
        Math.round((x - raw.left) * scale * 10) / 10,
        Math.round((TARGET_TOP + (y - CAP_TOP) * scale) * 10) / 10,
      ]),
    )
    .filter((pts) => pts.length >= 2);

  return { width, strokes };
}

async function main() {
  const res = await fetch(SOURCE_URL, {
    headers: { "User-Agent": "MissionStarsGlyphBuilder/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${SOURCE_URL}`);
  const text = await res.text();
  const parsed = parseJhf(text);

  const chars = [
    ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    ..."abcdefghijklmnopqrstuvwxyz",
    ..."0123456789",
  ];

  const out = {};
  for (const ch of chars) {
    if (!parsed[ch]) throw new Error(`Missing glyph "${ch}" in futural.jhf`);
    out[ch] = normalizeGlyph(parsed[ch]);
  }

  const header = `/**
 * GENERATED FILE — do not hand-edit. Regenerate with:
 *   node scripts/build-hershey-glyphs.mjs
 *
 * Hershey Fonts (futural.jhf) Acknowledgements:
 *   - The Hershey Fonts were originally created by Dr. A. V. Hershey while
 *     working at the U. S. National Bureau of Standards.
 *   - The format of the Font data in this distribution was originally created by
 *     James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821
 *     (mit-eddie!ci-dandelion!hurt).
 *
 * Coordinate space:
 *   y = 16 (top cap line), y = 36..44 (midline), y = 76 (baseline), y = 96 (descender).
 */

export type GlyphStroke = ReadonlyArray<readonly [number, number]>;
export type TraceGlyph = {
  width: number;
  strokes: readonly GlyphStroke[];
};

export const HERSHEY_GLYPHS: Readonly<Record<string, TraceGlyph>> = ${JSON.stringify(out, null, 2)};
`;

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, header, "utf8");
  console.log(`Generated ${Object.keys(out).length} glyphs -> src/features/games/literacy/glyphs.generated.ts`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
