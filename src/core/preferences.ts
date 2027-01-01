import { type Language, LANGUAGES } from '../content/languages';

// What was chosen in the settings. Stays on this device
export interface Preferences {
  // null = like the browser
  language: Language | null;
  texts: boolean;
  sound: boolean;
}
const STORAGE_KEY = 'how-things-work.preferences';

// Takes over only what makes sense, so old or broken saves never get in the way
export function parsePreferences(saved: string | null): Preferences {
  const preferences: Preferences = { language: null, texts: false, sound: true };
  if (!saved) return preferences;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed !== 'object' || parsed === null) return preferences;
    if ('language' in parsed) preferences.language = LANGUAGES.find((known) => known === parsed.language) ?? null;
    if ('texts' in parsed && typeof parsed.texts === 'boolean') preferences.texts = parsed.texts;
    if ('sound' in parsed && typeof parsed.sound === 'boolean') preferences.sound = parsed.sound;
  } catch {
    // Starts with the defaults
  }
  return preferences;
}

function load(): Preferences {
  try {
    return parsePreferences(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parsePreferences(null);
  }
}

export const preferences = load();

export function savePreferences(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Private windows may refuse to store anything, then it lasts until the page is closed
  }
}
