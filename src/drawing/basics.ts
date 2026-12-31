import { clamp, TAU, wrap } from '../core/math';
import { pointer } from '../core/state';
import type { Area, Context, Point } from '../core/types';
import { STARS } from './scatter';

export function fillCircle(ctx: Context, x: number, y: number, radius: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, TAU);
  ctx.fill();
}

export function drawLabel(ctx: Context, text: string, x: number, y: number, size: number) {
  ctx.font = `bold ${size}px ui-rounded, "Arial Rounded MT Bold", "Nunito", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.28;
  ctx.strokeStyle = '#0b1035b0';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

export const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

export const emojiOffsets = new Map<string, Point>();

// Emoji fonts place their pictures differently on every system, so 'middle' is rarely the middle.
// Draws each emoji once in secret and finds how far its visible part is off, as part of the font size
export function emojiOffset(emoji: string): Point {
  const known = emojiOffsets.get(emoji);
  if (known) return known;
  const fontSize = 64;
  const canvasSize = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = canvasSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0 };
  ctx.font = `${fontSize}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, canvasSize / 2, canvasSize / 2);
  const { data } = ctx.getImageData(0, 0, canvasSize, canvasSize);
  let [left, top, right, bottom] = [canvasSize, canvasSize, -1, -1];
  for (let y = 0; y < canvasSize; y++) {
    for (let x = 0; x < canvasSize; x++) {
      if (data[(y * canvasSize + x) * 4 + 3] < 50) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  // Nothing readable, for example with strict privacy settings: leave it where the font puts it
  const measured = right > left && right - left < canvasSize - 2;
  const offset = measured
    ? { x: ((left + right + 1) / 2 - canvasSize / 2) / fontSize, y: ((top + bottom + 1) / 2 - canvasSize / 2) / fontSize }
    : { x: 0, y: 0 };
  emojiOffsets.set(emoji, offset);
  return offset;
}

export function drawEmoji(ctx: Context, emoji: string, x: number, y: number, size: number) {
  const offset = emojiOffset(emoji);
  ctx.font = `${size}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(emoji, x - offset.x * size, y - offset.y * size);
}

// The same centered emoji as a picture for page buttons. Follows the font size of the button
export function createEmojiIcon(emoji: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  canvas.className = 'emoji';
  const ctx = canvas.getContext('2d');
  if (ctx) drawEmoji(ctx, emoji, 80, 80, 120);
  return canvas;
}

export function drawSpace(ctx: Context, area: Area, time: number, shiftX: number = 0, shiftY: number = 0) {
  const gradient = ctx.createLinearGradient(area.x, area.y, area.x, area.y + area.height);
  gradient.addColorStop(0, '#0b1035');
  gradient.addColorStop(1, '#2a1c5a');
  ctx.fillStyle = gradient;
  ctx.fillRect(area.x, area.y, area.width, area.height);
  drawStars(ctx, area, time, shiftX, shiftY);
}

export function drawStars(ctx: Context, area: Area, time: number, shiftX: number = 0, shiftY: number = 0) {
  ctx.save();
  for (const star of STARS) {
    ctx.globalAlpha = 0.55 + 0.4 * Math.sin(time * 1.5 + star.phase);
    fillCircle(ctx, area.x + wrap(star.x + shiftX, 1) * area.width, area.y + wrap(star.y + shiftY, 1) * area.height, star.size, '#fff');
  }
  ctx.restore();
}

export function drawFace(ctx: Context, x: number, y: number, radius: number, lookX: number, lookY: number, time: number) {
  const lookAngle = Math.atan2(lookY - y, lookX - x);
  const blink = wrap(time, 4) < 0.14 ? 0.1 : 1;
  for (const side of [-1, 1]) {
    const eyeX = x + side * radius * 0.33;
    const eyeY = y - radius * 0.12;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, radius * 0.19, radius * 0.23 * blink, 0, 0, TAU);
    ctx.fill();
    if (blink === 1) fillCircle(ctx, eyeX + Math.cos(lookAngle) * radius * 0.08, eyeY + Math.sin(lookAngle) * radius * 0.1, radius * 0.1, '#22264a');
    fillCircle(ctx, x + side * radius * 0.56, y + radius * 0.2, radius * 0.1, '#ff7f7f88');
  }
  ctx.strokeStyle = '#22264a';
  ctx.lineWidth = radius * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y + radius * 0.12, radius * 0.27, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

export function drawSun(ctx: Context, x: number, y: number, radius: number, time: number, withFace: boolean) {
  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2.6);
  glow.addColorStop(0, '#ffd84a99');
  glow.addColorStop(1, '#ffd84a00');
  fillCircle(ctx, x, y, radius * 2.6, glow);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.fillStyle = '#ffb52e';
  for (let rayIndex = 0; rayIndex < 12; rayIndex++) {
    ctx.rotate(TAU / 12);
    const tip = radius * (1.32 + 0.07 * Math.sin(time * 2.5 + rayIndex * 2));
    ctx.beginPath();
    ctx.moveTo(radius * 0.95, -radius * 0.2);
    ctx.lineTo(tip, 0);
    ctx.lineTo(radius * 0.95, radius * 0.2);
    ctx.fill();
  }
  ctx.restore();
  fillCircle(ctx, x, y, radius, '#ffd84a');
  if (withFace) drawFace(ctx, x, y, radius, pointer.x, pointer.y, time);
}

// Night side of a ball at 0/0. lightAngle: where light comes from on screen.
// lightDepth: 1 = light from the viewer (all bright), 0 = from the side, -1 = from behind (all dark)
export function drawNightSide(ctx: Context, radius: number, lightAngle: number, lightDepth: number, color: string) {
  ctx.save();
  ctx.rotate(lightAngle);
  ctx.beginPath();
  ctx.arc(0, 0, radius, Math.PI / 2, Math.PI * 1.5);
  ctx.ellipse(0, 0, Math.abs(lightDepth) * radius, radius, 0, -Math.PI / 2, Math.PI / 2, lightDepth > 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// Light that slowly breathes around everything that can be tapped or dragged.
// strength 1 adds a faint ring that spreads now and then, for the things to try first
export function drawGlow(ctx: Context, x: number, y: number, radius: number, time: number, strength: number = 1) {
  const reach = radius + clamp(radius * 0.55, 9, 34);
  const breath = 0.5 + 0.5 * Math.sin(time * 1.6);
  const glow = ctx.createRadialGradient(x, y, radius * 0.92, x, y, reach);
  glow.addColorStop(0, '#ffe58a00');
  glow.addColorStop(0.18, '#ffe58ab0');
  glow.addColorStop(1, '#ffe58a00');
  ctx.save();
  ctx.globalAlpha *= (0.4 + 0.5 * breath) * (0.45 + 0.55 * strength);
  fillCircle(ctx, x, y, reach, glow);
  ctx.restore();
  if (strength < 1) return;
  const spread = wrap(time / 3.2, 1);
  ctx.save();
  ctx.globalAlpha *= 0.45 * Math.sin(Math.min(1, spread * 1.4) * Math.PI);
  ctx.strokeStyle = '#ffe58a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius + (reach - radius) * (0.25 + spread), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawHill(ctx: Context, area: Area, startHeight: number, bulge: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(area.x, area.y + area.height * startHeight);
  ctx.quadraticCurveTo(area.x + area.width * 0.5, area.y + area.height * (startHeight - bulge), area.x + area.width, area.y + area.height * (startHeight + bulge * 0.2));
  ctx.lineTo(area.x + area.width, area.y + area.height);
  ctx.lineTo(area.x, area.y + area.height);
  ctx.fill();
}
