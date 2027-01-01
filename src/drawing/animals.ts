import { TAU } from '../core/math';
import { type Context, rows } from '../core/types';
import { fillCircle } from './basics';

// Whole animals that move; many emojis are only a head. x/y: middle, size: about the width, facing: 1 = looks to the right
export type AnimalKind = 'bird' | 'birdFlying' | 'squirrel' | 'rabbit' | 'butterfly' | 'ladybird' | 'ant' | 'caterpillar' | 'snail' | 'bee' | 'beeSitting';

export function drawAnimal(ctx: Context, kind: AnimalKind, x: number, y: number, size: number, facing: number, time: number) {
  const outline = '#22264a';
  const oval = (centerX: number, centerY: number, radiusX: number, radiusY: number, color: string, turn: number = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radiusX, radiusY, turn, 0, TAU);
    ctx.fill();
  };
  const line = (points: number[][], width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([pointX, pointY]) => ctx.lineTo(pointX, pointY));
    ctx.stroke();
  };
  const shape = (color: string, startX: number, startY: number, ...curves: [number, number, number, number][]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    for (const curve of curves) ctx.quadraticCurveTo(...curve);
    ctx.fill();
  };
  const eye = (eyeX: number, eyeY: number, radius: number) => {
    fillCircle(ctx, eyeX, eyeY, radius, '#ffffff');
    fillCircle(ctx, eyeX + radius * 0.25, eyeY, radius * 0.6, outline);
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const step = Math.sin(time * 9);

  if (kind === 'bird' || kind === 'birdFlying') {
    const flying = kind === 'birdFlying';
    const flap = flying ? Math.sin(time * 11) : 0;
    const wing = (color: string, lift: number) => shape(color, 0.1, -0.04, [-0.02, -0.12 - lift * 0.55, -0.24, -0.06 - lift * 0.62], [-0.2, 0.06 - lift * 0.1, 0.02, 0.1]);
    shape('#2f6fb8', -0.24, 0, [-0.4, -0.1, -0.56, -0.08], [-0.46, 0, -0.52, 0.1], [-0.36, 0.1, -0.2, 0.1]);
    if (flying) wing('#2f6fb8', flap * 0.8);
    else for (const legX of [-0.02, 0.07]) line([[legX, 0.18], [legX + 0.01, 0.34], [legX + 0.08, 0.34]], 0.025, '#e8923a');
    oval(0, 0.03, 0.29, 0.19, '#4a95e0', -0.12);
    oval(0.07, 0.09, 0.2, 0.12, '#ffd9b0', -0.12);
    fillCircle(ctx, 0.25, -0.13, 0.155, '#4a95e0');
    shape('#f5a02f', 0.37, -0.17, [0.48, -0.14, 0.53, -0.1], [0.45, -0.07, 0.37, -0.07]);
    eye(0.29, -0.16, 0.045);
    if (flying) wing('#3a80cc', flap);
    else shape('#3a80cc', 0.12, -0.05, [-0.1, -0.12, -0.3, 0.06], [-0.08, 0.18, 0.12, 0.08]);
  } else if (kind === 'squirrel') {
    const wag = Math.sin(time * 3) * 0.03;
    // Big bushy tail
    shape('#b9622e', -0.12, 0.34, [-0.52, 0.34, -0.46, -0.02 + wag], [-0.5, -0.44 + wag, -0.2, -0.42 + wag], [-0.02, -0.38 + wag, -0.12, -0.2 + wag], [-0.28, -0.22 + wag, -0.24, 0.02], [-0.2, 0.16, -0.04, 0.24]);
    shape('#d98a4e', -0.18, 0.28, [-0.42, 0.24, -0.38, -0.04 + wag], [-0.4, -0.34 + wag, -0.22, -0.34 + wag], [-0.32, -0.16 + wag, -0.29, 0.04], [-0.26, 0.2, -0.18, 0.28]);
    oval(0.02, 0.17, 0.17, 0.21, '#c9713a');
    oval(0.08, 0.2, 0.09, 0.15, '#f7dcc0');
    oval(0.04, 0.35, 0.16, 0.05, '#b9622e');
    for (const earX of [0.05, 0.17]) shape('#c9713a', earX - 0.04, -0.18, [earX - 0.02, -0.36, earX + 0.02, -0.34], [earX + 0.05, -0.26, earX + 0.05, -0.17]);
    oval(0.14, -0.08, 0.16, 0.135, '#c9713a');
    oval(0.23, -0.04, 0.075, 0.06, '#f7dcc0');
    fillCircle(ctx, 0.3, -0.06, 0.022, outline);
    eye(0.17, -0.11, 0.042);
    // Nibbles a nut
    oval(0.27, 0.1 + step * 0.006, 0.055, 0.065, '#8a5a34');
    line([[0.08, 0.08], [0.18, 0.13], [0.24, 0.11 + step * 0.006]], 0.055, '#b9622e');
  } else if (kind === 'rabbit') {
    const hop = Math.abs(Math.sin(time * 3)) * 0.07;
    ctx.translate(0, -hop);
    fillCircle(ctx, -0.36, 0.16, 0.085, '#ffffff');
    oval(-0.1, 0.13, 0.29, 0.21, '#b39b86');
    oval(-0.17, 0.2, 0.15, 0.15, '#a58c77');
    oval(-0.12, 0.345, 0.16, 0.05, '#c8b4a1');
    oval(0.14, 0.33, 0.08, 0.05, '#c8b4a1');
    for (const [earX, turn, color] of rows([[0.13, -0.25, '#a58c77'], [0.22, 0.02, '#b39b86']])) {
      oval(earX, -0.3, 0.05, 0.18, color, turn);
      oval(earX, -0.29, 0.024, 0.13, '#f3b9bd', turn);
    }
    oval(0.2, -0.05, 0.165, 0.14, '#b39b86');
    oval(0.28, 0, 0.08, 0.06, '#efe4d8');
    fillCircle(ctx, 0.35, -0.03, 0.022, '#e8818c');
    eye(0.23, -0.09, 0.042);
  } else if (kind === 'butterfly') {
    // Wings open and close
    const open = 0.35 + 0.65 * Math.abs(Math.sin(time * 6));
    for (const side of [-1, 1]) {
      oval(side * 0.23 * open, -0.12, 0.22 * open, 0.2, '#f58a2c', side * -0.35);
      oval(side * 0.18 * open, 0.15, 0.16 * open, 0.15, '#ffb347', side * 0.4);
      oval(side * 0.26 * open, -0.14, 0.1 * open, 0.09, '#ffe08a');
      oval(side * 0.2 * open, 0.17, 0.06 * open, 0.055, '#fff3c8');
      line([[0, -0.2], [side * 0.05, -0.32], [side * 0.11, -0.37]], 0.02, outline);
    }
    oval(0, 0.01, 0.04, 0.22, '#3b2f2a');
    fillCircle(ctx, 0, -0.2, 0.055, '#3b2f2a');
  } else if (kind === 'ladybird') {
    for (const [index, legX] of [-0.18, 0, 0.18].entries()) line([[legX, 0.1], [legX + step * (index % 2 ? 0.05 : -0.05), 0.24]], 0.045, outline);
    fillCircle(ctx, 0.31, 0.03, 0.14, outline);
    line([[0.36, -0.06], [0.42, -0.19]], 0.025, outline);
    ctx.fillStyle = '#e23b32';
    ctx.beginPath();
    ctx.ellipse(0, 0.12, 0.33, 0.36, 0, Math.PI, TAU);
    ctx.fill();
    line([[0.03, -0.23], [0, 0.11]], 0.022, outline);
    for (const [dotX, dotY, dotSize] of [[-0.18, -0.01, 0.055], [-0.06, -0.12, 0.045], [0.13, -0.09, 0.05], [0.18, 0.05, 0.045]]) fillCircle(ctx, dotX, dotY, dotSize, outline);
    eye(0.36, 0, 0.05);
  } else if (kind === 'ant') {
    for (const [index, legX] of [-0.06, 0.03, 0.12].entries()) line([[legX, 0.03], [legX + (index - 1) * 0.1, 0.06], [legX + (index - 1) * 0.15 + step * (index % 2 ? 0.04 : -0.04), 0.22]], 0.028, '#4a2c1e');
    oval(-0.24, 0, 0.18, 0.125, '#6b3d28');
    oval(0.03, 0.01, 0.12, 0.08, '#7d4830');
    fillCircle(ctx, 0.25, -0.04, 0.12, '#6b3d28');
    line([[0.3, -0.13], [0.36, -0.25], [0.45, -0.25]], 0.022, '#4a2c1e');
    line([[0.24, -0.14], [0.27, -0.27], [0.36, -0.31]], 0.022, '#4a2c1e');
    eye(0.29, -0.06, 0.04);
  } else if (kind === 'caterpillar') {
    for (let part = 0; part < 6; part++) {
      const partX = -0.38 + part * 0.13;
      const partY = 0.08 - Math.max(0, Math.sin(time * 4 - part * 0.9)) * 0.1;
      line([[partX, partY + 0.05], [partX, 0.21]], 0.04, '#e8923a');
      fillCircle(ctx, partX, partY, 0.115, part % 2 ? '#8fd14f' : '#74bd3a');
    }
    line([[0.38, -0.12], [0.35, -0.27]], 0.025, outline);
    line([[0.45, -0.11], [0.5, -0.25]], 0.025, outline);
    fillCircle(ctx, 0.4, 0, 0.15, '#8fd14f');
    eye(0.44, -0.04, 0.05);
    line([[0.42, 0.06], [0.47, 0.075], [0.51, 0.05]], 0.02, outline);
  } else if (kind === 'bee' || kind === 'beeSitting') {
    // Wings are a blur in flight and folded while sitting
    const flap = kind === 'bee' ? Math.sin(time * 45) * 0.35 : 0;
    for (const [wingX, turn] of [[-0.02, -0.5], [0.08, -0.15]]) {
      ctx.save();
      ctx.translate(wingX, -0.12);
      ctx.rotate(kind === 'bee' ? turn + flap : -1.15 + turn * 0.3);
      oval(0, -0.17, 0.1, 0.18, '#e6f5ffd0');
      ctx.restore();
    }
    for (const legX of [-0.1, 0.02, 0.12]) line([[legX, 0.13], [legX - 0.02, 0.22]], 0.02, outline);
    shape(outline, -0.34, 0, [-0.44, 0.03, -0.45, 0.05], [-0.4, 0.06, -0.32, 0.06]);
    oval(-0.1, 0.02, 0.27, 0.17, '#ffc933');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-0.1, 0.02, 0.27, 0.17, 0, 0, TAU);
    ctx.clip();
    for (const stripeX of [-0.27, -0.14, -0.01]) line([[stripeX, -0.2], [stripeX - 0.02, 0.22]], 0.065, '#4a3320');
    ctx.restore();
    fillCircle(ctx, 0.2, -0.01, 0.15, '#ffd95e');
    line([[0.22, -0.14], [0.25, -0.26], [0.32, -0.29]], 0.02, outline);
    line([[0.28, -0.12], [0.34, -0.22], [0.42, -0.22]], 0.02, outline);
    eye(0.25, -0.03, 0.05);
    line([[0.24, 0.07], [0.28, 0.085], [0.31, 0.06]], 0.017, outline);
  } else if (kind === 'snail') {
    const reach = Math.sin(time * 1.5) * 0.03;
    shape('#e8c493', -0.5, 0.24, [-0.3, 0.1, 0.1, 0.12], [0.22, 0.1, 0.25 + reach, -0.12], [0.42 + reach, -0.2, 0.46 + reach, -0.02], [0.44 + reach, 0.24, 0.24, 0.24], [0, 0.25, -0.5, 0.24]);
    for (const [feelerX, tipX] of [[0.3, 0.27], [0.4, 0.45]]) {
      line([[feelerX + reach, -0.1], [tipX + reach, -0.29]], 0.03, '#e8c493');
      eye(tipX + reach, -0.31, 0.04);
    }
    fillCircle(ctx, -0.06, -0.06, 0.25, '#b9713c');
    // Spiral on the shell
    ctx.strokeStyle = '#f0c088';
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    for (let turn = 0; turn <= 40; turn++) {
      const spiral = (turn / 40) * TAU * 2;
      ctx.lineTo(-0.06 + Math.cos(spiral) * (0.02 + (turn / 40) * 0.18), -0.06 + Math.sin(spiral) * (0.02 + (turn / 40) * 0.18));
    }
    ctx.stroke();
    line([[0.38 + reach, 0.07], [0.41 + reach, 0.075], [0.44 + reach, 0.05]], 0.02, outline);
  }
  ctx.restore();
}

// A chubby earthworm in its tunnel. x/y: middle, direction: 1 = looks to the right
export function drawWorm(ctx: Context, x: number, y: number, length: number, direction: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction * length, length);
  // Crawling: a hump travels through the body while it stretches and pulls itself together
  const stretch = 1 + 0.09 * Math.sin(time * 2);
  const bodyPoint = (part: number) => ({ x: (part - 0.5) * stretch, y: -0.07 * Math.sin(part * Math.PI * 2 - time * 2) * Math.sin(part * Math.PI) - 0.03 * Math.sin(part * Math.PI) });
  const thickness = (part: number) => 0.092 * Math.min(1, 0.45 + part * 2.2) * (part > 0.94 ? 1.06 : 1);
  const parts = Array.from({ length: 41 }, (_, step) => step / 40);

  ctx.strokeStyle = '#3a2416';
  ctx.lineWidth = 0.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.75, 0.04);
  ctx.quadraticCurveTo(0, -0.05, 0.52, 0);
  ctx.stroke();

  // Outline, body, and a lighter back on top
  for (const [extra, shift, color] of rows([[0.018, 0, '#b5616b'], [0, 0, '#ee96a0'], [-0.045, -0.026, '#f9bcc3']])) {
    for (const part of parts) {
      const { x: partX, y: partY } = bodyPoint(part);
      fillCircle(ctx, partX, partY + shift, thickness(part) + extra, color);
    }
  }
  // Rings
  ctx.lineWidth = 0.012;
  ctx.strokeStyle = '#cf7480';
  for (let ring = 2; ring < 18; ring++) {
    const part = ring / 20;
    const { x: ringX, y: ringY } = bodyPoint(part);
    ctx.beginPath();
    ctx.ellipse(ringX, ringY, thickness(part) * 0.3, thickness(part) * 0.96, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }

  const head = bodyPoint(1);
  for (const [eyeX, eyeY] of [[-0.012, -0.05], [0.062, -0.042]]) {
    fillCircle(ctx, head.x + eyeX, head.y + eyeY, 0.037, '#ffffff');
    fillCircle(ctx, head.x + eyeX + 0.01, head.y + eyeY + 0.004, 0.02, '#22264a');
  }
  ctx.strokeStyle = '#7d2f3b';
  ctx.lineWidth = 0.015;
  ctx.beginPath();
  ctx.arc(head.x + 0.03, head.y + 0.012, 0.04, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}
