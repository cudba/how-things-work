import { CITIES, CLOUDS, CONTINENTS, LAND_DETAILS } from '../content/earth';
import { clamp, DEGREE, TAU } from '../core/math';
import { app } from '../core/state';
import { type Body, type Context, type Light, rows } from '../core/types';
import { drawNightSide, fillCircle } from './basics';

// Paths around a planet are seen from above at an angle of about 33 degrees: how far they open up on screen, and the depth that is left
export const PATH_OPENING = 0.55;

export const PATH_DEPTH = Math.sqrt(1 - PATH_OPENING ** 2);

export function drawGlobe(ctx: Context, body: Body, x: number, y: number, radius: number, spin: number, light: Light | null) {
  const tilt = body.tilt ?? 0;
  const detailed = Boolean(body.continents) && radius > 50;
  const drawRingHalf = (startAngle: number) => {
    ctx.save();
    ctx.rotate(tilt);
    for (const [ringRadius, width, color] of rows([[1.5, 0.2, '#c9a86a'], [1.78, 0.24, '#f0dcae'], [2.03, 0.12, '#b8965a']])) {
      ctx.strokeStyle = color;
      ctx.lineWidth = radius * width;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * ringRadius, radius * ringRadius * PATH_OPENING, 0, startAngle, startAngle + Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  };

  ctx.save();
  ctx.translate(x, y);
  if (body.ring) drawRingHalf(Math.PI);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.clip();
  ctx.rotate(tilt);
  ctx.fillStyle = body.color;
  ctx.fillRect(-radius * 1.5, -radius * 1.5, radius * 3, radius * 3);
  for (const [from, to, color] of body.bands ?? []) {
    ctx.fillStyle = color;
    ctx.fillRect(-radius, from * radius, radius * 2, (to - from) * radius);
  }
  for (const [longitude, latitude, size, color] of body.spots ?? []) {
    const turn = longitude * DEGREE + spin;
    const facing = Math.cos(turn) * Math.cos(latitude * DEGREE);
    if (facing <= 0.02) continue;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(Math.sin(turn) * Math.cos(latitude * DEGREE) * radius, -Math.sin(latitude * DEGREE) * radius, size * radius * Math.max(0.15, Math.cos(turn)), size * radius * 0.85, 0, 0, TAU);
    ctx.fill();
  }
  if (body.continents) {
    const drawOutline = (outline: number[][], color: string) => {
      let anyVisible = false;
      const points = outline.map(([longitude, latitude]) => {
        const turn = longitude * DEGREE + spin;
        const pointX = Math.sin(turn) * Math.cos(latitude * DEGREE) * radius;
        const pointY = -Math.sin(latitude * DEGREE) * radius;
        if (Math.cos(turn) > 0) {
          anyVisible = true;
          return { x: pointX, y: pointY, onRim: false };
        }
        // Points on the far side are pushed to the rim, so the outline ends there
        const stretch = radius / (Math.hypot(pointX, pointY) || 1);
        return { x: pointX * stretch, y: pointY * stretch, onRim: true };
      });
      ctx.beginPath();
      if (!anyVisible) return;
      points.forEach((point, index) => {
        const next = points[(index + 1) % points.length];
        const [middleX, middleY] = [(point.x + next.x) / 2, (point.y + next.y) / 2];
        // Large earth: rounded coasts, running from middle to middle of the edges with the corners as handles
        if (!detailed || point.onRim) ctx.lineTo(point.x, point.y);
        else if (index === 0) {
          const last = points[points.length - 1];
          ctx.moveTo((point.x + last.x) / 2, (point.y + last.y) / 2);
          ctx.quadraticCurveTo(point.x, point.y, middleX, middleY);
          return;
        } else {
          ctx.quadraticCurveTo(point.x, point.y, middleX, middleY);
          return;
        }
        if (detailed) ctx.lineTo(middleX, middleY);
      });
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    if (detailed) {
      // Shallow water along the coasts
      ctx.strokeStyle = '#6fbdf2';
      ctx.lineJoin = 'round';
      ctx.lineWidth = radius * 0.05;
      for (const outline of CONTINENTS) {
        drawOutline(outline, '#5cc25a');
        if (outline.some(([longitude]) => Math.cos(longitude * DEGREE + spin) > 0)) ctx.stroke();
      }
    }
    for (const outline of CONTINENTS) drawOutline(outline, '#5cc25a');
    if (detailed) for (const [color, outline] of LAND_DETAILS) drawOutline(outline, color);
  }
  if (body.continents || body.cap) {
    ctx.fillStyle = body.cap ?? '#ffffff';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(0, side * radius, radius * 0.42, radius * 0.13, 0, 0, TAU);
      ctx.fill();
    }
  }
  if (detailed) {
    // Clouds drift a little faster than the ground below them
    ctx.fillStyle = '#ffffffc8';
    for (const [longitude, latitude, size] of CLOUDS) {
      ctx.beginPath();
      for (const [puffX, puffY, puffSize] of [[-9, 0, 0.07], [0, 2.5, 0.09], [9, 0.5, 0.075], [17, -1, 0.045]]) {
        const turn = (longitude + puffX * size) * DEGREE + spin + app.clock * 0.03;
        const facing = Math.cos(turn);
        if (facing < 0.05) continue;
        const flat = Math.cos((latitude + puffY) * DEGREE);
        const [puffCenterX, puffCenterY] = [Math.sin(turn) * flat * radius, -Math.sin((latitude + puffY) * DEGREE) * radius];
        const puffWidth = puffSize * size * radius * facing * 1.3;
        ctx.moveTo(puffCenterX + puffWidth, puffCenterY);
        ctx.ellipse(puffCenterX, puffCenterY, puffWidth, puffSize * size * radius * 0.62, 0, 0, TAU);
      }
      // One shape, so overlapping puffs do not show
      ctx.fill();
    }
  }
  ctx.restore();

  if (light) drawNightSide(ctx, radius, light.angle, light.depth, light.color ?? '#080b2ca0');
  if (detailed) {
    ctx.save();
    ctx.rotate(tilt);
    // Direction of the sun, seen from the tilted earth: right, down, towards the viewer
    const sideways = light ? Math.sqrt(Math.max(0, 1 - light.depth ** 2)) : 0;
    const sunX = light ? Math.cos(light.angle - tilt) * sideways : 0;
    const sunY = light ? Math.sin(light.angle - tilt) * sideways : 0;
    const sunZ = light ? light.depth : 1;
    CITIES.forEach(([longitude, latitude, size], cityIndex) => {
      const turn = longitude * DEGREE + spin;
      const flat = Math.cos(latitude * DEGREE);
      const [cityX, cityY, facing] = [Math.sin(turn) * flat, -Math.sin(latitude * DEGREE), Math.cos(turn) * flat];
      if (facing < 0.12) return;
      const night = clamp(0.3 - (cityX * sunX + cityY * sunY + facing * sunZ) * 7);
      const unit = radius * 0.012 * (size === 2 ? 1.25 : 0.9);
      ctx.save();
      ctx.translate(cityX * radius, cityY * radius);
      // Flatter towards the rim
      ctx.scale(Math.max(0.35, facing), 1);
      if (night > 0) {
        ctx.globalAlpha = night;
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 5);
        glow.addColorStop(0, '#ffd86bb0');
        glow.addColorStop(1, '#ffd86b00');
        fillCircle(ctx, 0, 0, unit * 5, glow);
        // The city itself and its suburbs, twinkling
        for (let lampIndex = 0; lampIndex < size * 4; lampIndex++) {
          const direction = cityIndex * 1.7 + lampIndex * 2.4;
          const away = unit * (lampIndex === 0 ? 0 : 1 + (lampIndex % 3) * 0.9);
          ctx.globalAlpha = night * (0.75 + 0.25 * Math.sin(app.clock * 3 + cityIndex + lampIndex * 2));
          fillCircle(ctx, Math.cos(direction) * away, Math.sin(direction) * away, unit * (lampIndex === 0 ? 0.75 : 0.42), '#fff0b0');
        }
      }
      if (night < 1) {
        ctx.globalAlpha = 1 - night;
        if (size === 1) {
          fillCircle(ctx, 0, 0, unit * 1.3, '#ffffff');
          fillCircle(ctx, 0, 0, unit * 0.85, '#7c869f');
        } else {
          for (const [houseX, houseHeight, color] of rows([[-2.6, 3.4, '#7d88a6'], [-0.9, 5.6, '#f3f5fb'], [0.8, 4.3, '#a3adc6']])) {
            ctx.fillStyle = color;
            ctx.fillRect(houseX * unit, -houseHeight * unit, unit * 1.75, houseHeight * unit);
          }
        }
      }
      ctx.restore();
    });
    ctx.restore();
  }
  if (body.ring) drawRingHalf(0);
  ctx.restore();
}

// The moons on one side of their planet: call before the planet for those behind it, and after for those in front.
// turnPoint can turn [right, up, away] for a moving camera
export function drawPlanetMoons(ctx: Context, planet: Body, x: number, y: number, radius: number, time: number, inFront: boolean, turnPoint: (point: number[]) => number[] = (point) => point) {
  // Too small to see
  if (!planet.moons || radius < 12) return;
  const tilt = planet.tilt ?? 0;
  for (const [distance, size, start, speed, color] of planet.moons) {
    const angle = start + time * speed;
    const right = Math.cos(angle) * distance;
    const down = Math.sin(angle) * distance * PATH_OPENING;
    // The moons circle around the middle of the planet, so their path is tilted like the planet
    const [moonX, moonY, away] = turnPoint([right * Math.cos(tilt) - down * Math.sin(tilt), -(right * Math.sin(tilt) + down * Math.cos(tilt)), -Math.sin(angle) * distance * PATH_DEPTH]);
    if (away < 0 !== inFront) continue;
    const moonRadius = Math.max(size * radius, 1.3);
    fillCircle(ctx, x + moonX * radius, y - moonY * radius, moonRadius, color);
    // A bit of shadow and two craters make it a ball
    if (moonRadius < 4) continue;
    fillCircle(ctx, x + moonX * radius - moonRadius * 0.3, y - moonY * radius - moonRadius * 0.2, moonRadius * 0.24, '#00000022');
    fillCircle(ctx, x + moonX * radius + moonRadius * 0.3, y - moonY * radius + moonRadius * 0.3, moonRadius * 0.17, '#00000022');
  }
}
