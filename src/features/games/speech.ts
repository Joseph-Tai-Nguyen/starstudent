"use client";

export type SpeechLang = "en" | "fr";

const LANG_PREFS: Record<SpeechLang, string[]> = {
  en: ["en-CA", "en-US", "en-GB", "en"],
  fr: ["fr-CA", "fr-FR", "fr"],
};

let voicesLoaded = false;

function ensureVoiceListener() {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || voicesLoaded) return;
  voicesLoaded = true;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}

function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  for (const pref of LANG_PREFS[lang]) {
    const exact = voices.find((v) => v.lang.toLowerCase() === pref.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(`${pref.toLowerCase()}-`) || v.lang.toLowerCase() === pref.toLowerCase());
    if (prefix) return prefix;
  }
  return null;
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/**
 * Speak short text in response to a direct user tap (required on iPad Safari).
 * Cancels any currently queued speech so rapid taps feel responsive.
 */
export function speakText(text: string, lang: SpeechLang = "en") {
  if (!isSpeechSupported() || !text.trim()) return;
  ensureVoiceListener();
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = lang === "fr" ? "fr-CA" : "en-CA";
    }
    utterance.rate = 0.88;
    utterance.pitch = 1.02;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op on restricted browsers.
  }
}

export function stopSpeech() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
