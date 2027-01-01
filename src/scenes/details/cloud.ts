import { blend } from '../../core/color';
import { clamp, TAU, wrap } from '../../core/math';
import { playPop } from '../../core/sound';
import { app, view } from '../../core/state';
import type { Context, Point, Scene, Touchable } from '../../core/types';
import { drawGlow, fillCircle } from '../../drawing/basics';
import { drawHouse } from '../../drawing/house';
import { drawFlower } from '../../drawing/plants';
import { FLAKES } from '../../drawing/scatter';
import { drawDrop, drawSnowflake } from '../../drawing/water';
import { weatherScene } from '../weather';

// Inside the cloud. It is made of tiny drops that bump into each other and join. Once a drop is too heavy to float,
// it falls as rain. In the cold, water freezes onto little crystals instead, and they grow into snowflakes.
// Warm and cold are shared with the weather view
interface CloudDrop {
  id: number;
  // Parts of the screen, speed in screen parts per second
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  // How many of the smallest drops are in it
  amount: number;
  age: number;
  turn: number;
  bounce: number;
  // On its way to join this one
  joins: number | null;
  falling: boolean;
}
interface Splash { x: number; age: number; snow: boolean }

const TOO_HEAVY = 8;
const WANTED_DROPS = 20;
// Where the cloud ends and where the land below begins, in parts of the screen height
const CLOUD_BOTTOM = 0.72;
const LAND = 0.93;
const FLOWER_PLACES = [0.1, 0.27, 0.45, 0.62, 0.93];

class CloudScene implements Scene {
  parent = 'weather';
  parentIcon = '🌧️';
  nextId = 1;
  drops: CloudDrop[] = Array.from({ length: WANTED_DROPS }, () => this.createDrop(0.1 + Math.random() * (CLOUD_BOTTOM - 0.18)));
  splashes: Splash[] = [];
  gust: (Point & { age: number }) | null = null;
  coldness = 0;
  // 0..1: what rain and snow have done to the land below
  watered = 0;
  snowed = 0;

  toggleTemperature() {
    weatherScene.toggleTemperature();
  }

  enter() {
    this.coldness = weatherScene.cold ? 1 : 0;
  }

  createDrop(y: number): CloudDrop {
    return { id: this.nextId++, x: 0.06 + Math.random() * 0.88, y, speedX: 0, speedY: 0, amount: 1, age: 0, turn: Math.random() * TAU, bounce: 0, joins: null, falling: false };
  }

  radiusOf(drop: CloudDrop): number {
    // Flakes are airy, so they are larger than drops with as much water
    const full = Math.min(view.width, view.height) * 0.024 * drop.amount ** 0.5 * (1 + 0.75 * this.coldness);
    // The land is far below, so whatever falls gets smaller on its way
    return drop.falling ? full * (1 - 0.68 * clamp((drop.y - 0.55) / (LAND - 0.55))) : full;
  }

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const spots = this.drops.map((drop) => ({ drop, x: drop.x * width, y: drop.y * height, radius: this.radiusOf(drop) }));
    return { width, height, size, spots, landY: height * LAND };
  }

  join(drop: CloudDrop, guest: CloudDrop) {
    drop.amount += guest.amount;
    drop.bounce = 0.5;
    guest.amount = 0;
    playPop(900 - Math.min(drop.amount, 10) * 55, 620 - Math.min(drop.amount, 10) * 35, 0.1);
    if (drop.amount >= TOO_HEAVY && !drop.falling) {
      drop.falling = true;
      drop.joins = null;
      drop.speedY = 0;
      playPop(700, 300, 0.45);
    }
  }

  update(deltaSeconds: number) {
    const { width, height, size } = this.layout();
    const { clock } = app;
    this.coldness += ((weatherScene.cold ? 1 : 0) - this.coldness) * Math.min(1, deltaSeconds * 1.5);
    const cold = this.coldness > 0.5;
    if (this.gust) {
      this.gust.age += deltaSeconds;
      if (this.gust.age > 0.8) this.gust = null;
    }

    for (const drop of this.drops) {
      if (drop.amount === 0) continue;
      drop.age += deltaSeconds;
      drop.bounce = Math.max(0, drop.bounce - deltaSeconds);
      drop.turn += deltaSeconds * (drop.falling ? 0.9 : 0.25) * (drop.id % 2 === 0 ? 1 : -1);
      if (drop.falling) {
        // Rain gets faster and faster, snow sails down
        if (cold) {
          drop.speedY += (0.16 - drop.speedY) * Math.min(1, deltaSeconds * 2);
          drop.x += Math.sin(clock * 1.7 + drop.id) * 0.05 * deltaSeconds;
        } else {
          drop.speedY += deltaSeconds * 1.1;
        }
        drop.y += drop.speedY * deltaSeconds;
        if (drop.y >= LAND) {
          this.splashes.push({ x: drop.x, age: 0, snow: cold });
          if (cold) this.snowed = Math.min(1, this.snowed + 0.14);
          else this.watered = Math.min(1, this.watered + 0.14);
          playPop(cold ? 1100 : 500, cold ? 1000 : 250, 0.12);
          drop.amount = 0;
        }
        continue;
      }
      const host = drop.joins === null ? undefined : this.drops.find((candidate) => candidate.id === drop.joins && candidate.amount > 0);
      if (host) {
        const dx = (host.x - drop.x) * width;
        const dy = (host.y - drop.y) * height;
        const distance = Math.hypot(dx, dy) || 1;
        const step = Math.min(distance, size * (0.25 + drop.age * 0.05) * 2.6 * deltaSeconds);
        drop.x += ((dx / distance) * step) / width;
        drop.y += ((dy / distance) * step) / height;
        if (distance < this.radiusOf(host) + this.radiusOf(drop) * 0.4) this.join(host, drop);
        continue;
      }
      drop.joins = null;
      // Floats: small drops are so light that the air carries them
      drop.speedX += (Math.sin(clock * 0.5 + drop.id * 1.9) * 0.02 - drop.speedX) * Math.min(1, deltaSeconds * 1.2);
      drop.speedY += (Math.cos(clock * 0.6 + drop.id * 2.7) * 0.015 - drop.speedY) * Math.min(1, deltaSeconds * 1.2);
      drop.x = clamp(drop.x + drop.speedX * deltaSeconds, 0.04, 0.96);
      drop.y = clamp(drop.y + drop.speedY * deltaSeconds, 0.12, Math.max(CLOUD_BOTTOM - 0.06, drop.y - deltaSeconds * 0.12));
    }

    // Whoever touches, joins
    for (const drop of this.drops) {
      if (drop.amount === 0 || drop.falling || drop.age < 1) continue;
      for (const other of this.drops) {
        if (other.id <= drop.id || other.amount === 0 || other.falling || other.age < 1) continue;
        const touching = Math.hypot((other.x - drop.x) * width, (other.y - drop.y) * height) < (this.radiusOf(drop) + this.radiusOf(other)) * 0.85;
        if (!touching) continue;
        if (drop.amount >= other.amount) this.join(drop, other);
        else this.join(other, drop);
        if (drop.amount === 0 || drop.falling) break;
      }
    }
    this.drops = this.drops.filter((drop) => drop.amount > 0);

    // New ones rise from below: water that evaporated somewhere down there
    if (this.drops.length < WANTED_DROPS && Math.random() < deltaSeconds * 2.2) this.drops.push(this.createDrop(CLOUD_BOTTOM + 0.08));

    for (const splash of this.splashes) splash.age += deltaSeconds;
    this.splashes = this.splashes.filter((splash) => splash.age < 1);
    // Snow melts in the warmth and waters the land, snow covers it in the cold
    if (!cold && this.snowed > 0) {
      this.snowed = Math.max(0, this.snowed - deltaSeconds * 0.12);
      this.watered = Math.min(1, this.watered + deltaSeconds * 0.06);
    }
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, spots, landY } = this.layout();
    const { coldness } = this;

    // Sky and land far below
    const sky = ctx.createLinearGradient(0, height * 0.6, 0, landY);
    sky.addColorStop(0, blend([['#9fc4e0', 1 - coldness + 0.001], ['#aebfd3', coldness]]));
    sky.addColorStop(1, blend([['#e2f4ff', 1 - coldness + 0.001], ['#edf2f8', coldness]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const ground = blend([['#b9b566', 1 - this.watered + 0.001], ['#6fc24b', this.watered]]);
    ctx.fillStyle = blend([['#a9cf8d', 1 - this.snowed + 0.001], ['#f2f6fc', this.snowed]]);
    ctx.beginPath();
    ctx.ellipse(width * 0.72, landY + size * 0.01, width * 0.5, size * 0.075, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = ground;
    ctx.fillRect(0, landY, width, height - landY);
    drawHouse(ctx, width * 0.79, landY + size * 0.005, size * 0.065, this.snowed, false);
    FLOWER_PLACES.forEach((place, index) => {
      // Small in the dry, in full bloom after enough rain. Under the snow they wait
      const growth = clamp(this.watered * 1.6 - index * 0.14) * (1 - 0.75 * this.snowed);
      drawFlower(ctx, width * place, landY + size * 0.004, size * 0.085, 0.14 + 0.41 * growth, ['#ff6f91', '#ffb52e', '#b57bff', '#ff8a5c', '#5aa9f2'][index], time + index);
    });
    if (this.snowed > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = Math.min(1, this.snowed * 3);
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let step = 0; step <= 30; step++) ctx.lineTo((step / 30) * width, landY - size * (0.004 + 0.02 * this.snowed) + Math.sin(step * 1.3) * size * 0.003);
      ctx.lineTo(width, height);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // The inside of the cloud: soft mist in layers that drift slowly past each other
    const mist = ctx.createLinearGradient(0, 0, 0, height * CLOUD_BOTTOM);
    mist.addColorStop(0, blend([['#f3f8fd', 1 - coldness + 0.001], ['#dfe8f5', coldness]]));
    mist.addColorStop(1, blend([['#c3d3e4', 1 - coldness + 0.001], ['#aabbd6', coldness]]));
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, width, height * (CLOUD_BOTTOM - 0.03));
    const edge = blend([['#c3d3e4', 1 - coldness + 0.001], ['#aabbd6', coldness]]);
    for (let puff = 0; puff < 12; puff++) {
      const puffX = wrap(puff / 12 + time * 0.004, 1) * (width + size * 0.4) - size * 0.2;
      fillCircle(ctx, puffX, height * (CLOUD_BOTTOM - 0.035) + Math.sin(puff * 2.4 + time * 0.4) * size * 0.012, size * (0.085 + 0.03 * Math.sin(puff * 1.7)), edge);
    }
    for (const flake of FLAKES.slice(0, 16)) {
      const puffX = wrap(flake.x + time * 0.006 * flake.speed, 1) * (width + size * 0.5) - size * 0.25;
      const puffY = height * (0.05 + flake.y * (CLOUD_BOTTOM - 0.2));
      const puffRadius = size * (0.13 + 0.12 * flake.size);
      const softness = ctx.createRadialGradient(puffX, puffY, 0, puffX, puffY, puffRadius);
      softness.addColorStop(0, '#ffffff90');
      softness.addColorStop(1, '#ffffff00');
      fillCircle(ctx, puffX, puffY, puffRadius, softness);
    }

    if (this.gust) {
      ctx.save();
      ctx.globalAlpha = 1 - this.gust.age / 0.8;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      for (let breeze = 0; breeze < 8; breeze++) {
        const direction = (breeze / 8) * TAU;
        const from = size * (0.03 + this.gust.age * 0.2);
        ctx.beginPath();
        ctx.arc(this.gust.x, this.gust.y, from, direction, direction + 0.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const { drop, x, y, radius } of spots) {
      ctx.save();
      ctx.globalAlpha = clamp(drop.age * 1.5);
      const squash = 1 + Math.sin(drop.bounce * 24) * drop.bounce * 0.3;
      // The fullest ones are the most worth a tap
      if (!drop.falling && drop.amount > 2) drawGlow(ctx, x, y, radius * 1.15, time + drop.id, 0.35);
      if (coldness < 1) {
        ctx.globalAlpha = clamp(drop.age * 1.5) * (1 - coldness);
        drawDrop(ctx, x, y, radius * squash, blend([['#7cc4f7', 1], ['#2f8fe6', drop.amount / 3]]));
      }
      if (coldness > 0) {
        ctx.globalAlpha = clamp(drop.age * 1.5) * coldness;
        drawSnowflake(ctx, x, y, radius * 1.25 * squash, drop.id * 97 + 5, clamp((drop.amount - 1) / (TOO_HEAVY - 2)), drop.turn);
      }
      ctx.restore();
    }

    for (const splash of this.splashes) {
      ctx.globalAlpha = 1 - splash.age;
      for (const direction of [-1, -0.5, 0, 0.5, 1]) {
        fillCircle(ctx, splash.x * width + direction * splash.age * size * 0.07, landY - Math.sin(Math.min(1, splash.age * 1.6) * Math.PI) * size * (0.05 - Math.abs(direction) * 0.02), size * 0.007, splash.snow ? '#ffffff' : '#3fa4f0');
      }
      ctx.globalAlpha = 1;
    }
  }

  touchables(): Touchable[] {
    return this.layout().spots.filter(({ drop }) => !drop.falling).map(({ x, y, radius }) => ({ x, y, reach: Math.max(radius * 1.4, 30) }));
  }

  down() {}

  up(x: number, y: number) {
    const { spots, width, height, size } = this.layout();
    const tapped = spots
      .map((spot) => ({ ...spot, distance: Math.hypot(spot.x - x, spot.y - y) }))
      .filter(({ drop, distance, radius }) => !drop.falling && distance < Math.max(radius * 1.4, 30))
      .sort((first, second) => first.distance - second.distance)[0];
    if (tapped) {
      // Calls its three closest free neighbours
      tapped.drop.joins = null;
      tapped.drop.bounce = 0.3;
      spots
        .filter(({ drop }) => drop.id !== tapped.drop.id && !drop.falling && drop.joins === null && drop.amount <= tapped.drop.amount)
        .sort((first, second) => Math.hypot(first.x - tapped.x, first.y - tapped.y) - Math.hypot(second.x - tapped.x, second.y - tapped.y))
        .slice(0, 3)
        .forEach(({ drop }) => { drop.joins = tapped.drop.id; });
      playPop(520, 760, 0.12);
      return;
    }
    if (y > height * CLOUD_BOTTOM) return;
    // A puff of wind blows everybody around it away, and into each other
    this.gust = { x, y, age: 0 };
    for (const { drop, x: dropX, y: dropY } of spots) {
      const distance = Math.hypot(dropX - x, dropY - y);
      if (drop.falling || distance > size * 0.38) continue;
      const push = (1 - distance / (size * 0.38)) * size * 0.9;
      drop.speedX += (((dropX - x) / (distance || 1)) * push) / width;
      drop.speedY += (((dropY - y) / (distance || 1)) * push) / height;
    }
    playPop(260, 180, 0.3);
  }

  cancel() {}
}

export const cloudScene = new CloudScene();
