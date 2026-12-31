import { EARTH_INDEX } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { clamp, DEGREE, TAU, wrap } from '../core/math';
import { view } from '../core/state';
import { type Context, rows, type Scene } from '../core/types';
import { drawAnimal, drawWorm } from '../drawing/animals';
import { drawEmoji, drawSun, fillCircle } from '../drawing/basics';
import { drawFlower, drawTree } from '../drawing/plants';
import { FLAKES, STARS, TREE } from '../drawing/scatter';

// One round: seed -> sprout -> tree -> fallen tree -> bugs and worms -> soil -> next seed.
class LifeScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(0, TAU / 36);
  scrub: { startX: number; angle: number } | null = null;
  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const portrait = height >= width;
    return { width, height, size, groundY: height * 0.66, treeX: width * (portrait ? 0.34 : 0.36), treeSize: size * (portrait ? 0.62 : 0.52) };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    this.dial.update(deltaSeconds);
    const { width, height, size, groundY, treeX, treeSize } = this.layout();
    const progress = this.dial.angle / TAU;
    const ramp = (from: number, to: number) => {
      const linear = clamp((progress - from) / (to - from));
      return linear * linear * (3 - 2 * linear);
    };
    const growth = ramp(0.03, 0.33);
    const falling = ramp(0.44, 0.49);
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
    const season = 1.8 + 2.15 * ramp(0.36, 0.44);
    const standing = 1 - ramp(0.5, 0.58);
    if (growth > 0.2 && standing > 0) {
      ctx.save();
      ctx.globalAlpha = standing * clamp((growth - 0.2) * 8);
      ctx.translate(treeX, groundY + size * 0.01);
      ctx.rotate(falling * falling * 88 * DEGREE + Math.sin(time * 9) * 0.012 * ramp(0.42, 0.44) * (1 - falling));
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

    // Flowers live much shorter than trees: three rounds while the tree has one. Each is at another point of its life
    const flowerRounds = 3;
    const flowerPlaces = width > height ? [0.73, 0.8, 0.87] : [0.77, 0.86, 0.95];
    flowerPlaces.forEach((place, flowerIndex) => {
      const flowerProgress = wrap(progress * flowerRounds + flowerIndex / 3 + 0.1, 1);
      const flowerHeight = size * [0.2, 0.17, 0.22][flowerIndex];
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
    const logAlpha = ramp(0.485, 0.53);
    const logLength = treeSize * 0.62;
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
    [[0.62, 0.34, -1], [0.08, 0.5, 1], [0.42, 0.66, 1]].forEach(([offset, depth, direction], wormIndex) => {
      const amount = wormIndex === 0 ? 1 : bugs;
      if (amount <= 0) return;
      const crawl = Math.sin(time * 0.4 + wormIndex * 2) * size * 0.012;
      ctx.save();
      ctx.globalAlpha = clamp(amount * 1.5);
      drawWorm(ctx, treeX + treeSize * offset + crawl, groundY + (height - groundY) * depth, size * 0.1 * (0.6 + 0.4 * amount), direction, time + wormIndex * 1.3);
      ctx.restore();
    });

    // Bugs on the wood, mushrooms beside it
    if (bugs > 0) {
      const trunkTop = groundY - logThickness * (1 - rotting * 0.8);
      [[0.08, 0.06], [0.75, 0.085], [1.06, 0.055]].forEach(([along, mushroomSize]) => drawEmoji(ctx, '🍄', treeX + logLength * along, groundY - size * mushroomSize * 0.42 * bugs, size * mushroomSize * bugs));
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
    const seedDrop = clamp((progress - 0.93) / 0.05);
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
  touchables() {
    return [{ x: view.width / 2, y: view.height / 2, reach: Math.hypot(view.width, view.height), drag: true }];
  }

  // Swiping sideways moves time forwards and backwards
  down(x: number) {
    this.scrub = { startX: x, angle: this.dial.angle };
  }

  move(x: number) {
    if (!this.scrub || (this.dial.dragAngle === null && Math.abs(x - this.scrub.startX) < 10)) return;
    this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  }

  up() {
    this.scrub = null;
    this.dial.dragAngle = null;
  }
}

export const lifeScene = new LifeScene();
