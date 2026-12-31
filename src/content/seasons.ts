import { blend } from '../core/color';
import { wrap } from '../core/math';

// Index = quarter of the orbit, counter-clockwise starting on the right
export const SEASON_ICONS = ['⛄', '🌸', '🌻', '🍂'];

// season runs 0..4: 0 winter, 1 spring, 2 summer, 3 autumn. Neighbours blend into each other
export function seasonWeights(season: number) {
  return [0, 1, 2, 3].map((index) => {
    const distance = Math.abs(wrap(season - index + 2, 4) - 2);
    return Math.max(0, 1 - distance);
  });
}

export const blendSeasons = (weights: number[], colors: string[]) => blend(colors.map((color, index): [string, number] => [color, weights[index]]));

export const groundColor = (weights: number[]) => blendSeasons(weights, ['#f4f9ff', '#9bdc6c', '#5fb83f', '#cda64c']);
