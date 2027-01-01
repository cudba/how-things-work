import { EARTH_INDEX } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { clamp, TAU, wrap } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop } from '../core/sound';
import { app, view } from '../core/state';
import { type Context, rows, type Scene, type Spot } from '../core/types';
import { drawEmoji, drawFace, drawGlow, drawLabel, drawSun, fillCircle } from '../drawing/basics';
import { drawChild } from '../drawing/child';
import { drawHouse } from '../drawing/house';
import { drawPine } from '../drawing/plants';
import { drawDrop, drawSnowflake } from '../drawing/water';

// Water falling out of the cloud. Places are parts of the screen. frozen: 0 = drop, 1 = flake
interface Falling { x: number; y: number; seed: number; speed: number; frozen: number }

// Above this line it is colder than 0 degrees, below it is warmer. Up in the cloud almost everything starts as snow;
// where it crosses the line, it melts into rain
const LINE_TOP = 0.34;
const LINE_BOTTOM = 0.88;
// From here on it is cold in the valley too
const LINE_COLD = 0.75;

// One round of the dial is one journey: sea -> cloud -> rain or snow -> river -> sea
class WeatherScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(0, TAU / 26);
  line = 0.58;
  lineGoal = 0.58;
  movingLine = false;
  falling: Falling[] = [];
  nextSeed = 0;
  // How far down the mountain is white, 0..1, and how much snow lies in the valley
  mountainSnow = 0.3;
  valleySnow = 0;
  // Water from melting snow on its way down
  melting = 0;
  // 0 = open water, 1 = as much ice as there will be. It grows from the shore outwards, and some of the sea always
  // stays open: there water still rises
  ice = 0;
  // Stands still once the boat is stuck
  boatTime = 0;
  scrub: { startX: number; angle: number; target: number | null; opensCloud: boolean } | null = null;

  // Cold down to the ground
  get cold(): boolean {
    return this.lineGoal > LINE_COLD;
  }

  switchTemperature() {
    this.lineGoal = this.cold ? 0.58 : LINE_BOTTOM;
  }

  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const progress = this.dial.angle / TAU;
    const ramp = (from: number, to: number) => {
      const linear = clamp((progress - from) / (to - from));
      return linear * linear * (3 - 2 * linear);
    };
    const seaY = height * 0.72;
    const mountainHeight = Math.min(height * 0.34, width * 0.5);
    const peakX = width * 0.77;
    const slope = Math.min(width * 0.32, mountainHeight * 1.15);
    const handleRadius = Math.max(size * 0.045, 25);
    const cloudAmount = ramp(0.03, 0.24) * (1 - ramp(0.6, 0.8));
    const iconRadius = clamp(size * 0.05, 22, 40);
    // Next to the play button on narrow screens
    const iconsX = Math.max(width / 2, 100 + iconRadius * 4.9);
    const icons = ['☀️', '☁️', this.cold ? '🌨️' : '🌧️', '💧'].map((icon, index) => ({
      icon, angle: ((index + 0.5) / 4) * TAU, x: iconsX + (index - 1.5) * iconRadius * 2.5, y: height - iconRadius * 1.7,
    }));
    return {
      width, height, size, progress, ramp, seaY, mountainHeight, peakX, slope, icons, iconRadius,
      handle: { x: width - handleRadius * 1.5, y: this.line * height, radius: handleRadius },
      sun: { x: width * 0.66, y: height * 0.13, radius: size * 0.075 },
      cloud: { x: width * (0.24 + 0.47 * ramp(0.25, 0.48)), y: seaY - mountainHeight - size * 0.15, radius: size * 0.17 * (0.35 + 0.65 * cloudAmount), amount: cloudAmount },
    };
  }

  boatX(): number {
    return view.width * (0.28 + 0.05 * Math.sin(this.boatTime * 0.3));
  }

  // Where the open water begins
  iceEdge(): number {
    return view.width * (0.6 - 0.45 * this.ice);
  }

  // How firmly the sea is frozen at this place on the screen, 0..1
  iceAt(x: number): number {
    const { width, height } = view;
    return this.ice === 0 ? 0 : clamp((x - this.iceEdge()) / (Math.min(width, height) * 0.08));
  }

  // How strongly each of the four steps is happening; neighbours overlap a little
  steps(progress: number): number[] {
    return [0, 1, 2, 3].map((index) => {
      const distance = Math.abs(wrap(progress - (index + 0.5) / 4 + 0.5, 1) - 0.5);
      return clamp((0.165 - distance) / 0.06);
    });
  }

  updateSnow(deltaSeconds: number) {
    const { width, height, size, progress, seaY, mountainHeight, peakX, slope, cloud } = this.layout();
    const raining = this.steps(progress)[2];
    this.line += (this.lineGoal - this.line) * Math.min(1, deltaSeconds * (this.movingLine ? 12 : 2.5));

    if (raining > 0.3 && this.falling.length < 130) {
      for (let piece = 0; piece < 2; piece++) {
        if (Math.random() > deltaSeconds * 24) continue;
        const y = (cloud.y + cloud.radius * 0.35) / height;
        this.falling.push({ x: (cloud.x + (Math.random() - 0.5) * size * 0.5) / width, y, seed: this.nextSeed++, speed: 0.8 + Math.random() * 0.4, frozen: y < this.line ? 1 : 0 });
      }
    }
    for (const piece of this.falling) {
      // Melting and freezing take a moment. Flakes sail, drops fall
      const frozen: number = piece.y < this.line ? 1 : 0;
      piece.frozen += clamp(frozen - piece.frozen, -deltaSeconds * 4, deltaSeconds * 4);
      piece.y += (0.12 * piece.frozen + 0.62 * (1 - piece.frozen)) * piece.speed * deltaSeconds;
      piece.x += Math.sin(app.clock * 1.4 + piece.seed) * 0.012 * piece.frozen * deltaSeconds;
    }
    this.falling = this.falling.filter((piece) => {
      const onMountain = mountainHeight * Math.max(0, 1 - Math.abs(piece.x * width - peakX) / slope) * 0.85;
      return piece.y * height < seaY + size * 0.03 - onMountain;
    });

    // The mountain gets white down to the line; whatever lies below it melts
    const reach = clamp((this.line * height - (seaY - mountainHeight)) / mountainHeight);
    let melts = 0;
    if (this.mountainSnow > reach + 0.01) {
      this.mountainSnow = Math.max(reach, this.mountainSnow - deltaSeconds * 0.16);
      melts = 1;
    } else if (raining > 0.3) {
      this.mountainSnow = Math.min(reach, this.mountainSnow + deltaSeconds * 0.16);
    }
    if (this.line < LINE_COLD - 0.03) {
      if (this.valleySnow > 0) melts = 1;
      this.valleySnow = Math.max(0, this.valleySnow - deltaSeconds * 0.28);
    } else if (raining > 0.3) {
      this.valleySnow = Math.min(1, this.valleySnow + deltaSeconds * 0.2);
    }
    // Water freezes slowly, and only when it is cold right down to it
    const freezing = this.line > LINE_COLD + 0.04 ? 1 : -1.3;
    this.ice = clamp(this.ice + freezing * deltaSeconds * 0.17);
    this.boatTime += deltaSeconds * (1 - this.iceAt(this.boatX()));
    this.melting += (melts - this.melting) * Math.min(1, deltaSeconds * 1.6);
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) {
      this.dial.update(deltaSeconds);
      this.updateSnow(deltaSeconds);
    }
    const { width, height, size, progress, ramp, seaY, mountainHeight, peakX, slope, icons, iconRadius, sun, cloud, handle } = this.layout();
    const coldness = clamp((this.line - LINE_COLD + 0.08) / 0.14);
    const [rising, drifting, falling, flowing] = this.steps(progress);
    const snowCover = this.valleySnow;
    // Rain water, and melted snow. When everything is frozen, nothing flows
    const river = Math.max(flowing * (1 - coldness), this.melting * 0.9);

    // Sky: darker while it rains
    const gloom = falling * 0.6;
    const sky = ctx.createLinearGradient(0, 0, 0, seaY);
    sky.addColorStop(0, blend([['#4fb0f5', (1 - coldness) * (1 - gloom)], ['#9db9d3', coldness * (1 - gloom) + 0.001], ['#7d8fa8', gloom]]));
    sky.addColorStop(1, blend([['#d9f3ff', (1 - coldness) * (1 - gloom)], ['#eaf1f8', coldness * (1 - gloom) + 0.001], ['#bccada', gloom]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    // Bluish cold air above the line, yellowish warm air below
    const air = ctx.createLinearGradient(0, 0, 0, seaY);
    const lineAt = clamp((this.line * height) / seaY, 0.06, 0.94);
    air.addColorStop(0, '#5a7cb800');
    air.addColorStop(lineAt - 0.05, '#5a7cb84c');
    air.addColorStop(Math.min(1, lineAt + 0.05), this.line * height > seaY ? '#5a7cb84c' : '#ffdd9680');
    air.addColorStop(1, this.line * height > seaY ? '#5a7cb84c' : '#ffdd9699');
    ctx.fillStyle = air;
    ctx.fillRect(0, 0, width, seaY);

    // Rainbow after warm rain
    const rainbow = ramp(0.68, 0.8) * (1 - ramp(0.88, 0.98)) * (1 - coldness) * 0.75;
    if (rainbow > 0) {
      ctx.save();
      ctx.globalAlpha = rainbow;
      ['#e8483f', '#f59331', '#ffd84a', '#55bd55', '#3f8fe8', '#8a5bd6'].forEach((color, index) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 0.022;
        ctx.beginPath();
        ctx.arc(width * 0.5, seaY, Math.min(width * 0.46, seaY * 0.68) - index * size * 0.021, Math.PI, TAU);
        ctx.stroke();
      });
      ctx.restore();
    }

    drawSun(ctx, sun.x, sun.y, sun.radius * (1 + 0.25 * rising), time, true);

    // Mountain, white from the top down to where it is cold
    const peakY = seaY - mountainHeight;
    ctx.fillStyle = '#8b86ad';
    ctx.beginPath();
    ctx.moveTo(peakX + slope * 0.55, seaY - mountainHeight * 0.62);
    ctx.lineTo(peakX + slope * 1.5, seaY);
    ctx.lineTo(peakX - slope * 0.4, seaY);
    ctx.fill();
    ctx.fillStyle = '#a19cc2';
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX + slope, seaY);
    ctx.lineTo(peakX - slope, seaY);
    ctx.fill();
    const snowDepth = this.mountainSnow;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    // Zigzag lower edge
    for (let corner = 0; corner <= 6; corner++) {
      const across = 1 - corner / 3;
      const depth = snowDepth * (corner % 2 === 0 ? 1 : 0.72);
      ctx.lineTo(peakX + across * slope * depth, peakY + mountainHeight * depth);
    }
    ctx.fill();

    // Snow above the line, rain below. A few are large, to watch what happens to them on the way
    for (const piece of this.falling) {
      const x = piece.x * width;
      const y = piece.y * height;
      const large = piece.seed % 7 === 0;
      if (piece.frozen > 0) {
        ctx.globalAlpha = piece.frozen;
        if (large) drawSnowflake(ctx, x, y, size * 0.026, piece.seed * 31 + 9, 0.85, time * 0.5 + piece.seed);
        else fillCircle(ctx, x, y, size * 0.0065, '#ffffff');
      }
      if (piece.frozen < 1) {
        ctx.globalAlpha = 1 - piece.frozen;
        if (large) {
          drawDrop(ctx, x, y, size * 0.018);
        } else {
          ctx.strokeStyle = '#3f8fe0';
          ctx.lineWidth = size * 0.005;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + size * 0.024);
          ctx.stroke();
        }
      }
      // A little sparkle at the moment it changes
      const changing = 1 - Math.abs(piece.frozen - 0.5) * 2;
      if (large && changing > 0) {
        ctx.globalAlpha = changing;
        for (let ray = 0; ray < 6; ray++) fillCircle(ctx, x + Math.cos((ray * TAU) / 6) * size * 0.035, y + Math.sin((ray * TAU) / 6) * size * 0.035, size * 0.004, '#fff3b0');
      }
      ctx.globalAlpha = 1;
    }

    // Sea
    const drawWater = (offset: number, color: string, speed: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let step = 0; step <= 40; step++) {
        const x = (step / 40) * width * 0.62;
        ctx.lineTo(x, seaY + offset + Math.sin(x / (size * 0.035) + time * speed) * size * 0.006 * (1 - this.iceAt(x)));
      }
      ctx.lineTo(width * 0.62, height);
      ctx.fill();
    };
    drawWater(0, '#5cb8f5', 1.5);
    // The ice closes around the boat, lifts it a little and holds it at an angle
    const boatX = this.boatX();
    const stuck = this.iceAt(boatX);
    ctx.save();
    ctx.translate(boatX, seaY - size * (0.03 + 0.024 * stuck) + Math.sin(time * 1.5) * size * 0.005 * (1 - stuck));
    ctx.rotate(-0.16 * stuck);
    drawEmoji(ctx, '⛵', 0, 0, size * 0.1);
    ctx.restore();
    drawWater(size * 0.025, '#2f8fe0', -1.2);
    drawEmoji(ctx, '🐠', width * (0.2 + 0.09 * Math.sin(time * 0.5)), seaY + (height - seaY) * 0.3, size * 0.055);
    if (this.ice > 0) {
      // Ice floats on top, thick at the shore and thin where it is new. Below it the water stays liquid,
      // so the fish can go on swimming
      const shoreX = width * 0.62;
      const thicknessAt = (x: number) => size * (0.012 + 0.036 * clamp((x / width) * 0.5 + 0.5)) * this.iceAt(x);
      const layer = (color: string, part: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(shoreX, seaY - size * 0.006);
        for (let step = 40; step >= 0; step--) {
          const x = (step / 40) * shoreX;
          if (this.iceAt(x) > 0) ctx.lineTo(x, seaY - size * 0.006);
        }
        for (let step = 0; step <= 40; step++) {
          const x = (step / 40) * shoreX;
          if (this.iceAt(x) > 0) ctx.lineTo(x, seaY - size * 0.006 + thicknessAt(x) * part);
        }
        ctx.fill();
      };
      layer('#d6ecfa', 1);
      layer('#ffffff', 0.32);
      ctx.strokeStyle = '#9cc8e6';
      ctx.lineWidth = size * 0.003;
      ctx.lineCap = 'round';
      for (let crack = 0; crack < 8; crack++) {
        const crackX = width * (0.03 + crack * 0.065);
        const thickness = thicknessAt(crackX);
        if (this.iceAt(crackX) < 0.9) continue;
        ctx.beginPath();
        ctx.moveTo(crackX, seaY + thickness * 0.15);
        ctx.lineTo(crackX + size * 0.012, seaY + thickness * 0.45);
        ctx.lineTo(crackX + size * 0.004, seaY + thickness * 0.78);
        ctx.stroke();
      }
      // Small floes swim in front of the edge, until they freeze together too
      for (let floe = 0; floe < 4; floe++) {
        const floeX = this.iceEdge() - size * (0.02 + floe * 0.055);
        if (floeX < 0) continue;
        const floeY = seaY + Math.sin(time * 1.6 + floe * 2) * size * 0.004;
        ctx.fillStyle = '#eef7fd';
        ctx.beginPath();
        ctx.roundRect(floeX - size * 0.018, floeY - size * 0.005, size * (0.036 - floe * 0.005), size * 0.011, size * 0.004);
        ctx.fill();
      }
    }

    // Meadow
    const grass = blend([['#79c653', 1 - snowCover], ['#f4f9ff', snowCover]]);
    ctx.fillStyle = grass;
    ctx.beginPath();
    ctx.moveTo(width * 0.34, height);
    ctx.quadraticCurveTo(width * 0.42, seaY + size * 0.02, width * 0.52, seaY + size * 0.005);
    ctx.quadraticCurveTo(width * 0.75, seaY - size * 0.05, width, seaY - size * 0.03);
    ctx.lineTo(width, height);
    ctx.fill();

    // River from the mountain to the sea. It swells once the rain has fallen or the snow melts
    const riverBed = [[peakX - slope * 0.1, seaY - mountainHeight * 0.45], [peakX + slope * 0.35, seaY - mountainHeight * 0.1], [width * 0.58, seaY - mountainHeight * 0.12], [width * 0.44, seaY + size * 0.06]];
    const riverPoint = (position: number) => {
      const rest = 1 - position;
      return [0, 1].map((axis) => rest ** 3 * riverBed[0][axis] + 3 * rest ** 2 * position * riverBed[1][axis] + 3 * rest * position ** 2 * riverBed[2][axis] + position ** 3 * riverBed[3][axis]);
    };
    const riverWidth = size * (0.007 + 0.028 * river);
    ctx.lineCap = 'round';
    for (let step = 0; step < 30; step++) {
      const [fromX, fromY] = riverPoint(step / 30);
      const [toX, toY] = riverPoint((step + 1) / 30);
      // Wider towards the sea
      ctx.lineWidth = riverWidth * (0.6 + (step / 30) * 0.9);
      ctx.strokeStyle = blend([['#3f9fec', 1 - this.ice + 0.001], ['#cfe7f8', this.ice]]);
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = river;
    for (let dropIndex = 0; dropIndex < 6; dropIndex++) {
      const [x, y] = riverPoint(wrap(time * 0.16 + dropIndex / 6, 1));
      if (river > 0) drawDrop(ctx, x, y - size * 0.008 + Math.sin(time * 8 + dropIndex) * size * 0.003, size * 0.019, '#1f7fd6');
    }
    ctx.restore();

    // Pines and house
    for (const [x, depth, treeSize] of [[0.66, 0.05, 0.1], [0.72, 0.1, 0.12], [0.95, 0.07, 0.13]]) {
      drawPine(ctx, width * x, seaY + size * depth, size * treeSize, snowCover);
    }
    drawHouse(ctx, width * 0.84, seaY + size * 0.09, size * 0.12, snowCover, false);
    // The child wears what fits the weather down here
    drawChild(ctx, width * 0.765, seaY + size * 0.165, size * 0.12, [coldness, 1 - coldness, 0, 0], time);
    const snowman = clamp((snowCover - 0.7) * 4);
    if (snowman > 0) drawEmoji(ctx, '⛄', width * 0.66, seaY + size * 0.125, size * 0.1 * snowman);

    // The sun warms the sea, and drops float up
    if (rising > 0) {
      ctx.save();
      ctx.globalAlpha = rising;
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      ctx.setLineDash([size * 0.035, size * 0.045]);
      ctx.lineDashOffset = -time * size * 0.12;
      for (const targetX of [0.07, 0.21, 0.35]) {
        const hitX = width * targetX;
        const hitY = seaY - size * 0.02;
        const direction = Math.atan2(hitY - sun.y, hitX - sun.x);
        ctx.beginPath();
        ctx.moveTo(sun.x + Math.cos(direction) * sun.radius * 1.9, sun.y + Math.sin(direction) * sun.radius * 1.9);
        ctx.lineTo(hitX, hitY);
        ctx.stroke();
        // Water takes the sunlight in and gets warm. White ice throws it back like a mirror
        const mirrored = this.iceAt(hitX);
        if (mirrored === 0) continue;
        const reach = size * 0.34;
        const endX = hitX + Math.cos(direction) * reach;
        const endY = hitY - Math.sin(direction) * reach;
        const fading = ctx.createLinearGradient(hitX, hitY, endX, endY);
        fading.addColorStop(0, '#fff3a8');
        fading.addColorStop(1, '#fff3a800');
        ctx.save();
        ctx.globalAlpha = rising * mirrored;
        ctx.strokeStyle = fading;
        ctx.beginPath();
        ctx.moveTo(hitX, hitY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Glitters where it hits
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.translate(hitX, seaY - size * 0.008);
        const glitter = size * 0.03 * (0.75 + 0.25 * Math.sin(time * 7 + targetX * 40));
        ctx.beginPath();
        for (let corner = 0; corner < 8; corner++) {
          const away = corner % 2 === 0 ? glitter : glitter * 0.28;
          ctx.lineTo(Math.cos((corner * TAU) / 8) * away, Math.sin((corner * TAU) / 8) * away);
        }
        ctx.fill();
        ctx.restore();
      }
      ctx.setLineDash([]);
      for (let dropIndex = 0; dropIndex < 20; dropIndex++) {
        const rise = wrap(time * 0.17 + ((dropIndex * 7) % 20) / 20, 1);
        const startX = width * (0.025 + (0.35 * dropIndex) / 19);
        // Straight up, only swaying a little
        const x = startX + Math.sin(time * 2 + dropIndex * 1.7) * size * 0.012;
        const y = seaY + (cloud.y - seaY) * rise;
        // Nothing evaporates through the ice
        ctx.globalAlpha = rising * (1 - this.iceAt(startX)) * clamp(rise * 8) * clamp((1 - rise) * 5);
        // The higher, the paler: water turns into something you can hardly see
        drawDrop(ctx, x, y, size * 0.02 * (1 - rise * 0.35), blend([['#3fa4f0', 1 - rise], ['#d5efff', rise]]));
      }
      ctx.restore();
    }

    // Wind pushes the cloud
    if (drifting > 0) {
      ctx.save();
      ctx.globalAlpha = drifting * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      for (const [row, delay] of [[-0.5, 0], [0.05, 0.35], [0.6, 0.7]]) {
        const gust = wrap(time * 0.7 + delay, 1);
        const windX = cloud.x - cloud.radius * (2.7 - gust * 0.7);
        const windY = cloud.y + row * cloud.radius;
        ctx.globalAlpha = drifting * Math.sin(gust * Math.PI);
        ctx.beginPath();
        ctx.moveTo(windX - cloud.radius * 0.7, windY);
        ctx.lineTo(windX, windY);
        ctx.arc(windX, windY - cloud.radius * 0.15, cloud.radius * 0.15, Math.PI / 2, -Math.PI * 0.9, true);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cloud: many drops huddled together. White first, grey when it is full
    if (cloud.amount > 0.01) {
      const heaviness = ramp(0.36, 0.52);
      const bob = Math.sin(time * 1.1) * size * 0.006;
      if (cloud.amount > 0.3) drawGlow(ctx, cloud.x, cloud.y + bob, cloud.radius * 1.1, time, 0.6);
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4);
      ctx.translate(cloud.x, cloud.y + bob);
      ctx.scale(cloud.radius, cloud.radius);
      for (const [color, shift] of rows([[blend([['#d3e4f2', 1 - heaviness], ['#75839c', heaviness]]), 0.09], [blend([['#ffffff', 1 - heaviness], ['#a3b0c6', heaviness]]), 0]])) {
        for (const [x, y, radius] of [[-0.85, 0.15, 0.45], [-0.4, -0.2, 0.55], [0.15, -0.35, 0.65], [0.7, -0.05, 0.5], [1.05, 0.25, 0.33], [-0.2, 0.2, 0.5], [0.4, 0.22, 0.48]]) fillCircle(ctx, x, y + shift, radius, color);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4) * 0.55;
      [[-0.85, 0.2], [-0.55, -0.3], [0.15, -0.65], [0.65, -0.25], [0.95, 0.25], [-0.45, 0.42], [0.55, 0.45]].forEach(([x, y], index) => {
        drawDrop(ctx, cloud.x + (x + Math.sin(time * 1.3 + index * 2) * 0.05) * cloud.radius, cloud.y + bob + (y + Math.cos(time * 1.6 + index) * 0.04) * cloud.radius, size * 0.013);
      });
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4);
      drawFace(ctx, cloud.x + cloud.radius * 0.08, cloud.y + bob, cloud.radius * 0.6, cloud.x, seaY, time);
      ctx.restore();
    }

    // The line of 0 degrees and its handle
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = size * 0.007;
    ctx.lineCap = 'round';
    ctx.setLineDash([size * 0.018, size * 0.028]);
    ctx.beginPath();
    ctx.moveTo(size * 0.02, handle.y);
    ctx.lineTo(handle.x - handle.radius, handle.y);
    ctx.stroke();
    ctx.setLineDash([]);
    drawGlow(ctx, handle.x, handle.y, handle.radius, time);
    ctx.fillStyle = '#ffffff';
    for (const direction of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(handle.x, handle.y + direction * handle.radius * 1.75);
      ctx.lineTo(handle.x - handle.radius * 0.42, handle.y + direction * handle.radius * 1.2);
      ctx.lineTo(handle.x + handle.radius * 0.42, handle.y + direction * handle.radius * 1.2);
      ctx.fill();
    }
    for (const [from, color] of rows([[Math.PI, '#4aa3e8'], [0, '#ff8a4a']])) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(handle.x, handle.y, handle.radius, from, from + Math.PI);
      ctx.fill();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = handle.radius * 0.12;
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, handle.radius, 0, TAU);
    ctx.stroke();
    drawLabel(ctx, '0°', handle.x + handle.radius * 0.08, handle.y + handle.radius * 0.05, handle.radius * 0.85);

    const currentStep = Math.floor(progress * 4) % 4;
    icons.forEach((icon, index) => {
      const active = index === currentStep;
      fillCircle(ctx, icon.x, icon.y, iconRadius * (active ? 1.15 : 1), active ? '#ffe36b' : '#d3e1f0e6');
      drawEmoji(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.25);
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  locate(): Spot {
    return this.layout().cloud;
  }

  // The cloud can be entered as soon as there is enough of it
  zoomTarget(x: number, y: number) {
    const { cloud } = this.layout();
    return cloud.amount > 0.3 && Math.hypot(cloud.x - x, cloud.y - y) < cloud.radius * 1.3 ? 'cloud' : null;
  }

  touchables() {
    const { icons, iconRadius, sun, cloud, handle } = this.layout();
    return [
      { x: handle.x, y: handle.y, reach: handle.radius * 1.3, drag: true },
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: sun.x, y: sun.y, reach: sun.radius * 1.4 },
      { x: cloud.x, y: cloud.y, reach: cloud.amount > 0.3 ? cloud.radius * 1.3 : 0 },
    ];
  }

  down(x: number, y: number) {
    const { icons, iconRadius, sun, handle } = this.layout();
    // A bit more room above and below, where the arrows are
    if (Math.hypot(handle.x - x, (handle.y - y) * 0.75) < handle.radius * 1.4) {
      this.movingLine = true;
      return;
    }
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    // The sun starts the warming
    let target = icon?.angle ?? null;
    if (Math.hypot(sun.x - x, sun.y - y) < sun.radius * 1.4) target = icons[0].angle;
    if (icon) target = icon.angle;
    this.scrub = { startX: x, angle: this.dial.angle, target, opensCloud: target === null && this.zoomTarget(x, y) !== null };
  }

  move(x: number, y: number) {
    if (this.movingLine) {
      this.lineGoal = clamp(y / view.height, LINE_TOP, LINE_BOTTOM);
      return;
    }
    // Swiping sideways moves the journey forwards and backwards
    if (!this.scrub || (this.dial.dragAngle === null && Math.abs(x - this.scrub.startX) < 10)) return;
    this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  }

  up() {
    const { scrub } = this;
    const swiped = this.dial.dragAngle !== null;
    this.cancel();
    if (!scrub || swiped) return;
    if (scrub.opensCloud) {
      goTo('cloud', 'in');
    } else if (scrub.target !== null) {
      this.dial.sendTo(scrub.target);
      playPop(400, 800);
    }
  }

  cancel() {
    this.movingLine = false;
    this.scrub = null;
    this.dial.dragAngle = null;
  }
}

export const weatherScene = new WeatherScene();
