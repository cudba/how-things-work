import { blend } from '../../core/color';
import { clamp, createRandom, wrap } from '../../core/math';
import { playPop } from '../../core/sound';
import { app, view } from '../../core/state';
import type { Context, Point, Scene, Touchable } from '../../core/types';
import { drawGlow, fillCircle } from '../../drawing/basics';
import { drawMushroom } from '../../drawing/mushroom';
import { drawTree } from '../../drawing/plants';
import { FLAKES, STARS, TREE } from '../../drawing/scatter';

// Inside the soil below the mushrooms. Mushrooms are only the small visible part: below them a net of fine threads
// grows through the soil, eats old leaves and shares food with the trees.
// Places are parts of the screen: x of the width, depth of the soil
interface Mushroom { x: number; age: number; threads: Thread[]; bounce: number; leaving: number }
interface Thread { fromX: number; fromY: number; toX: number; toY: number; start: number; width: number }
interface OldLeaf { x: number; depth: number; eaten: number; eating: boolean; color: string; turn: number }
interface Spore { x: number; y: number; speedX: number; speedY: number; age: number; plants: boolean }

const TREE_X = 0.13;
const MAX_MUSHROOMS = 7;
// Seconds after which a spore has become a grown mushroom
const THREADS_DONE = 5;
const GROWN = 9;

// The net of one mushroom. 1 unit = how far it reaches. start: when this piece grows, as part of the growing time
function growThreads(seed: number): Thread[] {
  const random = createRandom(seed);
  const threads: Thread[] = [];
  const grow = (x: number, y: number, angle: number, depth: number) => {
    const length = 0.13 + random() * 0.08;
    const toX = x + Math.cos(angle) * length * 1.25;
    // Never grows out of the ground
    const toY = Math.max(0.02, y + Math.sin(angle) * length);
    threads.push({ fromX: x, fromY: y, toX, toY, start: depth / 7, width: 1.15 - depth * 0.13 });
    if (depth === 6) return;
    grow(toX, toY, angle + (random() - 0.5) * 0.9, depth + 1);
    if (random() < 0.5) grow(toX, toY, angle + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.5), depth + 1);
  };
  for (let main = 0; main < 5; main++) grow(0, 0.02, (0.1 + main * 0.2) * Math.PI + (random() - 0.5) * 0.2, 0);
  return threads;
}

class MushroomScene implements Scene {
  parent = 'life';
  parentIcon = '🌱';
  mushrooms: Mushroom[] = [0.4, 0.7].map((x, index) => ({ x, age: GROWN, threads: growThreads(11 + index), bounce: 0, leaving: 0 }));
  leaves: OldLeaf[] = [
    { x: 0.3, depth: 0.1, eaten: 0, eating: false, color: '#e2862b', turn: 0.3 },
    { x: 0.55, depth: 0.16, eaten: 0, eating: false, color: '#c9562b', turn: -0.5 },
    { x: 0.84, depth: 0.09, eaten: 0, eating: false, color: '#d9a92f', turn: 0.9 },
  ];
  spores: Spore[] = [];
  nextSeed = 100;
  // Seconds for which food still runs through the net
  feeding = 0;
  // How well the tree has been fed, 0..1
  treeGrowth = 0;
  // Where the net was touched
  pulse: (Point & { age: number }) | null = null;

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const groundY = height * 0.44;
    const mushroomHeight = size * 0.24;
    const leaves = this.leaves.map((leaf) => ({ leaf, x: leaf.x * width, y: groundY + (height - groundY) * leaf.depth, radius: Math.max(size * 0.05, 26) }));
    const caps = this.mushrooms.map((mushroom) => ({ mushroom, x: mushroom.x * width, y: groundY - mushroomHeight * 0.45, radius: Math.max(mushroomHeight * 0.5, 30) }));
    return { width, height, size, groundY, mushroomHeight, leaves, caps, reach: Math.min(size * 0.62, width * 0.4) };
  }

  plant(x: number): boolean {
    const spacing = Math.max(0.1, 46 / view.width);
    if (x < TREE_X + 0.12 || x > 0.96 || this.mushrooms.some((mushroom) => Math.abs(mushroom.x - x) < spacing)) return false;
    this.mushrooms.push({ x, age: 0, threads: growThreads(this.nextSeed++), bounce: 0, leaving: 0 });
    // Too many: the oldest makes room
    const staying = this.mushrooms.filter((mushroom) => mushroom.leaving === 0);
    if (staying.length > MAX_MUSHROOMS) staying[0].leaving = 0.001;
    return true;
  }

  update(deltaSeconds: number) {
    const { groundY, mushroomHeight, size } = this.layout();
    for (const mushroom of this.mushrooms) {
      mushroom.age += deltaSeconds;
      mushroom.bounce = Math.max(0, mushroom.bounce - deltaSeconds);
      if (mushroom.leaving > 0) mushroom.leaving += deltaSeconds / 4;
    }
    this.mushrooms = this.mushrooms.filter((mushroom) => mushroom.leaving < 1);

    for (const leaf of this.leaves) {
      if (leaf.eating) leaf.eaten = Math.min(1, leaf.eaten + deltaSeconds / 5);
      if (leaf.eating && leaf.eaten === 1) {
        leaf.eating = false;
        this.feeding = 9;
      } else if (!leaf.eating && leaf.eaten > 0) {
        // After a while the next leaf has fallen
        leaf.eaten = Math.max(0, leaf.eaten - deltaSeconds / 14);
      }
    }
    if (this.feeding > 0) {
      this.feeding = Math.max(0, this.feeding - deltaSeconds);
      this.treeGrowth = Math.min(1, this.treeGrowth + deltaSeconds / 40);
    }
    if (this.pulse) {
      this.pulse.age += deltaSeconds;
      if (this.pulse.age > 2.2) this.pulse = null;
    }

    // Spores sail away on the wind; those that land well become a new net
    for (const spore of this.spores) {
      spore.age += deltaSeconds;
      spore.speedY += deltaSeconds * size * 0.035;
      spore.speedX *= 1 - deltaSeconds * 0.25;
      spore.x += (spore.speedX + Math.sin(spore.age * 3 + spore.speedX) * size * 0.02) * deltaSeconds;
      spore.y += spore.speedY * deltaSeconds;
      if (spore.y >= groundY && spore.plants) this.plant(spore.x / view.width);
    }
    this.spores = this.spores.filter((spore) => spore.y < groundY && spore.age < 14);
    // Ripe mushrooms lose a few all the time
    const ripe = this.mushrooms.filter((mushroom) => mushroom.age > GROWN);
    if (ripe.length > 0 && Math.random() < deltaSeconds * 1.2) {
      const mushroom = ripe[Math.floor(Math.random() * ripe.length)];
      this.spores.push({ x: mushroom.x * view.width, y: groundY - mushroomHeight * 0.55, speedX: size * (0.04 + Math.random() * 0.06), speedY: -size * 0.02, age: 0, plants: false });
    }
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, groundY, mushroomHeight, leaves, caps, reach } = this.layout();
    const soilHeight = height - groundY;
    const treeX = width * TREE_X;

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#8fd0f2');
    sky.addColorStop(1, '#e5f6ea');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY);
    // Forest in the distance
    for (let trunk = 0; trunk < 9; trunk++) {
      const trunkX = width * (0.28 + trunk * 0.085);
      fillCircle(ctx, trunkX, groundY - size * (0.16 + 0.03 * Math.sin(trunk * 2.1)), size * 0.11, '#b5dfae');
    }
    ctx.fillStyle = '#a7d69d';
    ctx.fillRect(0, groundY - size * 0.07, width, size * 0.08);

    const soil = ctx.createLinearGradient(0, groundY, 0, height);
    soil.addColorStop(0, '#6d4629');
    soil.addColorStop(1, '#3f2817');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY, width, soilHeight);
    for (const star of STARS.slice(0, 40)) fillCircle(ctx, star.x * width, groundY + size * 0.04 + star.y * soilHeight, size * 0.006 * star.size, '#8a5f3c70');

    // The tree and its roots
    const treeSize = size * (0.5 + 0.14 * this.treeGrowth);
    drawTree(ctx, treeX, groundY + size * 0.01, treeSize, 1.9, time);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, groundY, width, soilHeight);
    ctx.clip();
    ctx.translate(treeX, groundY - treeSize * 0.03);
    ctx.scale(treeSize * 1.05, -soilHeight * 0.62);
    ctx.strokeStyle = '#c99d6c';
    ctx.lineCap = 'round';
    for (const branch of TREE.branches) {
      ctx.lineWidth = branch.width * 0.85;
      ctx.beginPath();
      ctx.moveTo(branch.x, branch.y);
      ctx.lineTo(branch.endX, branch.endY);
      ctx.stroke();
    }
    ctx.restore();

    // The net. Light runs through it from where it was touched
    ctx.lineCap = 'round';
    for (const mushroom of this.mushrooms) {
      const grown = clamp((mushroom.age - 0.8) / THREADS_DONE);
      const baseX = mushroom.x * width;
      for (const thread of mushroom.threads) {
        const part = clamp((grown - thread.start) * 7);
        if (part <= 0) continue;
        const fromX = baseX + thread.fromX * reach;
        const fromY = groundY + thread.fromY * soilHeight * 0.95;
        const toX = fromX + (thread.toX - thread.fromX) * reach * part;
        const toY = fromY + (thread.toY - thread.fromY) * soilHeight * 0.95 * part;
        const touched = this.pulse ? clamp(1 - Math.abs(Math.hypot(toX - this.pulse.x, toY - this.pulse.y) - this.pulse.age * size * 0.6) / (size * 0.09)) : 0;
        ctx.globalAlpha = (1 - mushroom.leaving) * (0.62 + 0.38 * touched);
        ctx.strokeStyle = touched > 0.3 ? '#ffe680' : '#f3e9d6';
        ctx.lineWidth = Math.max(0.8, size * 0.0052 * thread.width) * (1 + touched);
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Neighbours hold on to each other, and the first one to the roots of the tree. Food travels along these paths
    const connected = this.mushrooms.filter((mushroom) => mushroom.age > THREADS_DONE && mushroom.leaving === 0).sort((first, second) => first.x - second.x);
    const stops = [TREE_X + 0.05, ...connected.map((mushroom) => mushroom.x)];
    const pathPoint = (link: number, part: number) => {
      const fromX = stops[link] * width;
      const toX = stops[link + 1] * width;
      const sag = Math.min(soilHeight * 0.42, (toX - fromX) * 0.45);
      return { x: fromX + (toX - fromX) * part, y: groundY + size * 0.03 + Math.sin(part * Math.PI) * sag + Math.sin(part * 21 + link) * size * 0.007 };
    };
    for (let link = 0; link < stops.length - 1; link++) {
      ctx.strokeStyle = this.feeding > 0 ? '#ffe9a8' : '#fff6e3';
      ctx.lineWidth = size * 0.008;
      ctx.beginPath();
      for (let step = 0; step <= 24; step++) {
        const point = pathPoint(link, step / 24);
        ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
      // Always a little on its way, much more after a meal. Runs to the tree, which is on the left
      const parcels = this.feeding > 0 ? 6 : 1;
      for (let parcel = 0; parcel < parcels; parcel++) {
        const point = pathPoint(link, 1 - wrap(time * 0.22 + parcel / parcels + link * 0.3, 1));
        fillCircle(ctx, point.x, point.y, size * 0.019, '#ffd84a40');
        fillCircle(ctx, point.x, point.y, size * 0.0095, '#ffd84a');
      }
    }
    // What arrives climbs up the trunk
    if (this.feeding > 0) {
      for (let parcel = 0; parcel < 5; parcel++) {
        const rise = wrap(time * 0.35 + parcel / 5, 1);
        ctx.globalAlpha = Math.sin(rise * Math.PI);
        fillCircle(ctx, treeX + Math.sin(rise * 8 + parcel) * size * 0.01, groundY + size * 0.05 - rise * treeSize * 0.45, size * 0.01, '#ffd84a');
      }
      ctx.globalAlpha = 1;
    }

    // Old leaves in the soil: food for the net
    for (const { leaf, x, y, radius } of leaves) {
      const falling = !leaf.eating && leaf.eaten > 0;
      // A new leaf sinks in slowly where the last one was
      const left = falling ? clamp(1 - leaf.eaten * 1.6) : 1 - leaf.eaten;
      if (left <= 0) continue;
      if (!leaf.eating && !falling) drawGlow(ctx, x, y, radius * 0.9, time + x, 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(leaf.turn);
      ctx.globalAlpha = Math.min(1, left * 2);
      ctx.scale(0.4 + 0.6 * left, 0.4 + 0.6 * left);
      ctx.fillStyle = blend([[leaf.color, left], ['#5b3a22', 1 - left]]);
      ctx.beginPath();
      ctx.moveTo(-size * 0.055, 0);
      ctx.quadraticCurveTo(0, -size * 0.045, size * 0.055, 0);
      ctx.quadraticCurveTo(0, size * 0.045, -size * 0.055, 0);
      ctx.fill();
      ctx.strokeStyle = '#7a4a22';
      ctx.lineWidth = size * 0.004;
      ctx.beginPath();
      ctx.moveTo(-size * 0.075, 0);
      ctx.lineTo(size * 0.045, 0);
      ctx.stroke();
      ctx.restore();
      if (leaf.eating) {
        // Threads wrap around it, and it turns into golden food
        ctx.strokeStyle = '#fff6e3';
        ctx.lineWidth = size * 0.004;
        for (let thread = 0; thread < 7; thread++) {
          const direction = thread * 0.9 + leaf.turn;
          const length = size * 0.075 * clamp(leaf.eaten * 4);
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(direction) * size * 0.08, y + Math.sin(direction) * size * 0.06);
          ctx.quadraticCurveTo(x + Math.cos(direction + 0.6) * size * 0.05, y + Math.sin(direction + 0.6) * size * 0.04, x + Math.cos(direction) * (size * 0.08 - length), y + Math.sin(direction) * (size * 0.06 - length * 0.7));
          ctx.stroke();
          fillCircle(ctx, x + Math.cos(direction * 2 + time) * size * 0.05 * leaf.eaten, y + Math.sin(direction * 2 + time) * size * 0.035 * leaf.eaten, size * 0.008 * Math.sin(leaf.eaten * Math.PI), '#ffd84a');
        }
      }
    }

    // Grass, then the mushrooms in front of it
    ctx.strokeStyle = '#6cbd48';
    ctx.fillStyle = '#6cbd48';
    ctx.fillRect(0, groundY - size * 0.012, width, size * 0.026);
    ctx.lineWidth = size * 0.007;
    for (const flake of FLAKES) {
      ctx.beginPath();
      ctx.moveTo(flake.x * width, groundY);
      ctx.lineTo(flake.x * width + Math.sin(time * 1.5 + flake.phase) * size * 0.006, groundY - size * (0.02 + 0.016 * flake.y));
      ctx.stroke();
    }
    for (const { mushroom, x } of caps) {
      const growth = clamp((mushroom.age - THREADS_DONE) / (GROWN - THREADS_DONE)) * (1 - mushroom.leaving);
      const squash = 1 + 0.12 * Math.sin(mushroom.bounce * 14) * mushroom.bounce;
      if (growth === 1) drawGlow(ctx, x, groundY - mushroomHeight * 0.45, mushroomHeight * 0.5, time + x, 0.35);
      drawMushroom(ctx, x, groundY, mushroomHeight * squash, growth, true, time);
      // A spore that has just landed
      if (mushroom.age < 2.5) fillCircle(ctx, x, groundY + size * 0.015, size * 0.011, '#ffe9a8');
    }
    for (const spore of this.spores) {
      ctx.globalAlpha = clamp(spore.age * 4) * (spore.plants ? 1 : 0.75);
      fillCircle(ctx, spore.x, spore.y, size * (spore.plants ? 0.009 : 0.0055), spore.plants ? '#ffc93c' : '#a8743f');
    }
    ctx.globalAlpha = 1;
  }

  touchables(): Touchable[] {
    const { leaves, caps, width, groundY, height } = this.layout();
    return [
      ...caps.filter(({ mushroom }) => mushroom.age > GROWN).map(({ x, y, radius }) => ({ x, y, reach: radius })),
      ...leaves.filter(({ leaf }) => leaf.eaten === 0).map(({ x, y, radius }) => ({ x, y, reach: radius })),
      // All of the soil
      { x: width / 2, y: groundY + Math.hypot(width, height), reach: Math.hypot(width, height) },
    ];
  }

  down() {}

  up(x: number, y: number) {
    const { leaves, caps, groundY, mushroomHeight, size, width } = this.layout();
    const cap = caps.find((candidate) => candidate.mushroom.age > GROWN && Math.hypot(candidate.x - x, candidate.y - y) < candidate.radius);
    const meal = leaves.find((candidate) => candidate.leaf.eaten === 0 && Math.hypot(candidate.x - x, candidate.y - y) < candidate.radius);
    if (cap) {
      // A cloud of spores; two of them will become something
      cap.mushroom.bounce = 1;
      for (let spore = 0; spore < 26; spore++) {
        this.spores.push({
          x: cap.x + (Math.random() - 0.5) * mushroomHeight * 0.6, y: groundY - mushroomHeight * 0.5, age: 0, plants: spore < 2,
          speedX: size * (Math.random() - 0.35) * (spore < 2 ? 0.42 : 0.3), speedY: -size * (0.05 + Math.random() * 0.09),
        });
      }
      playPop(300, 900, 0.25);
    } else if (meal) {
      meal.leaf.eating = true;
      playPop(420, 620, 0.25);
    } else if (this.plant(x / width)) {
      playPop(500, 800, 0.15);
    } else {
      this.pulse = { x, y: Math.max(y, groundY), age: 0 };
      playPop(620, 880, 0.3);
    }
  }

  cancel() {}
}

export const mushroomScene = new MushroomScene();
