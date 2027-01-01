import { clamp, createRandom, TAU } from '../core/math';
import { type Context, rows } from '../core/types';
import { fillCircle } from './basics';

// A drop of water with a face, so the same little friends can be followed around. size: about half its width
export function drawDrop(ctx: Context, x: number, y: number, size: number, color = '#3fa4f0') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 1.7);
  ctx.quadraticCurveTo(x + size * 0.35, y - size * 0.9, x + size * 0.87, y - size * 0.5);
  ctx.arc(x, y, size, -Math.PI / 6, (Math.PI * 7) / 6);
  ctx.quadraticCurveTo(x - size * 0.35, y - size * 0.9, x, y - size * 1.7);
  ctx.fill();
  for (const side of [-1, 1]) {
    fillCircle(ctx, x + side * size * 0.35, y - size * 0.12, size * 0.24, '#fff');
    fillCircle(ctx, x + side * size * 0.35, y - size * 0.12, size * 0.13, '#22264a');
  }
  ctx.strokeStyle = '#22264a';
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y + size * 0.2, size * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

// Six arms that are all the same, but different for every seed. growth 0..1: from a small plate to a star with many branches
export function drawSnowflake(ctx: Context, x: number, y: number, radius: number, seed: number, growth: number, turn: number) {
  const random = createRandom(seed);
  const plate = 0.16 + random() * 0.14;
  const branches = Array.from({ length: 4 }, (_, index) => ({
    // Further out the branches get shorter, each flake in its own way
    place: 0.3 + index * 0.17 + random() * 0.06, length: (0.34 - index * 0.055) * (0.55 + random() * 0.8), angle: 0.85 + random() * 0.35,
  }));
  const hasTips = random() < 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // A blue line below the white one keeps it visible on light clouds
  for (const [color, width] of rows([['#6fa9dc', 0.15], ['#ffffff', 0.075]])) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = radius * width;
    for (let arm = 0; arm < 6; arm++) {
      ctx.save();
      ctx.rotate((arm * TAU) / 6);
      const armLength = radius * (0.35 + 0.65 * growth);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(armLength, 0);
      for (const branch of branches) {
        const grown = clamp((growth - branch.place * 0.8) * 4);
        if (grown === 0) continue;
        for (const side of [-1, 1]) {
          ctx.moveTo(branch.place * armLength, 0);
          ctx.lineTo((branch.place + Math.cos(branch.angle) * branch.length * grown) * armLength, side * Math.sin(branch.angle) * branch.length * grown * armLength);
        }
      }
      ctx.stroke();
      if (hasTips && growth > 0.7) {
        ctx.beginPath();
        ctx.arc(armLength, 0, radius * (width * 0.5 + 0.035), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.beginPath();
    for (let corner = 0; corner < 6; corner++) ctx.lineTo(Math.cos((corner * TAU) / 6) * radius * plate, Math.sin((corner * TAU) / 6) * radius * plate);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
