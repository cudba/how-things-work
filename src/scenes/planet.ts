import { PLANETS } from '../content/planets';
import { planetNames } from '../core/language';
import { clamp, TAU } from '../core/math';
import { closeUpOf } from '../core/navigation';
import { playPop } from '../core/sound';
import { pointer, view } from '../core/state';
import type { Scene } from '../core/types';
import { drawFace, drawLabel, drawSpace, fillCircle } from '../drawing/basics';
import { drawGlobe, drawPlanetMoons } from '../drawing/globe';

export function createPlanetScene(index: number): Scene & { bounce: number } {
  const planet = PLANETS[index];
  return {
    parent: 'solar',
    parentIcon: '☀️',
    planetIndex: index,
    bounce: 0,
    draw(ctx, time, deltaSeconds) {
      const { width, height } = view;
      const radius = Math.min(width, height) * (planet.ring ? 0.2 : 0.29);
      this.bounce = Math.max(0, this.bounce - deltaSeconds);
      const jump = Math.abs(Math.sin(this.bounce * TAU)) * this.bounce * radius * 0.4;
      const y = height * 0.47 - jump + Math.sin(time) * radius * 0.03;
      drawSpace(ctx, { x: 0, y: 0, width, height }, time);
      drawPlanetMoons(ctx, planet, width / 2, y, radius, time, false);
      drawGlobe(ctx, planet, width / 2, y, radius, time * 0.3 + this.bounce * 3, { angle: -2.6, depth: 0.55, color: '#080b2c66' });
      drawFace(ctx, width / 2, y, radius * 0.8, pointer.x, pointer.y, time);
      drawPlanetMoons(ctx, planet, width / 2, y, radius, time, true);
      drawLabel(ctx, planetNames[index], width / 2, height * 0.835, clamp(Math.min(width, height) * 0.075, 26, 60));
      // As many dots as the planet's number, for counting
      const dotSize = Math.min(width / 40, 13);
      for (let dotIndex = 0; dotIndex < PLANETS.length; dotIndex++) {
        fillCircle(ctx, width / 2 + (dotIndex - 3.5) * dotSize * 2.7, height * 0.9, dotSize * (dotIndex === index ? 1.25 : 0.85), dotIndex <= index ? '#ffd84a' : '#ffffff30');
      }
    },
    touchables() {
      return [{ ...closeUpOf(`planet${index}`), reach: closeUpOf(`planet${index}`).radius }];
    },
    down() {},
    cancel() {},
    up() {
      this.bounce = 1;
      playPop(260, 620, 0.25);
    },
  };
}
