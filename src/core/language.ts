import { type Labels, type Language, LANGUAGES } from '../content/languages';
import { preferences } from './preferences';

// From the sun outwards
export const PLANET_NAMES: Record<Language, string[]> = {
  en: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
  de: ['Merkur', 'Venus', 'Erde', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'],
  fr: ['Mercure', 'Vénus', 'Terre', 'Mars', 'Jupiter', 'Saturne', 'Uranus', 'Neptune'],
  it: ['Mercurio', 'Venere', 'Terra', 'Marte', 'Giove', 'Saturno', 'Urano', 'Nettuno'],
  rm: ['Mercur', 'Venus', 'Terra', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'],
  es: ['Mercurio', 'Venus', 'Tierra', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Neptuno'],
  nl: ['Mercurius', 'Venus', 'Aarde', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus'],
};

export const MOON_NAMES: Labels = { en: 'Moon', de: 'Mond', fr: 'Lune', it: 'Luna', rm: 'Glina', es: 'Luna', nl: 'Maan' };

// The chosen language, or the first browser language we have names for. 'de-CH' counts as 'de'
export const language: Language = preferences.language ?? navigator.languages
  .map((tag) => LANGUAGES.find((known) => known === tag.toLowerCase().split('-')[0]))
  .find((known) => known !== undefined) ?? 'en';

export const planetNames = PLANET_NAMES[language];
