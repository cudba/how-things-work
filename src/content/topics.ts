import type { Labels } from '../core/language';

// Earth shows one button per topic; a topic's views are tabs inside it.
// New idea = new line in views. Only a really different subject needs a new topic
export interface TopicView { name: string; icon: string; labels: Labels }
export interface Topic { icon: string; labels: Labels; views: TopicView[] }

export const TOPICS: Topic[] = [
  {
    icon: '🕒',
    labels: { en: 'Time', de: 'Zeit', fr: 'Temps', it: 'Tempo', rm: 'Temp', es: 'Tiempo', nl: 'Tijd' },
    views: [
      { name: 'day', icon: '☀️', labels: { en: 'Day', de: 'Tag', fr: 'Jour', it: 'Giorno', rm: 'Di', es: 'Día', nl: 'Dag' } },
      { name: 'seasons', icon: '🍂', labels: { en: 'Seasons', de: 'Jahreszeiten', fr: 'Saisons', it: 'Stagioni', rm: 'Stagiuns', es: 'Estaciones', nl: 'Seizoenen' } },
      { name: 'year', icon: '🎂', labels: { en: 'Year', de: 'Jahr', fr: 'Année', it: 'Anno', rm: 'Onn', es: 'Año', nl: 'Jaar' } },
    ],
  },
  {
    icon: '🌳',
    labels: { en: 'Nature', de: 'Natur', fr: 'Nature', it: 'Natura', rm: 'Natira', es: 'Naturaleza', nl: 'Natuur' },
    views: [
      { name: 'weather', icon: '🌧️', labels: { en: 'Weather', de: 'Wetter', fr: 'Météo', it: 'Meteo', rm: 'Aura', es: 'Clima', nl: 'Weer' } },
      { name: 'life', icon: '🌱', labels: { en: 'Plants', de: 'Pflanzen', fr: 'Plantes', it: 'Piante', rm: 'Plantas', es: 'Plantas', nl: 'Planten' } },
    ],
  },
];
