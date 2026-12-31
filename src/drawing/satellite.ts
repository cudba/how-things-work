import { TAU, wrap } from '../core/math';
import type { Context } from '../core/types';
import { fillCircle } from './basics';

export function drawSatellite(ctx: Context, x: number, y: number, size: number, rotation: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size, size);
  ctx.fillStyle = '#c9d0e4';
  ctx.fillRect(-0.9, -0.04, 1.8, 0.08);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f6fe0';
    ctx.fillRect(side * 0.68 - 0.32, -0.24, 0.64, 0.48);
    ctx.fillStyle = '#9cc4ff';
    for (const line of [-0.12, 0.1]) ctx.fillRect(side * 0.68 + line, -0.24, 0.03, 0.48);
  }
  ctx.fillStyle = '#ffcf5a';
  ctx.fillRect(-0.22, -0.28, 0.44, 0.56);
  // Dish pointing down
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0.36, 0.22, Math.PI, TAU);
  ctx.fill();
  fillCircle(ctx, 0, -0.36, 0.07, wrap(time, 1) < 0.5 ? '#ff5d5d' : '#7a2b2b');
  ctx.restore();
}
