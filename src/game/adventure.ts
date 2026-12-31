import { MOON } from '../content/planets';
import { blend } from '../core/color';
import { clamp, TAU, wrap } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop } from '../core/sound';
import { app, view } from '../core/state';
import { type Context, type Point, rows, type Scene, type Spot, type Touchable } from '../core/types';
import { type AnimalKind, drawAnimal } from '../drawing/animals';
import { drawEmoji, drawFace, drawGlow, drawLabel, drawStars, drawSun, fillCircle } from '../drawing/basics';
import { drawChild } from '../drawing/child';
import { drawGlobe } from '../drawing/globe';
import { drawHouse } from '../drawing/house';
import { drawFlower, drawTree } from '../drawing/plants';
import { drawRocket } from '../drawing/rocket';
import { FLAKES } from '../drawing/scatter';
import { DISCOVERIES } from './discoveries';
import { loadProgress, saveProgress } from './progress';

// The game: a child walks through a meadow by tapping. Things to discover open the views of the free exploration,
// and what was learned there helps in the meadow: the flower is thirsty, and clouds bring rain.
// Lengths are in meadow units: the child is about 95 tall, the meadow WORLD_WIDTH long
const WORLD_WIDTH = 2050;
const WALK_SPEED = 250;
const PLACES = { house: 230, flower: 640, tree: 1010, cloud: 1400, rocket: 1800 };
const CHILD_HEIGHT = 95;
const SUMMER = 2;
// Between spring and summer: light clothes, but no sunglasses
const CLOTHES = [0, 0.5, 0.5, 0];

// Something in the meadow that answers to a tap. walkTo: where the child goes first, null = no need to go
interface MeadowThing extends Spot { name: string; walkTo: number | null }
interface MeadowAnimal { kind: AnimalKind; x: number; size: number; hop: number }

class AdventureScene implements Scene {
  parent = 'solar';
  parentIcon = '☀️';
  found = loadProgress();
  child = { x: 330, facing: 1, walking: false };
  // Where the child is going, and what happens there
  goal: { x: number; thing: string | null } | null = null;
  cameraX = 330;
  // 0 = day, 1 = night. Moves slowly towards what the sun and the house are told
  night = 0;
  nightComing = false;
  sleeping = 0;
  cloud = { x: PLACES.cloud, follows: false };
  // Seconds of rain left on the flower
  rain = 0;
  // 0 = thirsty, 1 = in full bloom
  bloom = this.found.has('flower') ? 1 : 0;
  // Discovery whose view is open right now. It counts when coming back
  visiting: string | null = null;
  // Sticker on its way into the album
  sticker: { name: string; progress: number; from: Point } | null = null;
  confetti = 0;
  ripple: (Point & { age: number }) | null = null;
  quietSeconds = 0;
  animals: MeadowAnimal[] = [
    { kind: 'rabbit', x: 470, size: 62, hop: 0 },
    { kind: 'squirrel', x: 1190, size: 62, hop: 0 },
    { kind: 'snail', x: 820, size: 36, hop: 0 },
    { kind: 'ladybird', x: 1610, size: 26, hop: 0 },
  ];

  enter() {
    this.goal = null;
    this.quietSeconds = 0;
    if (!this.visiting) return;
    const name = this.visiting;
    this.visiting = null;
    // Whoever has seen where rain comes from may take the cloud along
    if (name === 'cloud' && this.bloom === 0) this.cloud.follows = true;
    // After the moon it gets morning again
    if (name === 'moon') this.nightComing = false;
    this.discover(name);
  }

  layout() {
    const { width, height } = view;
    const portrait = height >= width;
    // One meadow unit in pixels. Upright screens see less of the meadow at once, but not smaller
    const unit = Math.min(height / 720, width / 400);
    const groundY = height * (portrait ? 0.77 : 0.8);
    const halfView = width / unit / 2;
    const left = clamp(this.cameraX, halfView, Math.max(halfView, WORLD_WIDTH - halfView)) - halfView;
    // depth 1 = moves with the ground, 0 = stands still like the sky
    const toScreen = (x: number, depth = 1) => (x - left * depth) * unit;
    const cornerButton = clamp(Math.min(width, height) * 0.11, 60, 92);
    const stickerRadius = Math.min(cornerButton * 0.36, (width - 2 * cornerButton - 60) / (DISCOVERIES.length * 2.3));
    const album = DISCOVERIES.map((discovery, index) => ({
      ...discovery, radius: stickerRadius, x: width / 2 + (index - (DISCOVERIES.length - 1) / 2) * stickerRadius * 2.3, y: 16 + cornerButton / 2,
    }));

    const skyLine = 16 + cornerButton + 14;
    const skyX = width * (portrait ? 0.76 : 0.72);
    const skyRadius = Math.min(width, height) * 0.075;
    const upY = skyLine + skyRadius * 1.5;
    const downY = groundY + skyRadius * 2;
    const sun: Spot = { x: skyX, y: upY + (downY - upY) * this.night ** 1.5, radius: skyRadius };
    const moon: Spot = { x: skyX - width * 0.06, y: downY + (upY - downY) * clamp(this.night * 1.4 - 0.4) ** 0.6, radius: skyRadius * 1.15 };
    const cloudSpot: Spot = { x: toScreen(this.cloud.x), y: groundY - 330 * unit + Math.sin(app.clock * 1.1) * 5 * unit, radius: 62 * unit };

    const things: MeadowThing[] = [
      { name: 'cloud', ...cloudSpot, walkTo: this.cloud.x },
      { name: 'flower', x: toScreen(PLACES.flower), y: groundY - 62 * unit, radius: 66 * unit, walkTo: PLACES.flower - 75 },
      { name: 'rocket', x: toScreen(PLACES.rocket), y: groundY - 150 * unit, radius: 100 * unit, walkTo: PLACES.rocket - 100 },
      { name: 'tree', x: toScreen(PLACES.tree), y: groundY - 215 * unit, radius: 158 * unit, walkTo: PLACES.tree - 60 },
      { name: 'house', x: toScreen(PLACES.house), y: groundY - 85 * unit, radius: 100 * unit, walkTo: PLACES.house - 45 },
    ];
    if (this.night < 0.5) things.unshift({ name: 'sun', ...sun, walkTo: null });
    else things.unshift({ name: 'moon', ...moon, walkTo: null });
    return { width, height, unit, groundY, left, toScreen, album, sun, moon, cloudSpot, things };
  }

  locate(sceneName: string): Spot {
    const { things } = this.layout();
    const discovery = DISCOVERIES.find((candidate) => candidate.view === sceneName);
    // From the rocket one can come back from anywhere in space
    const thing = things.find((candidate) => candidate.name === (discovery?.name ?? 'rocket')) ?? things[0];
    return { x: clamp(thing.x, 0, view.width), y: thing.y, radius: thing.radius };
  }

  discover(name: string) {
    if (this.found.has(name)) return;
    this.found.add(name);
    saveProgress(this.found);
    const thing = this.layout().things.find((candidate) => candidate.name === name);
    this.sticker = { name, progress: 0, from: thing ? { x: clamp(thing.x, 40, view.width - 40), y: thing.y } : { x: view.width / 2, y: view.height / 2 } };
    playPop(520, 780, 0.2);
    playPop(780, 1180, 0.45);
  }

  open(name: string) {
    const discovery = DISCOVERIES.find((candidate) => candidate.name === name);
    if (!discovery?.view) return;
    this.visiting = name;
    app.openedFrom = 'adventure';
    goTo(discovery.view, 'in');
  }

  // The child has arrived, or it was something in the sky
  use(name: string) {
    if (name === 'sun') {
      this.nightComing = true;
      playPop(600, 250, 0.6);
    } else if (name === 'house') {
      // At night the child goes to bed, by day somebody just lights the stove
      if (this.night > 0.5) this.sleeping = 3.5;
      playPop(300, 420, 0.2);
    } else if (name === 'flower') {
      if (this.bloom === 0 && this.cloud.follows) this.rain = 4;
      else playPop(500, 650, 0.15);
    } else {
      this.open(name);
    }
  }

  update(deltaSeconds: number) {
    const { child, cloud } = this;
    this.quietSeconds += deltaSeconds;
    this.night += clamp((this.nightComing ? 1 : 0) - this.night, -deltaSeconds * 0.45, deltaSeconds * 0.45);
    if (this.sleeping > 0) {
      this.sleeping = Math.max(0, this.sleeping - deltaSeconds);
      if (this.sleeping < 2) this.nightComing = false;
    }

    child.walking = false;
    if (this.goal && this.sleeping === 0 && this.rain === 0) {
      const distance = this.goal.x - child.x;
      const step = WALK_SPEED * deltaSeconds;
      if (Math.abs(distance) > step) {
        child.x += Math.sign(distance) * step;
        child.facing = Math.sign(distance);
        child.walking = true;
      } else {
        const { thing } = this.goal;
        child.x = this.goal.x;
        this.goal = null;
        if (thing) this.use(thing);
      }
    }
    this.cameraX += (child.x - this.cameraX) * Math.min(1, deltaSeconds * 2.5);

    // A cloud that was made friends with floats along; over the flower it stops
    const cloudGoal = this.rain > 0 ? PLACES.flower : cloud.follows ? child.x - 30 * child.facing : PLACES.cloud;
    cloud.x += (cloudGoal - cloud.x) * Math.min(1, deltaSeconds * 1.6);
    if (this.rain > 0) {
      this.rain = Math.max(0, this.rain - deltaSeconds);
      if (this.rain < 3) this.bloom = Math.min(1, this.bloom + deltaSeconds / 2.6);
      if (this.rain === 0) {
        this.bloom = 1;
        cloud.follows = false;
        this.discover('flower');
      }
    }

    for (const animal of this.animals) animal.hop = Math.max(0, animal.hop - deltaSeconds);
    this.confetti = Math.max(0, this.confetti - deltaSeconds);
    if (this.ripple) {
      this.ripple.age += deltaSeconds;
      if (this.ripple.age > 0.6) this.ripple = null;
    }
    if (this.sticker) {
      this.sticker.progress += deltaSeconds / 1.8;
      if (this.sticker.progress >= 1) {
        this.sticker = null;
        playPop(900, 1300, 0.15);
        if (this.found.size === DISCOVERIES.length) this.confetti = 6;
      }
    }
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) this.update(deltaSeconds);
    const { width, height, unit, groundY, toScreen, album, sun, moon, cloudSpot, things } = this.layout();
    const { night, child } = this;
    const dusk = clamp(1 - Math.abs(night - 0.45) * 2.6);

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, blend([['#3fa5f3', 1 - night + 0.001], ['#0f1540', night], ['#7a6cc0', dusk * 0.7]]));
    sky.addColorStop(1, blend([['#d5f1ff', 1 - night + 0.001], ['#33407e', night], ['#ffad6b', dusk * 1.5]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (night > 0.4) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, groundY * clamp((night - 0.4) * 2.5));
      ctx.clip();
      drawStars(ctx, { x: 0, y: 0, width, height: groundY }, time);
      ctx.restore();
    }
    if (night < 1) {
      drawGlow(ctx, sun.x, sun.y, sun.radius * 1.25, time, 0.35);
      drawSun(ctx, sun.x, sun.y, sun.radius, time, true);
    }
    if (night > 0.3) {
      if (!this.found.has('moon')) drawGlow(ctx, moon.x, moon.y, moon.radius, time);
      drawGlobe(ctx, MOON, moon.x, moon.y, moon.radius, 0, null);
      drawFace(ctx, moon.x, moon.y, moon.radius * 0.8, toScreen(child.x), groundY, time);
    }

    // Hills further away move slower, that gives the meadow its depth
    for (const [depth, heightUnits, spacing, dayColor, nightColor] of rows([[0.25, 120, 620, '#a9d9b4', '#25356b'], [0.5, 78, 470, '#8fd07a', '#213363']])) {
      ctx.fillStyle = blend([[dayColor, 1 - night], [nightColor, night]]);
      ctx.beginPath();
      for (let hill = -1; hill < (WORLD_WIDTH * depth + width / unit) / spacing + 1; hill++) {
        const hillX = toScreen((hill + 0.5) * spacing, depth);
        ctx.moveTo(hillX + spacing * 0.75 * unit, groundY + 10);
        ctx.ellipse(hillX, groundY + 10, spacing * 0.75 * unit, heightUnits * (1 + 0.25 * Math.sin(hill * 2.3)) * unit, 0, 0, Math.PI, true);
      }
      ctx.fill();
    }

    const dayMix = (dayColor: string, nightColor: string) => blend([[dayColor, 1 - night], [nightColor, night]]);
    ctx.fillStyle = dayMix('#7ac653', '#1c3a4c');
    ctx.fillRect(0, groundY - 8 * unit, width, height);
    // The path the child walks on
    ctx.fillStyle = dayMix('#e3cd98', '#4a4d68');
    ctx.fillRect(0, groundY + 16 * unit, width, 34 * unit);
    ctx.fillStyle = dayMix('#69b545', '#18323f');
    ctx.fillRect(0, groundY + 50 * unit, width, height);
    // The rocket stands on its own little hill
    ctx.fillStyle = dayMix('#7ac653', '#1c3a4c');
    ctx.beginPath();
    ctx.ellipse(toScreen(PLACES.rocket), groundY, 230 * unit, 34 * unit, 0, Math.PI, TAU);
    ctx.fill();

    // Small flowers and grass everywhere, both behind and in front of the path
    ctx.lineCap = 'round';
    for (let tuft = 0; tuft < 90; tuft++) {
      const flake = FLAKES[tuft % FLAKES.length];
      const x = toScreen(((tuft + flake.x) / 90) * WORLD_WIDTH);
      if (x < -20 || x > width + 20) continue;
      const y = groundY + (tuft % 2 === 0 ? 4 : 64 + flake.y * 90) * unit;
      const sway = Math.sin(time * 1.5 + flake.phase) * 2 * unit;
      ctx.strokeStyle = dayMix('#4c9a35', '#132c38');
      ctx.lineWidth = 2.4 * unit;
      for (const blade of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(x + blade * unit, y);
        ctx.lineTo(x + blade * 1.6 * unit + sway, y - 13 * unit);
        ctx.stroke();
      }
      if (tuft % 3 === 0) {
        const petals = ['#ff8fae', '#ffe36b', '#ffffff', '#c79bff'][tuft % 4];
        for (let petal = 0; petal < 5; petal++) fillCircle(ctx, x + sway + Math.cos((petal * TAU) / 5) * 4 * unit, y - 16 * unit + Math.sin((petal * TAU) / 5) * 4 * unit, 3.2 * unit, dayMix(petals, '#5a6490'));
        fillCircle(ctx, x + sway, y - 16 * unit, 2.8 * unit, dayMix('#ffb52e', '#6a6f8f'));
      }
    }

    // Soft light behind what has not been discovered yet. After a while of doing nothing the closest one gets brighter
    const undiscovered = things.filter(({ name }) => {
      // The cloud stays interesting as long as the flower needs it
      if (name === 'cloud') return !this.cloud.follows && (!this.found.has(name) || this.bloom === 0);
      return DISCOVERIES.some((discovery) => discovery.name === name) && !this.found.has(name);
    });
    const closest = this.quietSeconds > 5 ? undiscovered.reduce<MeadowThing | null>((best, thing) => (!best || Math.abs(thing.x - toScreen(child.x)) < Math.abs(best.x - toScreen(child.x)) ? thing : best), null) : null;
    for (const thing of undiscovered) if (thing.name !== 'moon') drawGlow(ctx, thing.x, thing.y, thing.radius, time + thing.radius, thing === closest ? 1 : 0.35);

    const houseX = toScreen(PLACES.house);
    const homeSize = 160 * unit;
    drawHouse(ctx, houseX, groundY, homeSize, 0, night > 0.6);
    for (let puff = 0; puff < 4; puff++) {
      const rise = wrap(time * 0.22 + puff / 4, 1);
      ctx.save();
      ctx.globalAlpha = (1 - rise) * 0.55;
      fillCircle(ctx, houseX + homeSize * (0.27 + rise * 0.18), groundY - homeSize * (1.22 + rise * 0.5), homeSize * (0.04 + rise * 0.07), '#ffffff');
      ctx.restore();
    }
    if (this.sleeping > 0) {
      for (let letter = 0; letter < 3; letter++) {
        const rise = wrap(time * 0.4 + letter / 3, 1);
        ctx.save();
        ctx.globalAlpha = Math.sin(rise * Math.PI);
        drawLabel(ctx, 'z', houseX - homeSize * (0.1 + rise * 0.3), groundY - homeSize * (1.1 + rise * 0.7), homeSize * (0.16 + rise * 0.12));
        ctx.restore();
      }
    }

    const treeX = toScreen(PLACES.tree);
    drawTree(ctx, treeX, groundY + 4 * unit, 320 * unit, SUMMER, time);
    if (night > 0.6) drawEmoji(ctx, '🦉', treeX + 60 * unit, groundY - 150 * unit, 46 * unit);
    else drawAnimal(ctx, 'bird', treeX - 70 * unit, groundY - 318 * unit, 44 * unit, 1, time);

    const rocketX = toScreen(PLACES.rocket);
    ctx.fillStyle = dayMix('#9aa3b8', '#49537c');
    ctx.fillRect(rocketX - 60 * unit, groundY - 42 * unit, 120 * unit, 12 * unit);
    drawRocket(ctx, rocketX, groundY - 42 * unit, -Math.PI / 2, 235 * unit, 0, time);

    // Withered in the middle of its life, or in full bloom
    const flowerX = toScreen(PLACES.flower);
    drawFlower(ctx, flowerX, groundY, 118 * unit, 0.77 - 0.2 * this.bloom, '#ff6f91', time);
    if (this.bloom === 1 && night < 0.5) drawEmoji(ctx, '🐝', flowerX + Math.sin(time * 1.7) * 34 * unit, groundY - 165 * unit + Math.sin(time * 4) * 6 * unit, 28 * unit);
    if (this.bloom === 0 && this.rain === 0) {
      // Thinks of what it needs
      const bubbleX = flowerX + 62 * unit;
      const bubbleY = groundY - (176 + Math.sin(time * 1.8) * 4) * unit;
      fillCircle(ctx, flowerX + 26 * unit, groundY - 122 * unit, 6 * unit, '#ffffffe6');
      fillCircle(ctx, flowerX + 38 * unit, groundY - 137 * unit, 9 * unit, '#ffffffe6');
      ctx.fillStyle = '#ffffffe6';
      ctx.beginPath();
      ctx.ellipse(bubbleX, bubbleY, 46 * unit, 35 * unit, 0, 0, TAU);
      ctx.fill();
      drawEmoji(ctx, '💧', bubbleX, bubbleY, 40 * unit);
    }

    for (const animal of this.animals) {
      const hop = Math.abs(Math.sin(animal.hop * TAU)) * 42 * unit * Math.min(1, animal.hop * 2);
      drawAnimal(ctx, animal.kind, toScreen(animal.x), groundY - animal.size * 0.3 * unit - hop, animal.size * unit, 1, time);
    }

    // Night falls over everything except the moon
    if (night > 0) {
      ctx.fillStyle = '#10184a';
      ctx.save();
      ctx.globalAlpha = 0.42 * night;
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.arc(moon.x, moon.y, moon.radius, 0, TAU);
      ctx.fill('evenodd');
      ctx.restore();
    }

    if (this.sleeping === 0) drawChild(ctx, toScreen(child.x), groundY + 34 * unit, CHILD_HEIGHT * unit, CLOTHES, time, child);

    // Rain below the cloud, on the flower
    if (this.rain > 0 && this.rain < 3.4) {
      ctx.strokeStyle = '#3f8fe0';
      ctx.lineWidth = 3 * unit;
      ctx.lineCap = 'round';
      for (const flake of FLAKES.slice(0, 34)) {
        const fall = wrap(flake.y + time * 0.9 * flake.speed, 1);
        const dropX = cloudSpot.x + (flake.x - 0.5) * 120 * unit;
        const dropY = cloudSpot.y + 30 * unit + (groundY - cloudSpot.y - 30 * unit) * fall;
        ctx.beginPath();
        ctx.moveTo(dropX, dropY);
        ctx.lineTo(dropX, dropY + 13 * unit);
        ctx.stroke();
      }
    }
    // Greyer while it carries rain along
    const heavy = this.cloud.follows ? 1 : 0;
    for (const [color, shift] of rows([[heavy ? '#7f8ca4' : '#cfe0ee', 5], [heavy ? '#b3bfd2' : '#ffffff', 0]])) {
      for (const [x, y, radius] of [[-48, 9, 25], [-22, -11, 31], [9, -20, 37], [40, -2, 28], [58, 13, 19], [-11, 11, 28], [22, 13, 27]]) fillCircle(ctx, cloudSpot.x + x * unit, cloudSpot.y + (y + shift) * unit, radius * unit, dayMix(color, '#6d78a5'));
    }
    drawFace(ctx, cloudSpot.x + 4 * unit, cloudSpot.y, 34 * unit, toScreen(child.x), groundY, time);

    if (this.ripple) {
      ctx.save();
      ctx.globalAlpha = 1 - this.ripple.age / 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.ripple.x, this.ripple.y, 10 + this.ripple.age * 60, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Album: empty places show a pale picture of what is still to be found
    for (const place of album) {
      const isFound = this.found.has(place.name) && this.sticker?.name !== place.name;
      fillCircle(ctx, place.x, place.y, place.radius, isFound ? '#ffffff' : '#ffffff55');
      ctx.save();
      ctx.globalAlpha = isFound ? 1 : 0.28;
      drawEmoji(ctx, place.icon, place.x, place.y, place.radius * 1.25);
      ctx.restore();
    }
    if (this.sticker) {
      const { name, progress, from } = this.sticker;
      const place = album.find((candidate) => candidate.name === name);
      if (place) {
        // Pops up big first, then flies to its place
        const flight = clamp((progress - 0.45) / 0.55) ** 2;
        const size = place.radius * (3.4 * Math.min(1, progress * 5) * (1 - flight) + flight);
        const x = from.x + (place.x - from.x) * flight;
        const y = from.y + (place.y - from.y) * flight;
        fillCircle(ctx, x, y, size, '#ffffff');
        drawEmoji(ctx, place.icon, x, y, size * 1.25);
      }
    }
    if (this.confetti > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.confetti);
      FLAKES.forEach((flake, index) => {
        ctx.fillStyle = ['#ff6f91', '#ffd84a', '#4aa3e8', '#5fc650', '#b57bff'][index % 5];
        ctx.save();
        ctx.translate(flake.x * width, wrap(flake.y + time * 0.2 * flake.speed, 1) * height);
        ctx.rotate(time * 3 + flake.phase);
        ctx.fillRect(-7, -4, 14, 8);
        ctx.restore();
      });
      ctx.restore();
    }
  }

  // What is at this place, the topmost first
  hit(x: number, y: number) {
    const { album, things, toScreen, groundY, unit, left } = this.layout();
    const near = (spot: Spot, reach: number) => Math.hypot(spot.x - x, spot.y - y) < reach;
    const sticker = album.find((place) => this.found.has(place.name) && place.view && near(place, place.radius * 1.15));
    const animal = this.animals.find((candidate) => near({ x: toScreen(candidate.x), y: groundY - candidate.size * 0.3 * unit, radius: 0 }, Math.max(candidate.size * 0.6 * unit, 26)));
    // Small fingers miss small things: at least 40 pixels
    const thing = things.find((candidate) => near(candidate, Math.max(candidate.radius, 40)));
    return { sticker, animal, thing, meadowX: x / unit + left };
  }

  touchables(): Touchable[] {
    const { album, things, toScreen, groundY, unit } = this.layout();
    return [
      ...album.filter((place) => this.found.has(place.name) && place.view).map((place) => ({ x: place.x, y: place.y, reach: place.radius * 1.15 })),
      ...things.map((thing) => ({ x: thing.x, y: thing.y, reach: Math.max(thing.radius, 40) })),
      ...this.animals.map((animal) => ({ x: toScreen(animal.x), y: groundY - animal.size * 0.3 * unit, reach: Math.max(animal.size * 0.6 * unit, 26) })),
    ];
  }

  down() {}

  up(x: number, y: number) {
    this.quietSeconds = 0;
    if (this.sleeping > 0 || this.rain > 0) return;
    const { sticker, animal, thing, meadowX } = this.hit(x, y);
    this.ripple = { x, y, age: 0 };
    if (sticker) {
      this.open(sticker.name);
    } else if (animal) {
      animal.hop = 1;
      playPop(500, 900, 0.18);
    } else if (thing?.walkTo === null) {
      this.use(thing.name);
    } else {
      this.goal = { x: clamp(thing?.walkTo ?? meadowX, 60, WORLD_WIDTH - 60), thing: thing?.name ?? null };
    }
  }

  cancel() {}
}

export const adventureScene = new AdventureScene();
