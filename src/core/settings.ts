import { type Labels, LANGUAGE_NAMES, LANGUAGES } from '../content/languages';
import { updateInfo } from './info';
import { language } from './language';
import { buttons, settingsPanel } from './page';
import { preferences, savePreferences } from './preferences';
import { playPop } from './sound';
import { createEmojiIcon } from '../drawing/basics';

// Words of the settings themselves
const WORDS: Record<'language' | 'texts' | 'sound' | 'close', Labels> = {
  language: { en: 'Language', de: 'Sprache', fr: 'Langue', it: 'Lingua', rm: 'Lingua', es: 'Idioma', nl: 'Taal' },
  texts: { en: 'Explanations', de: 'Erklärungen', fr: 'Explications', it: 'Spiegazioni', rm: 'Explicaziuns', es: 'Explicaciones', nl: 'Uitleg' },
  sound: { en: 'Sound', de: 'Ton', fr: 'Son', it: 'Suono', rm: 'Tun', es: 'Sonido', nl: 'Geluid' },
  close: { en: 'Close', de: 'Schliessen', fr: 'Fermer', it: 'Chiudi', rm: 'Serrar', es: 'Cerrar', nl: 'Sluiten' },
};
// Set while the page reloads with another language, to come back to the settings
const REOPEN_KEY = 'how-things-work.reopen-settings';

export function closeSettings(): void {
  settingsPanel.hidden = true;
  buttons.settings.focus();
}

function createSwitch(icon: string, label: string, isOn: boolean, onChange: (isOn: boolean) => void): HTMLElement {
  const button = document.createElement('button');
  button.className = 'switch';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', String(isOn));
  const text = document.createElement('span');
  text.textContent = label;
  const knob = document.createElement('i');
  button.replaceChildren(createEmojiIcon(icon), text, knob);
  button.addEventListener('click', () => {
    const next = button.getAttribute('aria-checked') !== 'true';
    button.setAttribute('aria-checked', String(next));
    onChange(next);
  });
  return button;
}

export function openSettings(): void {
  const card = document.createElement('div');
  card.className = 'card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', WORDS.language[language]);

  const close = document.createElement('button');
  close.className = 'close';
  close.textContent = '✕';
  close.setAttribute('aria-label', WORDS.close[language]);
  close.addEventListener('click', closeSettings);

  const heading = document.createElement('h2');
  heading.textContent = WORDS.language[language];
  const header = document.createElement('header');
  header.replaceChildren(heading, close);
  const choices = document.createElement('div');
  choices.className = 'choices';
  choices.replaceChildren(...LANGUAGES.map((choice) => {
    const button = document.createElement('button');
    button.textContent = LANGUAGE_NAMES[choice];
    button.lang = choice;
    button.setAttribute('aria-pressed', String(choice === language));
    button.addEventListener('click', () => {
      if (choice === language) return;
      preferences.language = choice;
      savePreferences();
      // Names are everywhere, a fresh start is the simplest way to change them all
      sessionStorage.setItem(REOPEN_KEY, 'yes');
      location.reload();
    });
    return button;
  }));

  const texts = createSwitch('💬', WORDS.texts[language], preferences.texts, (isOn) => {
    preferences.texts = isOn;
    savePreferences();
    updateInfo();
  });
  const sound = createSwitch('🔊', WORDS.sound[language], preferences.sound, (isOn) => {
    preferences.sound = isOn;
    savePreferences();
    playPop(500, 900);
  });
  card.replaceChildren(header, choices, texts, sound);
  settingsPanel.replaceChildren(card);
  settingsPanel.hidden = false;
  close.focus();
}

export function setUpSettings(): void {
  // A tap beside the card closes it
  settingsPanel.addEventListener('click', (event) => {
    if (event.target === settingsPanel) closeSettings();
  });
  if (sessionStorage.getItem(REOPEN_KEY)) {
    sessionStorage.removeItem(REOPEN_KEY);
    openSettings();
  }
}
