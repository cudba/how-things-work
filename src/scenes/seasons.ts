import { CONTINENTS } from '../content/earth';
import { EARTH_INDEX, EARTH_TILT } from '../content/planets';
import { blendSeasons, groundColor, SEASON_ICONS, seasonWeights } from '../content/seasons';
import { createDial } from '../core/dial';
import { drawInside, drawSplitBackground, splitView } from '../core/layout';
import { clamp, DEGREE, shortestTurn, TAU, wrap } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop } from '../core/sound';
import { type Area, type Context, type Point, rows, type Scene } from '../core/types';
import { drawAnimal } from '../drawing/animals';
import { drawEmoji, drawGlow, drawHill, drawNightSide, drawSpace, drawSun, fillCircle } from '../drawing/basics';
import { drawChild } from '../drawing/child';
import { drawHouse } from '../drawing/house';
import { drawTree } from '../drawing/plants';
import { FLAKES, FLOWERS } from '../drawing/scatter';

// The space half is real 3D. World: sun at 0/0/0, x right, y up, z towards the viewer, orbit radius 1.
// 'ride' camera travels along with the earth: sun always on the left, earth on the right, so only the lean changes.
// 'overview' camera stands still and shows the whole orbit. A finger can turn both.
class SeasonsScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(Math.PI * 0.5, 0.22);
  camera: { mode: 'ride' | 'overview'; blend: number; yaw: number; pitch: number; yawOffset: number; pitchOffset: number; focusX: number; focusZ: number; zoom: number } = { mode: 'ride', blend: 0, yaw: -Math.PI / 2, pitch: 0.65, yawOffset: 0, pitchOffset: 0, focusX: 0, focusZ: 0, zoom: 1 };
  turning: Point | null = null;
  enter() {
    // Starts with the overview and then flies down to the earth
    Object.assign(this.camera, { mode: 'ride', blend: 0, yaw: -Math.PI / 2, pitch: 0.65, yawOffset: 0, pitchOffset: 0, focusX: 0, focusZ: 0, zoom: 1 });
  }

  toggleCamera() {
    Object.assign(this.camera, { mode: this.camera.mode === 'ride' ? 'overview' : 'ride', yawOffset: 0, pitchOffset: 0, zoom: 1 });
  }

  zoomBy(factor: number) {
    const zoom = this.camera.zoom * factor;
    if (zoom < 0.6) goTo(this.parent, 'out', true);
    else this.camera.zoom = Math.min(zoom, 2.6);
  }

  updateCamera(deltaSeconds: number) {
    const { camera, dial } = this;
    const riding = camera.mode === 'ride';
    camera.blend += ((riding ? 1 : 0) - camera.blend) * Math.min(1, deltaSeconds * 1.8);
    // Hold still while the earth is dragged, otherwise it would run away from the finger
    if (dial.dragAngle !== null) return;
    const yawTarget = (riding ? dial.angle - 112 * DEGREE : -Math.PI / 2) + camera.yawOffset;
    const pitchTarget = (riding ? 0.22 : 0.65) + camera.pitchOffset;
    const ease = Math.min(1, deltaSeconds * 2.2);
    camera.yaw += shortestTurn(camera.yaw, yawTarget) * ease;
    camera.pitch += (pitchTarget - camera.pitch) * ease;
    // Zooming in moves the earth to the middle
    const closeness = clamp(camera.zoom - 1);
    const focus = 0.5 * camera.blend * (1 - closeness) + closeness;
    camera.focusX += (Math.cos(dial.angle) * focus - camera.focusX) * ease;
    camera.focusZ += (-Math.sin(dial.angle) * focus - camera.focusZ) * ease;
  }

  layout() {
    const { space, ground } = splitView();
    const { yaw, pitch, blend, zoom, focusX, focusZ } = this.camera;
    const centerX = space.x + space.width / 2;
    const centerY = space.y + space.height * 0.47;
    const unit = (Math.min(space.width * 0.33, space.height * 0.5) * (1 - blend) + Math.min(space.width * 0.54, space.height * 0.62) * blend) * zoom;

    // Camera axes in world coordinates
    const right = [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const toward = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw)];
    const up = [toward[1] * right[2] - toward[2] * right[1], toward[2] * right[0] - toward[0] * right[2], toward[0] * right[1] - toward[1] * right[0]];
    // Direction in world -> [screen right, screen up, towards viewer]
    const turn = (vector: number[]) => [right, up, toward].map((axis) => axis[0] * vector[0] + axis[1] * vector[1] + axis[2] * vector[2]);
    const project = (angle: number) => {
      const [x, y, depth] = turn([Math.cos(angle) - focusX, 0, -Math.sin(angle) - focusZ]);
      const scale = 5 / (5 - depth);
      return { x: centerX + x * unit * scale, y: centerY - y * unit * scale, depth, scale };
    };
    const [sunX, sunY, sunDepth] = turn([-focusX, 0, -focusZ]);
    const sunScale = 5 / (5 - sunDepth);
    const sun = { x: centerX + sunX * unit * sunScale, y: centerY - sunY * unit * sunScale, depth: sunDepth, radius: unit * 0.19 * sunScale };
    const earthSpot = project(this.dial.angle);
    const earth = { ...earthSpot, radius: unit * 0.27 * earthSpot.scale };

    const iconRadius = clamp(Math.min(space.width, space.height) * 0.062, 22, 40);
    const icons = SEASON_ICONS.map((_, index) => ({
      angle: (index * Math.PI) / 2, x: centerX + (index - 1.5) * iconRadius * 2.5, y: space.y + space.height - iconRadius * 1.6,
    }));
    return { space, ground, unit, turn, project, sun, earth, icons, iconRadius };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    this.dial.update(deltaSeconds);
    this.updateCamera(deltaSeconds);
    const layout = this.layout();
    drawSplitBackground(ctx);
    drawInside(ctx, layout.space, () => this.drawOrbit(ctx, layout, time));
    drawInside(ctx, layout.ground, () => this.drawLandscape(ctx, layout.ground, time));
  }

  drawOrbit(ctx: Context, { space, turn, project, sun, earth, icons, iconRadius }: ReturnType<SeasonsScene['layout']>, time: number) {
    const angle = this.dial.angle;
    const season = angle / (Math.PI / 2);
    const weights = seasonWeights(season);

    // Stars slide past when the camera turns, so the journey around the sun can be felt
    drawSpace(ctx, space, time, (this.camera.yaw / TAU) * 3, this.camera.pitch * 0.4);

    ctx.lineCap = 'round';
    for (let segment = 0; segment < 96; segment++) {
      const from = project((segment / 96) * TAU);
      const to = project(((segment + 1) / 96) * TAU);
      // Each quarter of the orbit wears its season's color
      ctx.strokeStyle = blendSeasons(seasonWeights((segment / 96) * 4), ['#e6f1ff', '#ff9cc4', '#5fc650', '#f08a24']);
      ctx.lineWidth = 5 * from.scale;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }

    const drawEarth = () => {
      const { x: earthX, y: earthY, radius } = earth;
      const beamLength = Math.hypot(earthX - sun.x, earthY - sun.y) || 1;
      const sideX = (-(earthY - sun.y) / beamLength) * radius;
      const sideY = ((earthX - sun.x) / beamLength) * radius;
      ctx.fillStyle = '#ffe36b30';
      ctx.beginPath();
      ctx.moveTo(sun.x, sun.y);
      ctx.lineTo(earthX + sideX, earthY + sideY);
      ctx.lineTo(earthX - sideX, earthY - sideY);
      ctx.fill();

      // The axis always points the same way in the world; that is the whole secret of the seasons
      const axis = [Math.sin(EARTH_TILT), Math.cos(EARTH_TILT), 0];
      const toSun = [-Math.cos(angle), 0, Math.sin(angle)];
      // Noon at the equator: sun direction made perpendicular to the axis. East is 90 degrees further around the axis
      const alongAxis = toSun[0] * axis[0];
      const noon = toSun.map((value, index) => value - alongAxis * axis[index]);
      const noonLength = Math.hypot(...noon);
      noon.forEach((value, index) => { noon[index] = value / noonLength; });
      const east = [axis[1] * noon[2] - axis[2] * noon[1], axis[2] * noon[0] - axis[0] * noon[2], axis[0] * noon[1] - axis[1] * noon[0]];
      const [axisView, noonView, eastView, sunView] = [axis, noon, east, toSun].map(turn);
      // Longitude 10 (our house in Europe) always has noon, so house and landscape show the same moment
      const surface = (longitude: number, latitude: number) => {
        const around = (longitude - 10) * DEGREE;
        const flat = Math.cos(latitude * DEGREE);
        return [0, 1, 2].map((index) => flat * Math.cos(around) * noonView[index] + flat * Math.sin(around) * eastView[index] + Math.sin(latitude * DEGREE) * axisView[index]);
      };

      const drawPole = (direction: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = radius * 0.1;
        ctx.beginPath();
        ctx.moveTo(earthX + axisView[0] * radius * 0.97 * direction, earthY - axisView[1] * radius * 0.97 * direction);
        ctx.lineTo(earthX + axisView[0] * radius * 1.4 * direction, earthY - axisView[1] * radius * 1.4 * direction);
        ctx.stroke();
      };
      const house = surface(10, 47);
      const drawOurHouse = () => {
        ctx.save();
        ctx.translate(earthX + house[0] * radius, earthY - house[1] * radius);
        ctx.rotate(Math.atan2(house[0], house[1]));
        drawHouse(ctx, 0, radius * 0.08, radius * 0.5, clamp(weights[0] * 1.5), false);
        ctx.restore();
      };
      drawGlow(ctx, earthX, earthY, radius, time);
      drawPole(axisView[2] > 0 ? -1 : 1, '#ff6f91');
      if (house[2] < 0) drawOurHouse();

      ctx.save();
      ctx.translate(earthX, earthY);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.clip();
      ctx.fillStyle = '#3f9be8';
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      // Land wears its season: when the north is white, the south is green, and the other way round
      const poleX = axisView[0] * radius + 0.01;
      const poleY = -axisView[1] * radius;
      const landColors = ctx.createLinearGradient(poleX, poleY, -poleX, -poleY);
      const seasonColors = ['#ffffff', '#a4e070', '#37a23c', '#ee8f2f'];
      const north = blendSeasons(weights, seasonColors);
      const south = blendSeasons(seasonWeights(wrap(season + 2, 4)), seasonColors);
      for (const [stop, color] of rows([[0, north], [0.38, north], [0.5, '#4fbf55'], [0.62, south], [1, south]])) landColors.addColorStop(stop, color);
      const capOutline = (latitude: number) => Array.from({ length: 24 }, (_, index) => [index * 15, latitude]);
      const lands: [outline: number[][], color: string | CanvasGradient][] = [...CONTINENTS.map((continent): [number[][], CanvasGradient] => [continent, landColors]), [capOutline(74), '#ffffff'], [capOutline(-72), '#ffffff']];
      for (const [outline, color] of lands) {
        const points = outline.map(([longitude, latitude]) => surface(longitude, latitude));
        if (!points.some((point) => point[2] > 0)) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const [pointX, pointY, depth] of points) {
          // Points on the far side are pushed to the rim, so the outline ends there
          const stretch = depth > 0 ? 1 : 1 / (Math.hypot(pointX, pointY) || 1);
          ctx.lineTo(pointX * stretch * radius, -pointY * stretch * radius);
        }
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(earthX, earthY);
      drawNightSide(ctx, radius, Math.atan2(-sunView[1], sunView[0]), sunView[2], '#080b2ca8');
      ctx.restore();

      drawPole(axisView[2] > 0 ? 1 : -1, '#ff6f91');
      if (house[2] >= 0) drawOurHouse();
    };

    const drawOurSun = () => drawSun(ctx, sun.x, sun.y, sun.radius, time, true);
    if (earth.depth < sun.depth) {
      drawEarth();
      drawOurSun();
    } else {
      drawOurSun();
      drawEarth();
    }

    const currentSeason = Math.round(season) % 4;
    icons.forEach((icon, index) => {
      const active = index === currentSeason;
      fillCircle(ctx, icon.x, icon.y, iconRadius * (active ? 1.15 : 1), active ? '#ffe36b' : '#5a5f96');
      drawEmoji(ctx, SEASON_ICONS[index], icon.x, icon.y, iconRadius * 1.25);
    });
  }

  drawLandscape(ctx: Context, area: Area, time: number) {
    const season = this.dial.angle / (Math.PI / 2);
    const weights = seasonWeights(season);
    const [winter, spring, summer, autumn] = weights;
    const size = Math.min(area.width, area.height);
    const atX = (fraction: number) => area.x + area.width * fraction;
    const atY = (fraction: number) => area.y + area.height * fraction;

    const sky = ctx.createLinearGradient(0, area.y, 0, atY(0.75));
    sky.addColorStop(0, blendSeasons(weights, ['#9db9d3', '#7cc8f2', '#2f9ff2', '#8fb3d1']));
    sky.addColorStop(1, blendSeasons(weights, ['#e6eef6', '#dff5ff', '#bfe8ff', '#ffe0b0']));
    ctx.fillStyle = sky;
    ctx.fillRect(area.x, area.y, area.width, area.height);

    // Sun path: low in winter, high in summer
    const sunY = atY(0.47 - 0.33 * (1 - Math.cos(this.dial.angle)) / 2);
    const horizonY = atY(0.68);
    ctx.strokeStyle = '#fff4b8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 16]);
    ctx.beginPath();
    ctx.ellipse(atX(0.5), horizonY, area.width * 0.42, horizonY - sunY, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    drawSun(ctx, atX(0.5), sunY, size * (0.065 + 0.02 * summer), time, false);

    drawHill(ctx, area, 0.7, 0.14, blendSeasons(weights, ['#dfeaf5', '#84cb5c', '#4ca336', '#b98f3f']));
    drawHill(ctx, area, 0.78, 0.05, groundColor(weights));

    drawHouse(ctx, atX(0.76), atY(0.82), size * 0.24, clamp(winter * 1.5), false);
    // Chimney smoke when it is cold
    ctx.save();
    for (let puffIndex = 0; puffIndex < 4; puffIndex++) {
      const progress = wrap(time * 0.25 + puffIndex / 4, 1);
      ctx.globalAlpha = winter * (1 - progress) * 0.8;
      fillCircle(ctx, atX(0.76) + size * (0.066 + progress * 0.06), atY(0.82) - size * (0.3 + progress * 0.2), size * (0.015 + progress * 0.03), '#ffffff');
    }
    ctx.restore();

    drawTree(ctx, atX(0.29), atY(0.86), size * 0.44, season, time);

    const flowerAmount = clamp(spring + summer * 0.9);
    for (const flower of FLOWERS) {
      const flowerX = atX(0.03 + flower.x * 0.94);
      const flowerY = atY(0.87 + flower.y * 0.11);
      const petalSize = size * 0.011 * flower.size * flowerAmount;
      if (petalSize < 0.3) continue;
      ctx.strokeStyle = '#3f8f3a';
      ctx.lineWidth = petalSize * 0.6;
      ctx.beginPath();
      ctx.moveTo(flowerX, flowerY + petalSize * 4);
      ctx.lineTo(flowerX, flowerY);
      ctx.stroke();
      for (let petalIndex = 0; petalIndex < 5; petalIndex++) {
        const petalAngle = (petalIndex * TAU) / 5;
        fillCircle(ctx, flowerX + Math.cos(petalAngle) * petalSize, flowerY + Math.sin(petalAngle) * petalSize, petalSize * 0.75, flower.color);
      }
      fillCircle(ctx, flowerX, flowerY, petalSize * 0.6, '#ffab2e');
    }

    // Fallen leaves gather under the tree
    if (season > 2.3) {
      FLAKES.slice(0, 40).forEach((flake, index) => {
        ctx.fillStyle = ['#f08a24', '#e2562b', '#f7bb35'][index % 3];
        ctx.beginPath();
        ctx.ellipse(atX(0.29) + (flake.x - 0.5) * size * 0.6, atY(0.86 + flake.y * 0.05), size * 0.017 * autumn, size * 0.009 * autumn, flake.phase, 0, TAU);
        ctx.fill();
      });
    }

    drawChild(ctx, atX(0.55), atY(0.94), size * 0.25, weights, time);

    // Each season has a visitor
    const visitors = rows([
      ['⛄', winter, 0.87, 0.91, 0.16],
      ['rabbit', spring, 0.87, 0.91, 0.17],
      ['butterfly', summer, 0.5 + Math.sin(time * 0.9) * 0.12, 0.6 + Math.sin(time * 2.3) * 0.05, 0.09],
      ['🐝', summer, 0.84 + Math.cos(time * 1.1) * 0.08, 0.87 + Math.sin(time * 3) * 0.03, 0.06],
      ['🦔', autumn, 0.85 + Math.sin(time * 0.4) * 0.05, 0.93, 0.1],
    ]);
    for (const [visitor, weight, x, y, scale] of visitors) {
      const amount = clamp(weight * 2 - 0.7);
      if (amount === 0) continue;
      if (visitor === 'rabbit' || visitor === 'butterfly') drawAnimal(ctx, visitor, atX(x), atY(y), size * scale * amount, -1, time);
      else drawEmoji(ctx, visitor, atX(x), atY(y), size * scale * amount);
    }

    // Snow, petals or leaves in the air
    ctx.save();
    FLAKES.forEach((flake, index) => {
      const x = atX(wrap(flake.x + Math.sin(time * 0.8 + flake.phase) * 0.03, 1));
      const y = atY(wrap(flake.y + time * 0.11 * flake.speed, 1));
      ctx.globalAlpha = clamp(winter * 1.6 - 0.4);
      if (ctx.globalAlpha > 0) fillCircle(ctx, x, y, size * 0.007 * flake.size, '#ffffff');
      if (index % 4 !== 0) return;
      ctx.globalAlpha = Math.max(clamp(autumn * 1.6 - 0.4), spring * 0.7);
      if (ctx.globalAlpha === 0) return;
      ctx.fillStyle = autumn > spring ? ['#f08a24', '#e2562b', '#f7bb35'][index % 3] : '#ffc4dc';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.016, size * 0.008, time * 2 + flake.phase, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, earth } = this.layout();
    return [...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })), { x: earth.x, y: earth.y, reach: earth.radius * 1.2, drag: true }];
  }

  down(x: number, y: number) {
    const { space, earth, icons, iconRadius } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
    } else if (Math.hypot(earth.x - x, earth.y - y) < Math.max(earth.radius * 1.4, 44)) {
      this.dial.dragTo(this.dial.angle);
    } else {
      this.turning = { x, y };
    }
  }

  move(x: number, y: number) {
    if (this.turning) {
      const { camera } = this;
      const yawChange = (this.turning.x - x) * 0.009;
      const pitchBase = camera.mode === 'ride' ? 0.22 : 0.65;
      const pitchBefore = camera.pitchOffset;
      camera.pitchOffset = clamp(pitchBefore + (y - this.turning.y) * 0.006, 0.05 - pitchBase, 1.45 - pitchBase);
      camera.yawOffset += yawChange;
      camera.yaw += yawChange;
      camera.pitch += camera.pitchOffset - pitchBefore;
      this.turning = { x, y };
    } else if (this.dial.dragAngle !== null) {
      // Nearest spot on the orbit. Turning far costs extra, so the earth does not jump between front and back
      const { project, unit } = this.layout();
      let best = { cost: Infinity, angle: this.dial.angle };
      for (let step = -60; step <= 60; step++) {
        const angle = this.dial.dragAngle + step * 0.025;
        const spot = project(angle);
        const cost = Math.hypot(spot.x - x, spot.y - y) + Math.abs(step) * 0.025 * unit * 0.15;
        if (cost < best.cost) best = { cost, angle };
      }
      this.dial.dragTo(best.angle);
    }
  }

  up() {
    this.turning = null;
    this.dial.dragAngle = null;
  }
}

export const seasonsScene = new SeasonsScene();
