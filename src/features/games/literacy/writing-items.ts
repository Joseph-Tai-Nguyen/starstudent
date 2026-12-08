import type { LiteracyLang, ReadingLevel } from "./datasets/types";

export type WritingPrompt = {
  id: string;
  text: string;
  emoji: string;
  label: string;
  spoken: string;
};

export const WRITING_ROUND_LENGTH = 6;

const EN_UPPER: WritingPrompt[] = [
  { id: "A", text: "A", emoji: "🍎", label: "A as in Apple", spoken: "Capital A, as in apple" },
  { id: "B", text: "B", emoji: "🐻", label: "B as in Bear", spoken: "Capital B, as in bear" },
  { id: "C", text: "C", emoji: "🐱", label: "C as in Cat", spoken: "Capital C, as in cat" },
  { id: "D", text: "D", emoji: "🐶", label: "D as in Dog", spoken: "Capital D, as in dog" },
  { id: "E", text: "E", emoji: "🐘", label: "E as in Elephant", spoken: "Capital E, as in elephant" },
  { id: "F", text: "F", emoji: "🐟", label: "F as in Fish", spoken: "Capital F, as in fish" },
  { id: "G", text: "G", emoji: "🦒", label: "G as in Giraffe", spoken: "Capital G, as in giraffe" },
  { id: "H", text: "H", emoji: "🎩", label: "H as in Hat", spoken: "Capital H, as in hat" },
  { id: "I", text: "I", emoji: "🍦", label: "I as in Ice cream", spoken: "Capital I, as in ice cream" },
  { id: "J", text: "J", emoji: "🪼", label: "J as in Jellyfish", spoken: "Capital J, as in jellyfish" },
  { id: "K", text: "K", emoji: "🪁", label: "K as in Kite", spoken: "Capital K, as in kite" },
  { id: "L", text: "L", emoji: "🦁", label: "L as in Lion", spoken: "Capital L, as in lion" },
  { id: "M", text: "M", emoji: "🌙", label: "M as in Moon", spoken: "Capital M, as in moon" },
  { id: "N", text: "N", emoji: "🪺", label: "N as in Nest", spoken: "Capital N, as in nest" },
  { id: "O", text: "O", emoji: "🦉", label: "O as in Owl", spoken: "Capital O, as in owl" },
  { id: "P", text: "P", emoji: "🐼", label: "P as in Panda", spoken: "Capital P, as in panda" },
  { id: "Q", text: "Q", emoji: "👑", label: "Q as in Queen", spoken: "Capital Q, as in queen" },
  { id: "R", text: "R", emoji: "🚀", label: "R as in Rocket", spoken: "Capital R, as in rocket" },
  { id: "S", text: "S", emoji: "⭐", label: "S as in Star", spoken: "Capital S, as in star" },
  { id: "T", text: "T", emoji: "🐢", label: "T as in Turtle", spoken: "Capital T, as in turtle" },
  { id: "U", text: "U", emoji: "☂️", label: "U as in Umbrella", spoken: "Capital U, as in umbrella" },
  { id: "V", text: "V", emoji: "🎻", label: "V as in Violin", spoken: "Capital V, as in violin" },
  { id: "W", text: "W", emoji: "🐳", label: "W as in Whale", spoken: "Capital W, as in whale" },
  { id: "X", text: "X", emoji: "🩻", label: "X as in X-ray", spoken: "Capital X, as in x-ray" },
  { id: "Y", text: "Y", emoji: "🧶", label: "Y as in Yarn", spoken: "Capital Y, as in yarn" },
  { id: "Z", text: "Z", emoji: "🦓", label: "Z as in Zebra", spoken: "Capital Z, as in zebra" },
];

const EN_LOWER: WritingPrompt[] = EN_UPPER.map((p) => ({
  id: p.text.toLowerCase(),
  text: p.text.toLowerCase(),
  emoji: p.emoji,
  label: `${p.text.toLowerCase()} as in ${p.label.slice(8)}`,
  spoken: `Lowercase ${p.text.toLowerCase()}, as in ${p.label.slice(8).toLowerCase()}`,
}));

const EN_WORDS: WritingPrompt[] = [
  { id: "cat", text: "cat", emoji: "🐱", label: "cat", spoken: "Write the word cat" },
  { id: "dog", text: "dog", emoji: "🐶", label: "dog", spoken: "Write the word dog" },
  { id: "sun", text: "sun", emoji: "☀️", label: "sun", spoken: "Write the word sun" },
  { id: "star", text: "star", emoji: "⭐", label: "star", spoken: "Write the word star" },
  { id: "fish", text: "fish", emoji: "🐟", label: "fish", spoken: "Write the word fish" },
  { id: "bird", text: "bird", emoji: "🐦", label: "bird", spoken: "Write the word bird" },
  { id: "moon", text: "moon", emoji: "🌙", label: "moon", spoken: "Write the word moon" },
  { id: "book", text: "book", emoji: "📖", label: "book", spoken: "Write the word book" },
  { id: "tree", text: "tree", emoji: "🌳", label: "tree", spoken: "Write the word tree" },
  { id: "boat", text: "boat", emoji: "⛵", label: "boat", spoken: "Write the word boat" },
  { id: "cake", text: "cake", emoji: "🍰", label: "cake", spoken: "Write the word cake" },
  { id: "frog", text: "frog", emoji: "🐸", label: "frog", spoken: "Write the word frog" },
];

const FR_UPPER: WritingPrompt[] = [
  { id: "A", text: "A", emoji: "🌳", label: "A comme Arbre", spoken: "A majuscule, comme arbre" },
  { id: "B", text: "B", emoji: "⛵", label: "B comme Bateau", spoken: "B majuscule, comme bateau" },
  { id: "C", text: "C", emoji: "🐱", label: "C comme Chat", spoken: "C majuscule, comme chat" },
  { id: "D", text: "D", emoji: "🦕", label: "D comme Dinosaure", spoken: "D majuscule, comme dinosaure" },
  { id: "E", text: "E", emoji: "💧", label: "E comme Eau", spoken: "E majuscule, comme eau" },
  { id: "É", text: "É", emoji: "⭐", label: "É comme Étoile", spoken: "É majuscule, comme étoile" },
  { id: "F", text: "F", emoji: "🌸", label: "F comme Fleur", spoken: "F majuscule, comme fleur" },
  { id: "G", text: "G", emoji: "🍰", label: "G comme Gâteau", spoken: "G majuscule, comme gâteau" },
  { id: "H", text: "H", emoji: "🦉", label: "H comme Hibou", spoken: "H majuscule, comme hibou" },
  { id: "I", text: "I", emoji: "🏝️", label: "I comme Île", spoken: "I majuscule, comme île" },
  { id: "J", text: "J", emoji: "🌻", label: "J comme Jardin", spoken: "J majuscule, comme jardin" },
  { id: "K", text: "K", emoji: "🐨", label: "K comme Koala", spoken: "K majuscule, comme koala" },
  { id: "L", text: "L", emoji: "🌙", label: "L comme Lune", spoken: "L majuscule, comme lune" },
  { id: "M", text: "M", emoji: "🏠", label: "M comme Maison", spoken: "M majuscule, comme maison" },
  { id: "N", text: "N", emoji: "☁️", label: "N comme Nuage", spoken: "N majuscule, comme nuage" },
  { id: "O", text: "O", emoji: "🐦", label: "O comme Oiseau", spoken: "O majuscule, comme oiseau" },
  { id: "P", text: "P", emoji: "🍎", label: "P comme Pomme", spoken: "P majuscule, comme pomme" },
  { id: "Q", text: "Q", emoji: "4️⃣", label: "Q comme Quatre", spoken: "Q majuscule, comme quatre" },
  { id: "R", text: "R", emoji: "👑", label: "R comme Roi", spoken: "R majuscule, comme roi" },
  { id: "S", text: "S", emoji: "☀️", label: "S comme Soleil", spoken: "S majuscule, comme soleil" },
  { id: "T", text: "T", emoji: "🐢", label: "T comme Tortue", spoken: "T majuscule, comme tortue" },
  { id: "U", text: "U", emoji: "🌌", label: "U comme Univers", spoken: "U majuscule, comme univers" },
  { id: "V", text: "V", emoji: "🚲", label: "V comme Vélo", spoken: "V majuscule, comme vélo" },
  { id: "W", text: "W", emoji: "🚃", label: "W comme Wagon", spoken: "W majuscule, comme wagon" },
  { id: "X", text: "X", emoji: "🎶", label: "X comme Xylophone", spoken: "X majuscule, comme xylophone" },
  { id: "Y", text: "Y", emoji: "👀", label: "Y comme Yeux", spoken: "Y majuscule, comme yeux" },
  { id: "Z", text: "Z", emoji: "🦓", label: "Z comme Zèbre", spoken: "Z majuscule, comme zèbre" },
  { id: "Ç", text: "Ç", emoji: "👦", label: "Ç comme Garçon", spoken: "C cédille, comme dans garçon" },
];

const FR_LOWER: WritingPrompt[] = [
  ...FR_UPPER.filter((p) => p.text !== "É" && p.text !== "Ç").map((p) => ({
    id: p.text.toLowerCase(),
    text: p.text.toLowerCase(),
    emoji: p.emoji,
    label: `${p.text.toLowerCase()} comme ${p.label.slice(8)}`,
    spoken: `${p.text.toLowerCase()} minuscule, comme ${p.label.slice(8).toLowerCase()}`,
  })),
  { id: "é", text: "é", emoji: "⭐", label: "é comme étoile", spoken: "e accent aigu, comme étoile" },
  { id: "è", text: "è", emoji: "🏞️", label: "è comme rivière", spoken: "e accent grave, comme dans rivière" },
  { id: "ê", text: "ê", emoji: "🌲", label: "ê comme forêt", spoken: "e accent circonflexe, comme dans forêt" },
  { id: "î", text: "î", emoji: "🏝️", label: "î comme île", spoken: "i accent circonflexe, comme île" },
  { id: "ô", text: "ô", emoji: "😄", label: "ô comme drôle", spoken: "o accent circonflexe, comme drôle" },
  { id: "ù", text: "ù", emoji: "🧭", label: "ù comme où", spoken: "u accent grave, comme où" },
  { id: "à", text: "à", emoji: "🏫", label: "à comme à l'école", spoken: "a accent grave, comme à l'école" },
  { id: "ç", text: "ç", emoji: "👦", label: "ç comme garçon", spoken: "c cédille, comme dans garçon" },
];

const FR_WORDS: WritingPrompt[] = [
  { id: "chat", text: "chat", emoji: "🐱", label: "chat", spoken: "Écris le mot chat" },
  { id: "lune", text: "lune", emoji: "🌙", label: "lune", spoken: "Écris le mot lune" },
  { id: "vélo", text: "vélo", emoji: "🚲", label: "vélo", spoken: "Écris le mot vélo" },
  { id: "bébé", text: "bébé", emoji: "👶", label: "bébé", spoken: "Écris le mot bébé" },
  { id: "papa", text: "papa", emoji: "👨", label: "papa", spoken: "Écris le mot papa" },
  { id: "lion", text: "lion", emoji: "🦁", label: "lion", spoken: "Écris le mot lion" },
  { id: "ours", text: "ours", emoji: "🐻", label: "ours", spoken: "Écris le mot ours" },
  { id: "roi", text: "roi", emoji: "👑", label: "roi", spoken: "Écris le mot roi" },
  { id: "mer", text: "mer", emoji: "🌊", label: "mer", spoken: "Écris le mot mer" },
  { id: "pomme", text: "pomme", emoji: "🍎", label: "pomme", spoken: "Écris le mot pomme" },
  { id: "île", text: "île", emoji: "🏝️", label: "île", spoken: "Écris le mot île" },
  { id: "érable", text: "érable", emoji: "🍁", label: "érable", spoken: "Écris le mot érable" },
  { id: "étoile", text: "étoile", emoji: "⭐", label: "étoile", spoken: "Écris le mot étoile" },
  { id: "soleil", text: "soleil", emoji: "☀️", label: "soleil", spoken: "Écris le mot soleil" },
];

export function getWritingPrompts(lang: LiteracyLang, level: ReadingLevel): readonly WritingPrompt[] {
  if (lang === "fr") {
    if (level === 1) return FR_UPPER;
    if (level === 2) return FR_LOWER;
    return FR_WORDS;
  }
  if (level === 1) return EN_UPPER;
  if (level === 2) return EN_LOWER;
  return EN_WORDS;
}
