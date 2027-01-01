import { clamp, TAU } from '../core/math';
import { pointer } from '../core/state';
import type { Context } from '../core/types';
import { drawFace } from './basics';

// growth 0..1: from a little button in the grass to an open cap. height: when fully grown
export function drawMushroom(ctx: Context, x: number, groundY: number, height: number, growth: number, withFace: boolean, time: number) {
  if (growth <= 0) return;
  const open = clamp((growth - 0.35) / 0.65);
  const tall = 0.2 + 0.42 * growth;
  const capWidth = 0.17 + 0.24 * open;
  const capHeight = 0.16 + 0.15 * open;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(height * Math.min(1, 0.4 + growth), height * Math.min(1, 0.4 + growth));
  // Stem, thicker at the bottom
  ctx.fillStyle = '#f6ead2';
  ctx.beginPath();
  ctx.moveTo(-0.13, 0.02);
  ctx.quadraticCurveTo(-0.14, -tall * 0.6, -0.075, -tall);
  ctx.lineTo(0.075, -tall);
  ctx.quadraticCurveTo(0.14, -tall * 0.6, 0.13, 0.02);
  ctx.fill();
  // Underside, where the spores come from
  ctx.fillStyle = '#e3c795';
  ctx.beginPath();
  ctx.ellipse(0, -tall, capWidth, 0.055 * (0.4 + open), 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a8612f';
  ctx.beginPath();
  ctx.ellipse(0, -tall, capWidth, capHeight, 0, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#c67f45';
  ctx.beginPath();
  ctx.ellipse(-capWidth * 0.25, -tall - capHeight * 0.5, capWidth * 0.42, capHeight * 0.26, -0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (withFace && growth > 0.6) drawFace(ctx, x, groundY - height * tall * 0.5, height * 0.13, pointer.x, pointer.y, time + x);
}
