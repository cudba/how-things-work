export const LANGUAGES = ['en', 'de', 'fr', 'it', 'rm', 'es', 'nl'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Labels = Record<Language, string>;

// As their speakers call them
export const LANGUAGE_NAMES: Labels = { en: 'English', de: 'Deutsch', fr: 'Français', it: 'Italiano', rm: 'Rumantsch', es: 'Español', nl: 'Nederlands' };
