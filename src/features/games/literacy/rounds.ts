import { createRng } from "../math/engine";
import { ENGLISH_DATASET } from "./datasets/english";
import { FRENCH_DATASET } from "./datasets/french";
import type { LiteracyLang, ReadingLevel, ReadingSentence, ReadingWord } from "./datasets/types";

export const READING_ROUND_LENGTH = 8;

export type ListenMatchItem = {
  kind: "listen";
  id: string;
  target: ReadingWord;
  options: ReadingWord[];
};

export type BuildWordItem = {
  kind: "build";
  id: string;
  target: ReadingWord;
  tiles: Array<{ id: string; char: string }>;
};

export type SentenceItem = {
  kind: "sentence";
  id: string;
  sentence: ReadingSentence;
  choices: string[];
};

export type ReadingRoundItem = ListenMatchItem | BuildWordItem | SentenceItem;

function shuffle<T>(rng: () => number, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function makeWordTiles(
  rng: () => number,
  word: string,
  extraCount: number,
  lang: LiteracyLang,
): Array<{ id: string; char: string }> {
  const chars = Array.from(word);
  const extrasPool =
    lang === "fr"
      ? ["a", "e", "i", "o", "u", "é", "è", "s", "t", "l", "r", "n", "m", "p"]
      : ["a", "e", "i", "o", "u", "s", "t", "r", "n", "l", "m", "p", "d", "b"];

  const tiles = chars.map((char, idx) => ({ id: `t-${idx}`, char }));
  for (let k = 0; k < extraCount; k++) {
    const extra = extrasPool[Math.floor(rng() * extrasPool.length)];
    tiles.push({ id: `x-${k}`, char: extra });
  }

  let shuffled = shuffle(rng, tiles);
  // Avoid giving the exact answer in order if word length >= 3
  if (chars.length >= 3 && shuffled.slice(0, chars.length).map((t) => t.char).join("") === word) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

function makeListenItem(
  rng: () => number,
  target: ReadingWord,
  pool: readonly ReadingWord[],
  idx: number,
): ListenMatchItem {
  const distractors = shuffle(
    rng,
    pool.filter((w) => w.id !== target.id),
  ).slice(0, 3);
  return {
    kind: "listen",
    id: `listen-${idx}-${target.id}`,
    target,
    options: shuffle(rng, [target, ...distractors]),
  };
}

/**
 * Deterministically build an 8-item Reading round from (lang, level, seed).
 * Compact save/resume only stores { seed, index, correct, streak }.
 */
export function buildReadingRound(
  lang: LiteracyLang,
  level: ReadingLevel,
  seed: number,
): ReadingRoundItem[] {
  const dataset = lang === "fr" ? FRENCH_DATASET : ENGLISH_DATASET;
  const rng = createRng(((seed >>> 0) ^ (level * 0x9e3779b1) ^ (lang === "fr" ? 0x517cc1b7 : 0x243f6a88)) >>> 0);

  if (level === 1) {
    const words = shuffle(rng, dataset.level1).slice(0, READING_ROUND_LENGTH);
    // 5 Listen & Match + 3 Build-the-Word (exact letter tiles for age 5)
    return words.map((w, idx) =>
      idx % 3 === 2
        ? { kind: "build", id: `build-${idx}-${w.id}`, target: w, tiles: makeWordTiles(rng, w.word, 0, lang) }
        : makeListenItem(rng, w, dataset.level1, idx),
    );
  }

  if (level === 2) {
    const words = shuffle(rng, dataset.level2).slice(0, READING_ROUND_LENGTH);
    // 3 Listen & Match + 5 Build-the-Word (with 1 extra letter tile)
    return words.map((w, idx) =>
      idx % 3 === 0
        ? makeListenItem(rng, w, dataset.level2, idx)
        : { kind: "build", id: `build-${idx}-${w.id}`, target: w, tiles: makeWordTiles(rng, w.word, 1, lang) },
    );
  }

  // Level 3: 5 Sentence completions + 3 Word-building challenges
  const sentences = shuffle(rng, dataset.level3).slice(0, 6);
  const buildWords = shuffle(rng, dataset.level2).slice(0, 3);
  const items: ReadingRoundItem[] = [];
  let sIdx = 0;
  let bIdx = 0;
  for (let i = 0; i < READING_ROUND_LENGTH; i++) {
    if ((i % 3 === 2 || i === READING_ROUND_LENGTH - 1) && bIdx < buildWords.length) {
      const w = buildWords[bIdx++];
      items.push({
        kind: "build",
        id: `build-${i}-${w.id}`,
        target: w,
        tiles: makeWordTiles(rng, w.word, 2, lang),
      });
    } else {
      const s = sentences[sIdx++];
      items.push({
        kind: "sentence",
        id: `sent-${i}-${s.id}`,
        sentence: s,
        choices: shuffle(rng, [s.answer, ...s.distractors]),
      });
    }
  }
  return items;
}
