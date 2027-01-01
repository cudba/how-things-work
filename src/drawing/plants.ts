import { blendSeasons, seasonWeights } from '../content/seasons';
import { blend } from '../core/color';
import { clamp, TAU } from '../core/math';
import type { Context } from '../core/types';
import { fillCircle } from './basics';
import { TREE } from './scatter';

export function drawTree(ctx: Context, x: number, groundY: number, size: number, season: number, time: number) {
  const weights = seasonWeights(season);
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(size, size);
  ctx.transform(1, 0, Math.sin(time * 1.2) * 0.02, 1, 0, 0);
  ctx.strokeStyle = '#7a5038';
  ctx.lineCap = 'round';
  for (const branch of TREE.branches) {
    ctx.lineWidth = branch.width;
    ctx.beginPath();
    ctx.moveTo(branch.x, branch.y);
    ctx.lineTo(branch.endX, branch.endY);
    ctx.stroke();
  }
  for (const leaf of TREE.leaves) {
    // Leaves sprout one by one from winter to spring and drop one by one after autumn
    let amount = 1;
    if (season < 1) amount = clamp(season * 1.6 - leaf.delay * 0.6);
    if (season > 3) amount = clamp(1 - ((season - 3) * 1.6 - leaf.delay * 0.6));
    if (amount > 0) fillCircle(ctx, leaf.x, leaf.y, leaf.size * amount, blendSeasons(weights, [season > 2 ? leaf.autumnColor : '#ffc4dc', leaf.delay > 0.35 ? '#ffb0d0' : '#a5dd7c', leaf.delay > 0.5 ? '#3f9e3a' : '#55b548', leaf.autumnColor]));
  }
  ctx.restore();
}

// One flower's life. progress 0..1: seed, sprout, bud, bloom, wilting, and back into the soil. height: when fully grown
export function drawFlower(ctx: Context, x: number, groundY: number, height: number, progress: number, petalColor: string, time: number) {
  const ramp = (from: number, to: number) => {
    const linear = clamp((progress - from) / (to - from));
    return linear * linear * (3 - 2 * linear);
  };
  const growth = ramp(0.08, 0.38);
  const opening = ramp(0.36, 0.5);
  const wilting = ramp(0.68, 0.84);
  const vanishing = ramp(0.86, 0.98);
  const stemColor = blend([['#4ca336', 1 - wilting], ['#9c7a42', wilting]]);
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(height, height);
  ctx.lineCap = 'round';

  // Seed in the ground, and its roots
  const seedAlpha = 1 - ramp(0.16, 0.3);
  if (growth > 0) {
    ctx.globalAlpha = 1 - vanishing;
    ctx.strokeStyle = '#d8b184';
    ctx.lineWidth = 0.022;
    for (const [rootX, rootY] of [[-0.13, 0.2], [0.02, 0.27], [0.14, 0.18]]) {
      ctx.beginPath();
      ctx.moveTo(0, 0.02);
      ctx.quadraticCurveTo(rootX * 0.2 * growth, rootY * 0.6 * growth, rootX * growth, rootY * growth);
      ctx.stroke();
    }
  }
  if (seedAlpha > 0) {
    ctx.globalAlpha = seedAlpha;
    ctx.fillStyle = '#5d3b22';
    ctx.beginPath();
    ctx.ellipse(0, 0.1, 0.045, 0.065, 0.3, 0, TAU);
    ctx.fill();
  }

  if (growth > 0 && vanishing < 1) {
    // The stem bends down and sinks together at the end
    const tall = growth * (1 - 0.3 * wilting) * (1 - 0.85 * vanishing);
    const sway = Math.sin(time * 1.6) * 0.03 * growth * (1 - wilting);
    const headX = sway + 0.24 * wilting;
    const headY = -tall + 0.12 * wilting;
    ctx.globalAlpha = 1 - vanishing;
    ctx.strokeStyle = stemColor;
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.moveTo(0, 0.02);
    ctx.bezierCurveTo(0, -tall * 0.5, sway * 0.5 - 0.02 * wilting, -tall * (1 + 0.25 * wilting), headX, headY);
    ctx.stroke();
    ctx.fillStyle = stemColor;
    for (const [side, leafHeight] of [[-1, 0.28], [1, 0.42]]) {
      const leafSize = clamp((growth - leafHeight) * 3.5 + 0.35 * clamp(growth * 6)) * (1 - 0.35 * wilting);
      ctx.save();
      ctx.translate(0, -tall * leafHeight);
      ctx.rotate(side * (-0.55 + 1.1 * wilting));
      ctx.beginPath();
      ctx.ellipse(side * 0.13 * leafSize, 0, 0.14 * leafSize, 0.055 * leafSize, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    const headSize = clamp((growth - 0.6) * 2.5) * (1 - 0.25 * wilting);
    if (headSize > 0) {
      ctx.save();
      ctx.translate(headX, headY);
      ctx.rotate(wilting * 2.1);
      ctx.scale(headSize, headSize);
      if (opening < 1) {
        // Closed bud
        ctx.globalAlpha = (1 - opening) * (1 - vanishing);
        ctx.fillStyle = petalColor;
        ctx.beginPath();
        ctx.ellipse(0, -0.09, 0.075, 0.13, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#4ca336';
        ctx.beginPath();
        ctx.ellipse(0, -0.02, 0.085, 0.08, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1 - vanishing;
      }
      if (opening > 0) {
        ctx.fillStyle = blend([[petalColor, 1 - wilting], ['#a98658', wilting]]);
        for (let petal = 0; petal < 9; petal++) {
          // Petals fall off one after the other
          if (wilting * 11 > petal + 3) continue;
          ctx.save();
          ctx.rotate(((petal * 4) % 9 / 9) * TAU);
          ctx.beginPath();
          ctx.ellipse(0, -0.15 * opening, 0.062 * opening, 0.115 * opening, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        fillCircle(ctx, 0, 0, 0.088 * opening, blend([['#ffc93c', 1 - wilting], ['#6e4726', wilting]]));
      }
      ctx.restore();
    }

    // Falling petals, and then the seeds for the next round
    const falling = ramp(0.7, 0.9);
    if (falling > 0 && falling < 1) {
      for (let piece = 0; piece < 7; piece++) {
        const isSeed = piece > 3;
        const way = clamp(falling * 1.8 - piece * 0.12);
        if (way <= 0) continue;
        ctx.globalAlpha = way < 1 || isSeed ? 1 - vanishing : (1 - vanishing) * 0.6;
        ctx.fillStyle = isSeed ? '#5d3b22' : petalColor;
        ctx.beginPath();
        ctx.ellipse(headX + (piece - 3) * 0.085 * way + Math.sin(way * 7 + piece) * 0.03, headY + (0.01 - headY) * way * way, isSeed ? 0.026 : 0.05, isSeed ? 0.036 : 0.024, way * 5 + piece, 0, TAU);
        ctx.fill();
      }
    }
  }
  // What is left becomes good soil
  if (vanishing > 0 && vanishing < 1) {
    for (let dot = 0; dot < 6; dot++) {
      ctx.globalAlpha = Math.sin(vanishing * Math.PI);
      fillCircle(ctx, (dot - 2.5) * 0.075, 0.03 + vanishing * (0.08 + (dot % 3) * 0.05), 0.02, '#ffd84a');
    }
  }
  ctx.restore();
}

// snow 0..1: how white it is
export function drawPine(ctx: Context, x: number, groundY: number, height: number, snow: number) {
  ctx.fillStyle = '#7a5038';
  ctx.fillRect(x - height * 0.06, groundY - height * 0.15, height * 0.12, height * 0.2);
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = blend([['#2f8a4a', 1 - snow * 0.75], ['#ffffff', snow * 0.75]]);
    ctx.beginPath();
    ctx.moveTo(x, groundY - height * (0.65 + layer * 0.22));
    ctx.lineTo(x + height * (0.34 - layer * 0.07), groundY - height * (0.12 + layer * 0.24));
    ctx.lineTo(x - height * (0.34 - layer * 0.07), groundY - height * (0.12 + layer * 0.24));
    ctx.fill();
  }
}
