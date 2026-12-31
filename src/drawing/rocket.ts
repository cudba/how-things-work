import { TAU } from '../core/math';
import { type Context, rows } from '../core/types';
import { fillCircle } from './basics';

// Base at x/y. heading: screen direction of the nose. length: whole rocket. thrust: 0 = no flame, 1 = full flame
export function drawRocket(ctx: Context, x: number, y: number, heading: number, length: number, thrust: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading + Math.PI / 2);
  ctx.scale(length, length);
  if (thrust > 0) {
    const flame = thrust * (0.45 + 0.1 * Math.sin(time * 40));
    for (const [width, reach, color] of rows([[0.13, flame, '#ff8a2b'], [0.07, flame * 0.6, '#ffe36b']])) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-width, -0.1);
      ctx.quadraticCurveTo(-width, reach * 0.4, 0, reach);
      ctx.quadraticCurveTo(width, reach * 0.4, width, -0.1);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e0453f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.12, -0.42);
    ctx.lineTo(side * 0.3, -0.02);
    ctx.lineTo(side * 0.12, -0.12);
    ctx.fill();
  }
  ctx.fillStyle = '#f7f7ff';
  ctx.beginPath();
  ctx.moveTo(-0.13, -0.08);
  ctx.bezierCurveTo(-0.24, -0.5, -0.14, -0.8, 0, -1);
  ctx.bezierCurveTo(0.14, -0.8, 0.24, -0.5, 0.13, -0.08);
  ctx.fill();
  ctx.fillStyle = '#e0453f';
  ctx.beginPath();
  ctx.moveTo(-0.125, -0.77);
  ctx.quadraticCurveTo(-0.07, -0.9, 0, -1);
  ctx.quadraticCurveTo(0.07, -0.9, 0.125, -0.77);
  ctx.fill();
  fillCircle(ctx, 0, -0.54, 0.1, '#8a94b8');
  fillCircle(ctx, 0, -0.54, 0.07, '#7fd3ff');
  ctx.restore();
}

// The same rocket from any side. x/y: middle of the rocket. direction of the nose: [right, up, towards the viewer], length 1.
// The body is a stack of round slices, drawn from far to near
export function drawRocket3D(ctx: Context, x: number, y: number, length: number, direction: number[], thrust: number, time: number) {
  const [dirX, dirY, dirZ] = direction;
  // Two directions across the body, for the fins
  const flat = Math.hypot(dirX, dirZ);
  const across = flat > 0.05 ? [dirZ / flat, 0, -dirX / flat] : [1, 0, 0];
  const over = [dirY * across[2] - dirZ * across[1], dirZ * across[0] - dirX * across[2], dirX * across[1] - dirY * across[0]];
  // along: 0 = engine, 1 = nose. sideways: distance from the axis
  const project = (along: number, sideways: number = 0, turn: number = 0) => {
    const [pointX, pointY, pointZ] = [0, 1, 2].map((axis) => direction[axis] * (along - 0.45) + sideways * (Math.cos(turn) * across[axis] + Math.sin(turn) * over[axis]));
    const scale = 1 / (1 - pointZ * 0.55);
    return { x: x + pointX * length * scale, y: y - pointY * length * scale, scale };
  };
  const axisAngle = Math.atan2(-dirY, dirX);
  // Light comes from the upper left; this is the side of the body that catches it
  const lightSide = -Math.sin(axisAngle) * -0.7 + Math.cos(axisAngle) * -0.7 > 0 ? 1 : -1;
  const drawSlice = (along: number, radius: number, thickness: number, dark: string, light: string | null) => {
    const spot = project(along);
    const wide = radius * length * spot.scale;
    const thin = Math.max(wide * Math.abs(dirZ), thickness * length);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, thin, wide, axisAngle, 0, TAU);
    ctx.fill();
    if (!light) return;
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.ellipse(spot.x - Math.sin(axisAngle) * lightSide * wide * 0.2, spot.y + Math.cos(axisAngle) * lightSide * wide * 0.2, thin, wide * 0.76, axisAngle, 0, TAU);
    ctx.fill();
  };
  const drawFins = (inFront: boolean) => {
    for (let fin = 0; fin < 4; fin++) {
      const turn = Math.PI / 4 + (fin * Math.PI) / 2;
      const facing = Math.cos(turn) * across[2] + Math.sin(turn) * over[2];
      if (facing >= 0 !== inFront) continue;
      ctx.fillStyle = facing >= 0 ? '#e0453f' : '#b5322f';
      ctx.strokeStyle = '#9c2826';
      ctx.lineWidth = length * 0.012;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const [along, sideways] of [[0.4, 0.14], [0.08, 0.36], [-0.06, 0.36], [0.06, 0.1]]) {
        const corner = project(along, sideways, turn);
        ctx.lineTo(corner.x, corner.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  const drawBody = () => {
    const slices = 90;
    for (let step = 0; step <= slices; step++) {
      const along = dirZ < 0 ? 1 - step / slices : step / slices;
      const radius = along < 0.07 ? 0.1 : along < 0.5 ? 0.125 + 0.045 * Math.sin(((along - 0.07) / 0.43) * Math.PI / 2) : 0.17 * (1 - ((along - 0.5) / 0.5) ** 1.9);
      const [dark, light] = along < 0.07 ? ['#59627f', '#8a94b8'] : along > 0.74 ? ['#b5322f', '#e8544c'] : along > 0.18 && along < 0.23 ? ['#b5322f', '#e8544c'] : ['#c3cae0', '#ffffff'];
      drawSlice(along, radius, 2.2 / slices, dark, light);
    }
  };
  const drawFlame = () => {
    if (thrust <= 0) return;
    const flameLength = thrust * (0.5 + 0.06 * Math.sin(time * 37) + 0.04 * Math.sin(time * 61));
    for (const [reach, radius, color] of rows([[1, 0.115, '#ff7a26'], [0.7, 0.08, '#ffb52e'], [0.42, 0.045, '#fff3b0']])) {
      for (let step = 0; step <= 16; step++) {
        const part = dirZ < 0 ? step / 16 : 1 - step / 16;
        drawSlice(-part * reach * flameLength, radius * (1 - part ** 1.5), 0.02, color, null);
      }
    }
  };
  // Round window, when that side can be seen
  const drawWindow = () => {
    const turn = Math.atan2(over[2], across[2]);
    const facing = Math.cos(turn) * across[2] + Math.sin(turn) * over[2];
    if (facing < 0.25) return;
    const spot = project(0.56, 0.15, turn);
    for (const [size, color] of rows([[0.078, '#8a94b8'], [0.055, '#7fd3ff']])) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, size * length * facing, size * length, axisAngle, 0, TAU);
      ctx.fill();
    }
  };

  if (dirZ >= 0) drawFlame();
  drawFins(false);
  drawBody();
  drawWindow();
  drawFins(true);
  if (dirZ < 0) {
    // Looking into the engine
    drawSlice(0, 0.085, 0.004, '#2b2f45', null);
    drawFlame();
  }
}
