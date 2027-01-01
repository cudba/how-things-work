import { blend } from '../../core/color';
import { clamp, shortestTurn, TAU, wrap } from '../../core/math';
import { playPop } from '../../core/sound';
import { app, pointer, view } from '../../core/state';
import { type Context, type Point, rows, type Scene, type Touchable } from '../../core/types';
import { drawFace, drawGlow, drawSun, fillCircle } from '../../drawing/basics';
import { drawFlower } from '../../drawing/plants';
import { FLAKES, STARS } from '../../drawing/scatter';

// The worm digs to wherever the soil is tapped. Its tunnels loosen the soil, and rain runs down through them
// to the roots: the more tunnels, the better the flowers above grow.
// Places are parts of the screen: x of the width, depth of the soil (0 = grass, 1 = bottom)
interface SoilPoint { x: number; depth: number }
interface SurfaceLeaf { x: number; eaten: number; color: string }

const PLANTS = [
  { x: 0.14, height: 0.19, color: '#ff6f91' },
  { x: 0.32, height: 0.165, color: '#ffb52e' },
  { x: 0.5, height: 0.2, color: '#b57bff' },
  { x: 0.68, height: 0.17, color: '#ff8a5c' },
  { x: 0.86, height: 0.19, color: '#5aa9f2' },
];
const MAX_TRAIL = 1500;
const MAX_HEAPS = 40;
// In screen sizes
const BODY_LENGTH = 0.24;

class WormScene implements Scene {
  parent = 'life';
  parentIcon = '🌱';
  // Everything dug so far, the head is at the end
  trail: SoilPoint[] = Array.from({ length: 60 }, (_, step) => ({ x: 0.3 + step * 0.0045, depth: 0.45 + 0.05 * Math.sin(step * 0.16) }));
  heading = 0;
  target: SoilPoint | null = null;
  // 0..1 per plant: how loose its soil is, how much water came down, and how far it has grown
  loose = PLANTS.map(() => 0);
  wet = PLANTS.map(() => 0);
  growth = PLANTS.map(() => 0);
  rain = 0;
  leaves: SurfaceLeaf[] = [{ x: 0.23, eaten: 0, color: '#e2862b' }, { x: 0.59, eaten: 0, color: '#c9562b' }, { x: 0.78, eaten: 0, color: '#d9a92f' }];
  // What comes out of the worm at the back: humus, the best soil there is
  heaps: (SoilPoint & { age: number })[] = [];
  // How many heaps are still on their way through the worm, and the time until the next one
  digesting = 0;
  nextHeap = 0;
  munching = 0;

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const groundY = height * 0.42;
    const soilHeight = height - groundY;
    const toScreen = ({ x, depth }: SoilPoint): Point => ({ x: x * width, y: groundY + depth * soilHeight });
    // Between two flowers, so it hides neither
    const cloud = { x: width * 0.41, y: groundY * 0.27, radius: size * 0.085 };
    const leaves = this.leaves.map((leaf) => ({ leaf, x: leaf.x * width, y: groundY - size * 0.012, radius: Math.max(size * 0.05, 26) }));
    return { width, height, size, groundY, soilHeight, toScreen, cloud, leaves };
  }

  // The worm lies in the last piece of its tunnel. From tail to head, in pixels
  body(length: number): Point[] {
    const { toScreen } = this.layout();
    const points: Point[] = [];
    let covered = 0;
    for (let index = this.trail.length - 1; index >= 0 && covered < length; index--) {
      const point = toScreen(this.trail[index]);
      const previous = points[points.length - 1];
      if (previous) covered += Math.hypot(point.x - previous.x, point.y - previous.y);
      points.push(point);
    }
    return points.reverse();
  }

  update(deltaSeconds: number) {
    const { width, size, soilHeight, toScreen } = this.layout();
    this.munching = Math.max(0, this.munching - deltaSeconds);
    if (this.target && this.munching === 0) {
      const last = this.trail[this.trail.length - 1];
      const head = toScreen(last);
      const goal = toScreen(this.target);
      const distance = Math.hypot(goal.x - head.x, goal.y - head.y);
      if (distance < size * 0.02) {
        const { target } = this;
        this.target = null;
        const leaf = this.leaves.find((candidate) => candidate.eaten === 0 && target.depth < 0.05 && Math.abs(candidate.x - target.x) < 0.03);
        if (leaf) {
          leaf.eaten = 0.01;
          this.munching = 1.6;
          playPop(300, 380, 0.12);
        }
      } else {
        // Turns in curves; sharper when close, otherwise it would circle around its goal
        const turning = shortestTurn(this.heading, Math.atan2(goal.y - head.y, goal.x - head.x));
        this.heading += clamp(turning, -1, 1) * Math.min(1, deltaSeconds * (distance < size * 0.16 ? 16 : 5));
        const step = size * 0.25 * deltaSeconds;
        const wiggle = this.heading + Math.sin(app.clock * 5) * 0.22;
        this.trail.push({ x: clamp(last.x + (Math.cos(wiggle) * step) / width, 0.02, 0.98), depth: clamp(last.depth + (Math.sin(wiggle) * step) / soilHeight, 0.01, 0.96) });
        if (this.trail.length > MAX_TRAIL) this.trail.shift();
      }
    }

    for (const leaf of this.leaves) {
      if (leaf.eaten === 0) continue;
      const before = leaf.eaten;
      leaf.eaten = leaf.eaten < 1 ? Math.min(1, leaf.eaten + deltaSeconds / 1.6) : leaf.eaten + deltaSeconds / 12;
      if (before < 1 && leaf.eaten === 1) {
        // It takes a moment to get through the whole worm
        this.digesting += 5;
        this.nextHeap = 1.2;
      }
      // The next leaf has fallen
      if (leaf.eaten > 2) leaf.eaten = 0;
    }

    for (const heap of this.heaps) heap.age += deltaSeconds;
    if (this.digesting > 0) {
      this.nextHeap -= deltaSeconds;
      if (this.nextHeap <= 0) {
        this.digesting--;
        this.nextHeap = 0.9;
        const [tail] = this.body(size * BODY_LENGTH);
        const heap = { x: tail.x / width, depth: Math.max(0.07, (tail.y - toScreen({ x: 0, depth: 0 }).y) / soilHeight), age: 0 };
        this.heaps.push(heap);
        if (this.heaps.length > MAX_HEAPS) this.heaps.shift();
        // Full of food for the plants nearby
        PLANTS.forEach((plant, index) => {
          if (Math.abs(plant.x - heap.x) < 0.14) this.wet[index] = Math.min(1, this.wet[index] + 0.09);
        });
        playPop(240, 110, 0.14);
      }
    }

    this.rain = Math.max(0, this.rain - deltaSeconds);
    PLANTS.forEach((plant, index) => {
      const dug = this.trail.reduce((count, point) => count + (Math.abs(point.x - plant.x) < 0.09 && point.depth < 0.75 ? 1 : 0), 0);
      this.loose[index] += (clamp(dug / 90) - this.loose[index]) * Math.min(1, deltaSeconds * 0.6);
      // Without tunnels most of the rain stays on top
      if (this.rain > 0 && this.rain < 5.5) this.wet[index] = Math.min(1, this.wet[index] + deltaSeconds * (0.01 + 0.2 * this.loose[index]));
      const goal = clamp(0.15 + 0.25 * this.loose[index] + 0.75 * this.wet[index]);
      this.growth[index] += clamp(goal - this.growth[index], 0, deltaSeconds * 0.14);
    });
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, groundY, soilHeight, toScreen, cloud, leaves } = this.layout();
    const raining = this.rain > 0 && this.rain < 5.5;
    const gloom = clamp(Math.min(this.rain, 6 - this.rain) * 1.5) * 0.8;

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, blend([['#63bdf5', 1 - gloom + 0.001], ['#8796ad', gloom]]));
    sky.addColorStop(1, blend([['#e3f6ff', 1 - gloom + 0.001], ['#c3ced9', gloom]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY);
    drawSun(ctx, width * 0.8, groundY * 0.3, size * 0.06, time, true);

    const soil = ctx.createLinearGradient(0, groundY, 0, height);
    soil.addColorStop(0, '#9a6a41');
    soil.addColorStop(1, '#6b452a');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY, width, soilHeight);
    for (const star of STARS.slice(0, 70)) {
      ctx.fillStyle = star.phase > 3 ? '#7f5433' : '#b28357';
      ctx.beginPath();
      ctx.ellipse(star.x * width, groundY + size * 0.05 + star.y * soilHeight, size * 0.009 * star.size, size * 0.006 * star.size, star.phase, 0, TAU);
      ctx.fill();
    }

    // Tunnels, with air in them, and water when it rains
    const drawTunnel = (color: string | CanvasGradient, tunnelWidth: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = tunnelWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      this.trail.forEach((point, index) => {
        // Every third point is smooth enough
        if (index % 3 !== 0 && index !== this.trail.length - 1) return;
        const { x, y } = toScreen(point);
        ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawTunnel('#4a2d1a', size * 0.056);
    drawTunnel('#38210f', size * 0.042);
    if (this.rain > 0) {
      ctx.globalAlpha = clamp((6 - this.rain) * 0.8 - 0.4) * clamp(this.rain);
      drawTunnel('#3f9fec', size * 0.022);
      ctx.globalAlpha = 1;
    }

    PLANTS.forEach((plant, index) => {
      const plantX = plant.x * width;
      // From sprout to full bloom, which is a bit more than half of a flower's life
      drawFlower(ctx, plantX, groundY, size * plant.height, 0.16 + 0.39 * this.growth[index], plant.color, time + index);
      if (raining) {
        // Drops seep in: with loose soil down to the roots, otherwise only a little
        for (let drop = 0; drop < 5; drop++) {
          const fall = wrap(time * 0.5 + drop / 5 + plant.x, 1);
          ctx.globalAlpha = 1 - fall;
          fillCircle(ctx, plantX + (drop - 2) * size * 0.022, groundY + size * 0.01 + fall * size * (0.03 + 0.14 * this.loose[index]), size * 0.008, '#6fc3ff');
        }
        ctx.globalAlpha = 1;
      }
    });

    // Dark soil first, so it joins up where many heaps lie, then the little piles
    for (const heap of this.heaps) {
      const { x, y } = toScreen(heap);
      const spread = size * 0.05 * clamp(heap.age / 3);
      if (spread === 0) continue;
      const humus = ctx.createRadialGradient(x, y, 0, x, y, spread);
      humus.addColorStop(0, '#2a180cb0');
      humus.addColorStop(1, '#2a180c00');
      fillCircle(ctx, x, y, spread, humus);
    }
    for (const heap of this.heaps) {
      const { x, y } = toScreen(heap);
      const grown = clamp(heap.age * 5) * (1 + 0.3 * Math.max(0, Math.sin(heap.age * 9)) * clamp(1 - heap.age));
      for (const [part, pileWidth, color] of rows([[-0.1, 0.0345, '#2a180c'], [0, 0.031, '#8a5c37'], [0.5, 0.0225, '#a06d43'], [1, 0.0135, '#b67f52'], [1.4, 0.006, '#c48f62']])) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x + Math.sin(part * 5) * size * 0.002, y - part * size * 0.021 * grown, size * pileWidth * grown, size * (0.006 + pileWidth * 0.24) * grown, 0, 0, TAU);
        ctx.fill();
      }
      fillCircle(ctx, x - size * 0.014, y - size * 0.003, size * 0.0042 * grown, '#ffd84a');
      fillCircle(ctx, x + size * 0.011, y - size * 0.013, size * 0.0038 * grown, '#ffd84a');
    }

    ctx.fillStyle = '#6cbd48';
    ctx.fillRect(0, groundY - size * 0.012, width, size * 0.026);
    ctx.strokeStyle = '#6cbd48';
    ctx.lineWidth = size * 0.007;
    for (const flake of FLAKES) {
      ctx.beginPath();
      ctx.moveTo(flake.x * width, groundY);
      ctx.lineTo(flake.x * width + Math.sin(time * 1.5 + flake.phase) * size * 0.006, groundY - size * (0.02 + 0.014 * flake.y));
      ctx.stroke();
    }

    for (const { leaf, x, y, radius } of leaves) {
      const left = leaf.eaten <= 1 ? 1 - leaf.eaten : clamp((leaf.eaten - 1.75) * 4);
      if (left <= 0) continue;
      // New ones sail down from above
      const drop = leaf.eaten > 1 ? (1 - left) * groundY * 0.7 : 0;
      if (leaf.eaten === 0) drawGlow(ctx, x, y, radius * 0.8, time + x, 0.35);
      ctx.save();
      ctx.translate(x + Math.sin(drop * 0.03) * size * 0.04, y - drop);
      ctx.rotate(0.15 + Math.sin(drop * 0.03) * 0.5);
      ctx.scale(leaf.eaten > 1 ? 1 : left, 1);
      ctx.fillStyle = leaf.color;
      ctx.beginPath();
      ctx.moveTo(-size * 0.045, 0);
      ctx.quadraticCurveTo(0, -size * 0.04, size * 0.045, 0);
      ctx.quadraticCurveTo(0, size * 0.03, -size * 0.045, 0);
      ctx.fill();
      ctx.restore();
    }

    const body = this.body(size * BODY_LENGTH * (1 + 0.05 * Math.sin(time * (this.target ? 7 : 2))));
    const thicknessAt = (part: number) => size * 0.0185 * Math.min(1, 0.45 + part * 2.4) * (1 + 0.08 * Math.sin(part * 16 - time * (this.target ? 9 : 2.5)))
      // The eaten leaf wanders through it as a bulge, from head to tail
      * (1 + (this.digesting > 0 ? 0.4 * clamp(1 - Math.abs(part - clamp(this.nextHeap / 0.9)) / 0.14) : 0));
    for (const [extra, shift, color] of rows([[0.004, 0, '#b5616b'], [0, 0, '#ee96a0'], [-0.0085, -0.005, '#f9bcc3']])) {
      body.forEach((point, index) => fillCircle(ctx, point.x, point.y + shift * size, thicknessAt(index / body.length) + extra * size, color));
    }
    const head = body[body.length - 1];
    const look = this.target ? toScreen(this.target) : pointer;
    const lookAngle = Math.atan2(look.y - head.y, look.x - head.x);
    const side = { x: -Math.sin(this.heading), y: Math.cos(this.heading) };
    for (const eye of [-1, 1]) {
      const eyeX = head.x + side.x * eye * size * 0.0095 + Math.cos(this.heading) * size * 0.004;
      const eyeY = head.y + side.y * eye * size * 0.0095 + Math.sin(this.heading) * size * 0.004;
      fillCircle(ctx, eyeX, eyeY, size * 0.0085, '#ffffff');
      fillCircle(ctx, eyeX + Math.cos(lookAngle) * size * 0.003, eyeY + Math.sin(lookAngle) * size * 0.003, size * 0.0048, '#22264a');
    }
    if (this.target) {
      const goal = toScreen(this.target);
      ctx.strokeStyle = '#ffe680';
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 6);
      ctx.lineWidth = size * 0.006;
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, size * 0.022, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Tap the cloud for rain
    if (raining) {
      ctx.strokeStyle = '#3f8fe0';
      ctx.lineWidth = size * 0.005;
      for (const flake of FLAKES) {
        const fall = wrap(flake.y + time * 0.8 * flake.speed, 1);
        const dropY = cloud.y + (groundY - cloud.y) * fall;
        // Spreads out from the cloud over the whole meadow
        const dropX = cloud.x + (flake.x - 0.5) * width * (0.35 + 0.75 * fall);
        ctx.beginPath();
        ctx.moveTo(dropX, dropY);
        ctx.lineTo(dropX + (flake.x - 0.5) * size * 0.015, dropY + size * 0.024);
        ctx.stroke();
      }
    }
    if (this.rain === 0) drawGlow(ctx, cloud.x, cloud.y, cloud.radius * 1.05, time, 0.6);
    const cloudColor = blend([['#ffffff', 1 - gloom + 0.001], ['#9aa8bf', gloom]]);
    const swell = 1 + gloom * 0.25;
    for (const [x, y, radius] of [[-0.85, 0.15, 0.45], [-0.4, -0.2, 0.55], [0.15, -0.35, 0.65], [0.7, -0.05, 0.5], [1.05, 0.25, 0.33], [-0.2, 0.2, 0.5], [0.4, 0.22, 0.48]]) fillCircle(ctx, cloud.x + x * cloud.radius * swell, cloud.y + y * cloud.radius * swell, radius * cloud.radius * swell, cloudColor);
    drawFace(ctx, cloud.x + cloud.radius * 0.08, cloud.y, cloud.radius * 0.6, head.x, head.y, time);
  }

  touchables(): Touchable[] {
    const { cloud, leaves, width, height, groundY } = this.layout();
    return [
      { x: cloud.x, y: cloud.y, reach: cloud.radius * 1.3 },
      ...leaves.filter(({ leaf }) => leaf.eaten === 0).map(({ x, y, radius }) => ({ x, y, reach: radius })),
      { x: width / 2, y: groundY + Math.hypot(width, height), reach: Math.hypot(width, height) },
    ];
  }

  down() {}

  up(x: number, y: number) {
    const { cloud, leaves, width, groundY, soilHeight } = this.layout();
    const leaf = leaves.find((candidate) => candidate.leaf.eaten === 0 && Math.hypot(candidate.x - x, candidate.y - y) < candidate.radius);
    if (Math.hypot(cloud.x - x, cloud.y - y) < cloud.radius * 1.3) {
      if (this.rain === 0) this.rain = 6;
      playPop(700, 400, 0.3);
    } else if (leaf) {
      this.target = { x: leaf.leaf.x, depth: 0.015 };
      playPop(400, 600, 0.12);
    } else if (y > groundY) {
      this.target = { x: clamp(x / width, 0.03, 0.97), depth: clamp((y - groundY) / soilHeight, 0.03, 0.94) };
      playPop(300, 450, 0.12);
    }
  }

  cancel() {}
}

export const wormScene = new WormScene();
