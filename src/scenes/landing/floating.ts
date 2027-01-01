import { clamp, createRandom, TAU, wrap } from '../../core/math';
import { goTo } from '../../core/navigation';
import { playPop, playRocketRoar } from '../../core/sound';
import { app, view } from '../../core/state';
import { type Context, type Point, rows, type Scene, type Touchable } from '../../core/types';
import { drawBalloon } from '../../drawing/astronaut';
import { drawGlow, drawSun, fillCircle } from '../../drawing/basics';
import { drawRocket } from '../../drawing/rocket';

// The big outer planets are made of gas: there is no ground to stand on. The astronaut floats through the clouds
// under a balloon. Every tap is a place to fly to, and something special for this planet happens there.
// Places are parts of the screen
export interface FloatingWorld {
  sky: [top: string, middle: string, bottom: string];
  // Cloud layers from far to near
  clouds: string[];
  balloon: [string, string];
  // How fast the clouds race by
  wind: number;
  // lightning: storms. ice: rains down from the rings. diamonds: form deep inside. gust: the fastest winds of all
  surprise: 'lightning' | 'ice' | 'diamonds' | 'gust';
  rings: boolean;
  storm: boolean;
}
interface Bolt { x: number; y: number; age: number; seed: number }
interface Gem { x: number; y: number; speedX: number; speedY: number; turn: number; size: number; color: string }
interface Gust { y: number; age: number; direction: number }

const MAX_GEMS = 120;

export class FloatingLandingScene implements Scene {
  parent = 'flight';
  parentIcon = '🚀';
  // The rocket waits here on its flame, there is no ground to put it down. boarding: the balloon is on its way to it
  stage: 'exploring' | 'boarding' | 'leaving' = 'exploring';
  stageTime = 0;
  balloon = { x: 0.35, y: 0.6, speedX: 0, speedY: 0 };
  goal: Point = { x: 0.45, y: 0.58 };
  bolts: Bolt[] = [];
  gems: Gem[] = [];
  gusts: Gust[] = [];
  puffs: (Point & { age: number })[] = [];
  nextSeed = 1;
  cloudTravel = 0;

  constructor(readonly world: FloatingWorld) {}

  enter() {
    this.stage = 'exploring';
    this.balloon = { x: 0.24, y: 0.62, speedX: 0.15, speedY: 0 };
    this.goal = { x: 0.48, y: 0.58 };
    playRocketRoar();
  }

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const balloonSize = size * 0.36;
    return { width, height, size, balloonSize, spot: { x: this.balloon.x * width, y: this.balloon.y * height }, rocket: { x: width * 0.12, y: height * 0.5, radius: Math.max(size * 0.12, 40) } };
  }

  update(deltaSeconds: number) {
    const { balloon, goal, world } = this;
    const { width, height, size } = this.layout();
    this.stageTime += deltaSeconds;
    if (this.stage === 'boarding' && Math.abs(balloon.x - goal.x) < 0.04 && Math.abs(balloon.y - goal.y) < 0.05) {
      this.stage = 'leaving';
      this.stageTime = 0;
      playRocketRoar();
    } else if (this.stage === 'leaving' && this.stageTime > 1.4) {
      goTo(this.parent, 'out');
      return;
    }
    const gusty = this.gusts.reduce((sum, gust) => sum + gust.direction * clamp(1 - gust.age / 1.8), 0);
    this.cloudTravel += deltaSeconds * world.wind * (1 + Math.abs(gusty) * 2.5);
    // Like hanging on a soft spring, with a bit of swinging
    balloon.speedX += ((goal.x - balloon.x) * 1.5 - balloon.speedX * 1.7 + gusty * 0.55) * deltaSeconds;
    balloon.speedY += ((goal.y - balloon.y) * 1.5 - balloon.speedY * 1.7) * deltaSeconds;
    balloon.x = clamp(balloon.x + balloon.speedX * deltaSeconds, 0.08, 0.92);
    balloon.y = clamp(balloon.y + balloon.speedY * deltaSeconds, 0.42, 0.95);
    for (const list of [this.bolts, this.gusts, this.puffs]) for (const item of list) item.age += deltaSeconds;
    this.bolts = this.bolts.filter((bolt) => bolt.age < 0.9);
    this.gusts = this.gusts.filter((gust) => gust.age < 1.8);
    this.puffs = this.puffs.filter((puff) => puff.age < 1.2);
    for (const gem of this.gems) {
      gem.speedY += 0.35 * deltaSeconds;
      gem.x += gem.speedX * deltaSeconds;
      gem.y += gem.speedY * deltaSeconds;
      gem.turn += deltaSeconds * 2.5;
      // Bounces off the balloon
      const top = { x: balloon.x * width, y: balloon.y * height - size * 0.27 };
      const dx = gem.x * width - top.x;
      const dy = gem.y * height - top.y;
      if (gem.speedY > 0 && Math.hypot(dx, dy) < size * 0.1) {
        gem.speedY = -0.16;
        gem.speedX = (dx / size) * 2.2;
        playPop(1200 + Math.random() * 500, 1500, 0.08);
      }
    }
    this.gems = this.gems.filter((gem) => gem.y < 1.05);
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, balloonSize, spot, rocket } = this.layout();
    const { world, balloon } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    world.sky.forEach((color, index) => sky.addColorStop(index / 2, color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // The sun is far away from here
    drawSun(ctx, width * 0.24, height * 0.17, size * 0.014, time, false);

    if (world.rings) {
      // Seen from below the rings stretch across the whole sky
      for (const [reach, thickness, color] of rows([[0.78, 0.035, '#fff3d0b0'], [0.72, 0.018, '#e2c58cb0'], [0.67, 0.045, '#fff8e4b0'], [0.6, 0.014, '#d9ba7eb0']])) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size * thickness;
        ctx.beginPath();
        ctx.ellipse(width * 0.56, height * 0.62, width * reach, height * reach * 0.72, -0.16, Math.PI, TAU);
        ctx.stroke();
      }
    }

    if (world.storm) {
      // The red storm is larger than the whole earth and has been turning for hundreds of years
      const stormX = width * 0.74;
      const stormY = height * 0.31;
      for (let ring = 0; ring < 7; ring++) {
        const part = 1 - ring / 7;
        ctx.fillStyle = ring % 2 === 0 ? '#c8472f' : '#e57a55';
        ctx.beginPath();
        ctx.ellipse(stormX + Math.sin(time * 0.8 + ring) * size * 0.006, stormY, size * 0.2 * part, size * 0.095 * part, 0, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = '#ffd0b0a0';
      ctx.lineWidth = size * 0.005;
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 9; arm++) {
        const start = (arm / 9) * TAU - time * 0.9;
        const part = 0.3 + (arm % 3) * 0.27;
        ctx.beginPath();
        ctx.ellipse(stormX, stormY, size * 0.2 * part, size * 0.095 * part, 0, start, start + 0.9);
        ctx.stroke();
      }
    }

    // Cloud layers. Neighbouring ones race in opposite directions, as the stripes of these planets really do
    const lit = this.bolts.reduce((most, bolt) => Math.max(most, clamp(1 - bolt.age / 0.35)), 0);
    const drawLayer = (layer: number) => {
      const part = layer / (world.clouds.length - 1);
      const top = height * (0.5 + 0.38 * part);
      const spacing = size * (0.2 + 0.12 * part);
      const count = Math.ceil(width / spacing) + 3;
      const travel = this.cloudTravel * (layer % 2 === 0 ? 1 : -0.7) * (0.5 + part) * size;
      ctx.fillStyle = world.clouds[layer];
      ctx.beginPath();
      for (let puff = 0; puff < count; puff++) {
        const puffX = wrap(puff * spacing + travel, count * spacing) - spacing * 1.5;
        const puffRadius = spacing * (0.62 + 0.2 * Math.sin(puff * 2.3 + layer));
        const puffY = top + Math.sin(puff * 1.7 + time * 0.4 + layer) * size * 0.012;
        ctx.moveTo(puffX + puffRadius, puffY);
        ctx.arc(puffX, puffY, puffRadius, 0, TAU);
      }
      ctx.rect(0, top, width, height - top);
      ctx.fill();
    };
    const inFrontFrom = world.clouds.length - 1;
    for (let layer = 0; layer < inFrontFrom; layer++) drawLayer(layer);
    if (lit > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = lit * 0.35;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    for (const bolt of this.bolts) {
      const random = createRandom(bolt.seed * 131 + 7);
      const alpha = bolt.age < 0.12 || (bolt.age > 0.2 && bolt.age < 0.5) ? 1 - bolt.age : 0;
      for (const [boltWidth, color] of rows([[0.022, '#b9a4ff66'], [0.008, '#ffffff']])) {
        const shape = createRandom(bolt.seed * 131 + 7);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = size * boltWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let x = bolt.x * width;
        ctx.moveTo(x, bolt.y * height - size * 0.05);
        for (let step = 1; step <= 8; step++) {
          x += (shape() - 0.5) * size * 0.11;
          ctx.lineTo(x, bolt.y * height + (step / 8) * size * 0.5);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      fillCircle(ctx, bolt.x * width + (random() - 0.5) * 4, bolt.y * height - size * 0.05, size * 0.03, '#ffffff80');
      ctx.globalAlpha = 1;
    }

    const risen = this.stage === 'leaving' ? 0.6 * this.stageTime ** 2 * size : 0;
    const hover = Math.sin(time * 1.5) * size * 0.008;
    if (this.stage === 'exploring') drawGlow(ctx, rocket.x, rocket.y, rocket.radius, time + 1, 0.6);
    drawRocket(ctx, rocket.x, rocket.y + size * 0.13 + hover - risen, -Math.PI / 2, size * 0.27, this.stage === 'leaving' ? 1 : 0.4, time);
    // Once everybody is inside, the balloon stays behind no longer
    if (this.stage !== 'leaving') drawBalloon(ctx, spot.x, spot.y + Math.sin(time * 1.2) * size * 0.008, balloonSize, world.balloon, clamp(balloon.speedX * 0.9, -0.4, 0.4) + Math.sin(time * 1.1) * 0.025, time);

    for (const gem of this.gems) {
      const gemSize = gem.size * size;
      ctx.save();
      ctx.translate(gem.x * width, gem.y * height);
      ctx.rotate(Math.sin(gem.turn) * 0.5);
      ctx.fillStyle = gem.color;
      ctx.beginPath();
      if (world.surprise === 'diamonds') {
        for (const [cornerX, cornerY] of [[-1, -0.25], [-0.55, -0.8], [0.55, -0.8], [1, -0.25], [0, 1.1]]) ctx.lineTo(cornerX * gemSize, cornerY * gemSize);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = gemSize * 0.13;
        ctx.lineJoin = 'round';
        ctx.moveTo(-gemSize, -gemSize * 0.25);
        ctx.lineTo(gemSize, -gemSize * 0.25);
        ctx.stroke();
      } else {
        for (const [direction, reach] of [[0.2, 1], [1.2, 0.8], [2.3, 1.05], [3.5, 0.85], [4.6, 1]]) ctx.lineTo(Math.cos(direction) * reach * gemSize, Math.sin(direction) * reach * gemSize);
        ctx.closePath();
        ctx.fill();
      }
      // Glitters while it turns
      if (Math.sin(gem.turn * 2.1) > 0.75) fillCircle(ctx, -gemSize * 0.3, -gemSize * 0.3, gemSize * 0.35, '#ffffff');
      ctx.restore();
    }

    ctx.globalAlpha = 0.82;
    drawLayer(inFrontFrom);
    ctx.globalAlpha = 1;

    for (const gust of this.gusts) {
      const part = gust.age / 1.8;
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      for (let line = 0; line < 9; line++) {
        const lineY = gust.y * height + (line - 4) * size * 0.05;
        const length = size * (0.22 + 0.08 * Math.sin(line * 2));
        const along = wrap(part * 1.6 + line * 0.13, 1.3) - 0.15;
        const lineX = gust.direction > 0 ? along * width : (1 - along) * width;
        ctx.globalAlpha = Math.sin(part * Math.PI) * 0.8;
        ctx.lineWidth = size * 0.007;
        ctx.beginPath();
        ctx.moveTo(lineX - gust.direction * length, lineY);
        ctx.quadraticCurveTo(lineX - gust.direction * length * 0.5, lineY - size * 0.018, lineX, lineY);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const puff of this.puffs) {
      const part = puff.age / 1.2;
      ctx.globalAlpha = (1 - part) * 0.6;
      for (let blob = 0; blob < 7; blob++) {
        const direction = (blob / 7) * TAU;
        fillCircle(ctx, puff.x + Math.cos(direction) * part * size * 0.07, puff.y + Math.sin(direction) * part * size * 0.05, size * 0.02 * (1 - part * 0.5), '#ffffff');
      }
      ctx.globalAlpha = 1;
    }
  }

  touchables(): Touchable[] {
    const { rocket } = this.layout();
    return [{ x: rocket.x, y: rocket.y, reach: rocket.radius }, { x: view.width / 2, y: view.height / 2, reach: Math.hypot(view.width, view.height) }];
  }

  down() {}

  up(x: number, y: number) {
    if (this.stage !== 'exploring') return;
    const { width, height, balloonSize, rocket } = this.layout();
    if (Math.hypot(rocket.x - x, rocket.y - y) < rocket.radius) {
      this.stage = 'boarding';
      this.goal = { x: 0.24, y: 0.6 };
      playPop(420, 840, 0.25);
      return;
    }
    const { surprise } = this.world;
    // The finger shows where the middle of the balloon should go
    this.goal = { x: clamp(x / width, 0.26, 0.9), y: clamp((y + balloonSize * 0.5) / height, 0.44, 0.94) };
    this.puffs.push({ x, y, age: 0 });
    if (surprise === 'lightning') {
      // Strikes in the distance, well away from the balloon and from where it is going
      const safe = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92].filter((place) => Math.abs(place - this.balloon.x) > 0.19 && Math.abs(place - this.goal.x) > 0.19);
      this.bolts.push({ x: safe[Math.floor(Math.random() * safe.length)] ?? (this.balloon.x > 0.5 ? 0.08 : 0.92), y: 0.08 + Math.random() * 0.15, age: 0, seed: this.nextSeed++ });
      playPop(160, 45, 0.9);
    } else if (surprise === 'gust') {
      this.gusts.push({ y: clamp(y / height, 0.2, 0.8), age: 0, direction: x < this.balloon.x * width ? -1 : 1 });
      playPop(300, 700, 0.9);
    } else {
      for (let gem = 0; gem < 16; gem++) {
        this.gems.push({
          x: x / width + (Math.random() - 0.5) * 0.5, y: -0.05 - Math.random() * 0.35, speedX: 0, speedY: 0.05 + Math.random() * 0.1, turn: Math.random() * TAU,
          size: 0.011 + Math.random() * 0.012, color: surprise === 'diamonds' ? ['#bff3ff', '#d9e6ff', '#a6e4f5'][gem % 3] : ['#ffffff', '#e6f4ff', '#fdf3d8'][gem % 3],
        });
      }
      if (this.gems.length > MAX_GEMS) this.gems.splice(0, this.gems.length - MAX_GEMS);
      playPop(1000, 1500, 0.3);
    }
  }

  cancel() {}
}
