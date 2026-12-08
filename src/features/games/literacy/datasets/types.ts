export type LiteracyLang = "en" | "fr";
export type ReadingLevel = 1 | 2 | 3;

export type ReadingWord = {
  id: string;
  word: string;
  emoji: string;
  /** Kid-friendly phonics or syllable hint (e.g. "c · a · t" or "é · toi · le"). */
  hint: string;
  /** Extra spoken context when tapping Listen on a word-building prompt. */
  spokenExample: string;
};

export type ReadingSentence = {
  id: string;
  /** Sentence containing a single "___" placeholder. */
  template: string;
  answer: string;
  distractors: [string, string, string];
  emoji: string;
  spokenFull: string;
};

export type LiteracyDataset = {
  lang: LiteracyLang;
  level1: readonly ReadingWord[];
  level2: readonly ReadingWord[];
  level3: readonly ReadingSentence[];
};

export const READING_LEVEL_INFO = [
  {
    level: 1 as const,
    nameEn: "First Words",
    nameFr: "Premiers mots",
    ageHint: "Age 5",
    summaryEn: "Listen & match, phonics, and short words",
    summaryFr: "Écoute, sons et petits mots",
  },
  {
    level: 2 as const,
    nameEn: "Word Builder",
    nameFr: "Constructeur de mots",
    ageHint: "Age 6",
    summaryEn: "Sight words, syllables, and spelling tiles",
    summaryFr: "Mots fréquents, syllabes et accents",
  },
  {
    level: 3 as const,
    nameEn: "Story Explorer",
    nameFr: "Explorateur de phrases",
    ageHint: "Age 7+",
    summaryEn: "Short sentences and fill-in-the-blank",
    summaryFr: "Petites phrases et mots à compléter",
  },
] as const;

export function clampReadingLevel(value: number): ReadingLevel {
  if (value <= 1) return 1;
  if (value >= 3) return 3;
  return 2;
}
