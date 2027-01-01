import { EARTH_INDEX } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { clamp, DEGREE, shortestTurn, TAU, wrap } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop } from '../core/sound';
import { view } from '../core/state';
import { type Context, rows, type Scene, type Spot, type Touchable } from '../core/types';
import { drawAnimal, drawWorm } from '../drawing/animals';
import { drawEmoji, drawGlow, drawSun, fillCircle } from '../drawing/basics';
import { drawMushroom } from '../drawing/mushroom';
import { drawFlower, drawTree } from '../drawing/plants';
import { FLAKES, STARS, TREE } from '../drawing/scatter';

// One round: seed -> sprout -> tree -> fallen tree -> bugs and worms -> soil -> next seed.
// Small things that have a world of their own, and where they are right now. size 0 = not there at the moment
interface LifeDetail { scene: 'mushroom' | 'worm' | 'flowers'; index: number }

// Along the trunk, in log lengths, and their size. The first one always grows at the foot of the tree
const LIFE_MUSHROOMS = [[-0.24, 0.085], [0.12, 0.07], [0.78, 0.1], [1.08, 0.065]];
// Worms: [place beside the tree in tree sizes, depth in the soil, direction]. The first one is always there
const LIFE_WORMS = [[0.62, 0.34, -1], [0.08, 0.5, 1], [0.42, 0.66, 1]];

// Things happen at their natural speed, with calm moments in between to look and to talk: [until, seconds it takes]
const LIFE_PACE = [
  [0.03, 2], // the seed rests
  [0.33, 12], // grows
  [0.36, 6], // the big tree, full of visitors
  [0.43, 5], // leaves turn and drop
  [0.5, 1.5], // falls
  [0.54, 4], // lies there
  [0.82, 16], // bugs, worms and mushrooms
  [0.87, 4], // good soil
  [0.99, 4.5], // the bird brings a seed
  [1, 0.5],
];
// Progress per second at this point of the round
export function lifePace(progress: number): number {
  const index = Math.max(0, LIFE_PACE.findIndex(([until]) => progress < until));
  const from = index === 0 ? 0 : LIFE_PACE[index - 1][0];
  const [until, seconds] = LIFE_PACE[index];
  return (until - from) / seconds;
}
const IMPACT = 0.492;

class LifeScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(0, (angle) => lifePace(angle / TAU) * TAU);
  // Flowers live on their own clock, in rounds. They must not rush when the tree falls
  flowerRounds = 0;
  // Seconds since the tree hit the ground
  sinceImpact = Infinity;
  // The small thing that was opened last, to come back to the same place
  opened: LifeDetail | null = null;
  scrub: { startX: number; angle: number } | null = null;
  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const portrait = height >= width;
    const groundY = height * 0.66;
    const treeX = width * (portrait ? 0.34 : 0.36);
    const treeSize = size * (portrait ? 0.62 : 0.52);
    return { width, height, size, groundY, treeX, treeSize, logLength: treeSize * 0.62, flowerPlaces: portrait ? [0.77, 0.86, 0.95] : [0.73, 0.8, 0.87] };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    const angleBefore = this.dial.angle;
    this.dial.update(deltaSeconds);
    const moved = shortestTurn(angleBefore, this.dial.angle) / TAU;
    if (this.dial.dragAngle !== null) this.flowerRounds += moved * 3;
    else if (this.dial.playing) this.flowerRounds += deltaSeconds / 32;
    this.sinceImpact += deltaSeconds;
    const justHit = angleBefore / TAU < IMPACT && this.dial.angle / TAU >= IMPACT && moved > 0;
    if (justHit) {
      this.sinceImpact = 0;
      playPop(150, 50, 0.35);
    }
    const { width, height, size, groundY, treeX, treeSize, logLength, flowerPlaces } = this.layout();
    const progress = this.dial.angle / TAU;
    const ramp = (from: number, to: number) => {
      const linear = clamp((progress - from) / (to - from));
      return linear * linear * (3 - 2 * linear);
    };
    const growth = ramp(0.03, 0.33);
    // Tips slowly at first, then faster and faster, like everything that falls
    const falling = clamp((progress - 0.43) / (IMPACT - 0.43)) ** 2.6;
    const bounce = this.sinceImpact < 0.6 ? Math.sin((this.sinceImpact / 0.6) * Math.PI) * 4 * (1 - this.sinceImpact / 0.6) : 0;
    const rotting = ramp(0.54, 0.82);
    const bugs = ramp(0.52, 0.6) * (1 - ramp(0.8, 0.88));
    // Dark, rich soil: made from the old tree, used up by the new one
    const richness = Math.max(ramp(0.6, 0.83), 1 - ramp(0.08, 0.36));

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#5bb8f5');
    sky.addColorStop(1, '#e2f6ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    drawSun(ctx, width * 0.12, height * 0.24, size * 0.06, time, true);
    ctx.fillStyle = '#a5dc84';
    ctx.beginPath();
    ctx.ellipse(width * 0.75, groundY + size * 0.05, width * 0.6, size * 0.2, 0, Math.PI, TAU);
    ctx.fill();

    // The tree. Small ones are drawn as a sprout with two leaves
    const sproutHeight = treeSize * 0.17 * ramp(0.05, 0.16);
    const treeScale = treeSize * growth;
    // Leaves turn orange, drop, and then the old bare tree tips over
    const season = 1.8 + 2.15 * ramp(0.36, 0.43);
    const standing = 1 - ramp(0.5, 0.58);
    if (growth > 0.2 && standing > 0) {
      ctx.save();
      ctx.globalAlpha = standing * clamp((growth - 0.2) * 8);
      ctx.translate(treeX, groundY + size * 0.01);
      ctx.rotate((falling * 88 - bounce) * DEGREE + Math.sin(time * 9) * 0.012 * ramp(0.42, 0.44) * (1 - falling));
      drawTree(ctx, 0, 0, treeScale, season, time);
      ctx.restore();
    }
    const sproutAlpha = clamp((0.32 - growth) * 8);
    if (sproutHeight > 0 && sproutAlpha > 0) {
      const sway = Math.sin(time * 2) * sproutHeight * 0.05;
      const topY = groundY - sproutHeight;
      ctx.save();
      ctx.globalAlpha = sproutAlpha;
      ctx.strokeStyle = '#4ca336';
      ctx.lineWidth = Math.max(2, sproutHeight * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(treeX, groundY + size * 0.01);
      ctx.quadraticCurveTo(treeX, groundY - sproutHeight * 0.5, treeX + sway, topY);
      ctx.stroke();
      ctx.fillStyle = '#6fce4f';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(treeX + sway + side * sproutHeight * 0.27, topY - sproutHeight * 0.08, sproutHeight * 0.3, sproutHeight * 0.14, side * -0.45, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Slice through the ground
    const soil = ctx.createLinearGradient(0, groundY, 0, height);
    soil.addColorStop(0, '#a8764a');
    soil.addColorStop(1, '#7a5233');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY, width, height - groundY);
    const patchX = treeX + treeSize * 0.28;
    ctx.save();
    ctx.globalAlpha = richness * 0.9;
    ctx.fillStyle = '#4a2f1e';
    ctx.beginPath();
    ctx.ellipse(patchX, groundY, treeSize * 0.52, (height - groundY) * 0.55, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
    for (const star of STARS.slice(0, 26)) fillCircle(ctx, star.x * width, groundY + size * 0.05 + star.y * (height - groundY), size * 0.005 * star.size, '#c79b6d80');

    // Roots: the crown mirrored into the ground
    const rootAlpha = 1 - ramp(0.56, 0.72);
    const rootSize = treeSize * Math.max(growth, 0.2 * ramp(0.02, 0.1));
    if (rootSize > 0 && rootAlpha > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundY, width, height - groundY);
      ctx.clip();
      ctx.globalAlpha = rootAlpha;
      ctx.translate(treeX, groundY - rootSize * 0.03);
      ctx.scale(rootSize * 0.85, -Math.min(rootSize * 0.42, (height - groundY) * 0.75));
      ctx.strokeStyle = '#d8b184';
      ctx.lineCap = 'round';
      for (const branch of TREE.branches) {
        ctx.lineWidth = branch.width * 0.9;
        ctx.beginPath();
        ctx.moveTo(branch.x, branch.y);
        ctx.lineTo(branch.endX, branch.endY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Grass edge
    ctx.fillStyle = '#6cbd48';
    ctx.fillRect(0, groundY - size * 0.012, width, size * 0.03);
    ctx.strokeStyle = '#6cbd48';
    ctx.lineWidth = size * 0.007;
    ctx.lineCap = 'round';
    FLAKES.forEach((flake) => {
      ctx.beginPath();
      ctx.moveTo(flake.x * width, groundY);
      ctx.lineTo(flake.x * width + Math.sin(time * 1.5 + flake.phase) * size * 0.006, groundY - size * (0.018 + 0.014 * flake.y));
      ctx.stroke();
    });

    // Flowers live much shorter than trees: about two rounds while the tree has one. Each is at another point of its life
    flowerPlaces.forEach((place, flowerIndex) => {
      const flowerProgress = wrap(this.flowerRounds + flowerIndex / 3 + 0.1, 1);
      const flowerHeight = size * [0.2, 0.17, 0.22][flowerIndex];
      // The light follows the top of the plant: from the seed up to the bloom, and down again when it withers
      const risen = clamp((flowerProgress - 0.08) / 0.3) * (1 - clamp((flowerProgress - 0.7) / 0.28));
      drawGlow(ctx, width * place, groundY + size * 0.01 - flowerHeight * risen, size * (0.024 + 0.026 * risen), time + flowerIndex * 1.5, 0.7);
      drawFlower(ctx, width * place, groundY, flowerHeight, flowerProgress, ['#ff6f91', '#b57bff', '#ff9a3c'][flowerIndex], time + flowerIndex);
      // A bee visits while it blooms
      const visit = clamp((flowerProgress - 0.48) * 12) * clamp((0.68 - flowerProgress) * 12);
      if (visit > 0) {
        ctx.save();
        ctx.globalAlpha = visit;
        drawEmoji(ctx, '🐝', width * place + Math.sin(time * 1.7) * size * 0.045, groundY - flowerHeight * 1.32 + Math.sin(time * 4) * size * 0.01, size * 0.045);
        ctx.restore();
      }
    });

    // The fallen trunk crumbles piece by piece
    const logAlpha = ramp(0.486, 0.494);
    const logThickness = treeSize * 0.1;
    if (logAlpha > 0 && rotting < 1) {
      ctx.save();
      ctx.globalAlpha = logAlpha;
      const pieces = 12;
      for (let piece = 0; piece < pieces; piece++) {
        // Each piece starts to shrink at its own moment
        const left = 1 - clamp(rotting * 1.7 - FLAKES[piece].x * 0.7);
        if (left <= 0) continue;
        const pieceWidth = logLength / pieces;
        const pieceHeight = logThickness * (0.25 + 0.75 * left);
        ctx.fillStyle = blend([['#80573c', 1 - rotting], ['#4a2f1e', rotting]]);
        ctx.globalAlpha = logAlpha * clamp(left * 4);
        ctx.fillRect(treeX + piece * pieceWidth, groundY - pieceHeight, pieceWidth + 1, pieceHeight);
        // Moss
        ctx.fillStyle = '#6fae4a';
        ctx.globalAlpha *= clamp(ramp(0.5, 0.6) * 1.2) * (piece % 3 === 0 ? 1 : 0.4);
        ctx.fillRect(treeX + piece * pieceWidth, groundY - pieceHeight, pieceWidth + 1, logThickness * 0.14);
      }
      ctx.globalAlpha = logAlpha * (1 - ramp(0.6, 0.72));
      for (const [ringSize, color] of rows([[0.5, '#e0b783'], [0.34, '#c79560'], [0.18, '#e0b783']])) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(treeX, groundY - logThickness * 0.5, logThickness * ringSize * 0.55, logThickness * ringSize, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Goodness: golden dots leave the old wood, rest in the soil and climb into the new tree
    const sinking = ramp(0.56, 0.62) * (1 - ramp(0.84, 0.9));
    const climbing = ramp(0.06, 0.12) * (1 - ramp(0.3, 0.38));
    for (let dotIndex = 0; dotIndex < 16; dotIndex++) {
      const flake = FLAKES[dotIndex + 20];
      const restX = patchX + (flake.x - 0.5) * treeSize * 0.75;
      const restY = groundY + (height - groundY) * (0.12 + flake.y * 0.26);
      const resting = Math.max(ramp(0.7, 0.82), 1 - ramp(0.1, 0.32)) * 0.7;
      ctx.save();
      ctx.globalAlpha = resting;
      fillCircle(ctx, restX, restY + Math.sin(time * 1.5 + flake.phase) * size * 0.004, size * 0.007, '#ffd84a');
      const way = wrap(time * 0.3 * flake.speed + flake.phase, 1);
      if (sinking > 0) {
        ctx.globalAlpha = sinking * Math.sin(way * Math.PI);
        fillCircle(ctx, treeX + flake.x * logLength, groundY - logThickness * 0.5 + (restY - groundY) * way, size * 0.008, '#ffd84a');
      }
      if (climbing > 0) {
        // First along the ground to the root, then up the stem
        const toRoot = clamp(way * 2);
        const upStem = clamp(way * 2 - 1);
        ctx.globalAlpha = climbing * Math.sin(way * Math.PI);
        fillCircle(ctx, restX + (treeX - restX) * toRoot, restY + (groundY - restY) * toRoot - Math.max(sproutHeight, treeScale * 0.4) * upStem, size * 0.008, '#ffd84a');
      }
      ctx.restore();
    }

    // Worms live in the soil; more of them come when there is something to eat
    LIFE_WORMS.forEach(([offset, depth, direction], wormIndex) => {
      const amount = wormIndex === 0 ? 1 : bugs;
      if (amount <= 0) return;
      const crawl = Math.sin(time * 0.4 + wormIndex * 2) * size * 0.012;
      drawGlow(ctx, treeX + treeSize * offset + crawl, groundY + (height - groundY) * depth, size * 0.055 * amount, time + wormIndex, 0.35);
      ctx.save();
      ctx.globalAlpha = clamp(amount * 1.5);
      drawWorm(ctx, treeX + treeSize * offset + crawl, groundY + (height - groundY) * depth, size * 0.1 * (0.6 + 0.4 * amount), direction, time + wormIndex * 1.3);
      ctx.restore();
    });

    // Dust where the crown hits the ground
    if (this.sinceImpact < 1.1) {
      const spread = this.sinceImpact / 1.1;
      ctx.save();
      for (let puff = 0; puff < 9; puff++) {
        ctx.globalAlpha = (1 - spread) * 0.6;
        fillCircle(ctx, treeX + treeSize * (0.2 + puff * 0.1) + (puff - 4) * spread * size * 0.02, groundY - size * (0.012 + 0.05 * spread * (1 + (puff % 3) * 0.4)), size * (0.014 + 0.03 * spread), '#cdb18c');
      }
      ctx.restore();
    }

    // Mushrooms: one lives with the tree all its life, the others come for the old wood
    LIFE_MUSHROOMS.forEach(([along, mushroomSize], mushroomIndex) => {
      const amount = mushroomIndex === 0 ? 1 : bugs;
      if (amount <= 0) return;
      const mushroomX = treeX + logLength * along;
      drawGlow(ctx, mushroomX, groundY - size * mushroomSize * 0.45, size * mushroomSize * 0.5 * amount, time + along * 5, 0.35);
      drawMushroom(ctx, mushroomX, groundY, size * mushroomSize * 1.15, amount, false, time);
    });

    // Bugs on the wood
    if (bugs > 0) {
      const trunkTop = groundY - logThickness * (1 - rotting * 0.8);
      rows([['ladybird', 0.055], ['ant', 0.05], ['caterpillar', 0.075], ['snail', 0.085]]).forEach(([bug, bugSize], index) => {
        const way = time * (0.22 + index * 0.05) + index * 1.7;
        const width = size * bugSize * bugs;
        // Walks to and fro and looks where it is going
        drawAnimal(ctx, bug, treeX + logLength * (0.5 + 0.42 * Math.sin(way)), trunkTop - width * 0.22, width, Math.cos(way) >= 0 ? 1 : -1, time + index);
      });
    }

    // The big tree is a home
    const visitors = ramp(0.28, 0.33) * (1 - ramp(0.4, 0.43));
    if (visitors > 0) {
      drawAnimal(ctx, 'squirrel', treeX + treeSize * 0.26, groundY - size * 0.045 * visitors, size * 0.13 * visitors, 1, time);
      drawAnimal(ctx, 'bird', treeX - treeSize * 0.14, groundY - treeSize * 1.03, size * 0.1 * visitors, 1, time);
      drawAnimal(ctx, 'butterfly', treeX + treeSize * (0.55 + 0.12 * Math.sin(time * 0.8)), groundY - treeSize * (0.45 + 0.1 * Math.sin(time * 1.7)), size * 0.07 * visitors, 1, time);
    }

    // A bird brings the next seed. It lands exactly where the round starts again
    const flight = clamp((progress - 0.87) / 0.12);
    const seedDrop = clamp((progress - 0.93) / 0.022);
    if (flight > 0 && flight < 1) {
      const birdX = width * (1.1 - flight * 1.2) + (treeX - width * 0.5) * Math.sin(flight * Math.PI);
      const birdY = groundY - size * 0.42 + Math.sin(time * 5) * size * 0.012;
      drawAnimal(ctx, 'birdFlying', birdX, birdY, size * 0.17, -1, time);
      if (seedDrop === 0) drawEmoji(ctx, '🌰', birdX - size * 0.095, birdY + size * 0.005, size * 0.045);
    }
    const seedY = groundY + size * 0.05;
    const seedAlpha = Math.max(seedDrop > 0 ? 1 : 0, 1 - ramp(0.08, 0.16));
    if (seedAlpha > 0 && (seedDrop > 0 || progress < 0.2)) {
      ctx.save();
      ctx.globalAlpha = seedAlpha;
      const dropped = progress < 0.5 ? 1 : seedDrop ** 2;
      const seedStartY = groundY - size * 0.37;
      drawEmoji(ctx, '🌰', treeX, seedStartY + (seedY - seedStartY) * dropped, size * 0.055);
      ctx.restore();
    }

  }

  // For the mouse cursor: what can be tapped, or dragged
  // Everything that can be opened right now. Mushrooms and worms come and go with the old wood
  details(): (LifeDetail & Spot)[] {
    const { width, height, size, groundY, treeX, treeSize, logLength, flowerPlaces } = this.layout();
    const progress = this.dial.angle / TAU;
    const feast = progress > 0.55 && progress < 0.84;
    return [
      ...LIFE_MUSHROOMS.map(([along, mushroomSize], index): LifeDetail & Spot => ({ scene: 'mushroom', index, x: treeX + logLength * along, y: groundY - size * mushroomSize * 0.45, radius: size * mushroomSize * 0.5 })).filter(({ index }) => index === 0 || feast),
      ...LIFE_WORMS.map(([offset, depth], index): LifeDetail & Spot => ({ scene: 'worm', index, x: treeX + treeSize * offset, y: groundY + (height - groundY) * depth, radius: size * 0.055 })).filter(({ index }) => index === 0 || feast),
      ...flowerPlaces.map((place, index): LifeDetail & Spot => ({ scene: 'flowers', index, x: width * place, y: groundY - size * 0.11, radius: size * 0.1 })),
    ];
  }

  locate(sceneName: string): Spot {
    const details = this.details().filter((detail) => detail.scene === sceneName);
    const { opened } = this;
    return details.find((detail) => detail.index === opened?.index) ?? details[0];
  }

  detailAt(x: number, y: number) {
    // Small fingers miss small things: at least 30 pixels around the middle
    return this.details()
      .map((detail) => ({ detail, distance: Math.hypot(detail.x - x, detail.y - y) }))
      .filter(({ detail, distance }) => distance < Math.max(detail.radius * 1.2, 30))
      .sort((first, second) => first.distance - second.distance)[0]?.detail;
  }

  zoomTarget(x: number, y: number) {
    const detail = this.detailAt(x, y);
    this.opened = detail ?? null;
    return detail?.scene ?? null;
  }

  touchables(): Touchable[] {
    return [
      ...this.details().map(({ x, y, radius }) => ({ x, y, reach: Math.max(radius * 1.2, 30) })),
      { x: view.width / 2, y: view.height / 2, reach: Math.hypot(view.width, view.height), drag: true },
    ];
  }

  // A tap opens something small, swiping sideways moves time forwards and backwards
  down(x: number) {
    this.scrub = { startX: x, angle: this.dial.angle };
  }

  move(x: number) {
    if (!this.scrub || (this.dial.dragAngle === null && Math.abs(x - this.scrub.startX) < 10)) return;
    this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  }

  up(x: number, y: number) {
    const swiped = this.dial.dragAngle !== null;
    this.cancel();
    if (swiped) return;
    const detail = this.detailAt(x, y);
    if (!detail) return;
    this.opened = detail;
    goTo(detail.scene, 'in');
  }

  cancel() {
    this.scrub = null;
    this.dial.dragAngle = null;
  }
}

export const lifeScene = new LifeScene();
