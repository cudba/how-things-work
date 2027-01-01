import { describe, expect, it } from 'vitest';
import { seasonWeights } from '../src/content/seasons';
import { blend } from '../src/core/color';
import { shortestTurn, wrap } from '../src/core/math';

describe('helpers', () => {
  it('wraps in both directions', () => {
    expect(wrap(5, 4)).toBe(1);
    expect(wrap(-1, 4)).toBe(3);
  });

  it('turns the short way around', () => {
    expect(shortestTurn(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2);
  });

  it('mixes colors by weight', () => {
    expect(blend([['#ffffff', 1], ['#000000', 1]])).toBe('rgb(128,128,128)');
  });

  it('blends neighbouring seasons', () => {
    expect(seasonWeights(3.75)).toEqual([0.75, 0, 0, 0.25]);
  });
});
