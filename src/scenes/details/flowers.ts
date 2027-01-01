import { clamp, TAU } from '../../core/math';
import { playPop } from '../../core/sound';
import { app, view } from '../../core/state';
import type { Context, Scene, Touchable } from '../../core/types';
import { drawAnimal } from '../../drawing/animals';
import { drawGlow, drawHill, drawSun, fillCircle } from '../../drawing/basics';
import { drawFlower } from '../../drawing/plants';

// The bee flies to the flower that is tapped. It drinks there, and pollen sticks to it. At the next flower some of it
// falls off: only then can that flower make seeds, and new flowers grow in the meadow
interface GardenFlower { x: number; height: number; color: string; progress: number; hasPollen: boolean; joy: number }
interface YoungFlower { x: number; height: number; color: string; progress: number }

const BLOOM = 0.56;
const MAX_YOUNG = 16;

class FlowersScene implements Scene {
  parent = 'life';
  parentIcon = '🌱';
  flowers: GardenFlower[] = [
    { x: 0.16, height: 0.46, color: '#ff6f91', progress: BLOOM, hasPollen: false, joy: 0 },
    { x: 0.39, height: 0.36, color: '#ffb52e', progress: BLOOM, hasPollen: false, joy: 0 },
    { x: 0.62, height: 0.5, color: '#b57bff', progress: BLOOM, hasPollen: false, joy: 0 },
    { x: 0.85, height: 0.4, color: '#5aa9f2', progress: BLOOM, hasPollen: false, joy: 0 },
  ];
  young: YoungFlower[] = [];
  // Parts of the screen. from: index of the flower the pollen on its fur comes from
  bee: { x: number; y: number; goal: number | null; sitting: number; from: number | null; facing: number; dance: number } = { x: 0.5, y: 0.25, goal: null, sitting: 0, from: null, facing: 1, dance: 0 };

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const groundY = height * 0.8;
    const heads = this.flowers.map((flower) => ({
      flower, x: flower.x * width + Math.sin(app.clock * 1.6 + flower.x * 9) * 0.03 * flower.height * size, y: groundY - flower.height * size, radius: Math.max(flower.height * size * 0.27, 34),
    }));
    return { width, height, size, groundY, heads, bee: { x: this.bee.x * width, y: this.bee.y * height, radius: Math.max(size * 0.07, 32) } };
  }

  update(deltaSeconds: number) {
    const { heads, width, height, size } = this.layout();
    const { bee } = this;
    bee.dance = Math.max(0, bee.dance - deltaSeconds);
    for (const flower of this.flowers) {
      flower.joy = Math.max(0, flower.joy - deltaSeconds);
      // With pollen from another flower it withers, drops its seeds and grows again. Without, it just keeps waiting
      if (flower.hasPollen || flower.progress < BLOOM - 0.001 || flower.progress > BLOOM + 0.001) {
        const before = flower.progress;
        flower.progress += deltaSeconds / (flower.progress < BLOOM ? 18 : 22);
        if (before < 0.84 && flower.progress >= 0.84) {
          // The seeds: new flowers all over the meadow, colored like their parent
          flower.hasPollen = false;
          for (let seed = 0; seed < 3; seed++) this.young.push({ x: clamp(flower.x + (Math.random() - 0.5) * 0.5, 0.04, 0.96), height: 0.1 + Math.random() * 0.08, color: flower.color, progress: 0 });
          if (this.young.length > MAX_YOUNG) this.young.splice(0, this.young.length - MAX_YOUNG);
        }
        if (flower.progress >= 1) flower.progress = 0;
        if (before < BLOOM && flower.progress >= BLOOM && !flower.hasPollen) flower.progress = BLOOM;
      }
    }
    for (const flower of this.young) flower.progress = Math.min(BLOOM, flower.progress + deltaSeconds / 16);

    // Sits, flies to its goal, or hovers around
    if (bee.sitting > 0) {
      bee.sitting = Math.max(0, bee.sitting - deltaSeconds);
      return;
    }
    const goal = bee.goal === null ? null : heads[bee.goal];
    const goalX = goal ? goal.x : width * (0.5 + 0.28 * Math.sin(app.clock * 0.35));
    const goalY = goal ? goal.y - size * 0.045 : height * (0.24 + 0.05 * Math.sin(app.clock * 0.9));
    const dx = goalX - bee.x * width;
    const dy = goalY - bee.y * height;
    const distance = Math.hypot(dx, dy);
    const step = Math.min(distance, size * (goal ? 0.42 : 0.14) * deltaSeconds);
    if (distance > 1) {
      bee.x += ((dx / distance) * step) / width;
      bee.y += ((dy / distance) * step + Math.sin(app.clock * 7) * size * 0.0012) / height;
      if (Math.abs(dx) > size * 0.01) bee.facing = Math.sign(dx);
    }
    if (goal && bee.goal !== null && distance < size * 0.015) {
      const { flower } = goal;
      bee.sitting = 1.8;
      if (bee.from !== null && bee.from !== bee.goal && flower.progress === BLOOM) {
        flower.hasPollen = true;
        flower.joy = 2.2;
        playPop(520, 780, 0.2);
        playPop(780, 1180, 0.4);
      } else {
        playPop(420, 560, 0.15);
      }
      bee.from = bee.goal;
      bee.goal = null;
    }
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, groundY, heads, bee: beeSpot } = this.layout();
    const { bee } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#58b7f6');
    sky.addColorStop(1, '#e4f7ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    drawSun(ctx, width * 0.82, height * 0.16, size * 0.07, time, true);
    drawHill(ctx, { x: 0, y: 0, width, height }, 0.74, 0.1, '#a8dc8b');
    // The children of the big flowers, further back in the meadow
    for (const flower of this.young) drawFlower(ctx, flower.x * width, groundY - size * 0.02, flower.height * size, flower.progress, flower.color, time + flower.x * 20);
    const soil = ctx.createLinearGradient(0, groundY, 0, height);
    soil.addColorStop(0, '#a8764a');
    soil.addColorStop(1, '#7a5233');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY, width, height - groundY);
    ctx.fillStyle = '#6cbd48';
    ctx.fillRect(0, groundY - size * 0.02, width, size * 0.035);

    for (const { flower, x, y, radius } of heads) {
      const waiting = flower.progress === BLOOM && !flower.hasPollen;
      if (waiting) drawGlow(ctx, x, y, radius * 0.95, time + x, 0.35);
      drawFlower(ctx, flower.x * width, groundY, flower.height * size, flower.progress, flower.color, time + flower.x * 5);
      if (waiting || flower.joy > 0) {
        // Pollen on the middle of the flower
        for (let grain = 0; grain < 7; grain++) {
          const direction = (grain / 7) * TAU;
          fillCircle(ctx, x + Math.cos(direction) * radius * 0.2, y + Math.sin(direction) * radius * 0.2, size * 0.006, '#fff0a0');
        }
      }
      if (flower.joy > 0) {
        for (let grain = 0; grain < 14; grain++) {
          const direction = (grain / 14) * TAU;
          const away = radius * (0.3 + (2.2 - flower.joy) * 0.75);
          ctx.globalAlpha = clamp(flower.joy);
          fillCircle(ctx, x + Math.cos(direction) * away, y + Math.sin(direction) * away, size * 0.009, '#ffd84a');
        }
        ctx.globalAlpha = 1;
      }
    }

    const loop = bee.dance > 0 ? { x: Math.sin(bee.dance * 9) * size * 0.05, y: Math.cos(bee.dance * 9) * size * 0.05 } : { x: 0, y: 0 };
    drawAnimal(ctx, bee.sitting > 0 ? 'beeSitting' : 'bee', beeSpot.x + loop.x, beeSpot.y + loop.y, size * 0.15, bee.facing, time);
    // Pollen in its fur, in the color of the flower it comes from
    if (bee.from !== null) {
      const { color } = this.flowers[bee.from];
      for (const [grainX, grainY] of [[-0.18, 0.13], [-0.05, 0.17], [0.07, 0.15], [-0.12, 0.2], [0.02, 0.21]]) {
        fillCircle(ctx, beeSpot.x + loop.x + grainX * size * 0.15 * bee.facing, beeSpot.y + loop.y + grainY * size * 0.15, size * 0.0085, '#ffe680');
        fillCircle(ctx, beeSpot.x + loop.x + grainX * size * 0.15 * bee.facing, beeSpot.y + loop.y + grainY * size * 0.15, size * 0.005, color);
      }
    }
  }

  touchables(): Touchable[] {
    const { heads, bee } = this.layout();
    return [{ x: bee.x, y: bee.y, reach: bee.radius }, ...heads.filter(({ flower }) => flower.progress === BLOOM).map(({ x, y, radius }) => ({ x, y, reach: radius }))];
  }

  down() {}

  up(x: number, y: number) {
    const { heads, bee } = this.layout();
    // A sitting bee must not hide its flower from the next tap elsewhere, so flowers come first
    const index = heads.findIndex((head) => head.flower.progress === BLOOM && Math.hypot(head.x - x, head.y - y) < head.radius * 1.15);
    if (index >= 0) {
      this.bee.goal = index;
      this.bee.sitting = 0;
      playPop(600, 800, 0.12);
    } else if (Math.hypot(bee.x - x, bee.y - y) < bee.radius) {
      this.bee.dance = 1.4;
      playPop(900, 1300, 0.2);
    }
  }

  cancel() {}
}

export const flowersScene = new FlowersScene();
