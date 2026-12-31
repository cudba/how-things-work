// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { startApp } from './page';

describe.each([['wide', 1180, 820], ['upright', 390, 844]])('free exploration on a %s screen', (_, width, height) => {
  it('opens every planet and comes back', async () => {
    const { app, sceneNamed, tap, press } = await startApp(width, height);
    for (let index = 0; index < 8; index++) {
      const spot = sceneNamed('solar').locate?.(`planet${index}`);
      if (!spot) throw new Error('The solar system knows its planets');
      tap(spot.x, spot.y);
      // Planets can be in front of each other
      expect(app.currentName).toMatch(/^planet\d$/);
      press('back');
      expect(app.currentName).toBe('solar');
    }
  });

  it.each(['day', 'seasons', 'year', 'weather', 'life', 'moon', 'flight'])('draws "%s", also while everything is tapped and dragged', async (name) => {
    const { app, touch, play, settle, press } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    goTo('planet2', 'in');
    settle();
    goTo(name, 'in');
    settle();
    play(12);
    for (const [x, y] of [[0.3, 0.3], [0.5, 0.4], [0.7, 0.35], [0.5, 0.6], [0.4, 0.8]]) {
      if (app.currentName !== name) break;
      touch('pointerdown', width * x, height * y);
      for (let step = 0; step < 6; step++) {
        touch('pointermove', width * x + step * 12, height * y - step * 9);
        play(0.04);
      }
      touch('pointerup', width * x + 60, height * y - 45);
      settle();
      play(2);
    }
    expect(app.currentName).toBe(name);
    press('back');
    expect(app.currentName).toBe('planet2');
  });

  it('spins the earth sideways like a globe when it is pushed', async () => {
    const { touch, play, settle, sceneNamed } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { dayScene } = await import('../src/scenes/day');
    goTo('day', 'in');
    settle();
    dayScene.dial.playing = false;
    const { centerX, centerY, earthRadius } = dayScene.layout();
    const before = dayScene.dial.angle;
    touch('pointerdown', centerX, centerY);
    play(0.2);
    // Touching alone moves nothing
    expect(dayScene.dial.angle).toBeCloseTo(before, 5);
    for (let step = 1; step <= 10; step++) {
      touch('pointermove', centerX + (step / 10) * earthRadius * 0.8, centerY + step * 3);
      play(0.04);
    }
    play(1);
    touch('pointerup', centerX, centerY);
    expect(dayScene.dial.angle - before).toBeCloseTo(1, 1);
    expect(sceneNamed('day').dial?.playing).toBe(false);
  });

  it('shows the adventure button only in the solar system', async () => {
    const { tap, sceneNamed } = await startApp(width, height);
    expect(document.getElementById('adventure')?.hidden).toBe(false);
    const spot = sceneNamed('solar').locate?.('planet5');
    if (spot) tap(spot.x, spot.y);
    expect(document.getElementById('adventure')?.hidden).toBe(true);
  });
});
