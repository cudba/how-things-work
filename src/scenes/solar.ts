import { EARTH_INDEX, MOON, PLANETS } from '../content/planets';
import { planetNames } from '../core/language';
import { clamp, shortestTurn, TAU } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop } from '../core/sound';
import { app, view } from '../core/state';
import type { Context, Scene } from '../core/types';
import { drawGlow, drawLabel, drawSpace, drawSun, fillCircle } from '../drawing/basics';
import { drawGlobe, drawPlanetMoons } from '../drawing/globe';
import { drawRocket } from '../drawing/rocket';

// What the finger went down on, and what it did since. planetIndex null = the sun or empty space
interface PressedSpot {
  planetIndex: number | null;
  sun: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  dragging: boolean;
  // Where on its orbit the planet should be, once it is dragged
  angle: number | null;
}

class SolarScene implements Scene {
  sunBounce = 0;
  pressed: PressedSpot | null = null;
  dial = { playing: true, remaining: 0 };
  angles = PLANETS.map((_, index) => index * 2.4 + 0.6);
  // pan is the sun's distance from the middle of the screen. flatness: 1 = from above, small = from the side
  camera: { zoom: number; panX: number; panY: number; yaw: number; flatness: number; target: number | null } = { zoom: 1, panX: 0, panY: 0, yaw: 0, flatness: 1, target: null };
  // Commutes between the earth and the other planets. progress below 0 = waiting
  rocket = { from: EARTH_INDEX, to: 3, progress: -0.2 };
  layout() {
    const { width, height } = view;
    const { zoom, panX, panY, yaw, flatness } = this.camera;
    const orbitX = width * 0.45 * zoom;
    const orbitY = clamp(height * 0.42, 0, width * 0.45 * 1.5) * zoom;
    const unit = Math.max(Math.min(width, height) / 100, 4.6) * zoom;
    const centerX = width / 2 + panX;
    const centerY = height / 2 + panY;
    const planets = PLANETS.map((planet, index) => {
      const orbit = 0.25 + (index * 0.75) / 7;
      const angle = this.angles[index] + yaw;
      return { index, orbit, radius: planet.size * unit, x: centerX + Math.cos(angle) * orbitX * orbit, y: centerY - Math.sin(angle) * orbitY * flatness * orbit };
    });
    return { centerX, centerY, orbitX, orbitY: orbitY * flatness, planets, sunRadius: Math.min(orbitX, orbitY) * 0.14 };
  }

  locate(sceneName: string) {
    // The adventure takes place on earth
    if (sceneName === 'adventure') return this.layout().planets[EARTH_INDEX];
    return this.layout().planets[Number(sceneName.slice('planet'.length))];
  }

  limitPan() {
    const { camera } = this;
    // Fully zoomed out the sun is always in the middle
    const reach = Math.min(camera.zoom, (camera.zoom - 1) * 2) / 2;
    camera.panX = clamp(camera.panX, -view.width * reach, view.width * reach);
    camera.panY = clamp(camera.panY, -view.height * reach, view.height * reach);
  }

  // Called before coming back from a planet. Pinching out continues close to the planet, the button shows everything
  returnFrom(planetIndex: number | undefined, closeUp: boolean) {
    const { camera } = this;
    Object.assign(camera, { zoom: 1, panX: 0, panY: 0, target: null });
    if (!closeUp || planetIndex === undefined) return;
    camera.zoom = (Math.min(view.width, view.height) * 0.13) / this.layout().planets[planetIndex].radius;
    const planet = this.layout().planets[planetIndex];
    camera.panX = view.width / 2 - planet.x;
    camera.panY = view.height / 2 - planet.y;
    camera.target = planetIndex;
    this.limitPan();
  }

  zoomBy(factor: number, x: number, y: number, moveX: number, moveY: number) {
    const { camera } = this;
    const screenSize = Math.min(view.width, view.height);
    const before = this.layout();
    if (factor > 1) {
      // Keep following the same planet while it is near the middle, otherwise take the one closest to the fingers
      const current = camera.target === null ? null : before.planets[camera.target];
      if (!current || camera.zoom < 1.6 || Math.hypot(current.x - view.width / 2, current.y - view.height / 2) > screenSize * 0.35) {
        const nearest = before.planets.reduce((best, planet) => (Math.hypot(planet.x - x, planet.y - y) - planet.radius < Math.hypot(best.x - x, best.y - y) - best.radius ? planet : best));
        camera.target = Math.hypot(before.centerX - x, before.centerY - y) < before.sunRadius ? null : nearest.index;
      }
    }
    const maxZoom = camera.target === null ? (camera.zoom * screenSize * 0.4) / before.sunRadius : 40;
    const zoom = clamp(camera.zoom * factor, 1, Math.max(maxZoom, camera.zoom));
    const change = zoom / camera.zoom;
    const anchorX = x - view.width / 2;
    const anchorY = y - view.height / 2;
    camera.zoom = zoom;
    camera.panX = anchorX - (anchorX - camera.panX) * change + moveX;
    camera.panY = anchorY - (anchorY - camera.panY) * change + moveY;
    if (zoom === 1) camera.target = null;
    this.limitPan();
    // Close enough: glide into the planet's own world
    if (factor > 1 && camera.target !== null && this.layout().planets[camera.target].radius > screenSize * 0.19) goTo(`planet${camera.target}`, 'in');
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    const { camera, pressed } = this;
    if (!app.leavingName) {
      const followed = camera.target !== null && camera.zoom > 1 ? camera.target : null;
      const before = followed === null ? null : this.layout().planets[followed];
      // All planets share one clock, so they always keep their places relative to each other
      let timePassed = this.dial.playing ? (deltaSeconds * 0.16) / camera.zoom : 0;
      if (pressed && pressed.planetIndex !== null) {
        // The finger on one planet turns that clock, forwards or backwards; holding still stops it
        const turn = pressed.angle === null ? 0 : shortestTurn(this.angles[pressed.planetIndex], pressed.angle) * Math.min(1, deltaSeconds * 14);
        timePassed = turn * Math.sqrt(PLANETS[pressed.planetIndex].year);
      }
      PLANETS.forEach((planet, index) => {
        // Outer planets are slower, but not as extremely slow as in reality
        this.angles[index] += timePassed / Math.sqrt(planet.year);
      });
      if (followed !== null && before && !pressed) {
        // Move along with the planet and slowly bring it to the middle
        const after = this.layout().planets[followed];
        const centering = Math.min(1, deltaSeconds * 2.5) * clamp((camera.zoom - 1.3) / 1.5);
        camera.panX += before.x - after.x + (view.width / 2 - before.x) * centering;
        camera.panY += before.y - after.y + (view.height / 2 - before.y) * centering;
        this.limitPan();
      }
    }

    const { centerX, centerY, orbitX, orbitY, planets, sunRadius } = this.layout();
    const { rocket } = this;
    if (!app.leavingName && this.dial.playing) rocket.progress += deltaSeconds / 8;
    if (rocket.progress > 1) {
      const others = PLANETS.map((_, index) => index).filter((index) => index !== EARTH_INDEX && index !== rocket.from);
      const next = rocket.to === EARTH_INDEX ? others[Math.floor(Math.random() * others.length)] : EARTH_INDEX;
      Object.assign(rocket, { from: rocket.to, to: next, progress: -0.25 });
    }
    const area = { x: 0, y: 0, width: view.width, height: view.height };
    drawSpace(ctx, area, time, camera.yaw * 0.3 + (camera.panX / view.width) * 0.06, (camera.panY / view.height) * 0.06 + camera.flatness * 0.3);
    ctx.strokeStyle = '#ffffff30';
    ctx.lineWidth = 2;
    for (const { index, orbit } of planets) {
      const held = pressed?.planetIndex === index;
      ctx.strokeStyle = held ? '#ffe36b' : '#ffffff30';
      ctx.lineWidth = held ? 5 : 2;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX * orbit, orbitY * orbit, 0, 0, TAU);
      ctx.stroke();
    }
    this.sunBounce = Math.max(0, this.sunBounce - deltaSeconds);
    // Lower on screen = closer to us, so planets can pass behind and in front of the sun
    const items = [...planets, { index: null, x: centerX, y: centerY, radius: sunRadius }].sort((first, second) => first.y - second.y);
    for (const { index, x, y, radius } of items) {
      if (index === null) {
        drawSun(ctx, centerX, centerY, sunRadius * (1 + 0.25 * Math.sin(this.sunBounce * 14) * this.sunBounce), time, true);
        continue;
      }
      drawGlow(ctx, x, y, radius, time + index * 0.9, index === EARTH_INDEX ? 1 : 0.35);
      drawPlanetMoons(ctx, PLANETS[index], x, y, radius, time, false);
      drawGlobe(ctx, PLANETS[index], x, y, radius, time * 0.5, { angle: Math.atan2(centerY - y, centerX - x), depth: 0.35 });
      drawPlanetMoons(ctx, PLANETS[index], x, y, radius, time, true);
      if (index === EARTH_INDEX) {
        drawGlobe(ctx, MOON, x + Math.cos(time) * radius * 1.7, y - Math.sin(time) * radius * 1.7, radius * 0.28, 0, null);
              }
      const badgeSize = clamp(view.width / 65, 9, 14) * Math.min(1.6, Math.sqrt(camera.zoom));
      const badgeY = y + radius + badgeSize * 1.3;
      fillCircle(ctx, x, badgeY, badgeSize, '#ffffffe6');
      ctx.fillStyle = '#22264a';
      ctx.font = `bold ${badgeSize * 1.4}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1), x, badgeY + 1);
      drawLabel(ctx, planetNames[index], x, badgeY + badgeSize * 2.1, badgeSize * 1.35);
    }

    if (rocket.progress > 0) {
      const from = planets[rocket.from];
      const to = planets[rocket.to];
      // The path bends away from the sun, so the rocket never flies through it
      const middleX = (from.x + to.x) / 2 - centerX;
      const middleY = (from.y + to.y) / 2 - centerY;
      const middleDistance = Math.hypot(middleX, middleY) || 1;
      const bend = Math.hypot(to.x - from.x, to.y - from.y) * 0.45 + sunRadius * 2;
      const bendX = centerX + middleX + (middleX / middleDistance) * bend;
      const bendY = centerY + middleY + (middleY / middleDistance) * bend;
      const pathPoint = (progress: number) => {
        const rest = 1 - progress;
        return { x: rest * rest * from.x + 2 * rest * progress * bendX + progress * progress * to.x, y: rest * rest * from.y + 2 * rest * progress * bendY + progress * progress * to.y };
      };
      const travelled = rocket.progress * rocket.progress * (3 - 2 * rocket.progress);
      const spot = pathPoint(travelled);
      const behind = pathPoint(travelled - 0.01);
      const ahead = pathPoint(travelled + 0.01);
      // Grows after the start and shrinks for the landing
      const visible = clamp(Math.sin(rocket.progress * Math.PI) * 4);
      const rocketLength = Math.max(Math.min(view.width, view.height) * 0.045, 22) * Math.sqrt(camera.zoom) * visible;
      for (let dotIndex = 1; dotIndex <= 7; dotIndex++) {
        const dotProgress = travelled - dotIndex * 0.022;
        if (dotProgress <= 0) break;
        const dot = pathPoint(dotProgress);
        fillCircle(ctx, dot.x, dot.y, rocketLength * 0.07 * (1 - dotIndex / 9), '#ffffff90');
      }
      drawRocket(ctx, spot.x, spot.y, Math.atan2(ahead.y - behind.y, ahead.x - behind.x), rocketLength, 0.8, time);
    }
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { centerX, centerY, sunRadius, planets } = this.layout();
    // Tapping opens, dragging moves; opening is the more useful hint
    return [...planets.map(({ x, y, radius }) => ({ x, y, reach: Math.max(radius * 1.3, 26) })), { x: centerX, y: centerY, reach: sunRadius * 1.1 }];
  }

  down(x: number, y: number) {
    const { centerX, centerY, planets, sunRadius } = this.layout();
    const candidates = [
      ...planets.map((planet) => ({ planetIndex: planet.index, sun: false, distance: Math.hypot(planet.x - x, planet.y - y), reach: Math.max(planet.radius * 1.4, 42) })),
      { planetIndex: null, sun: true, distance: Math.hypot(centerX - x, centerY - y), reach: sunRadius * 1.1 },
    ].filter((candidate) => candidate.distance < candidate.reach);
    candidates.sort((first, second) => first.distance / first.reach - second.distance / second.reach);
    this.pressed = { planetIndex: candidates[0]?.planetIndex ?? null, sun: candidates[0]?.sun ?? false, startX: x, startY: y, x, y, dragging: false, angle: null };
  }

  move(x: number, y: number) {
    const { pressed, camera } = this;
    if (!pressed) return;
    // Small wobbles still count as a tap
    if (!pressed.dragging && Math.hypot(x - pressed.startX, y - pressed.startY) < 10) return;
    pressed.dragging = true;
    if (pressed.planetIndex !== null) {
      const { centerX, centerY, orbitX, orbitY } = this.layout();
      pressed.angle = Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX) - camera.yaw;
    } else if (camera.zoom > 1.3) {
      camera.target = null;
      camera.panX += x - pressed.x;
      camera.panY += y - pressed.y;
      this.limitPan();
    } else {
      // Turn the whole solar system: sideways spins it, up and down tips it
      camera.yaw += (x - pressed.x) * 0.006 * (y > view.height / 2 + camera.panY ? 1 : -1);
      camera.flatness = clamp(camera.flatness + (y - pressed.y) * 0.003, 0.18, 1);
    }
    pressed.x = x;
    pressed.y = y;
  }

  up() {
    const { pressed } = this;
    this.pressed = null;
    if (!pressed || pressed.dragging) return;
    if (pressed.sun) {
      this.sunBounce = 1;
      playPop(300, 700, 0.3);
    } else if (pressed.planetIndex !== null) {
      goTo(`planet${pressed.planetIndex}`, 'in');
    }
  }

  cancel() {
    this.pressed = null;
  }
}

export const solarScene = new SolarScene();
