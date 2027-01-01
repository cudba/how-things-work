import { FloatingLandingScene, type FloatingWorld } from './floating';
import { SolidLandingScene, type SolidWorld } from './solid';

// What it is like out there. One gets there only by rocket, and leaves with it again
const SOLID: Record<string, SolidWorld> = {
  landingMoon: {
    gravity: 0.165, sky: ['#05070f', '#05070f'], stars: true, mountains: '#6d6c74', ground: ['#8b8a92', '#c3c1c6'], specks: ['#a3a1a8', '#8f8d95'],
    crater: { rim: '#dddbe1', wall: '#77757e', floor: '#918f98', rays: '#ecebf0' }, print: '#75737c', dust: '#d8d6dc', inTheSky: 'earth', surprise: 'rock', craters: 8, rover: false,
  },
  // So close to the sun that it looks three times as big. No air either
  landing0: {
    gravity: 0.38, sky: ['#05060c', '#120d10'], stars: true, mountains: '#75655a', ground: ['#948274', '#cbb7a5'], specks: ['#ad9a8a', '#8d7b6e'],
    crater: { rim: '#e2d1c1', wall: '#7d6c60', floor: '#99877a', rays: '#f1e5d8' }, print: '#7b6a5e', dust: '#e0cfbf', inTheSky: 'bigSun', surprise: 'rock', craters: 8, rover: false,
  },
  // Hot as an oven below thick clouds, with more volcanoes than any other planet
  landing1: {
    gravity: 0.9, sky: ['#d98e2b', '#f6cf73'], stars: false, mountains: '#8a4f2a', ground: ['#a8622f', '#d1894a'], specks: ['#b87540', '#8f5228'],
    crater: { rim: '#e0a566', wall: '#854a25', floor: '#9d5c2f', rays: '#f0c084' }, print: '#8a4f2a', dust: '#eebb7e', inTheSky: null, surprise: 'volcano', craters: 0, rover: false,
  },
  // Rusty dust, a thin sky, and little robots that explore it
  landing3: {
    gravity: 0.38, sky: ['#c98a63', '#f0c9a0'], stars: false, mountains: '#a4492b', ground: ['#b9552f', '#dd8052'], specks: ['#cb6a40', '#9c4526'],
    crater: { rim: '#eb9b6e', wall: '#98432a', floor: '#b05433', rays: '#f2b48c' }, print: '#98432a', dust: '#f0a87c', inTheSky: 'smallSun', surprise: 'whirl', craters: 5, rover: true,
  },
};

const FLOATING: Record<string, FloatingWorld> = {
  landing4: {
    sky: ['#8d5a3a', '#dba36f', '#f0cfa2'], clouds: ['#c98f62', '#f2dcba', '#b9744b', '#e8c39a', '#fbeed8'], balloon: ['#3f9be8', '#ffffff'], wind: 0.1, surprise: 'lightning', rings: false, storm: true,
  },
  landing5: {
    sky: ['#a98646', '#e6c883', '#f8ebc4'], clouds: ['#d9b469', '#f2dfae', '#e0bf7a', '#fbf1d2'], balloon: ['#e0453f', '#fff3dc'], wind: 0.12, surprise: 'ice', rings: true, storm: false,
  },
  landing6: {
    sky: ['#2f8f9c', '#7fd6db', '#c9f5f3'], clouds: ['#6ccbd1', '#a9e9ea', '#8adce0', '#d8f8f6'], balloon: ['#ff8a2b', '#fff3dc'], wind: 0.07, surprise: 'diamonds', rings: false, storm: false,
  },
  landing7: {
    sky: ['#14226b', '#3458cf', '#7f9df2'], clouds: ['#3553bd', '#6286f0', '#4468e0', '#a9bff8'], balloon: ['#ffd84a', '#ffffff'], wind: 0.3, surprise: 'gust', rings: false, storm: false,
  },
};

export const LANDINGS: Record<string, SolidLandingScene | FloatingLandingScene> = {
  ...Object.fromEntries(Object.entries(SOLID).map(([name, world]) => [name, new SolidLandingScene(world)])),
  ...Object.fromEntries(Object.entries(FLOATING).map(([name, world]) => [name, new FloatingLandingScene(world)])),
};
