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

  it('snows above the line of 0 degrees and rains below it', async () => {
    const { touch, play, settle } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { weatherScene } = await import('../src/scenes/weather');
    goTo('weather', 'in');
    settle();
    // The step where it falls out of the cloud
    weatherScene.dial.playing = false;
    weatherScene.dial.angle = 0.6 * Math.PI * 2;
    const moveLine = (to: number) => {
      const { handle } = weatherScene.layout();
      touch('pointerdown', handle.x, handle.y);
      touch('pointermove', handle.x, height * to);
      play(0.6);
      touch('pointerup', handle.x, height * to);
    };
    play(6);
    expect(weatherScene.falling.length).toBeGreaterThan(20);
    for (const piece of weatherScene.falling) {
      if (piece.y < weatherScene.line) expect(piece.frozen).toBe(1);
      if (piece.y > weatherScene.line + 0.12) expect(piece.frozen).toBe(0);
    }
    expect(weatherScene.valleySnow).toBe(0);
    // Cold down to the valley
    moveLine(0.88);
    expect(weatherScene.cold).toBe(true);
    play(8);
    expect(weatherScene.valleySnow).toBe(1);
    expect(weatherScene.mountainSnow).toBeGreaterThan(0.9);
    expect(weatherScene.iceAt(weatherScene.boatX())).toBe(1);
    // Warm up to the top: all of it melts and runs down the river
    moveLine(0.34);
    play(1.5);
    expect(weatherScene.melting).toBeGreaterThan(0.5);
    play(8);
    expect(weatherScene.valleySnow).toBe(0);
    expect(weatherScene.mountainSnow).toBe(0);
    // Moving the line does not move time
    expect(weatherScene.dial.angle).toBeCloseTo(0.6 * Math.PI * 2, 5);
  });

  it('freezes from the shore outwards, and holds the boat once the ice has reached it', async () => {
    const { play, settle } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { weatherScene } = await import('../src/scenes/weather');
    goTo('weather', 'in');
    settle();
    weatherScene.dial.playing = false;
    weatherScene.lineGoal = 0.88;
    while (weatherScene.ice < 0.3) play(0.1);
    expect(weatherScene.iceAt(width * 0.55)).toBeGreaterThan(0.2);
    expect(weatherScene.iceAt(weatherScene.boatX())).toBe(0);
    while (weatherScene.ice < 1) play(0.2);
    expect(weatherScene.iceAt(weatherScene.boatX())).toBe(1);
    // Some of the sea stays open, so water can still rise into a cloud
    expect(weatherScene.iceEdge()).toBeGreaterThan(width * 0.1);
    expect(weatherScene.iceAt(width * 0.1)).toBe(0);
    const stuckAt = weatherScene.boatX();
    play(3);
    expect(weatherScene.boatX()).toBe(stuckAt);
    weatherScene.lineGoal = 0.5;
    play(9);
    expect(weatherScene.ice).toBe(0);
    expect(weatherScene.boatX()).not.toBe(stuckAt);
  });

  it('keeps the seasons camera still while the earth travels, until a finger turns it', async () => {
    const { touch, play, settle } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { seasonsScene } = await import('../src/scenes/seasons');
    goTo('seasons', 'in');
    settle();
    const before = { ...seasonsScene.camera };
    const { space } = seasonsScene.layout();
    const seen: number[][] = [];
    for (const quarter of [0, 1, 2, 3]) {
      seasonsScene.dial.angle = (quarter * Math.PI) / 2;
      play(0.2);
      const { earth, sun, icons, iconRadius } = seasonsScene.layout();
      seen.push([earth.x, earth.y]);
      // All of it fits, and nothing covers anything else
      expect(earth.x - earth.radius).toBeGreaterThan(space.x);
      expect(earth.x + earth.radius).toBeLessThan(space.x + space.width);
      expect(earth.y - earth.radius).toBeGreaterThan(space.y);
      expect(earth.y + earth.radius).toBeLessThan(icons[0].y - iconRadius);
      expect(Math.hypot(earth.x - sun.x, earth.y - sun.y)).toBeGreaterThan(earth.radius + sun.radius);
    }
    expect(seasonsScene.camera).toEqual(before);
    // Winter on the right, summer on the left
    expect(seen[0][0] - seen[2][0]).toBeGreaterThan(Math.min(space.width, space.height) * 0.5);
    touch('pointerdown', space.x + space.width * 0.5, space.y + space.height * 0.12);
    touch('pointermove', space.x + space.width * 0.6, space.y + space.height * 0.3);
    play(0.5);
    touch('pointerup', space.x + space.width * 0.6, space.y + space.height * 0.3);
    play(2);
    expect(seasonsScene.camera.pitch).toBeGreaterThan(before.pitch + 0.1);
    expect(seasonsScene.camera.yaw).not.toBeCloseTo(before.yaw, 1);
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
});
