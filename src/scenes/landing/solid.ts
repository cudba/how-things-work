import { EARTH_INDEX, PLANETS } from '../../content/planets';
import { clamp, TAU, wrap } from '../../core/math';
import { goTo } from '../../core/navigation';
import { playPop, playRocketRoar } from '../../core/sound';
import { app, view } from '../../core/state';
import { type Context, type Point, rows, type Scene, type Touchable } from '../../core/types';
import { drawAstronaut, drawRover } from '../../drawing/astronaut';
import { drawEmoji, drawGlow, drawStars, drawSun, fillCircle } from '../../drawing/basics';
import { drawGlobe } from '../../drawing/globe';
import { drawRocket } from '../../drawing/rocket';
import { FLAKES, STARS } from '../../drawing/scatter';

// Standing on the moon or a planet with solid ground. Tap the ground: the astronaut hops there, as high as the
// gravity allows. Tap the sky: something happens that is special for this world.
// Places are parts of the screen. Further up on the ground means further away
interface Crater { x: number; y: number; radius: number; age: number }
interface Footprint { x: number; y: number; turn: number }
interface Rock { fromX: number; fromY: number; toX: number; toY: number; radius: number; flown: number; spin: number }
interface Dust { x: number; y: number; speedX: number; speedY: number; floor: number; size: number }

const HORIZON = 0.47;
const FRONT = 0.95;

export interface SolidWorld {
  // Compared to the earth
  gravity: number;
  sky: [top: string, bottom: string];
  // Without air the sky is black and full of stars, even during the day
  stars: boolean;
  mountains: string;
  ground: [far: string, near: string];
  specks: [string, string];
  crater: { rim: string; wall: string; floor: string; rays: string };
  print: string;
  dust: string;
  inTheSky: 'earth' | 'bigSun' | 'smallSun' | null;
  // rock: falls down and leaves a crater. whirl: a dust devil that wipes away footprints. volcano: erupts
  surprise: 'rock' | 'whirl' | 'volcano';
  craters: number;
  rover: boolean;
}
interface Whirl { x: number; y: number; direction: number; age: number }
interface Lava { x: number; y: number; speedX: number; speedY: number; size: number }

const ALL_CRATERS = [[0.42, 0.56, 0.05], [0.78, 0.53, 0.035], [0.9, 0.72, 0.1], [0.3, 0.86, 0.085], [0.62, 0.66, 0.06], [0.55, 0.51, 0.02], [0.06, 0.78, 0.05], [0.7, 0.92, 0.05]];
const VOLCANOES = [{ x: 0.3, height: 0.13 }, { x: 0.58, height: 0.17 }, { x: 0.87, height: 0.12 }];
const WHIRL_SECONDS = 6;
const ROCKET = { x: 0.15, y: 0.62 };
const MAX_CRATERS = 26;
const MAX_FOOTPRINTS = 160;
// On earth, in screen sizes per second squared
const EARTH_GRAVITY = 2.55;
const HOP_SPEED = 0.235;
const BIG_JUMP = 0.5;
const ARRIVING_SECONDS = 2.2;
const LEAVING_SECONDS = 1.5;

export class SolidLandingScene implements Scene {
  parent = 'flight';
  parentIcon = '🚀';
  gravity: number;
  craters: Crater[];
  whirls: Whirl[] = [];
  lava: Lava[] = [];
  // Seconds each volcano keeps erupting
  eruptions = VOLCANOES.map(() => 0);
  rover = { x: 0.72, y: 0.62, toX: 0.72, toY: 0.62, facing: -1 };
  tracks: Point[] = [];
  // arriving: the rocket comes down. boarding: the astronaut is on the way to it. leaving: it takes off
  stage: 'arriving' | 'exploring' | 'boarding' | 'leaving' = 'arriving';
  stageTime = 0;
  footprints: Footprint[] = [];
  rocks: Rock[] = [];
  dust: Dust[] = [];
  // up: height above the ground in screen sizes
  astronaut = { x: 0.32, y: 0.72, facing: 1, up: 0, rising: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, hopTime: 0, hopLength: 0 };
  goal: Point | null = null;
  shake = 0;
  // Like the phase of the moon, but for the earth seen from here. 0.5 = all of it is bright
  earthPhase = 0.36;
  earthTurn = 0;

  constructor(readonly world: SolidWorld) {
    this.gravity = world.gravity * EARTH_GRAVITY;
    this.craters = ALL_CRATERS.slice(0, world.craters).map(([x, y, radius]) => ({ x, y, radius, age: 1000 }));
  }

  enter() {
    this.stage = 'arriving';
    this.stageTime = 0;
    this.goal = null;
    Object.assign(this.astronaut, { x: ROCKET.x + 0.13, y: ROCKET.y + 0.07, up: 0 });
    playRocketRoar();
  }

  // Height of the rocket above its place, in screen sizes
  rocketHeight(): number {
    if (this.stage === 'arriving') return 0.95 * (1 - Math.min(1, this.stageTime / ARRIVING_SECONDS)) ** 2;
    return this.stage === 'leaving' ? 0.5 * this.stageTime ** 2 : 0;
  }

  // Size of things at this place on the ground
  scaleAt(y: number): number {
    return 0.36 + 0.74 * clamp((y - HORIZON) / (FRONT - HORIZON));
  }

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const { astronaut } = this;
    const astronautHeight = size * 0.19 * this.scaleAt(astronaut.y);
    return {
      width, height, size, astronautHeight, horizonY: height * HORIZON,
      earth: { x: width * 0.7, y: height * 0.2, radius: size * 0.095 },
      rocket: { x: ROCKET.x * width, y: ROCKET.y * height - size * 0.2 * this.scaleAt(ROCKET.y), radius: Math.max(size * 0.15 * this.scaleAt(ROCKET.y), 34) },
      person: { x: astronaut.x * width, y: astronaut.y * height - astronaut.up * size, radius: astronautHeight * 0.5 },
    };
  }

  // speed: how hard it pushes off. Distance and height follow from the low gravity
  hop(toX: number, toY: number, speed: number) {
    const { astronaut } = this;
    Object.assign(astronaut, { rising: speed, up: 0.0001, fromX: astronaut.x, fromY: astronaut.y, toX, toY, hopTime: 0, hopLength: (2 * speed) / this.gravity });
    if (Math.abs(toX - astronaut.x) > 0.005) astronaut.facing = Math.sign(toX - astronaut.x);
    // Where gravity is strong it is more of a walk; a sound for every step would be too much
    if (this.gravity < 1.5 || speed > 0.3) playPop(260, 480, 0.25);
  }

  leavePrints() {
    const { astronaut } = this;
    const { width, height, size } = this.layout();
    const scale = this.scaleAt(astronaut.y);
    const turn = Math.atan2((astronaut.toY - astronaut.fromY) * height * 2, (astronaut.toX - astronaut.fromX) * width);
    for (const side of [-1, 1]) this.footprints.push({ x: astronaut.x + (side * size * 0.016 * scale) / width, y: astronaut.y + (side * size * 0.003) / height, turn });
    if (this.footprints.length > MAX_FOOTPRINTS) this.footprints.splice(0, 2);
    for (let grain = 0; grain < 8; grain++) this.dust.push({ x: astronaut.x, y: astronaut.y, floor: astronaut.y, speedX: (Math.random() - 0.5) * 0.12, speedY: -0.02 - Math.random() * 0.05, size: 0.004 * scale });
  }

  blowDust(grains: number) {
    for (let grain = 0; grain < grains; grain++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.dust.push({ x: ROCKET.x, y: ROCKET.y, floor: ROCKET.y + Math.random() * 0.02, speedX: side * (0.08 + Math.random() * 0.2), speedY: -0.03 - Math.random() * 0.1, size: 0.004 + Math.random() * 0.006 });
    }
  }

  hit(rock: Rock) {
    const { width, height, size } = this.layout();
    this.craters.push({ x: rock.toX, y: rock.toY, radius: rock.radius, age: 0 });
    // The oldest ones get covered by dust
    if (this.craters.length > MAX_CRATERS) this.craters.shift();
    const reach = rock.radius * size * this.scaleAt(rock.toY) * 1.15;
    this.footprints = this.footprints.filter((print) => Math.hypot((print.x - rock.toX) * width, (print.y - rock.toY) * height * 2.6) > reach);
    for (let grain = 0; grain < 46; grain++) {
      this.dust.push({
        x: rock.toX, y: rock.toY, floor: rock.toY + (Math.random() - 0.4) * 0.05, size: (0.004 + Math.random() * 0.008) * this.scaleAt(rock.toY),
        speedX: (Math.random() - 0.5) * 0.55 * (size / width), speedY: -(0.12 + Math.random() * 0.34),
      });
    }
    this.shake = 0.45;
    playPop(140, 42, 0.5);
    // Everybody would jump
    if (this.astronaut.up === 0 && this.stage === 'exploring') this.hop(this.astronaut.x, this.astronaut.y, 0.14);
  }

  update(deltaSeconds: number) {
    const { astronaut } = this;
    const { width, height, size } = this.layout();
    this.shake = Math.max(0, this.shake - deltaSeconds);
    this.stageTime += deltaSeconds;
    if (this.stage === 'arriving' && this.stageTime >= ARRIVING_SECONDS) {
      this.stage = 'exploring';
      this.shake = 0.25;
      this.blowDust(26);
      playPop(160, 70, 0.3);
    } else if (this.stage === 'boarding' && astronaut.up === 0 && !this.goal) {
      this.stage = 'leaving';
      this.stageTime = 0;
      this.blowDust(40);
      playRocketRoar();
    } else if (this.stage === 'leaving' && this.stageTime >= LEAVING_SECONDS) {
      goTo(this.parent, 'out');
      return;
    }
    this.earthPhase = wrap(this.earthPhase + deltaSeconds / 120, 1);
    if (this.earthTurn > 0) {
      const step = Math.min(this.earthTurn, deltaSeconds * 0.16);
      this.earthTurn -= step;
      this.earthPhase = wrap(this.earthPhase + step, 1);
    }

    if (astronaut.up > 0) {
      // Nobody wants to wait long for the start
      astronaut.hopTime += deltaSeconds * (this.stage === 'boarding' ? 2.2 : 1);
      const part = clamp(astronaut.hopTime / astronaut.hopLength);
      astronaut.x = astronaut.fromX + (astronaut.toX - astronaut.fromX) * part;
      astronaut.y = astronaut.fromY + (astronaut.toY - astronaut.fromY) * part;
      astronaut.up = Math.max(0, astronaut.rising * astronaut.hopTime - (this.gravity / 2) * astronaut.hopTime ** 2);
      if (part === 1) {
        astronaut.up = 0;
        this.leavePrints();
        if (this.gravity < 1.5) playPop(200, 120, 0.1);
      }
    } else if (this.goal) {
      const dx = (this.goal.x - astronaut.x) * width;
      // Ground is seen at a low angle: a little up on the screen is a long way
      const dy = (this.goal.y - astronaut.y) * height * 1.8;
      const distance = Math.hypot(dx, dy);
      // The longer one is in the air, the further one gets with a hop
      const longest = size * ((0.53 * HOP_SPEED) / this.gravity) * this.scaleAt(astronaut.y);
      if (distance < size * 0.02) {
        this.goal = null;
      } else {
        const part = Math.min(1, longest / distance);
        // Rather several equal hops than a tiny one at the end
        const hops = Math.ceil(1 / part);
        this.hop(astronaut.x + (this.goal.x - astronaut.x) / hops, astronaut.y + (this.goal.y - astronaut.y) / hops, HOP_SPEED * Math.max(0.55, Math.min(1, distance / hops / longest)));
        if (hops === 1) this.goal = null;
      }
    }

    for (const whirl of this.whirls) {
      whirl.age += deltaSeconds;
      whirl.x += whirl.direction * deltaSeconds * 0.13;
      // Here there is a little air, and with it wind: it smooths the dust again
      const reach = 0.07 * this.scaleAt(whirl.y);
      this.footprints = this.footprints.filter((print) => Math.abs(print.x - whirl.x) * width > reach * size * 1.3 || Math.abs(print.y - whirl.y) > 0.06);
    }
    this.whirls = this.whirls.filter((whirl) => whirl.age < WHIRL_SECONDS);

    this.eruptions.forEach((seconds, index) => {
      if (seconds === 0) return;
      this.eruptions[index] = Math.max(0, seconds - deltaSeconds);
      const volcano = VOLCANOES[index];
      for (let blob = 0; blob < 3; blob++) {
        this.lava.push({ x: volcano.x, y: HORIZON - (volcano.height * size) / height, speedX: (Math.random() - 0.5) * 0.16 * (size / width), speedY: -0.2 - Math.random() * 0.25, size: 0.004 + Math.random() * 0.007 });
      }
    });
    for (const blob of this.lava) {
      blob.speedY += 0.55 * deltaSeconds;
      blob.x += blob.speedX * deltaSeconds;
      blob.y += blob.speedY * deltaSeconds;
    }
    this.lava = this.lava.filter((blob) => blob.y < HORIZON + 0.015);

    const { rover } = this;
    const roverX = (rover.toX - rover.x) * width;
    const roverY = (rover.toY - rover.y) * height * 1.8;
    const roverDistance = Math.hypot(roverX, roverY);
    if (roverDistance > size * 0.01) {
      const step = Math.min(1, (size * 0.13 * deltaSeconds) / roverDistance);
      rover.x += (rover.toX - rover.x) * step;
      rover.y += (rover.toY - rover.y) * step;
      if (Math.abs(roverX) > size * 0.02) rover.facing = Math.sign(roverX);
      const last = this.tracks[this.tracks.length - 1];
      if (!last || Math.hypot((last.x - rover.x) * width, (last.y - rover.y) * height) > size * 0.012) this.tracks.push({ x: rover.x, y: rover.y });
      if (this.tracks.length > 260) this.tracks.shift();
    }

    for (const rock of this.rocks) {
      rock.flown += deltaSeconds / 0.95;
      if (rock.flown >= 1) this.hit(rock);
    }
    this.rocks = this.rocks.filter((rock) => rock.flown < 1);
    for (const crater of this.craters) crater.age += deltaSeconds;
    for (const grain of this.dust) {
      // No air to hold the dust up: every grain flies its own clean curve
      grain.speedY += this.gravity * deltaSeconds;
      grain.x += grain.speedX * deltaSeconds;
      grain.y += grain.speedY * deltaSeconds;
    }
    this.dust = this.dust.filter((grain) => grain.y < grain.floor || grain.speedY < 0);
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, size, horizonY, earth, astronautHeight, person } = this.layout();
    const { world } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, world.sky[0]);
    sky.addColorStop(1, world.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    if (this.shake > 0) ctx.translate(Math.sin(time * 70) * this.shake * size * 0.012, Math.cos(time * 83) * this.shake * size * 0.009);
    if (world.stars) drawStars(ctx, { x: 0, y: 0, width, height: horizonY }, time);
    if (world.inTheSky === 'earth') {
      drawGlow(ctx, earth.x, earth.y, earth.radius, time, 0.6);
      drawGlobe(ctx, PLANETS[EARTH_INDEX], earth.x, earth.y, earth.radius, time * 0.12, {
        angle: this.earthPhase < 0.5 ? 0 : Math.PI, depth: -Math.cos(this.earthPhase * TAU), color: '#05070fe6',
      });
    } else if (world.inTheSky === 'bigSun') {
      drawSun(ctx, earth.x, earth.y, earth.radius * 1.55, time, true);
    } else if (world.inTheSky === 'smallSun') {
      drawSun(ctx, earth.x, earth.y, earth.radius * 0.42, time, false);
    } else {
      // Clouds so thick that the sun never shows
      for (const flake of FLAKES.slice(0, 18)) {
        const cloudX = wrap(flake.x + time * 0.012 * flake.speed, 1) * (width + size * 0.6) - size * 0.3;
        const cloudY = horizonY * flake.y * 0.85;
        const cloudRadius = size * (0.14 + 0.13 * flake.size);
        const softness = ctx.createRadialGradient(cloudX, cloudY, 0, cloudX, cloudY, cloudRadius);
        softness.addColorStop(0, '#fff0b866');
        softness.addColorStop(1, '#fff0b800');
        fillCircle(ctx, cloudX, cloudY, cloudRadius, softness);
      }
    }

    if (world.surprise === 'volcano') {
      VOLCANOES.forEach((volcano, index) => {
        const x = volcano.x * width;
        const top = horizonY - volcano.height * size;
        const active = this.eruptions[index] > 0;
        if (active) {
          const fire = ctx.createRadialGradient(x, top, 0, x, top, size * 0.2);
          fire.addColorStop(0, '#ffb52ecc');
          fire.addColorStop(1, '#ff6a1a00');
          fillCircle(ctx, x, top, size * 0.2, fire);
        } else {
          drawGlow(ctx, x, top, size * 0.03, time + index, 0.35);
        }
        for (let puff = 0; puff < 5; puff++) {
          const rise = wrap(time * 0.13 + puff / 5 + index * 0.3, 1);
          ctx.globalAlpha = (1 - rise) * (active ? 0.6 : 0.3);
          fillCircle(ctx, x + rise * size * 0.06, top - rise * size * 0.14, size * (0.012 + 0.03 * rise), '#6e4a34');
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = world.mountains;
        ctx.beginPath();
        ctx.moveTo(x - volcano.height * size * 1.25, horizonY + 4);
        ctx.quadraticCurveTo(x - size * 0.04, horizonY - volcano.height * size * 0.4, x - size * 0.022, top);
        ctx.lineTo(x + size * 0.022, top);
        ctx.quadraticCurveTo(x + size * 0.04, horizonY - volcano.height * size * 0.4, x + volcano.height * size * 1.25, horizonY + 4);
        ctx.fill();
        // Lava runs down the side, brighter while it erupts
        ctx.strokeStyle = active ? '#ffcf3f' : '#e2561f';
        ctx.lineWidth = size * (active ? 0.012 : 0.006);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, top + size * 0.004);
        ctx.quadraticCurveTo(x + size * 0.006, top + volcano.height * size * 0.45, x + size * 0.03, horizonY);
        ctx.stroke();
      });
      for (const blob of this.lava) fillCircle(ctx, blob.x * width, blob.y * height, blob.size * size, blob.speedY < 0 ? '#ffd84a' : '#ff7a26');
    }

    // Mountains at the horizon, then the ground
    ctx.fillStyle = world.mountains;
    ctx.beginPath();
    ctx.moveTo(-20, horizonY + size * 0.03);
    for (let step = 0; step <= 24; step++) ctx.lineTo((step / 24) * width, horizonY - size * (0.022 + 0.026 * Math.sin(step * 1.9) + 0.015 * Math.sin(step * 0.7 + 2)));
    ctx.lineTo(width + 20, horizonY + size * 0.03);
    ctx.fill();
    const ground = ctx.createLinearGradient(0, horizonY, 0, height);
    ground.addColorStop(0, world.ground[0]);
    ground.addColorStop(1, world.ground[1]);
    ctx.fillStyle = ground;
    ctx.fillRect(-20, horizonY, width + 40, height - horizonY + 20);
    for (const star of STARS) {
      const y = HORIZON + 0.02 + star.y ** 1.5 * (1 - HORIZON);
      const scale = this.scaleAt(y);
      ctx.fillStyle = star.phase > 3.1 ? world.specks[0] : world.specks[1];
      ctx.beginPath();
      ctx.ellipse(star.x * width, y * height, size * 0.006 * star.size * scale, size * 0.0028 * star.size * scale, 0, 0, TAU);
      ctx.fill();
    }

    for (const crater of [...this.craters].sort((first, second) => first.y - second.y)) {
      const x = crater.x * width;
      const y = crater.y * height;
      const radius = crater.radius * size * this.scaleAt(crater.y) * Math.min(1, 0.3 + crater.age * 5);
      const fresh = clamp(1 - crater.age / 45);
      if (fresh > 0) {
        // Bright dust from below the surface lies around new craters in rays
        ctx.fillStyle = world.crater.rays;
        ctx.globalAlpha = fresh * 0.7;
        for (let ray = 0; ray < 11; ray++) {
          const direction = (ray / 11) * TAU + crater.x * 9;
          const length = radius * (1.7 + 0.7 * Math.sin(ray * 2.7 + crater.y * 20));
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(direction - 0.13) * radius, y + Math.sin(direction - 0.13) * radius * 0.38);
          ctx.lineTo(x + Math.cos(direction) * length, y + Math.sin(direction) * length * 0.38);
          ctx.lineTo(x + Math.cos(direction + 0.13) * radius, y + Math.sin(direction + 0.13) * radius * 0.38);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      for (const [shiftX, shiftY, part, color] of rows([[0, -0.03, 1.12, world.crater.rim], [0, 0, 1, world.crater.wall], [0.06, 0.06, 0.84, world.crater.floor]])) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x + shiftX * radius, y + shiftY * radius, radius * part, radius * part * 0.38, 0, 0, TAU);
        ctx.fill();
      }
    }

    ctx.fillStyle = world.print;
    for (const track of this.tracks) {
      const scale = size * this.scaleAt(track.y);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(track.x * width, track.y * height + side * scale * 0.011, scale * 0.008, scale * 0.0035, 0, 0, TAU);
        ctx.fill();
      }
    }
    for (const print of this.footprints) {
      const scale = size * this.scaleAt(print.y);
      ctx.save();
      ctx.translate(print.x * width, print.y * height);
      ctx.scale(1, 0.5);
      ctx.rotate(print.turn);
      for (const [partX, length] of [[0.006, 0.011], [-0.009, 0.006]]) {
        ctx.beginPath();
        ctx.ellipse(partX * scale, 0, length * scale, 0.0065 * scale, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.goal) {
      ctx.strokeStyle = '#ffe680';
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 6);
      ctx.lineWidth = size * 0.006;
      ctx.beginPath();
      ctx.ellipse(this.goal.x * width, this.goal.y * height, size * 0.035 * this.scaleAt(this.goal.y), size * 0.014 * this.scaleAt(this.goal.y), 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const drawLanded = () => {
      const scale = this.scaleAt(ROCKET.y);
      const x = ROCKET.x * width;
      const y = ROCKET.y * height;
      ctx.fillStyle = '#05070f55';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.13 * scale, size * 0.025 * scale, 0, 0, TAU);
      ctx.fill();
      const above = this.rocketHeight();
      if (this.stage === 'exploring') drawGlow(ctx, x, y - size * 0.2 * scale, size * 0.15 * scale, time + 1, 0.6);
      drawRocket(ctx, x, y - size * (0.01 * scale + above), -Math.PI / 2, size * 0.42 * scale, this.stage === 'arriving' || this.stage === 'leaving' ? 1 : 0, time);
      if (this.stage === 'arriving') return;
      // The flag needs a bar at the top: without wind it would hang down
      const flagX = x + size * 0.2 * scale;
      ctx.strokeStyle = '#d5d9e6';
      ctx.lineWidth = size * 0.008 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(flagX, y + size * 0.01 * scale);
      ctx.lineTo(flagX, y - size * 0.17 * scale);
      ctx.lineTo(flagX + size * 0.1 * scale, y - size * 0.17 * scale);
      ctx.stroke();
      ctx.fillStyle = '#ff8a2b';
      ctx.fillRect(flagX, y - size * 0.17 * scale, size * 0.1 * scale, size * 0.065 * scale);
      drawEmoji(ctx, '⭐', flagX + size * 0.05 * scale, y - size * 0.1375 * scale, size * 0.045 * scale);
    };
    const drawPerson = () => {
      const { astronaut } = this;
      // Inside the rocket
      if (this.stage === 'arriving' || this.stage === 'leaving') return;
      // The shadow stays on the ground and shows how high it is
      const shadow = 1 / (1 + astronaut.up * 5);
      ctx.fillStyle = '#05070f';
      ctx.globalAlpha = 0.45 * shadow;
      ctx.beginPath();
      ctx.ellipse(person.x, astronaut.y * height, astronautHeight * 0.3 * shadow, astronautHeight * 0.07 * shadow, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (astronaut.up === 0) drawGlow(ctx, person.x, person.y - astronautHeight * 0.5, astronautHeight * 0.55, time, 0.35);
      drawAstronaut(ctx, person.x, person.y, astronautHeight, astronaut.facing, clamp(astronaut.up * 14), time);
    };
    const drawRoverHere = () => {
      const scale = this.scaleAt(this.rover.y) * size;
      const x = this.rover.x * width;
      const y = this.rover.y * height;
      const driving = Math.hypot(this.rover.toX - this.rover.x, this.rover.toY - this.rover.y) > 0.01;
      if (!driving) drawGlow(ctx, x, y - scale * 0.06, scale * 0.085, time + 2, 0.35);
      drawRover(ctx, x, y, scale * 0.19, this.rover.facing, driving ? time : 0);
    };
    // Whoever stands further away is drawn first
    const standing = [{ y: ROCKET.y, show: drawLanded }, { y: this.astronaut.y, show: drawPerson }, ...(world.rover ? [{ y: this.rover.y, show: drawRoverHere }] : [])];
    for (const { show } of standing.sort((first, second) => first.y - second.y)) show();

    for (const whirl of this.whirls) {
      // A column of turning dust, thin at the bottom and wide at the top
      const scale = size * this.scaleAt(whirl.y);
      const strength = clamp(whirl.age * 1.5) * clamp((WHIRL_SECONDS - whirl.age) * 1.2);
      ctx.strokeStyle = world.dust;
      ctx.lineCap = 'round';
      for (let ring = 0; ring < 17; ring++) {
        const high = ring / 16;
        const ringX = whirl.x * width + Math.sin(time * 2.4 + high * 4) * scale * 0.035 * high;
        const ringY = whirl.y * height - high * scale * 0.42;
        const start = time * 9 + ring * 1.3;
        ctx.globalAlpha = strength * (0.75 - 0.5 * high);
        ctx.lineWidth = scale * (0.014 + 0.012 * high);
        ctx.beginPath();
        ctx.ellipse(ringX, ringY, scale * (0.014 + 0.085 * high), scale * (0.006 + 0.022 * high), 0, start, start + 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    for (const grain of this.dust) fillCircle(ctx, grain.x * width, grain.y * height, grain.size * size, world.dust);
    for (const rock of this.rocks) {
      const x = (rock.fromX + (rock.toX - rock.fromX) * rock.flown) * width;
      const y = (rock.fromY + (rock.toY - rock.fromY) * rock.flown ** 1.4) * height;
      // Comes closer, so it gets bigger
      const radius = size * rock.radius * 0.42 * this.scaleAt(rock.toY) * (0.25 + 0.75 * rock.flown);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.spin * rock.flown * 5);
      ctx.fillStyle = '#8c7f74';
      ctx.beginPath();
      for (const [direction, reach] of [[0, 1], [0.9, 0.82], [1.8, 1.08], [2.9, 0.86], [3.9, 1.04], [5.1, 0.8]]) ctx.lineTo(Math.cos(direction) * reach * radius, Math.sin(direction) * reach * radius);
      ctx.fill();
      fillCircle(ctx, radius * 0.25, -radius * 0.1, radius * 0.25, '#6c6058');
      fillCircle(ctx, -radius * 0.3, radius * 0.3, radius * 0.16, '#6c6058');
      ctx.restore();
    }
    ctx.restore();
  }

  touchables(): Touchable[] {
    const { earth, person, rocket, astronautHeight, width, height, size } = this.layout();
    return [
      { x: rocket.x, y: rocket.y, reach: rocket.radius },
      ...(this.world.inTheSky === 'earth' ? [{ x: earth.x, y: earth.y, reach: earth.radius * 1.2 }] : []),
      ...(this.world.rover ? [{ x: this.rover.x * width, y: this.rover.y * height - size * 0.05 * this.scaleAt(this.rover.y), reach: Math.max(size * 0.09 * this.scaleAt(this.rover.y), 28) }] : []),
      { x: person.x, y: person.y - astronautHeight * 0.5, reach: Math.max(person.radius, 30) },
      // Sky and ground both react
      { x: width / 2, y: height / 2, reach: Math.hypot(width, height) },
    ];
  }

  down() {}

  up(x: number, y: number) {
    if (this.stage !== 'exploring') return;
    const { earth, person, rocket, astronautHeight, width, height, size } = this.layout();
    const { astronaut } = this;
    const roverScale = size * this.scaleAt(this.rover.y);
    if (this.world.rover && Math.hypot(this.rover.x * width - x, this.rover.y * height - roverScale * 0.05 - y) < Math.max(roverScale * 0.09, 28)) {
      // Off to somewhere new, a good way from here
      this.rover.toX = wrap(this.rover.x - 0.1 + 0.25 + Math.random() * 0.4, 0.8) + 0.1;
      this.rover.toY = HORIZON + 0.1 + Math.random() * (FRONT - HORIZON - 0.14);
      playPop(220, 330, 0.5);
    } else if (this.world.inTheSky === 'earth' && Math.hypot(earth.x - x, earth.y - y) < earth.radius * 1.2) {
      // A quarter of a month later
      this.earthTurn += 0.25;
      playPop(500, 800, 0.3);
    } else if (Math.hypot(rocket.x - x, rocket.y - y) < rocket.radius) {
      // Back into the rocket, and off we go
      this.stage = 'boarding';
      this.goal = { x: ROCKET.x + 0.05, y: ROCKET.y + 0.03 };
      playPop(420, 840, 0.25);
    } else if (Math.hypot(person.x - x, person.y - astronautHeight * 0.5 - y) < Math.max(person.radius, 30)) {
      // As high as nobody could jump at home
      if (astronaut.up === 0) {
        this.goal = null;
        this.hop(astronaut.x, astronaut.y, BIG_JUMP);
      }
    } else if (y > height * (HORIZON + 0.025)) {
      this.goal = { x: clamp(x / width, 0.04, 0.96), y: clamp(y / height, HORIZON + 0.05, FRONT) };
      playPop(400, 520, 0.1);
    } else if (this.world.surprise === 'volcano') {
      const closest = VOLCANOES.reduce((best, volcano, index) => (Math.abs(volcano.x - x / width) < Math.abs(VOLCANOES[best].x - x / width) ? index : best), 0);
      this.eruptions[closest] = 3.5;
      this.shake = 0.5;
      playPop(120, 50, 0.9);
    } else if (this.world.surprise === 'whirl') {
      if (this.whirls.length >= 3) return;
      this.whirls.push({ x: x / width, y: HORIZON + 0.1 + Math.random() * (FRONT - HORIZON - 0.14), direction: x < width / 2 ? 1 : -1, age: 0 });
      playPop(180, 420, 1.2);
    } else if (this.rocks.length < 5) {
      // Comes down somewhere below, but never on the rocket or the astronaut
      let toX = 0;
      let toY = 0;
      for (let attempt = 0; attempt < 30; attempt++) {
        toX = clamp(x / width + (Math.random() - 0.5) * 0.3, 0.05, 0.95);
        toY = HORIZON + 0.06 + Math.random() * (FRONT - HORIZON - 0.08);
        const landsOn = [ROCKET, this.goal ?? astronaut, astronaut].some((spot) => Math.hypot((spot.x - toX) * width, (spot.y - toY) * height * 1.8) < size * 0.24);
        if (!landsOn) break;
      }
      this.rocks.push({ fromX: x / width, fromY: y / height, toX, toY, radius: 0.045 + Math.random() * 0.06, flown: 0, spin: Math.random() - 0.5 });
      playPop(900, 300, 0.8);
    }
  }

  cancel() {}
}
