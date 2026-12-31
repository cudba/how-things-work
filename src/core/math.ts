export const TAU = Math.PI * 2;

export const DEGREE = Math.PI / 180;

export const clamp = (value: number, low: number = 0, high: number = 1) => Math.min(high, Math.max(low, value));

export const wrap = (value: number, size: number) => ((value % size) + size) % size;

export const shortestTurn = (from: number, to: number) => wrap(to - from + Math.PI, TAU) - Math.PI;

// Seeded, so trees, stars and snow look the same on every frame and visit
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
