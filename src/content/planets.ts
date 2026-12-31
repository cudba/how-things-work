import { DEGREE } from '../core/math';
import type { Body, Planet } from '../core/types';

export const EARTH_TILT = 23.5 * DEGREE;

export const EARTH_INDEX = 2;

// Bands: [from, to, color] with -1 = top and 1 = bottom. Spots: [longitude, latitude, size, color]
// Moons: [distance, size, start, speed, color], in planet sizes. Only the big ones, larger and closer than in reality
export const PLANETS: Planet[] = [
  {
    color: '#b5a79a', size: 1.5, year: 0.24,
    spots: [[0, 20, 0.2, '#94867a'], [50, -30, 0.26, '#94867a'], [110, 35, 0.16, '#94867a'], [170, -5, 0.28, '#94867a'], [230, 40, 0.2, '#94867a'], [290, -35, 0.18, '#94867a'], [325, 5, 0.12, '#94867a']],
  },
  {
    color: '#f0c070', size: 2.3, year: 0.62,
    bands: [[-0.75, -0.5, '#f8d797'], [-0.2, 0.1, '#e0a552'], [0.4, 0.62, '#f8d797']],
  },
  {
    color: '#3f9be8', size: 2.5, year: 1, continents: true, tilt: EARTH_TILT,
  },
  {
    color: '#dd6b45', size: 1.9, year: 1.9, tilt: 0.4, cap: '#fff4ea',
    // Phobos and Deimos
    moons: [[1.3, 0.075, 0, 0.9, '#a89684'], [1.6, 0.055, 2.5, 0.55, '#c2b19d']],
    spots: [[10, 10, 0.32, '#b84e30'], [90, -20, 0.38, '#b84e30'], [140, 30, 0.16, '#ef9168'], [210, 5, 0.34, '#b84e30'], [300, -30, 0.24, '#ef9168']],
  },
  {
    color: '#e8c39a', size: 4.6, year: 5, tilt: 0.05,
    // Io, Europa, Ganymede and Callisto: the four big ones of about a hundred
    moons: [[1.22, 0.07, 0.5, 0.95, '#f2d65c'], [1.34, 0.06, 2.6, 0.7, '#f3ead6'], [1.47, 0.09, 4.4, 0.5, '#b39d86'], [1.6, 0.085, 1.4, 0.36, '#7d7168']],
    bands: [[-0.8, -0.62, '#c98f62'], [-0.42, -0.16, '#b9744b'], [0.12, 0.34, '#c98f62'], [0.58, 0.74, '#d9a87a']],
    spots: [[30, -22, 0.24, '#d2492f'], [30, -22, 0.14, '#ee7656']],
  },
  {
    color: '#ecd08c', size: 3.6, year: 9, tilt: 0.42, ring: true,
    // Rhea, Titan and Iapetus
    moons: [[2.16, 0.055, 3.6, 0.6, '#e6e6ee'], [2.28, 0.11, 0.8, 0.42, '#eda94a'], [2.42, 0.05, 5.2, 0.3, '#cfc6b6']],
    bands: [[-0.7, -0.5, '#d9b469'], [-0.2, 0.05, '#f6e2ae'], [0.35, 0.55, '#d9b469']],
  },
  {
    color: '#93e0e3', size: 2.9, year: 16, tilt: 1.65,
    // Ariel, Titania and Oberon
    moons: [[1.22, 0.06, 1, 0.8, '#e3e9ee'], [1.34, 0.08, 3.2, 0.55, '#c9bdb4'], [1.46, 0.075, 5.1, 0.4, '#b5a59b']],
    bands: [[-0.5, -0.3, '#b3edee'], [0.2, 0.45, '#7dd0d6']],
  },
  {
    color: '#4468e0', size: 2.8, year: 28, tilt: 0.49,
    // Triton, which circles the wrong way round
    moons: [[1.42, 0.11, 0.6, -0.55, '#f3d3cc']],
    bands: [[-0.6, -0.42, '#6286f0'], [0.25, 0.4, '#3553bd']],
    spots: [[0, -18, 0.2, '#2a41a0'], [150, 25, 0.13, '#dfe8ff'], [165, 28, 0.1, '#dfe8ff']],
  },
];

export const MOON: Body = {
  color: '#efe9d6',
  spots: [[-28, 28, 0.3, '#d3ccb8'], [12, 38, 0.2, '#d3ccb8'], [30, 8, 0.24, '#d3ccb8'], [-42, -8, 0.22, '#d3ccb8'], [-5, -42, 0.13, '#dcd5c2'], [38, -34, 0.15, '#dcd5c2'], [-20, -22, 0.09, '#dcd5c2']],
};
