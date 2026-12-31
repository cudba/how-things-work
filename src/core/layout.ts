import { clamp } from './math';
import { view } from './state';
import type { Area, Context } from './types';

export function splitView() {
  const { width, height } = view;
  const gap = 4;
  // Upright, the top strip is kept free for buttons and tabs
  const top = clamp(Math.min(width, height) * 0.11, 60, 92) + 24;
  const half = (height - top) / 2;
  return width > height
    ? { space: { x: 0, y: 0, width: width / 2 - gap, height }, ground: { x: width / 2 + gap, y: 0, width: width / 2 - gap, height } }
    : { space: { x: 0, y: top, width, height: half - gap }, ground: { x: 0, y: top + half + gap, width, height: half - gap } };
}

export function drawSplitBackground(ctx: Context) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#0b1035';
  ctx.fillRect(0, 0, view.width, splitView().space.y + 1);
}

export function drawInside(ctx: Context, area: Area, draw: () => void) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.width, area.height);
  ctx.clip();
  draw();
  ctx.restore();
}
