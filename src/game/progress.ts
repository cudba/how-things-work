import { DISCOVERIES } from './discoveries';

const STORAGE_KEY = 'how-things-work.adventure';

// Only keeps names that still exist, so old or broken saves never get in the way
export function parseProgress(saved: string | null): Set<string> {
  if (!saved) return new Set();
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(DISCOVERIES.map(({ name }) => name).filter((name) => parsed.includes(name)));
  } catch {
    return new Set();
  }
}

// Stays on this device. Private windows may refuse to store anything, then it just lasts until the page is closed
export function loadProgress(): Set<string> {
  try {
    return parseProgress(localStorage.getItem(STORAGE_KEY));
  } catch {
    return new Set();
  }
}

export function saveProgress(found: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...found]));
  } catch {
    // Nothing to do: playing works without saving
  }
}
