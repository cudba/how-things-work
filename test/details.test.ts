// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { startApp } from './page';

describe.each([['wide', 1180, 820], ['upright', 390, 844], ['small and wide', 844, 390]])('small worlds on a %s screen', (_, width, height) => {
  const openPlants = async () => {
    const page = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { lifeScene } = await import('../src/scenes/life');
    goTo('planet2', 'in');
    page.settle();
    goTo('life', 'in');
    page.settle();
    lifeScene.dial.playing = false;
    return { ...page, lifeScene };
  };
  const open = async (scene: string) => {
    const page = await openPlants();
    const detail = page.lifeScene.details().find((candidate) => candidate.scene === scene);
    if (!detail) throw new Error(`No ${scene} to tap`);
    page.tap(detail.x, detail.y);
    expect(page.app.currentName).toBe(scene);
    return page;
  };

  it.each(['mushroom', 'worm', 'flowers'])('opens the %s with a tap and comes back to the same moment', async (scene) => {
    const { app, press, lifeScene } = await open(scene);
    const before = lifeScene.dial.angle;
    press('back');
    expect(app.currentName).toBe('life');
    expect(lifeScene.dial.angle).toBeCloseTo(before, 3);
  });

  it('can open everything all through the life of the tree, and nothing lies on top of something else', async () => {
    const { lifeScene } = await openPlants();
    for (let step = 0; step < 24; step++) {
      lifeScene.dial.angle = (step / 24) * Math.PI * 2;
      const details = lifeScene.details();
      for (const scene of ['mushroom', 'worm', 'flowers']) {
        const detail = details.find((candidate) => candidate.scene === scene);
        if (!detail) throw new Error(`${scene} is missing at ${step}/24`);
        expect(lifeScene.detailAt(detail.x, detail.y)?.scene).toBe(scene);
        expect(detail.x).toBeGreaterThan(0);
        expect(detail.x).toBeLessThan(width);
      }
    }
  });

  it('lets the tree fall at natural speed, with time to talk before and after', async () => {
    const { lifeScene, play } = await openPlants();
    const { lifePace } = await import('../src/scenes/life');
    lifeScene.dial.playing = true;
    lifeScene.dial.angle = 0.43 * Math.PI * 2;
    play(1.5);
    const progress = () => lifeScene.dial.angle / (Math.PI * 2);
    expect(progress()).toBeGreaterThan(0.49);
    // Lies there for a while
    play(3);
    expect(progress()).toBeLessThan(0.54);
    let seconds = 0;
    for (let step = 0; step < 1000; step++) seconds += 0.001 / lifePace(step / 1000);
    expect(seconds).toBeGreaterThan(45);
    expect(seconds).toBeLessThan(65);
  });

  it('still moves time by swiping, without opening anything', async () => {
    const { lifeScene, app, touch, play } = await openPlants();
    const before = lifeScene.dial.angle;
    const { x, y } = lifeScene.details()[0];
    touch('pointerdown', x, y);
    for (let step = 1; step <= 10; step++) {
      touch('pointermove', x + step * width * 0.03, y);
      play(0.04);
    }
    play(0.5);
    touch('pointerup', x + width * 0.3, y);
    play(0.2);
    expect(app.currentName).toBe('life');
    expect(lifeScene.dial.angle - before).toBeCloseTo(0.3 * Math.PI, 1);
  });

  it('grows a new mushroom where a spore is planted, but not into another one', async () => {
    const { tap, play } = await open('mushroom');
    const { mushroomScene } = await import('../src/scenes/details/mushroom');
    const before = mushroomScene.mushrooms.length;
    tap(width * 0.55, height * 0.8);
    expect(mushroomScene.mushrooms.length).toBe(before + 1);
    tap(width * 0.56, height * 0.8);
    expect(mushroomScene.mushrooms.length).toBe(before + 1);
    play(15);
    expect(mushroomScene.mushrooms.every((mushroom) => mushroom.age > 13)).toBe(true);
    for (let place = 0; place < 12; place++) tap(width * (0.27 + place * 0.06), height * 0.9);
    play(6);
    expect(mushroomScene.mushrooms.length).toBeLessThanOrEqual(7);
  });

  it('feeds the tree with an old leaf', async () => {
    const { tap, play } = await open('mushroom');
    const { mushroomScene } = await import('../src/scenes/details/mushroom');
    const leaf = mushroomScene.layout().leaves[1];
    tap(leaf.x, leaf.y);
    play(9);
    expect(mushroomScene.treeGrowth).toBeGreaterThan(0.05);
  });

  it('digs to the tapped place, and rain then helps the flower above most', async () => {
    const { tap, play } = await open('worm');
    const { wormScene } = await import('../src/scenes/details/worm');
    for (const [x, y] of [[0.5, 0.6], [0.44, 0.7], [0.55, 0.62], [0.47, 0.55]]) {
      tap(width * x, height * y);
      play(6);
      const head = wormScene.trail[wormScene.trail.length - 1];
      expect(Math.abs(head.x - x) * width).toBeLessThan(Math.min(width, height) * 0.03);
      expect(wormScene.target).toBeNull();
    }
    const { cloud } = wormScene.layout();
    for (let shower = 0; shower < 2; shower++) {
      tap(cloud.x, cloud.y);
      play(8);
    }
    play(4);
    expect(wormScene.growth[2]).toBeGreaterThan(0.6);
    expect(wormScene.growth[2]).toBeGreaterThan(wormScene.growth[4] + 0.2);
  });

  it('turns a leaf into humus, which comes out at the tail', async () => {
    const { tap, play } = await open('worm');
    const { wormScene } = await import('../src/scenes/details/worm');
    const leaf = wormScene.layout().leaves[1];
    tap(leaf.x, leaf.y);
    for (let wait = 0; wait < 40 && wormScene.digesting === 0; wait++) play(0.5);
    expect(wormScene.digesting).toBe(5);
    expect(wormScene.heaps.length).toBe(0);
    play(6);
    expect(wormScene.digesting).toBe(0);
    expect(wormScene.heaps.length).toBe(5);
    const { size, soilHeight } = wormScene.layout();
    const head = wormScene.trail[wormScene.trail.length - 1];
    const [heap] = wormScene.heaps;
    // At the other end of the worm, not where it eats
    expect(Math.hypot((heap.x - head.x) * width, (heap.depth - head.depth) * soilHeight)).toBeGreaterThan(size * 0.1);
  });

  it('only makes seeds with pollen from another flower', async () => {
    const { play, touch } = await open('flowers');
    const { flowersScene } = await import('../src/scenes/details/flowers');
    const send = (index: number) => {
      const { x, y } = flowersScene.layout().heads[index];
      touch('pointerdown', x, y);
      touch('pointerup', x, y);
      play(6);
    };
    send(0);
    send(0);
    expect(flowersScene.flowers.some((flower) => flower.hasPollen)).toBe(false);
    send(2);
    expect(flowersScene.flowers[2].hasPollen).toBe(true);
    play(14);
    expect(flowersScene.young.length).toBe(3);
    // And it blooms again after its seeds have fallen
    play(40);
    expect(flowersScene.flowers[2].progress).toBeCloseTo(0.56, 3);
  });
});

describe.each([['wide', 1180, 820], ['upright', 390, 844]])('inside the cloud on a %s screen', (_, width, height) => {
  const enterCloud = async () => {
    const page = await startApp(width, height);
    const { goTo } = await import('../src/core/navigation');
    const { weatherScene } = await import('../src/scenes/weather');
    const { cloudScene } = await import('../src/scenes/details/cloud');
    goTo('weather', 'in');
    page.settle();
    weatherScene.dial.playing = false;
    weatherScene.dial.angle = 0.4 * Math.PI * 2;
    page.play(0.1);
    const { cloud } = weatherScene.layout();
    page.tap(cloud.x, cloud.y);
    expect(page.app.currentName).toBe('cloud');
    page.play(1.5);
    // Taps the fullest drop until one is heavy enough to fall
    const fillUntilItFalls = () => {
      for (let taps = 0; taps < 8; taps++) {
        const floating = cloudScene.layout().spots.filter(({ drop }) => !drop.falling).sort((first, second) => second.drop.amount - first.drop.amount);
        page.touch('pointerdown', floating[0].x, floating[0].y);
        page.touch('pointerup', floating[0].x, floating[0].y);
        for (let wait = 0; wait < 12; wait++) {
          page.play(0.12);
          if (cloudScene.drops.some((drop) => drop.falling)) return taps + 1;
        }
      }
      throw new Error('Nothing ever fell');
    };
    return { ...page, weatherScene, cloudScene, fillUntilItFalls };
  };

  it('lets drops join until they fall as rain, and the land gets green', async () => {
    const { cloudScene, fillUntilItFalls, play, press, app } = await enterCloud();
    expect(fillUntilItFalls()).toBeLessThanOrEqual(4);
    play(2.5);
    expect(cloudScene.watered).toBeGreaterThan(0.1);
    expect(cloudScene.snowed).toBe(0);
    play(12);
    // New drops keep coming
    expect(cloudScene.drops.length).toBeGreaterThan(10);
    press('back');
    expect(app.currentName).toBe('weather');
  });

  it('makes snow in the cold, which melts again in the warmth', async () => {
    const { cloudScene, weatherScene, fillUntilItFalls, play, press } = await enterCloud();
    press('temperature');
    expect(weatherScene.cold).toBe(true);
    play(3);
    fillUntilItFalls();
    play(7);
    expect(cloudScene.snowed).toBeGreaterThan(0.1);
    press('temperature');
    play(12);
    expect(cloudScene.snowed).toBe(0);
    expect(cloudScene.watered).toBeGreaterThan(0);
  });

  it('blows drops around with a puff of wind, and never out of the picture', async () => {
    const { cloudScene, touch, play } = await enterCloud();
    for (let puff = 0; puff < 15; puff++) {
      touch('pointerdown', width * (0.1 + (puff % 5) * 0.2), height * (0.15 + (puff % 3) * 0.2));
      touch('pointerup', width * (0.1 + (puff % 5) * 0.2), height * (0.15 + (puff % 3) * 0.2));
      play(0.4);
      for (const drop of cloudScene.drops) {
        expect(drop.x).toBeGreaterThanOrEqual(0.03);
        expect(drop.x).toBeLessThanOrEqual(0.97);
        expect(drop.y).toBeGreaterThan(0.1);
      }
    }
  });
});
