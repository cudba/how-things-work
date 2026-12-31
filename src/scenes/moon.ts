import { EARTH_INDEX, MOON, PLANETS } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { drawInside, drawSplitBackground, splitView } from '../core/layout';
import { TAU, wrap } from '../core/math';
import { playPop } from '../core/sound';
import type { Context, Scene } from '../core/types';
import { drawEmoji, drawFace, drawGlow, drawHill, drawSpace, drawStars, drawSun, fillCircle } from '../drawing/basics';
import { drawGlobe } from '../drawing/globe';
import { drawHouse } from '../drawing/house';

// Seen from above the north pole with the sun on the left: left = new moon, right = full moon
export const moonPhase = (angle: number) => wrap((angle - Math.PI) / TAU, 1);

// The moon as we see it from the northern half of the earth. phase: 0 new, 0.25 half, 0.5 full
export function drawMoonFromEarth(ctx: Context, x: number, y: number, radius: number, phase: number, nightColor: string) {
  drawGlobe(ctx, MOON, x, y, radius, 0, { angle: phase < 0.5 ? 0 : Math.PI, depth: -Math.cos(phase * TAU), color: nightColor });
}

class MoonScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(Math.PI * 1.25, 0.3);
  layout() {
    const { space, ground } = splitView();
    const orbit = Math.min(space.width * 0.27, space.height * 0.3);
    const centerX = space.x + space.width * 0.55;
    const centerY = space.y + space.height / 2;
    const icons = [0, 1, 2, 3].map((index) => {
      const angle = (index * Math.PI) / 2;
      return { angle, x: centerX + Math.cos(angle) * orbit * 1.42, y: centerY - Math.sin(angle) * orbit * 1.42 };
    });
    const moonX = centerX + Math.cos(this.dial.angle) * orbit;
    const moonY = centerY - Math.sin(this.dial.angle) * orbit;
    return { space, ground, orbit, centerX, centerY, icons, iconRadius: orbit * 0.17, earthRadius: orbit * 0.34, moonRadius: orbit * 0.2, moonX, moonY };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    this.dial.update(deltaSeconds);
    const { space, ground, orbit, centerX, centerY, icons, iconRadius, earthRadius, moonRadius, moonX, moonY } = this.layout();
    const phase = moonPhase(this.dial.angle);
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      // Sunlight streaming in from the left
      ctx.strokeStyle = '#ffe36b55';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([22, 34]);
      ctx.lineDashOffset = -time * 40;
      for (let rayIndex = 0; rayIndex < 7; rayIndex++) {
        const rayY = centerY + (rayIndex - 3) * orbit * 0.42;
        ctx.beginPath();
        ctx.moveTo(space.x, rayY);
        ctx.lineTo(space.x + space.width, rayY);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      drawSun(ctx, space.x, centerY, Math.min(space.width * 0.1, space.height * 0.2), time, false);

      ctx.strokeStyle = '#ffffff50';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(centerX, centerY, orbit, 0, TAU);
      ctx.stroke();

      const currentQuarter = Math.round(this.dial.angle / (Math.PI / 2)) % 4;
      icons.forEach((icon, index) => {
        fillCircle(ctx, icon.x, icon.y, iconRadius * 1.1, index === currentQuarter ? '#ffe36b' : '#ffffff30');
        fillCircle(ctx, icon.x, icon.y, iconRadius * 0.88, '#1b2150');
        drawMoonFromEarth(ctx, icon.x, icon.y, iconRadius * 0.72, moonPhase(icon.angle), '#2c3468');
      });

      // What the earth is looking at
      const lookAngle = this.dial.angle;
      ctx.fillStyle = '#9fdcff38';
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(moonX + Math.sin(lookAngle) * moonRadius, moonY + Math.cos(lookAngle) * moonRadius);
      ctx.lineTo(moonX - Math.sin(lookAngle) * moonRadius, moonY - Math.cos(lookAngle) * moonRadius);
      ctx.fill();

      drawGlobe(ctx, PLANETS[EARTH_INDEX], centerX, centerY, earthRadius, time * 0.4, { angle: Math.PI, depth: 0 });
      drawFace(ctx, centerX, centerY, earthRadius * 0.9, moonX, moonY, time);
      // The half facing the sun is always bright, wherever the moon is
      drawGlow(ctx, moonX, moonY, moonRadius, time);
      drawGlobe(ctx, MOON, moonX, moonY, moonRadius, 0, { angle: Math.PI, depth: 0, color: '#1b2150e0' });
    });

    drawInside(ctx, ground, () => {
      const brightness = (1 - Math.cos(phase * TAU)) / 2;
      const size = Math.min(ground.width, ground.height);
      const skyMoonX = ground.x + ground.width / 2;
      const skyMoonY = ground.y + ground.height * 0.36;
      const skyMoonRadius = size * 0.23;
      const sky = ctx.createLinearGradient(0, ground.y, 0, ground.y + ground.height);
      sky.addColorStop(0, '#10163f');
      sky.addColorStop(1, blend([['#232a63', 1 - brightness], ['#4a5aa8', brightness]]));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      drawStars(ctx, { ...ground, height: ground.height * 0.75 }, time);

      ctx.save();
      ctx.globalAlpha = brightness;
      const glow = ctx.createRadialGradient(skyMoonX, skyMoonY, skyMoonRadius * 0.8, skyMoonX, skyMoonY, skyMoonRadius * 2);
      glow.addColorStop(0, '#fff6cc77');
      glow.addColorStop(1, '#fff6cc00');
      fillCircle(ctx, skyMoonX, skyMoonY, skyMoonRadius * 2, glow);
      ctx.restore();
      drawMoonFromEarth(ctx, skyMoonX, skyMoonY, skyMoonRadius, phase, '#1f2654');

      // Moonlight brightens the meadow
      drawHill(ctx, ground, 0.8, 0.12, blend([['#1d2a4d', 1 - brightness], ['#3d5f86', brightness]]));
      drawHill(ctx, ground, 0.86, 0.05, blend([['#16213f', 1 - brightness], ['#2f4d70', brightness]]));
      drawHouse(ctx, ground.x + ground.width * 0.76, ground.y + ground.height * 0.89, size * 0.18, 0, true);
      drawEmoji(ctx, '🦉', ground.x + ground.width * 0.3, ground.y + ground.height * 0.87, size * 0.12);
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, moonX, moonY, moonRadius } = this.layout();
    return [{ x: moonX, y: moonY, reach: moonRadius * 1.2, drag: true }, ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.4 }))];
  }

  down(x: number, y: number) {
    const { space, centerX, centerY, icons, iconRadius, moonRadius, moonX, moonY } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.4);
    if (icon && Math.hypot(moonX - x, moonY - y) > moonRadius * 1.2) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
      return;
    }
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  }

  move(x: number, y: number) {
    if (this.dial.dragAngle === null) return;
    const { centerX, centerY } = this.layout();
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  }

  up() {
    this.dial.dragAngle = null;
  }
}

export const moonScene = new MoonScene();
