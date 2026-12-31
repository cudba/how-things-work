import { EARTH_INDEX, PLANETS } from '../content/planets';
import { blendSeasons, groundColor, seasonWeights } from '../content/seasons';
import { createDial } from '../core/dial';
import { drawInside, drawSplitBackground, splitView } from '../core/layout';
import { clamp, shortestTurn, TAU, wrap } from '../core/math';
import { playPop } from '../core/sound';
import { view } from '../core/state';
import type { Context, Scene } from '../core/types';
import { drawEmoji, drawGlow, drawHill, drawSpace, drawSun, fillCircle } from '../drawing/basics';
import { drawChild } from '../drawing/child';
import { drawGlobe } from '../drawing/globe';
import { drawTree } from '../drawing/plants';
import { FLAKES } from '../drawing/scatter';

export const BIRTHDAY_ANGLE = Math.PI / 2;

export const MAX_AGE = 6;

// Once around the sun = one more candle
class YearScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(BIRTHDAY_ANGLE, TAU / 9);
  years = 0;
  lastAge = 0;
  enter() {
    this.startOver();
    this.dial.playing = true;
  }

  startOver() {
    this.years = 0;
    this.lastAge = 0;
    this.dial.angle = BIRTHDAY_ANGLE;
    this.dial.remaining = 0;
  }

  layout() {
    const { space, ground } = splitView();
    const iconRadius = clamp(Math.min(space.width, space.height) * 0.055, 19, 36);
    const centerX = space.x + space.width / 2;
    const centerY = space.y + space.height * 0.45;
    const orbitX = Math.min(space.width * 0.36, space.height * 0.42);
    const orbitY = Math.min(orbitX, space.height * 0.29);
    // Right of the play button on wide screens
    const iconsX = Math.max(centerX, space.x + (view.width > view.height ? 100 : 0) + iconRadius * 7.2);
    const icons = Array.from({ length: MAX_AGE }, (_, index) => ({
      age: index + 1, angle: BIRTHDAY_ANGLE, x: iconsX + (index - (MAX_AGE - 1) / 2) * iconRadius * 2.35, y: space.y + space.height - iconRadius * 1.6,
    }));
    return { space, ground, centerX, centerY, orbitX, orbitY, icons, iconRadius };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    const angleBefore = this.dial.angle;
    this.dial.update(deltaSeconds);
    const { angle } = this.dial;
    // The dial only knows its place on the circle, so full rounds are counted here
    this.years = wrap(this.years + shortestTurn(angleBefore, angle) / TAU, MAX_AGE + 1);
    // Tiny tolerance, because flights stop exactly on the birthday
    const age = Math.floor(this.years + 0.005) % (MAX_AGE + 1);
    const yearPart = wrap(angle - BIRTHDAY_ANGLE + 0.03, TAU) / TAU;
    if (age > this.lastAge) {
      playPop(520, 780, 0.2);
      playPop(780, 1180, 0.45);
    }
    this.lastAge = age;

    const { space, ground, centerX, centerY, orbitX, orbitY, icons, iconRadius } = this.layout();
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      ctx.strokeStyle = '#ffffff40';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX, orbitY, 0, 0, TAU);
      ctx.stroke();
      // The part of this year that is already over
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX, orbitY, 0, -BIRTHDAY_ANGLE, -BIRTHDAY_ANGLE - yearPart * TAU, true);
      ctx.stroke();
      drawSun(ctx, centerX, centerY, orbitY * 0.34, time, true);
      const earthRadius = orbitY * 0.24;
      const cakeY = centerY - orbitY;
      fillCircle(ctx, centerX, cakeY, earthRadius * 1.15, '#ff9cc4');
      drawEmoji(ctx, '🎂', centerX, cakeY, earthRadius * 1.4);
      const earthX = centerX + Math.cos(angle) * orbitX;
      const earthY = centerY - Math.sin(angle) * orbitY;
      drawGlow(ctx, earthX, earthY, earthRadius, time);
      drawGlobe(ctx, PLANETS[EARTH_INDEX], earthX, earthY, earthRadius, time * 2, { angle: Math.atan2(centerY - earthY, centerX - earthX), depth: 0.35 });
      for (const icon of icons) {
        const reached = icon.age <= age;
        fillCircle(ctx, icon.x, icon.y, iconRadius * (icon.age === age ? 1.15 : 1), reached ? '#ffe36b' : '#5a5f96');
        ctx.font = `bold ${iconRadius * 1.25}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = reached ? '#22264a' : '#ffffff';
        ctx.fillText(String(icon.age), icon.x, icon.y + 1);
      }
    });

    drawInside(ctx, ground, () => {
      const size = Math.min(ground.width, ground.height);
      const atX = (fraction: number) => ground.x + ground.width * fraction;
      const atY = (fraction: number) => ground.y + ground.height * fraction;
      // The birthday is in spring; every year passes through all seasons
      const season = angle / (Math.PI / 2);
      const weights = seasonWeights(season);
      const sky = ctx.createLinearGradient(0, ground.y, 0, atY(0.75));
      sky.addColorStop(0, blendSeasons(weights, ['#9db9d3', '#7cc8f2', '#2f9ff2', '#8fb3d1']));
      sky.addColorStop(1, blendSeasons(weights, ['#e6eef6', '#dff5ff', '#bfe8ff', '#ffe0b0']));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      drawHill(ctx, ground, 0.7, 0.1, blendSeasons(weights, ['#dfeaf5', '#84cb5c', '#4ca336', '#b98f3f']));
      drawTree(ctx, atX(0.2), atY(0.84), size * 0.42, season, time);
      drawHill(ctx, ground, 0.84, 0.03, groundColor(weights));

      // Growing: the child gets a bit bigger all year long
      const floorY = atY(0.93);
      const heightAt = (years: number) => size * (0.2 + 0.075 * years);
      const post = { x: atX(0.5) + size * 0.17, width: size * 0.07 };
      ctx.fillStyle = '#f2d7a6';
      ctx.fillRect(post.x, floorY - heightAt(MAX_AGE + 1), post.width, heightAt(MAX_AGE + 1));
      for (let mark = 1; mark <= MAX_AGE; mark++) {
        const reached = mark <= age;
        ctx.fillStyle = reached ? '#e0453f' : '#b89868';
        ctx.fillRect(post.x, floorY - heightAt(mark) - size * 0.004, post.width * 0.4, size * 0.008);
        ctx.font = `bold ${size * 0.05}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(mark), post.x + post.width * 0.72, floorY - heightAt(mark));
      }
      if (age === 0) drawEmoji(ctx, '👶', atX(0.5), floorY - size * 0.09 + Math.sin(time * 3) * size * 0.006, size * (0.15 + 0.05 * yearPart));
      // The drawn child is 1.05 units tall from feet to hair
      else drawChild(ctx, atX(0.5), floorY, heightAt(age + yearPart) / 1.05, weights, time);

      // Cake with one candle per year, around the birthday
      const party = age === 0 ? 0 : clamp((0.2 - yearPart) * 12);
      if (party > 0) {
        const cakeX = atX(0.5) + size * 0.4;
        const cakeWidth = size * 0.3 * party;
        const cakeTop = floorY - cakeWidth * 0.55;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cakeX, floorY, cakeWidth * 0.62, cakeWidth * 0.09, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#c98148';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop, cakeWidth, cakeWidth * 0.55);
        ctx.fillStyle = '#fff3dc';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop + cakeWidth * 0.28, cakeWidth, cakeWidth * 0.06);
        ctx.fillStyle = '#ff9cc4';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop, cakeWidth, cakeWidth * 0.12);
        for (let drip = 0; drip < 6; drip++) fillCircle(ctx, cakeX + ((drip + 0.5) / 6 - 0.5) * cakeWidth, cakeTop + cakeWidth * 0.12, cakeWidth / 12, '#ff9cc4');
        for (let candle = 0; candle < age; candle++) {
          const candleX = cakeX + (candle - (age - 1) / 2) * cakeWidth * 0.15;
          ctx.fillStyle = ['#4aa3e8', '#ffd84a', '#5fc650'][candle % 3];
          ctx.fillRect(candleX - cakeWidth * 0.025, cakeTop - cakeWidth * 0.24, cakeWidth * 0.05, cakeWidth * 0.24);
          ctx.fillStyle = '#ff9a2e';
          ctx.beginPath();
          ctx.ellipse(candleX, cakeTop - cakeWidth * 0.31, cakeWidth * 0.032, cakeWidth * (0.065 + 0.012 * Math.sin(time * 12 + candle * 2)), 0, 0, TAU);
          ctx.fill();
        }
        // Confetti
        ctx.save();
        ctx.globalAlpha = party;
        FLAKES.forEach((flake, index) => {
          ctx.fillStyle = ['#ff6f91', '#ffd84a', '#4aa3e8', '#5fc650', '#b57bff'][index % 5];
          ctx.save();
          ctx.translate(atX(flake.x), atY(wrap(flake.y + time * 0.17 * flake.speed, 1)));
          ctx.rotate(time * 3 + flake.phase);
          ctx.fillRect(-size * 0.01, -size * 0.005, size * 0.02, size * 0.01);
          ctx.restore();
        });
        ctx.restore();
      }
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, centerX, centerY, orbitX, orbitY } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: centerX + Math.cos(this.dial.angle) * orbitX, y: centerY - Math.sin(this.dial.angle) * orbitY, reach: orbitY * 0.34, drag: true },
    ];
  }

  down(x: number, y: number) {
    const { space, centerX, centerY, orbitX, orbitY, icons, iconRadius } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (icon) {
      // Younger again: begin as a baby and fly all the rounds
      if (icon.age < this.years - 0.005) this.startOver();
      this.dial.playing = false;
      this.dial.remaining = Math.max(0, icon.age - this.years) * TAU;
      playPop(400, 800);
      return;
    }
    this.dial.dragTo(Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX));
  }

  move(x: number, y: number) {
    if (this.dial.dragAngle === null) return;
    const { centerX, centerY, orbitX, orbitY } = this.layout();
    this.dial.dragTo(Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX));
  }

  up() {
    this.dial.dragAngle = null;
  }
}

export const yearScene = new YearScene();
