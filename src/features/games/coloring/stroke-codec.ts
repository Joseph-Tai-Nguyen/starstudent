import { MAX_GAME_STATE_BYTES } from "../time";
import { WORK_H, WORK_W, type FillSeed } from "./flood-fill";

export type StrokeTool = "crayon" | "marker" | "rainbow" | "eraser";

export type StrokePoint = {
  x: number;
  y: number;
  /** Normalized pressure 0..1 */
  p: number;
};

export type ColoringStroke = {
  tool: StrokeTool;
  color: string;
  size: number;
  points: StrokePoint[];
};

export type ColoringAction =
  | { kind: "fill"; fill: FillSeed }
  | { kind: "stroke"; stroke: ColoringStroke };

/** Safety margin below the 64 KB Postgres check constraint. */
export const PACK_TARGET_BYTES = MAX_GAME_STATE_BYTES - 4_096;

const TOOL_CODES: Record<StrokeTool, string> = {
  crayon: "c",
  marker: "m",
  rainbow: "r",
  eraser: "e",
};

const CODE_TO_TOOL: Record<string, StrokeTool> = {
  c: "crayon",
  m: "marker",
  r: "rainbow",
  e: "eraser",
};

/**
 * Convert Apple Pencil pressure (0..1) and base brush size into rendered width.
 * Fingers & mouse use a steady width; Apple Pencil responds smoothly to pressure.
 */
export function pressureToWidth(baseSize: number, pressure: number, isPen: boolean): number {
  if (!isPen) return baseSize;
  const clamped = Math.max(0.05, Math.min(1, Number.isFinite(pressure) ? pressure : 0.5));
  return Math.max(2, baseSize * (0.45 + 0.95 * Math.pow(clamped, 0.85)));
}

function perpDistSq(p: StrokePoint, a: StrokePoint, b: StrokePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return px * px + py * py;
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const ex = p.x - projX;
  const ey = p.y - projY;
  return ex * ex + ey * ey;
}

/** Ramer–Douglas–Peucker polyline simplification (preserves start/end & pressure). */
export function simplifyPoints(points: readonly StrokePoint[], epsilon = 1.6): StrokePoint[] {
  if (points.length <= 2) return points.map((pt) => ({ ...pt }));
  const epsSq = epsilon * epsilon;

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = 0;
    let index = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDistSq(points[i], points[start], points[end]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > epsSq && index !== -1) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  const result: StrokePoint[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) result.push(points[i]);
  }
  return result;
}

/** Quantize & delta-encode a stroke's points into a compact string. */
export function encodePoints(points: readonly StrokePoint[]): string {
  if (points.length === 0) return "";
  const parts: string[] = [];
  let prevX = 0;
  let prevY = 0;
  let prevP = 0;
  for (let i = 0; i < points.length; i++) {
    const x = Math.max(0, Math.min(WORK_W, Math.round(points[i].x)));
    const y = Math.max(0, Math.min(WORK_H, Math.round(points[i].y)));
    const p = Math.max(0, Math.min(20, Math.round(points[i].p * 20)));
    if (i === 0) {
      parts.push(`${x},${y},${p}`);
    } else {
      parts.push(`${x - prevX},${y - prevY},${p - prevP}`);
    }
    prevX = x;
    prevY = y;
    prevP = p;
  }
  return parts.join(";");
}

export function decodePoints(encoded: string): StrokePoint[] {
  if (!encoded) return [];
  const chunks = encoded.split(";");
  const out: StrokePoint[] = [];
  let x = 0;
  let y = 0;
  let p = 0;
  for (let i = 0; i < chunks.length; i++) {
    const [sx, sy, sp] = chunks[i].split(",");
    const dx = Number(sx);
    const dy = Number(sy);
    const dp = Number(sp);
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dp)) continue;
    if (i === 0) {
      x = dx;
      y = dy;
      p = dp;
    } else {
      x += dx;
      y += dy;
      p += dp;
    }
    out.push({ x, y, p: Math.max(0, Math.min(1, p / 20)) });
  }
  return out;
}

type PackedAction =
  | ["f", number, number, string]
  | ["s", string, string, number, string];

export type PackedColoringState = {
  v: 1;
  a: PackedAction[];
};

function encodeActions(actions: readonly ColoringAction[], epsilon: number): PackedColoringState {
  const packed: PackedAction[] = [];
  for (const act of actions) {
    if (act.kind === "fill") {
      packed.push(["f", Math.round(act.fill.x), Math.round(act.fill.y), act.fill.color]);
    } else {
      const pts = simplifyPoints(act.stroke.points, epsilon);
      if (pts.length === 0) continue;
      packed.push([
        "s",
        TOOL_CODES[act.stroke.tool] ?? "m",
        act.stroke.color,
        Math.round(act.stroke.size),
        encodePoints(pts),
      ]);
    }
  }
  return { v: 1, a: packed };
}

/**
 * Pack coloring actions into a compact JSON state guaranteed to stay within
 * PACK_TARGET_BYTES (under the 64 KB database limit), progressively simplifying
 * older strokes if a drawing is very dense.
 */
export function packColoringState(
  actions: readonly ColoringAction[],
  maxBytes: number = PACK_TARGET_BYTES,
): PackedColoringState {
  const encoder = new TextEncoder();
  const epsilons = [1.6, 3.0, 5.5, 9.0];

  for (const eps of epsilons) {
    const candidate = encodeActions(actions, eps);
    if (encoder.encode(JSON.stringify(candidate)).byteLength <= maxBytes) {
      return candidate;
    }
  }

  // Extreme fallback: keep fills + newest strokes that fit under budget
  const candidate = encodeActions(actions, 9.0);
  while (
    candidate.a.length > 0 &&
    encoder.encode(JSON.stringify(candidate)).byteLength > maxBytes
  ) {
    const firstStroke = candidate.a.findIndex((item) => item[0] === "s");
    if (firstStroke >= 0) candidate.a.splice(firstStroke, 1);
    else candidate.a.shift();
  }
  return candidate;
}

export function unpackColoringState(raw: unknown): ColoringAction[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.a)) return [];
  const out: ColoringAction[] = [];
  for (const entry of obj.a) {
    if (!Array.isArray(entry) || entry.length < 4) continue;
    if (entry[0] === "f") {
      const x = Number(entry[1]);
      const y = Number(entry[2]);
      const color = typeof entry[3] === "string" ? entry[3] : "#ffffff";
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push({ kind: "fill", fill: { x, y, color } });
      }
    } else if (entry[0] === "s" && entry.length >= 5) {
      const tool = CODE_TO_TOOL[String(entry[1])] ?? "marker";
      const color = typeof entry[2] === "string" ? entry[2] : "#1f1d33";
      const size = Math.max(2, Math.min(80, Number(entry[3]) || 12));
      const points = decodePoints(String(entry[4] ?? ""));
      if (points.length > 0) {
        out.push({ kind: "stroke", stroke: { tool, color, size, points } });
      }
    }
  }
  return out;
}
