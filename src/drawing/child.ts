import { blendSeasons } from '../content/seasons';
import { clamp, TAU } from '../core/math';
import type { Context } from '../core/types';
import { drawFace, fillCircle } from './basics';

// A child dressed for the season weights. Feet at x/y
export function drawChild(ctx: Context, x: number, y: number, height: number, weights: number[], time: number, walk?: { walking: boolean; facing: number }) {
  const [winter, , summer] = weights;
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(time * 3)) * height * 0.05);
  ctx.scale(height, height);
  // While walking the legs swing, and the whole child leans a bit forward
  const stride = walk?.walking ? Math.sin(time * 11) * 0.11 : 0;
  if (walk?.walking) ctx.rotate(walk.facing * 0.06);
  ctx.lineCap = 'round';
  const skin = '#f3c39c';
  const jacket = blendSeasons(weights, ['#3b6fd4', '#ffcf3f', '#ff5d5d', '#d9772b']);
  const drawLimb = (fromX: number, fromY: number, toX: number, toY: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  };
  const wave = Math.sin(time * 4) * 0.06;
  for (const side of [-1, 1]) {
    const footX = side * (0.09 + stride);
    drawLimb(side * 0.08, -0.3, footX, -0.05, 0.1, skin);
    // Trousers get shorter towards summer, sleeves too
    drawLimb(side * 0.08, -0.3, side * 0.09 + side * stride * (1 - 0.5 * summer), -0.07 - 0.13 * summer, 0.12, '#3c4a86');
    drawLimb(footX, -0.03, footX + (walk?.walking ? walk.facing : side) * 0.03, -0.03, 0.08, blendSeasons(weights, ['#7a3f2a', '#e04f4f', '#ffffff', '#3f8f5a']));
    const handX = side * 0.3;
    const handY = side === 1 ? -0.68 + wave : -0.34;
    drawLimb(side * 0.13, -0.5, handX, handY, 0.075, skin);
    const sleeve = 1 - 0.6 * summer;
    drawLimb(side * 0.13, -0.5, side * 0.13 + (handX - side * 0.13) * sleeve, -0.5 + (handY + 0.5) * sleeve, 0.1, jacket);
    if (winter > 0.5) fillCircle(ctx, handX, handY, 0.065, '#e0453f');
  }
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(0, -0.42, 0.17, 0.19, 0, 0, TAU);
  ctx.fill();
  fillCircle(ctx, 0, -0.79, 0.215, '#7a4a2c');
  fillCircle(ctx, 0, -0.76, 0.19, skin);
  drawFace(ctx, 0, -0.76, 0.2, 5, -5, time);
  const summerWear = clamp(summer * 3 - 1.5);
  if (summerWear > 0) {
    ctx.globalAlpha = summerWear;
    drawLimb(-0.1, -0.79, 0.1, -0.79, 0.03, '#22264a');
    for (const side of [-1, 1]) fillCircle(ctx, side * 0.075, -0.78, 0.062, '#22264a');
    ctx.globalAlpha = 1;
  }
  const winterWear = clamp(winter * 3 - 1.2);
  if (winterWear > 0) {
    ctx.globalAlpha = winterWear;
    drawLimb(-0.11, -0.57, 0.11, -0.57, 0.09, '#e0453f');
    drawLimb(0.09, -0.55, 0.12, -0.38, 0.08, '#e0453f');
    ctx.fillStyle = '#e0453f';
    ctx.beginPath();
    ctx.arc(0, -0.86, 0.2, Math.PI, TAU);
    ctx.fill();
    drawLimb(-0.18, -0.87, 0.18, -0.87, 0.07, '#ffffff');
    fillCircle(ctx, 0, -1.08, 0.06, '#ffffff');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
