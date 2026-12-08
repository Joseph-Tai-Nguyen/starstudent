export type MathLevel = 1 | 2 | 3 | 4 | 5;
export type MathMode = "practice" | "sprint";

export type MathVisual =
  | { kind: "count"; count: number; icon: string }
  | { kind: "tenframe_add"; a: number; b: number }
  | { kind: "tenframe_sub"; total: number; remove: number }
  | { kind: "place_value"; tens: number; ones: number }
  | { kind: "array"; rows: number; cols: number }
  | { kind: "fraction"; numerator: number; denominator: number };

export type MathQuestion = {
  id: string;
  level: MathLevel;
  prompt: string;
  spokenPrompt: string;
  hint: string;
  answer: number;
  choices: number[];
  visual?: MathVisual;
};

export const PRACTICE_LENGTH = 10;
export const SPRINT_SECONDS = 60;

const COUNT_ICONS = [
  { icon: "⭐", plural: "stars" },
  { icon: "🍎", plural: "apples" },
  { icon: "🚀", plural: "rockets" },
  { icon: "🐸", plural: "frogs" },
  { icon: "🦋", plural: "butterflies" },
] as const;

const STORY_NAMES = ["Maya", "Leo", "Sam", "Nora", "Eli", "Zoe"] as const;
const STORY_ITEMS = ["stickers", "marbles", "berries", "books", "shells"] as const;

/** Mulberry32 deterministic PRNG so seed + index reproduces the exact question. */
export function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(rng: () => number, items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Build 4 unique non-negative choices containing the exact answer. */
function makeChoices(rng: () => number, answer: number, spread: number, min = 0): number[] {
  const set = new Set<number>([answer]);
  let attempts = 0;
  while (set.size < 4 && attempts < 60) {
    attempts++;
    const delta = randInt(rng, 1, spread) * (rng() < 0.5 ? -1 : 1);
    const candidate = answer + delta;
    if (candidate >= min) set.add(candidate);
  }
  let fallback = Math.max(min, answer - 2);
  while (set.size < 4) {
    set.add(fallback);
    fallback++;
  }
  return shuffle(rng, Array.from(set));
}

function generateLevel1(rng: () => number, index: number): MathQuestion {
  const kind = index % 4;
  if (kind === 0) {
    const count = randInt(rng, 2, 10);
    const item = pick(rng, COUNT_ICONS);
    return {
      id: `l1-${index}`,
      level: 1,
      prompt: `How many ${item.plural} do you see?`,
      spokenPrompt: `Count carefully! How many ${item.plural} do you see?`,
      hint: `Tap each one as you count from 1 to ${count}.`,
      answer: count,
      choices: makeChoices(rng, count, 3, 1),
      visual: { kind: "count", count, icon: item.icon },
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 1, 6);
    const b = randInt(rng, 1, 10 - a);
    const ans = a + b;
    return {
      id: `l1-${index}`,
      level: 1,
      prompt: `${a} + ${b} = ?`,
      spokenPrompt: `What is ${a} plus ${b}?`,
      hint: `Start at ${a} and count ${b} more dots in the ten-frame.`,
      answer: ans,
      choices: makeChoices(rng, ans, 3, 1),
      visual: { kind: "tenframe_add", a, b },
    };
  }
  if (kind === 2) {
    const total = randInt(rng, 3, 10);
    const remove = randInt(rng, 1, total - 1);
    const ans = total - remove;
    return {
      id: `l1-${index}`,
      level: 1,
      prompt: `${total} − ${remove} = ?`,
      spokenPrompt: `What is ${total} take away ${remove}?`,
      hint: `Count the dots that are not crossed out.`,
      answer: ans,
      choices: makeChoices(rng, ans, 3, 0),
      visual: { kind: "tenframe_sub", total, remove },
    };
  }
  const a = randInt(rng, 1, 9);
  let b = randInt(rng, 1, 10);
  if (b === a) b = a === 10 ? 9 : a + 1;
  const bigger = Math.max(a, b);
  return {
    id: `l1-${index}`,
    level: 1,
    prompt: `Which number is bigger: ${a} or ${b}?`,
    spokenPrompt: `Which number is bigger? ${a} or ${b}?`,
    hint: `Count up from 1 — the number you say later is bigger!`,
    answer: bigger,
    choices: makeChoices(rng, bigger, 3, 1),
  };
}

function generateLevel2(rng: () => number, index: number): MathQuestion {
  const kind = index % 4;
  if (kind === 0) {
    const a = randInt(rng, 4, 12);
    const b = randInt(rng, 3, 20 - a);
    const ans = a + b;
    return {
      id: `l2-${index}`,
      level: 2,
      prompt: `${a} + ${b} = ?`,
      spokenPrompt: `What is ${a} plus ${b}?`,
      hint: `Start at ${Math.max(a, b)} and count on ${Math.min(a, b)}.`,
      answer: ans,
      choices: makeChoices(rng, ans, 4, 1),
    };
  }
  if (kind === 1) {
    const total = randInt(rng, 10, 20);
    const sub = randInt(rng, 2, 9);
    const ans = total - sub;
    return {
      id: `l2-${index}`,
      level: 2,
      prompt: `${total} − ${sub} = ?`,
      spokenPrompt: `What is ${total} minus ${sub}?`,
      hint: `Count backwards ${sub} steps from ${total}.`,
      answer: ans,
      choices: makeChoices(rng, ans, 4, 0),
    };
  }
  if (kind === 2) {
    const a = randInt(rng, 2, 9);
    const missing = randInt(rng, 2, 9);
    const total = a + missing;
    return {
      id: `l2-${index}`,
      level: 2,
      prompt: `${a} + ? = ${total}`,
      spokenPrompt: `${a} plus what number equals ${total}?`,
      hint: `Count from ${a} up to ${total} to find the missing number.`,
      answer: missing,
      choices: makeChoices(rng, missing, 4, 1),
    };
  }
  const step = rng() < 0.5 ? 2 : 5;
  const start = step * randInt(rng, 1, 4);
  const seq = [start, start + step, start + step * 2];
  const ans = start + step * 3;
  return {
    id: `l2-${index}`,
    level: 2,
    prompt: `${seq.join(", ")}, ?`,
    spokenPrompt: `Skip count by ${step}s! ${seq.join(", ")}, what comes next?`,
    hint: `Add ${step} to ${seq[2]}.`,
    answer: ans,
    choices: makeChoices(rng, ans, step * 2, 1),
  };
}

function generateLevel3(rng: () => number, index: number): MathQuestion {
  const kind = index % 4;
  if (kind === 0) {
    const tens = randInt(rng, 1, 7);
    const ones = randInt(rng, 1, 9);
    const ans = tens * 10 + ones;
    return {
      id: `l3-${index}`,
      level: 3,
      prompt: `${tens} tens and ${ones} ones = ?`,
      spokenPrompt: `What number is ${tens} tens and ${ones} ones?`,
      hint: `${tens} tens is ${tens * 10}. Add ${ones} more.`,
      answer: ans,
      choices: makeChoices(rng, ans, 12, 10),
      visual: { kind: "place_value", tens, ones },
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 15, 65);
    const b = randInt(rng, 10, 99 - a);
    const ans = a + b;
    return {
      id: `l3-${index}`,
      level: 3,
      prompt: `${a} + ${b} = ?`,
      spokenPrompt: `What is ${a} plus ${b}?`,
      hint: `Add the tens first, then add the ones.`,
      answer: ans,
      choices: makeChoices(rng, ans, 10, 10),
    };
  }
  if (kind === 2) {
    const a = randInt(rng, 35, 95);
    const b = randInt(rng, 11, a - 5);
    const ans = a - b;
    return {
      id: `l3-${index}`,
      level: 3,
      prompt: `${a} − ${b} = ?`,
      spokenPrompt: `What is ${a} minus ${b}?`,
      hint: `Take away the tens first, then take away the ones.`,
      answer: ans,
      choices: makeChoices(rng, ans, 10, 1),
    };
  }
  const name = pick(rng, STORY_NAMES);
  const item = pick(rng, STORY_ITEMS);
  const start = randInt(rng, 12, 30);
  const more = randInt(rng, 4, 15);
  const ans = start + more;
  return {
    id: `l3-${index}`,
    level: 3,
    prompt: `${name} has ${start} ${item} and gets ${more} more. How many now?`,
    spokenPrompt: `${name} has ${start} ${item} and gets ${more} more. How many ${item} does ${name} have now?`,
    hint: `Add ${start} + ${more}.`,
    answer: ans,
    choices: makeChoices(rng, ans, 6, 5),
  };
}

function generateLevel4(rng: () => number, index: number): MathQuestion {
  const tables = [2, 3, 4, 5, 10] as const;
  if (index % 3 !== 2) {
    const rows = pick(rng, tables);
    const cols = randInt(rng, 2, 6);
    const ans = rows * cols;
    return {
      id: `l4-${index}`,
      level: 4,
      prompt: `${rows} × ${cols} = ?`,
      spokenPrompt: `What is ${rows} times ${cols}?`,
      hint: `Count ${rows} groups of ${cols}.`,
      answer: ans,
      choices: makeChoices(rng, ans, rows * 2, 2),
      visual: rows <= 5 && cols <= 6 ? { kind: "array", rows, cols } : undefined,
    };
  }
  const divisor = pick(rng, [2, 3, 4, 5] as const);
  const quotient = randInt(rng, 2, 9);
  const dividend = divisor * quotient;
  return {
    id: `l4-${index}`,
    level: 4,
    prompt: `${dividend} ÷ ${divisor} = ?`,
    spokenPrompt: `What is ${dividend} divided by ${divisor}?`,
    hint: `Think: ${divisor} times what number equals ${dividend}?`,
    answer: quotient,
    choices: makeChoices(rng, quotient, 4, 1),
  };
}

function generateLevel5(rng: () => number, index: number): MathQuestion {
  const kind = index % 3;
  if (kind === 0) {
    const a = randInt(rng, 4, 12);
    const b = randInt(rng, 3, 12);
    const ans = a * b;
    return {
      id: `l5-${index}`,
      level: 5,
      prompt: `${a} × ${b} = ?`,
      spokenPrompt: `What is ${a} times ${b}?`,
      hint: `Break ${b} into friendly parts if you need to!`,
      answer: ans,
      choices: makeChoices(rng, ans, 12, 6),
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 2, 7);
    const b = randInt(rng, 2, 6);
    const c = randInt(rng, 3, 15);
    const ans = a * b + c;
    return {
      id: `l5-${index}`,
      level: 5,
      prompt: `(${a} × ${b}) + ${c} = ?`,
      spokenPrompt: `First multiply ${a} times ${b}, then add ${c}.`,
      hint: `${a} × ${b} is ${a * b}. Now add ${c}!`,
      answer: ans,
      choices: makeChoices(rng, ans, 8, 5),
    };
  }
  const denom = pick(rng, [2, 3, 4] as const);
  const num = randInt(rng, 1, denom);
  const total = denom * randInt(rng, 2, 6);
  const ans = (total / denom) * num;
  const word =
    denom === 2
      ? num === 1
        ? "half"
        : "2 halves"
      : denom === 3
        ? num === 1
          ? "one third"
          : `${num} thirds`
        : num === 1
          ? "one quarter"
          : `${num} quarters`;
  return {
    id: `l5-${index}`,
    level: 5,
    prompt: `What is ${num}/${denom} of ${total}?`,
    spokenPrompt: `What is ${word} of ${total}?`,
    hint: `Split ${total} into ${denom} equal slices (${total / denom} each), then take ${num}.`,
    answer: ans,
    choices: makeChoices(rng, ans, 5, 1),
    visual: { kind: "fraction", numerator: num, denominator: denom },
  };
}

/**
 * Deterministically generate the question at `index` for a given `level` and `seed`.
 * Allows compact resume state (seed + index) with zero drift across reloads.
 */
export function getMathQuestion(level: MathLevel, seed: number, index: number): MathQuestion {
  // Mix seed, level, and index cleanly so every question is independent and deterministic.
  const qSeed = ((seed >>> 0) ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(level, 0x85ebca6b)) >>> 0;
  const rng = createRng(qSeed);
  switch (level) {
    case 1:
      return generateLevel1(rng, index);
    case 2:
      return generateLevel2(rng, index);
    case 3:
      return generateLevel3(rng, index);
    case 4:
      return generateLevel4(rng, index);
    case 5:
      return generateLevel5(rng, index);
  }
}

export function clampMathLevel(value: number): MathLevel {
  if (value <= 1) return 1;
  if (value >= 5) return 5;
  return Math.round(value) as MathLevel;
}
