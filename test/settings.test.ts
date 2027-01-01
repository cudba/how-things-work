// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { parsePreferences } from '../src/core/preferences';
import { startApp } from './page';

const shown = (id: string) => document.getElementById(id)?.hidden === false;
const click = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Nothing matches ${selector}`);
  found.click();
};

describe('settings and explanations', () => {
  beforeEach(() => localStorage.clear());

  it('has a text for every screen, in every language that has texts', async () => {
    await startApp(390, 844);
    const { sceneNames } = await import('../src/core/state');
    const { TEXTS, textFor } = await import('../src/content/texts');
    expect(Object.keys(TEXTS).sort()).toEqual(sceneNames().sort());
    for (const [name, texts] of Object.entries(TEXTS)) {
      for (const text of Object.values(texts)) {
        expect(text.length, `${name}: ${text}`).toBeGreaterThan(30);
        expect(text.length, `${name}: ${text}`).toBeLessThan(260);
      }
    }
    // Nobody has written them in Romansh yet
    expect(textFor('moon', 'rm')).toBe(TEXTS.moon.de);
  });

  it('shows the explanation of each screen once it is switched on, and remembers that', async () => {
    const { press, settle } = await startApp(390, 844);
    expect(shown('infoBox')).toBe(false);
    press('info');
    expect(shown('infoBox')).toBe(true);
    const before = document.getElementById('infoBox')?.textContent;
    const { goTo } = await import('../src/core/navigation');
    goTo('planet3', 'in');
    settle();
    expect(document.getElementById('infoBox')?.textContent).toContain('Mars');
    expect(document.getElementById('infoBox')?.textContent).not.toBe(before);
    await startApp(390, 844);
    expect(shown('infoBox')).toBe(true);
  });

  it('opens the settings only from the start, and closes them in every way', async () => {
    const { press, settle } = await startApp(1180, 820);
    press('settings');
    expect(shown('settingsPanel')).toBe(true);
    // Beside the heading, not on top of the languages
    expect(document.querySelector('#settingsPanel header .close')).not.toBeNull();
    click('#settingsPanel .close');
    expect(shown('settingsPanel')).toBe(false);
    press('settings');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(shown('settingsPanel')).toBe(false);
    press('settings');
    click('#settingsPanel');
    expect(shown('settingsPanel')).toBe(false);
    const { goTo } = await import('../src/core/navigation');
    goTo('planet2', 'in');
    settle();
    expect(shown('settings')).toBe(false);
  });

  it('changes the language, the texts and the sound', async () => {
    const { press } = await startApp(1180, 820);
    press('settings');
    const switches = document.querySelectorAll<HTMLElement>('#settingsPanel .switch');
    switches[0].click();
    expect(shown('infoBox')).toBe(true);
    switches[1].click();
    const { preferences } = await import('../src/core/preferences');
    expect(preferences.sound).toBe(false);
    click('#settingsPanel [lang="it"]');
    await startApp(1180, 820);
    expect(document.documentElement.lang).toBe('it');
    expect(document.getElementById('infoBox')?.textContent).toContain('pianeti');
    // Comes back to where the language was chosen
    expect(document.querySelector('#settingsPanel h2')?.textContent).toBe('Lingua');
  });

  it.each([null, '', '{broken', '[]', '{"language":"klingon","texts":"yes","sound":1}'])('starts with the defaults for %s', (saved) => {
    expect(parsePreferences(saved)).toEqual({ language: null, texts: false, sound: true });
  });
});
