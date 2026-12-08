import type { ReadingLevel } from "./datasets/types";

export type Point2D = readonly [number, number];

export type TraceEvalResult = {
  passed: boolean;
  coveragePct: number;
  offPathPct: number;
  startedNearDot: boolean;
  reason: "ok" | "empty" | "start_dot" | "off_path" | "keep_going";
};

const LEVEL_RULES: Record<
  ReadingLevel,
  { tolerance: number; minCoverage: number; maxOffPath: number }
> = {
  1: { tolerance: 42, minCoverage: 0.70, maxOffPath: 0.38 },
  2: { tolerance: 36, minCoverage: 0.75, maxOffPath: 0.34 },
  3: { tolerance: 32, minCoverage: 0.78, maxOffPath: 0.32 },
};

/** Evenly sample checkpoints along a set of polylines so long segments are weighted fairly. */
export function samplePolylines(strokes: readonly (readonly Point2D[])[], step = 12): Point2D[] {
  const out: Point2D[] = [];
  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    out.push(stroke[0]);
    for (let i = 1; i < stroke.length; i++) {
      const [x0, y0] = stroke[i - 1];
      const [x1, y1] = stroke[i];
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / step));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      }
    }
  }
  return out;
}

/**
 * Evaluate a child's tracing attempt against guide strokes:
 *  1. Coverage: enough guide checkpoints traced within tolerance.
 *  2. Off-path ink: rejects full-screen scribbling.
 *  3. Start dot: at least one stroke began near the first guide start point.
 */
export function evaluateTrace(
  guideStrokes: readonly (readonly Point2D[])[],
  userStrokes: readonly (readonly Point2D[])[],
  level: ReadingLevel,
): TraceEvalResult {
  const guidePoints = samplePolylines(guideStrokes, 12);
  const userPoints = samplePolylines(userStrokes, 10);

  if (guidePoints.length === 0 || userPoints.length === 0) {
    return { passed: false, coveragePct: 0, offPathPct: 0, startedNearDot: false, reason: "empty" };
  }

  const { tolerance, minCoverage, maxOffPath } = LEVEL_RULES[level];
  const tolSq = tolerance * tolerance;
  const offTolSq = (tolerance * 1.65) ** 2;
  const startTolSq = (tolerance * 1.8) ** 2;

  // 1. Guide checkpoint coverage
  let covered = 0;
  for (const [gx, gy] of guidePoints) {
    let hit = false;
    for (const [ux, uy] of userPoints) {
      const dx = ux - gx;
      const dy = uy - gy;
      if (dx * dx + dy * dy <= tolSq) {
        hit = true;
        break;
      }
    }
    if (hit) covered++;
  }
  const coverage = covered / guidePoints.length;

  // 2. Off-path ink ratio (prevents scribbling over the whole canvas)
  let offPath = 0;
  for (const [ux, uy] of userPoints) {
    let near = false;
    for (const [gx, gy] of guidePoints) {
      const dx = ux - gx;
      const dy = uy - gy;
      if (dx * dx + dy * dy <= offTolSq) {
        near = true;
        break;
      }
    }
    if (!near) offPath++;
  }
  const offPathRatio = offPath / userPoints.length;

  // 3. Start-dot check (at least one user stroke started near the first guide stroke's origin)
  const [sx, sy] = guideStrokes[0][0];
  let startedNearDot = false;
  for (const stroke of userStrokes) {
    if (stroke.length === 0) continue;
    const [ux, uy] = stroke[0];
    const dx = ux - sx;
    const dy = uy - sy;
    if (dx * dx + dy * dy <= startTolSq) {
      startedNearDot = true;
      break;
    }
  }

  const coveragePct = Math.round(coverage * 100);
  const offPathPct = Math.round(offPathRatio * 100);

  if (offPathRatio > maxOffPath) {
    return { passed: false, coveragePct, offPathPct, startedNearDot, reason: "off_path" };
  }
  if (coverage < minCoverage) {
    return { passed: false, coveragePct, offPathPct, startedNearDot, reason: "keep_going" };
  }
  if (!startedNearDot) {
    return { passed: false, coveragePct, offPathPct, startedNearDot, reason: "start_dot" };
  }

  return { passed: true, coveragePct, offPathPct, startedNearDot, reason: "ok" };
}
