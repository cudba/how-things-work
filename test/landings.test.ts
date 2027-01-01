// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { FloatingLandingScene } from '../src/scenes/landing/floating';
import type { SolidLandingScene } from '../src/scenes/landing/solid';
import { startApp } from './page';

describe.each([['wide', 1180, 820], ['upright', 390, 844]])('landings on a %s screen', (_, width, height) => {
  // Flies there with the rocket and lands with a tap on the planet
  const land = async (scene: string) => {
    const page = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { flightScene } = await import('../src/scenes/flight');
    goTo('planet2', 'in');
    page.settle();
    goTo('flight', 'in');
    page.settle();
    page.play(9);
    const stop = { landing0: 0, landing1: 1, landingMoon: 3, landing3: 4, landing4: 5, landing5: 6, landing6: 7, landing7: 8 }[scene];
    if (stop === undefined) throw new Error(`The rocket does not fly to ${scene}`);
    if (flightScene.destination !== stop) {
      const button = flightScene.layout().buttons[stop];
      page.tap(button.x, button.y);
      for (let wait = 0; wait < 40 && !flightScene.arrived(); wait++) page.play(0.5);
      page.play(1);
    }
    const spot = flightScene.locate(scene);
    page.tap(spot.x, spot.y);
    expect(page.app.currentName).toBe(scene);
    page.play(3);
    return { ...page, flightScene };
  };
  const solid = async (name: string): Promise<SolidLandingScene> => {
    const { LANDINGS } = await import('../src/scenes/landing/worlds');
    const scene = LANDINGS[name];
    if (!('gravity' in scene)) throw new Error(`${name} has no ground`);
    return scene;
  };
  const floating = async (name: string): Promise<FloatingLandingScene> => {
    const { LANDINGS } = await import('../src/scenes/landing/worlds');
    const scene = LANDINGS[name];
    if ('gravity' in scene) throw new Error(`${name} has ground`);
    return scene;
  };

  it.each(['landingMoon', 'landing0', 'landing1', 'landing3', 'landing4', 'landing5', 'landing6', 'landing7'])('lands on %s from the rocket, and lifts off again with it', async (name) => {
    const { app, tap, play, settle, flightScene, press } = await land(name);
    const { destination } = flightScene;
    for (const [x, y] of [[0.5, 0.3], [0.8, 0.8], [0.6, 0.6]]) {
      tap(width * x, height * y);
      play(2);
    }
    const { LANDINGS } = await import('../src/scenes/landing/worlds');
    const { rocket } = LANDINGS[name].layout();
    play(3);
    tap(rocket.x, rocket.y);
    for (let wait = 0; wait < 60 && app.currentName === name; wait++) play(0.3);
    settle();
    // Back in the rocket, still at the same planet
    expect(app.currentName).toBe('flight');
    expect(flightScene.destination).toBe(destination);
    expect(flightScene.arrived()).toBe(true);
    press('back');
    expect(app.currentName).toBe('planet2');
  });

  it('only shows planets in the solar system, without landing on them', async () => {
    const { app, tap, settle, sceneNamed } = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    goTo('planet3', 'in');
    settle();
    tap(width / 2, height * 0.47);
    expect(app.currentName).toBe('planet3');
    expect(sceneNamed('planet3').zoomTarget).toBeUndefined();
  });

  it.each(['landingMoon', 'landing0', 'landing1', 'landing3'])('walks to the tapped place on %s and leaves footprints', async (name) => {
    const { tap, play } = await land(name);
    const scene = await solid(name);
    tap(width * 0.6, height * 0.8);
    play(14);
    expect(scene.goal).toBeNull();
    expect(Math.abs(scene.astronaut.x - 0.6) * width).toBeLessThan(Math.min(width, height) * 0.03);
    expect(Math.abs(scene.astronaut.y - 0.8)).toBeLessThan(0.02);
    expect(scene.footprints.length).toBeGreaterThan(3);
  });

  it('jumps higher the weaker the gravity is', async () => {
    const page = await land('landingMoon');
    const { goTo } = await import('../src/core/navigation');
    const highest: number[] = [];
    for (const name of ['landingMoon', 'landing3', 'landing1']) {
      goTo(name, 'in');
      page.settle();
      page.play(3);
      const scene = await solid(name);
      const { person, astronautHeight } = scene.layout();
      page.touch('pointerdown', person.x, person.y - astronautHeight * 0.5);
      page.touch('pointerup', person.x, person.y - astronautHeight * 0.5);
      let top = 0;
      for (let frame = 0; frame < 75; frame++) {
        page.play(0.04);
        top = Math.max(top, scene.astronaut.up);
      }
      highest.push(top);
    }
    expect(highest[0]).toBeGreaterThan(highest[1] * 2);
    expect(highest[1]).toBeGreaterThan(highest[2] * 2);
    expect(highest[2]).toBeGreaterThan(0.02);
  });

  it('makes a crater where a rock falls, but never on the astronaut or the rocket', async () => {
    const { touch, play } = await land('landingMoon');
    const scene = await solid('landingMoon');
    const before = scene.craters.length;
    for (let rock = 0; rock < 12; rock++) {
      touch('pointerdown', width * (0.08 + (rock % 6) * 0.1), height * 0.3);
      touch('pointerup', width * (0.08 + (rock % 6) * 0.1), height * 0.3);
      play(1.4);
    }
    expect(scene.craters.length).toBe(before + 12);
    for (const crater of scene.craters.slice(before)) {
      expect(Math.hypot((crater.x - 0.15) * width, (crater.y - 0.62) * height * 1.8)).toBeGreaterThan(Math.min(width, height) * 0.2);
    }
  });

  it('wipes away footprints with the wind on Mars', async () => {
    const { tap, play } = await land('landing3');
    const scene = await solid('landing3');
    tap(width * 0.7, height * 0.72);
    play(12);
    const before = scene.footprints.length;
    scene.whirls.push({ x: 0.3, y: 0.72, direction: 1, age: 0 });
    play(6);
    expect(scene.footprints.length).toBeLessThan(before * 0.6);
  });

  it('lets a volcano erupt on Venus, and the rover drive on Mars', async () => {
    const venus = await land('landing1');
    const ground = await solid('landing1');
    venus.touch('pointerdown', width * 0.58, height * 0.3);
    venus.touch('pointerup', width * 0.58, height * 0.3);
    venus.play(1);
    expect(ground.eruptions[1]).toBeGreaterThan(0);
    expect(ground.lava.length).toBeGreaterThan(5);

    const mars = await land('landing3');
    const { rover } = await solid('landing3');
    const before = rover.x;
    const roverScale = Math.min(width, height) * (await solid('landing3')).scaleAt(rover.y);
    mars.touch('pointerdown', rover.x * width, rover.y * height - roverScale * 0.05);
    mars.touch('pointerup', rover.x * width, rover.y * height - roverScale * 0.05);
    mars.play(4);
    expect(Math.abs(rover.x - before)).toBeGreaterThan(0.02);
  });

  it('floats to the tapped place where there is no ground', async () => {
    const { tap, play } = await land('landing4');
    const scene = await floating('landing4');
    tap(width * 0.75, height * 0.5);
    expect(scene.bolts.length).toBe(1);
    play(7);
    expect(Math.abs(scene.balloon.x - 0.75)).toBeLessThan(0.03);
  });
});
