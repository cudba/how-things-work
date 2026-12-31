import { EARTH_INDEX } from '../content/planets';
import { blend } from '../core/color';
import { createDial } from '../core/dial';
import { clamp, TAU, wrap } from '../core/math';
import { playPop } from '../core/sound';
import { view } from '../core/state';
import { type Context, rows, type Scene } from '../core/types';
import { drawEmoji, drawFace, drawSun, fillCircle } from '../drawing/basics';
import { drawHouse } from '../drawing/house';
import { FLAKES } from '../drawing/scatter';

// One round of the dial is one journey: sea -> cloud -> rain or snow -> river -> sea
class WeatherScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  dial = createDial(0, TAU / 26);
  cold = false;
  coldness = 0;
  scrub: { startX: number; angle: number; target: number | null } | null = null;
  toggleTemperature() {
    this.cold = !this.cold;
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
    const cloudAmount = ramp(0.03, 0.24) * (1 - ramp(0.6, 0.8));
    const iconRadius = clamp(size * 0.05, 22, 40);
    // Next to the play button on narrow screens
    const iconsX = Math.max(width / 2, 100 + iconRadius * 4.9);
    const icons = ['☀️', '☁️', this.cold ? '🌨️' : '🌧️', '💧'].map((icon, index) => ({
      icon, angle: ((index + 0.5) / 4) * TAU, x: iconsX + (index - 1.5) * iconRadius * 2.5, y: height - iconRadius * 1.7,
    }));
    return {
      width, height, size, progress, ramp, seaY, mountainHeight, icons, iconRadius,
      sun: { x: width * 0.66, y: height * 0.13, radius: size * 0.075 },
      cloud: { x: width * (0.24 + 0.47 * ramp(0.25, 0.48)), y: seaY - mountainHeight - size * 0.15, radius: size * 0.17 * (0.35 + 0.65 * cloudAmount), amount: cloudAmount },
    };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    this.dial.update(deltaSeconds);
    this.coldness += ((this.cold ? 1 : 0) - this.coldness) * Math.min(1, deltaSeconds * 2);
    const { coldness } = this;
    const { width, height, size, progress, ramp, seaY, mountainHeight, icons, iconRadius, sun, cloud } = this.layout();
    // How strongly each of the four steps is happening; neighbours overlap a little
    const [rising, drifting, falling, flowing] = [0, 1, 2, 3].map((index) => {
      const distance = Math.abs(wrap(progress - (index + 0.5) / 4 + 0.5, 1) - 0.5);
      return clamp((0.165 - distance) / 0.06);
    });
    const snowCover = coldness * ramp(0.52, 0.72) * (1 - ramp(0.78, 0.97));

    // A drop of water with a face, so the same little friends can be followed around
    const drawDrop = (x: number, y: number, dropSize: number, color: string = '#3fa4f0') => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - dropSize * 1.7);
      ctx.quadraticCurveTo(x + dropSize * 0.35, y - dropSize * 0.9, x + dropSize * 0.87, y - dropSize * 0.5);
      ctx.arc(x, y, dropSize, -Math.PI / 6, Math.PI * 7 / 6);
      ctx.quadraticCurveTo(x - dropSize * 0.35, y - dropSize * 0.9, x, y - dropSize * 1.7);
      ctx.fill();
      for (const side of [-1, 1]) {
        fillCircle(ctx, x + side * dropSize * 0.35, y - dropSize * 0.12, dropSize * 0.24, '#fff');
        fillCircle(ctx, x + side * dropSize * 0.35, y - dropSize * 0.12, dropSize * 0.13, '#22264a');
      }
      ctx.strokeStyle = '#22264a';
      ctx.lineWidth = dropSize * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + dropSize * 0.2, dropSize * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    };

    // Sky: darker while it rains
    const gloom = falling * 0.6;
    const sky = ctx.createLinearGradient(0, 0, 0, seaY);
    sky.addColorStop(0, blend([['#4fb0f5', (1 - coldness) * (1 - gloom)], ['#9db9d3', coldness * (1 - gloom) + 0.001], ['#7d8fa8', gloom]]));
    sky.addColorStop(1, blend([['#d9f3ff', (1 - coldness) * (1 - gloom)], ['#eaf1f8', coldness * (1 - gloom) + 0.001], ['#bccada', gloom]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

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

    // Mountain with snow on top; more snow after a snowfall
    const peakX = width * 0.77;
    const peakY = seaY - mountainHeight;
    const slope = Math.min(width * 0.32, mountainHeight * 1.15);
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
    const snowDepth = 0.2 + 0.6 * snowCover;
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

    // Rain or snow, in front of the mountain and behind the meadow
    if (falling > 0) {
      ctx.save();
      ctx.globalAlpha = falling;
      const top = cloud.y + cloud.radius * 0.4;
      FLAKES.forEach((flake, index) => {
        const snowing = index / FLAKES.length < coldness;
        const fall = wrap(flake.y + time * (snowing ? 0.16 : 0.75) * flake.speed, 1);
        const x = cloud.x + (flake.x - 0.5) * size * 0.46 + (snowing ? Math.sin(time * 1.5 + flake.phase) * size * 0.02 : 0);
        const y = top + (seaY - top) * fall;
        if (snowing) {
          fillCircle(ctx, x, y, size * 0.007 * flake.size, '#ffffff');
        } else if (index % 9 === 0) {
          drawDrop(x, y, size * 0.017);
        } else {
          ctx.strokeStyle = '#3f8fe0';
          ctx.lineWidth = size * 0.005;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + size * 0.025);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Sea
    const drawWater = (offset: number, color: string, speed: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let step = 0; step <= 40; step++) {
        const x = (step / 40) * width * 0.62;
        ctx.lineTo(x, seaY + offset + Math.sin(x / (size * 0.035) + time * speed) * size * 0.006);
      }
      ctx.lineTo(width * 0.62, height);
      ctx.fill();
    };
    drawWater(0, '#5cb8f5', 1.5);
    const boatX = width * (0.17 + 0.05 * Math.sin(time * 0.3));
    drawEmoji(ctx, '⛵', boatX, seaY - size * 0.03 + Math.sin(time * 1.5) * size * 0.005, size * 0.1);
    drawWater(size * 0.025, '#2f8fe0', -1.2);
    drawEmoji(ctx, '🐠', width * (0.2 + 0.09 * Math.sin(time * 0.5)), seaY + (height - seaY) * 0.3, size * 0.055);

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
    const river = [[peakX - slope * 0.1, seaY - mountainHeight * 0.45], [peakX + slope * 0.35, seaY - mountainHeight * 0.1], [width * 0.58, seaY - mountainHeight * 0.12], [width * 0.44, seaY + size * 0.06]];
    const riverPoint = (position: number) => {
      const rest = 1 - position;
      return [0, 1].map((axis) => rest ** 3 * river[0][axis] + 3 * rest ** 2 * position * river[1][axis] + 3 * rest * position ** 2 * river[2][axis] + position ** 3 * river[3][axis]);
    };
    const riverWidth = size * (0.007 + 0.028 * flowing);
    ctx.lineCap = 'round';
    for (let step = 0; step < 30; step++) {
      const [fromX, fromY] = riverPoint(step / 30);
      const [toX, toY] = riverPoint((step + 1) / 30);
      // Wider towards the sea
      ctx.lineWidth = riverWidth * (0.6 + (step / 30) * 0.9);
      ctx.strokeStyle = '#3f9fec';
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = flowing;
    for (let dropIndex = 0; dropIndex < 6; dropIndex++) {
      const [x, y] = riverPoint(wrap(time * 0.16 + dropIndex / 6, 1));
      if (flowing > 0) drawDrop(x, y - size * 0.008 + Math.sin(time * 8 + dropIndex) * size * 0.003, size * 0.019, '#1f7fd6');
    }
    ctx.restore();

    // Pines and house
    for (const [x, depth, treeSize] of [[0.66, 0.05, 0.1], [0.72, 0.1, 0.12], [0.95, 0.07, 0.13]]) {
      const treeX = width * x;
      const treeY = seaY + size * depth;
      const treeHeight = size * treeSize;
      ctx.fillStyle = '#7a5038';
      ctx.fillRect(treeX - treeHeight * 0.06, treeY - treeHeight * 0.15, treeHeight * 0.12, treeHeight * 0.2);
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = blend([['#2f8a4a', 1 - snowCover * 0.75], ['#ffffff', snowCover * 0.75]]);
        ctx.beginPath();
        ctx.moveTo(treeX, treeY - treeHeight * (0.65 + layer * 0.22));
        ctx.lineTo(treeX + treeHeight * (0.34 - layer * 0.07), treeY - treeHeight * (0.12 + layer * 0.24));
        ctx.lineTo(treeX - treeHeight * (0.34 - layer * 0.07), treeY - treeHeight * (0.12 + layer * 0.24));
        ctx.fill();
      }
    }
    drawHouse(ctx, width * 0.84, seaY + size * 0.09, size * 0.12, snowCover, false);

    // The sun warms the sea, and drops float up
    if (rising > 0) {
      ctx.save();
      ctx.globalAlpha = rising;
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      ctx.setLineDash([size * 0.035, size * 0.045]);
      ctx.lineDashOffset = -time * size * 0.12;
      for (const targetX of [0.07, 0.2, 0.33]) {
        const direction = Math.atan2(seaY - sun.y, width * targetX - sun.x);
        ctx.beginPath();
        ctx.moveTo(sun.x + Math.cos(direction) * sun.radius * 1.9, sun.y + Math.sin(direction) * sun.radius * 1.9);
        ctx.lineTo(width * targetX, seaY - size * 0.02);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let dropIndex = 0; dropIndex < 12; dropIndex++) {
        const rise = wrap(time * 0.17 + dropIndex / 12, 1);
        const startX = width * (0.05 + 0.34 * FLAKES[dropIndex].x);
        const x = startX + (cloud.x - startX) * rise ** 2 * 0.75 + Math.sin(time * 2 + dropIndex * 1.7) * size * 0.012;
        const y = seaY + (cloud.y - seaY) * rise;
        ctx.globalAlpha = rising * clamp(rise * 8) * clamp((1 - rise) * 5);
        // The higher, the paler: water turns into something you can hardly see
        drawDrop(x, y, size * 0.02 * (1 - rise * 0.35), blend([['#3fa4f0', 1 - rise], ['#d5efff', rise]]));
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
        drawDrop(cloud.x + (x + Math.sin(time * 1.3 + index * 2) * 0.05) * cloud.radius, cloud.y + bob + (y + Math.cos(time * 1.6 + index) * 0.04) * cloud.radius, size * 0.013);
      });
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4);
      drawFace(ctx, cloud.x + cloud.radius * 0.08, cloud.y + bob, cloud.radius * 0.6, cloud.x, seaY, time);
      ctx.restore();
    }

    const currentStep = Math.floor(progress * 4) % 4;
    icons.forEach((icon, index) => {
      const active = index === currentStep;
      fillCircle(ctx, icon.x, icon.y, iconRadius * (active ? 1.15 : 1), active ? '#ffe36b' : '#ffffffb0');
      drawEmoji(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.25);
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, sun, cloud } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: sun.x, y: sun.y, reach: sun.radius * 1.4 },
      { x: cloud.x, y: cloud.y, reach: cloud.amount > 0.2 ? cloud.radius * 1.2 : 0 },
    ];
  }

  down(x: number, y: number) {
    const { icons, iconRadius, sun, cloud } = this.layout();
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    // The sun starts the warming, the cloud lets it rain
    let target = icon?.angle ?? null;
    if (Math.hypot(sun.x - x, sun.y - y) < sun.radius * 1.4) target = icons[0].angle;
    if (cloud.amount > 0.2 && Math.hypot(cloud.x - x, cloud.y - y) < cloud.radius * 1.2) target = icons[2].angle;
    if (icon) target = icon.angle;
    this.scrub = { startX: x, angle: this.dial.angle, target };
  }

  move(x: number) {
    // Swiping sideways moves the journey forwards and backwards
    if (!this.scrub || (this.dial.dragAngle === null && Math.abs(x - this.scrub.startX) < 10)) return;
    this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  }

  up() {
    if (this.scrub?.target != null && this.dial.dragAngle === null) {
      this.dial.sendTo(this.scrub.target);
      playPop(400, 800);
    }
    this.cancel();
  }

  cancel() {
    this.scrub = null;
    this.dial.dragAngle = null;
  }
}

export const weatherScene = new WeatherScene();
