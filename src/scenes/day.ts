import { CONTINENTS } from '../content/earth';
import { EARTH_INDEX, MOON } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { drawInside, drawSplitBackground, splitView } from '../core/layout';
import { clamp, DEGREE, shortestTurn, TAU, wrap } from '../core/math';
import { playPop } from '../core/sound';
import { type Context, rows, type Scene } from '../core/types';
import { drawEmoji, drawGlow, drawHill, drawLabel, drawNightSide, drawSpace, drawStars, drawSun, fillCircle } from '../drawing/basics';
import { drawChild } from '../drawing/child';
import { drawGlobe } from '../drawing/globe';
import { drawHouse } from '../drawing/house';

// Seen from the side and half from above, sun on the left. The earth spins sideways like a globe on a desk,
// and the house stays upright and in sight all day.
// The dial is where our house is: PI = noon (left), then evening (in front), midnight (right) and morning (at the back)
const VIEW_FROM_ABOVE = 45 * DEGREE;
const HOUSE_LATITUDE = 47;

// Place on the globe -> [right, up, towards the viewer], in earth sizes. longitude is counted from our house
function onGlobe(houseAngle: number, longitude: number, latitude: number) {
  const hourAngle = houseAngle - Math.PI + longitude * DEGREE;
  const flat = Math.cos(latitude * DEGREE);
  const high = Math.sin(latitude * DEGREE);
  const toFront = flat * Math.sin(hourAngle);
  return {
    x: -flat * Math.cos(hourAngle),
    y: high * Math.cos(VIEW_FROM_ABOVE) - toFront * Math.sin(VIEW_FROM_ABOVE),
    depth: high * Math.sin(VIEW_FROM_ABOVE) + toFront * Math.cos(VIEW_FROM_ABOVE),
  };
}

class DayScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  // One hour takes 1.5 seconds
  dial = createDial(Math.PI * 0.6, TAU / 36);
  clockTouch: number | null = null;
  // Where a finger on the globe was last
  globeTouch = 0;
  layout() {
    const { space, ground } = splitView();
    const orbit = Math.min(space.width * 0.27, space.height * 0.3);
    const centerX = space.x + space.width * 0.55;
    const centerY = space.y + space.height / 2;
    const icons = ['😴', '🌅', '☀️', '🌇'].map((icon, index) => {
      const angle = (index * Math.PI) / 2;
      return { icon, angle, x: centerX + Math.cos(angle) * orbit * 1.42, y: centerY - Math.sin(angle) * orbit * 1.42 };
    });
    const clockRadius = Math.min(space.width, space.height) * 0.15;
    const clockFace = { x: space.x + space.width - clockRadius * 1.2, y: space.y + space.height - clockRadius * 1.2, radius: clockRadius };
    return { space, ground, orbit, centerX, centerY, icons, iconRadius: Math.max(orbit * 0.19, 18), earthRadius: orbit * 0.78, clockFace };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    this.dial.update(deltaSeconds);
    const { angle } = this.dial;
    const { space, ground, centerX, centerY, icons, iconRadius, earthRadius, clockFace } = this.layout();
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      ctx.strokeStyle = '#ffe36b70';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([22, 34]);
      ctx.lineDashOffset = -time * 40;
      // The rays stop at the earth, that is why the other side is dark
      for (let rayIndex = -2; rayIndex <= 2; rayIndex++) {
        const offset = rayIndex * 0.4;
        ctx.beginPath();
        ctx.moveTo(space.x, centerY + offset * earthRadius);
        ctx.lineTo(centerX - Math.sqrt(1 - offset ** 2) * earthRadius, centerY + offset * earthRadius);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      drawSun(ctx, space.x, centerY, Math.min(space.width * 0.1, space.height * 0.2), time, false);

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.beginPath();
      ctx.arc(0, 0, earthRadius, 0, TAU);
      ctx.clip();
      ctx.fillStyle = '#3f9be8';
      ctx.fillRect(-earthRadius, -earthRadius, earthRadius * 2, earthRadius * 2);
      const drawLand = (outline: number[][], color: string) => {
        const points = outline.map(([longitude, latitude]) => onGlobe(angle, longitude, latitude));
        if (!points.some((point) => point.depth > 0)) return;
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const { x, y, depth } of points) {
          // Points on the far side are pushed to the rim, so the outline ends there
          const stretch = depth > 0 ? 1 : 1 / (Math.hypot(x, y) || 1);
          ctx.lineTo(x * stretch * earthRadius, -y * stretch * earthRadius);
        }
        ctx.fill();
      };
      for (const outline of CONTINENTS) drawLand(outline.map(([longitude, latitude]) => [longitude - 10, latitude]), '#5cc25a');
      drawLand(Array.from({ length: 24 }, (_, index) => [index * 15, 78]), '#ffffff');
      drawNightSide(ctx, earthRadius, Math.PI, 0, '#080b2cc0');
      ctx.restore();

      // The pole it spins around, and which way
      const pole = onGlobe(angle, 0, 90);
      ctx.strokeStyle = '#ff6f91';
      ctx.lineCap = 'round';
      ctx.lineWidth = earthRadius * 0.07;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY - pole.y * earthRadius);
      ctx.lineTo(centerX, centerY - pole.y * earthRadius * 1.38);
      ctx.stroke();
      ctx.strokeStyle = '#ffffffc0';
      ctx.fillStyle = '#ffffffc0';
      ctx.lineWidth = earthRadius * 0.035;
      ctx.beginPath();
      // Stands still in front of the spinning globe: from the noon side across the front to the night side
      const arrowAt = (part: number) => {
        const { x, y } = onGlobe(Math.PI + (0.22 + part * 0.56) * Math.PI, 0, -12);
        return { x: centerX + x * earthRadius, y: centerY - y * earthRadius };
      };
      for (let step = 0; step <= 20; step++) {
        const point = arrowAt(step / 20);
        ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
      const tip = arrowAt(1);
      const beforeTip = arrowAt(0.93);
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(Math.atan2(tip.y - beforeTip.y, tip.x - beforeTip.x));
      ctx.beginPath();
      ctx.moveTo(earthRadius * 0.13, 0);
      ctx.lineTo(-earthRadius * 0.03, -earthRadius * 0.08);
      ctx.lineTo(-earthRadius * 0.03, earthRadius * 0.08);
      ctx.fill();
      ctx.restore();

      const current = Math.round(angle / (Math.PI / 2)) % 4;
      icons.forEach((icon, index) => {
        fillCircle(ctx, icon.x, icon.y, iconRadius * 1.15, index === current ? '#ffe36b' : '#5a5f96');
        drawEmoji(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.4);
      });

      ctx.save();
      const house = onGlobe(angle, 0, HOUSE_LATITUDE);
      ctx.translate(centerX + house.x * earthRadius, centerY - house.y * earthRadius);
      // Leans outwards at the sides, but never lies down or stands on its head
      ctx.rotate(house.x * 0.8);
      drawHouse(ctx, 0, earthRadius * 0.05, earthRadius * 0.34, 0, Math.cos(angle) > 0.05);
      ctx.restore();

      // Clock: the hour hand goes round twice per spin, so the face is bright by day and dark by night
      const hours = 12 + ((angle - Math.PI) / TAU) * 24;
      const dark = clamp(0.5 + Math.cos(angle) * 4);
      // Switches at once: halfway between, the numbers would have the color of the face
      const ink = dark > 0.6 ? '#ffffff' : '#22264a';
      drawGlow(ctx, clockFace.x, clockFace.y, clockFace.radius * 1.1, time, 0.6);
      fillCircle(ctx, clockFace.x, clockFace.y, clockFace.radius * 1.1, '#ffb52e');
      fillCircle(ctx, clockFace.x, clockFace.y, clockFace.radius, blend([['#ffffff', 1 - dark], ['#2b3576', dark]]));
      ctx.font = `bold ${clockFace.radius * 0.27}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      for (let hour = 1; hour <= 12; hour++) {
        const direction = (hour / 12) * TAU;
        ctx.fillText(String(hour), clockFace.x + Math.sin(direction) * clockFace.radius * 0.8, clockFace.y - Math.cos(direction) * clockFace.radius * 0.8);
      }
      for (const [turns, reach, width, color] of rows([[hours, 0.62, 0.05, ink], [hours / 12, 0.45, 0.1, '#e0453f']])) {
        ctx.strokeStyle = color;
        ctx.lineWidth = clockFace.radius * width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(clockFace.x, clockFace.y);
        ctx.lineTo(clockFace.x + Math.sin(turns * TAU) * clockFace.radius * reach, clockFace.y - Math.cos(turns * TAU) * clockFace.radius * reach);
        ctx.stroke();
      }
      fillCircle(ctx, clockFace.x, clockFace.y, clockFace.radius * 0.08, '#e0453f');
    });

    drawInside(ctx, ground, () => {
      const size = Math.min(ground.width, ground.height);
      const atX = (fraction: number) => ground.x + ground.width * fraction;
      const atY = (fraction: number) => ground.y + ground.height * fraction;
      // 1 at noon, 0 at sunrise and sunset, -1 at midnight
      const height = -Math.cos(angle);
      const night = clamp(0.35 - height * 2.2);
      const glow = clamp(1 - Math.abs(height) * 2.2);
      const day = Math.max(0.001, 1 - night);
      const sky = ctx.createLinearGradient(0, ground.y, 0, atY(0.75));
      sky.addColorStop(0, blend([['#3f9ff0', day], ['#0d1238', night], ['#7a6cc0', glow * 0.6]]));
      sky.addColorStop(1, blend([['#cfeeff', day], ['#2c3670', night], ['#ff9d5c', glow * 1.6]]));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(ground.x, ground.y, ground.width, ground.height);
      ctx.clip();
      if (night > 0.3) drawStars(ctx, { ...ground, height: ground.height * 0.75 }, time);
      ctx.restore();

      // Sun and moon take turns: up on the left, down on the right
      const travel = angle - Math.PI / 2;
      drawSun(ctx, atX(0.5 - 0.4 * Math.cos(travel)), atY(0.74 - 0.56 * Math.sin(travel)), size * 0.09, time, true);
      drawGlobe(ctx, MOON, atX(0.5 + 0.4 * Math.cos(travel)), atY(0.74 + 0.56 * Math.sin(travel)), size * 0.075, 0, null);

      drawHill(ctx, ground, 0.72, 0.12, blend([['#84cb5c', day], ['#1d2f55', night]]));
      drawHill(ctx, ground, 0.8, 0.05, blend([['#7ac653', day], ['#16243f', night]]));
      drawHouse(ctx, atX(0.74), atY(0.85), size * 0.28, 0, night > 0.6);

      if (night > 0.6) {
        // Everybody sleeps, except the owl
        for (let letterIndex = 0; letterIndex < 3; letterIndex++) {
          const rise = wrap(time * 0.3 + letterIndex / 3, 1);
          ctx.save();
          ctx.globalAlpha = Math.sin(rise * Math.PI) * clamp((night - 0.6) * 4);
          drawLabel(ctx, 'z', atX(0.74) + size * (0.02 + Math.sin(rise * 5) * 0.03 + rise * 0.06), atY(0.85) - size * (0.36 + rise * 0.22), size * (0.05 + rise * 0.05));
          ctx.restore();
        }
        drawEmoji(ctx, '🦉', atX(0.24), atY(0.84), size * 0.13 * clamp((night - 0.6) * 4));
      } else {
        drawChild(ctx, atX(0.42), atY(0.94), size * 0.32, [0, 1, 0, 0], time);
        // Morning: rooster. Noon: ball. Evening: supper
        const morning = clamp(Math.sin(angle) * 2 - 1);
        const noon = clamp(height * 2 - 1);
        const evening = clamp(-Math.sin(angle) * 2 - 1);
        if (morning > 0) drawEmoji(ctx, '🐓', atX(0.18), atY(0.87) - Math.abs(Math.sin(time * 4)) * size * 0.02, size * 0.16 * morning);
        if (noon > 0) drawEmoji(ctx, '⚽', atX(0.18), atY(0.92) - Math.abs(Math.sin(time * 3)) * size * 0.2, size * 0.1 * noon);
        if (evening > 0) drawEmoji(ctx, '🍲', atX(0.18), atY(0.9), size * 0.14 * evening);
      }
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, clockFace, centerX, centerY, earthRadius } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.4 })),
      { x: clockFace.x, y: clockFace.y, reach: clockFace.radius * 1.1, drag: true },
      { x: centerX, y: centerY, reach: earthRadius * 1.25, drag: true },
    ];
  }

  down(x: number, y: number) {
    const { space, icons, iconRadius, clockFace } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    if (Math.hypot(clockFace.x - x, clockFace.y - y) < clockFace.radius * 1.1) {
      this.clockTouch = Math.atan2(y - clockFace.y, x - clockFace.x);
      this.dial.dragTo(this.dial.angle);
      return;
    }
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.4);
    if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
      return;
    }
    this.globeTouch = x;
    this.dial.dragTo(this.dial.angle);
  }

  move(x: number, y: number) {
    if (this.dial.dragAngle === null) return;
    const { earthRadius, clockFace } = this.layout();
    if (this.clockTouch !== null) {
      // One turn of the hour hand is half a turn of the earth
      const direction = Math.atan2(y - clockFace.y, x - clockFace.x);
      this.dial.dragTo(this.dial.dragAngle + shortestTurn(this.clockTouch, direction) / 2);
      this.clockTouch = direction;
      return;
    }
    // Like pushing a globe: the ground follows the finger sideways
    this.dial.dragTo(this.dial.dragAngle + (x - this.globeTouch) / (earthRadius * 0.8));
    this.globeTouch = x;
  }

  up() {
    this.clockTouch = null;
    this.dial.dragAngle = null;
  }
}

export const dayScene = new DayScene();
