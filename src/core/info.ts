import { textFor } from '../content/texts';
import { language } from './language';
import { buttons, infoBox } from './page';
import { preferences } from './preferences';
import { app } from './state';

// The box with the explanation, when it is switched on
export function updateInfo(): void {
  const text = textFor(app.currentName, language);
  buttons.info.hidden = text === null;
  buttons.info.classList.toggle('active', preferences.texts);
  buttons.info.setAttribute('aria-pressed', String(preferences.texts));
  infoBox.hidden = text === null || !preferences.texts;
  infoBox.textContent = text;
}
