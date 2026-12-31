// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { startApp } from './page';

describe.each([['wide', 1180, 820], ['upright', 390, 844], ['small and wide', 844, 390]])('adventure on a %s screen', (_, width, height) => {
  beforeEach(() => localStorage.clear());

  const enter = async () => {
    const page = await startApp(width, height);
    page.press('adventure');
    expect(page.app.currentName).toBe('adventure');
    const { adventureScene } = page;
    const thing = (name: string) => {
      const found = adventureScene.layout().things.find((candidate) => candidate.name === name);
      if (!found) throw new Error(`No "${name}" to see`);
      return found;
    };
    // Like a child would: walk towards it until it can be seen, then tap it
    const visit = (name: string) => {
      for (let steps = 0; steps < 12; steps++) {
        const { x, y } = thing(name);
        if (x > 30 && x < width - 30) {
          page.tap(x, y);
          page.play(6);
          page.settle();
          return;
        }
        page.tap(x < 30 ? 40 : width - 40, height * 0.93);
        page.play(4);
      }
      throw new Error(`Never got to "${name}"`);
    };
    return { ...page, thing, visit };
  };

  it('walks where the ground is tapped, and stays in the meadow', async () => {
    const { adventureScene, tap, play } = await enter();
    const before = adventureScene.child.x;
    tap(width - 40, height * 0.93);
    play(5);
    expect(adventureScene.child.x).toBeGreaterThan(before);
    for (let steps = 0; steps < 14; steps++) {
      tap(width - 5, height * 0.93);
      play(5);
    }
    expect(adventureScene.child.x).toBeLessThanOrEqual(1990);
  });

  it.each([['tree', 'life'], ['cloud', 'weather'], ['rocket', 'flight']])('opens and collects the %s', async (name, view) => {
    const { app, visit, press, play, adventureScene } = await enter();
    visit(name);
    expect(app.currentName).toBe(view);
    expect(document.getElementById('tabs')?.hidden).toBe(true);
    press('back');
    expect(app.currentName).toBe('adventure');
    play(3);
    expect(adventureScene.found.has(name)).toBe(true);
    expect(app.openedFrom).toBeNull();
  });

  it('waters the thirsty flower only with the cloud', async () => {
    const { visit, press, play, adventureScene } = await enter();
    visit('flower');
    expect(adventureScene.found.has('flower')).toBe(false);
    visit('cloud');
    press('back');
    expect(adventureScene.cloud.follows).toBe(true);
    visit('flower');
    play(6);
    expect(adventureScene.found.has('flower')).toBe(true);
    expect(adventureScene.bloom).toBe(1);
    expect(adventureScene.cloud.follows).toBe(false);
  });

  it('brings the night with the sun, and the morning after the moon or in bed', async () => {
    const { app, visit, press, play, thing, adventureScene } = await enter();
    visit('sun');
    expect(adventureScene.night).toBe(1);
    expect(() => thing('sun')).toThrow();
    visit('moon');
    expect(app.currentName).toBe('moon');
    press('back');
    play(4);
    expect(adventureScene.night).toBe(0);
    visit('sun');
    visit('house');
    play(6);
    expect(adventureScene.night).toBe(0);
  });

  it('remembers discoveries, and reopens them from the album', async () => {
    const first = await enter();
    first.visit('tree');
    first.press('back');
    const { adventureScene, app, tap } = await enter();
    expect([...adventureScene.found]).toEqual(['tree']);
    const place = adventureScene.layout().album[0];
    tap(place.x, place.y);
    expect(app.currentName).toBe('life');
  });

  it('only listens to taps: no dragging or pinching, not even in opened views', async () => {
    const { visit, touch, play, sceneNamed, app } = await enter();
    visit('tree');
    const life = sceneNamed('life').dial;
    if (!life) throw new Error('The tree view should play');
    life.playing = false;
    const before = JSON.stringify(life);
    touch('pointerdown', width / 2, height / 2);
    for (let x = 0; x < 150; x += 15) {
      touch('pointermove', width / 2 + x, height / 2);
      play(0.04);
    }
    // A second hand on the screen
    touch('pointerdown', 40, height / 2, 2);
    touch('pointermove', 200, height / 2, 2);
    touch('pointerup', 200, height / 2, 2);
    touch('pointerup', width / 2 + 150, height / 2);
    play(0.5);
    expect(JSON.stringify(life)).toBe(before);
    expect(app.currentName).toBe('life');
  });

  it('keeps everything tappable apart from the page buttons', async () => {
    const { adventureScene } = await enter();
    const { album } = adventureScene.layout();
    const corner = Math.min(92, Math.max(60, Math.min(width, height) * 0.11));
    expect(album[0].x - album[0].radius).toBeGreaterThan(16 + corner);
    expect(album[4].x + album[4].radius).toBeLessThan(width - 16 - corner);
    expect(album[0].radius).toBeGreaterThan(14);
  });
});
