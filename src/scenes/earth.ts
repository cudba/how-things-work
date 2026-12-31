import { EARTH_INDEX, MOON, PLANETS } from '../content/planets';
import { TOPICS } from '../content/topics';
import { language, planetNames } from '../core/language';
import { clamp, DEGREE, TAU } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop, playRocketRoar } from '../core/sound';
import { app, view } from '../core/state';
import type { Context, Scene, Spot } from '../core/types';
import { drawEmoji, drawGlow, drawLabel, drawSpace, fillCircle } from '../drawing/basics';
import { drawGlobe } from '../drawing/globe';
import { drawRocket } from '../drawing/rocket';
import { drawSatellite } from '../drawing/satellite';

class EarthScene implements Scene {
  parent = 'solar';
  parentIcon = '☀️';
  planetIndex = EARTH_INDEX;
  pressed: string | null = null;
  layout(time: number) {
    const { width, height } = view;
    const radius = Math.min(width, height) * 0.24;
    const centerX = width / 2;
    const centerY = height / 2;
    const moonAngle = 0.5 + time * 0.12;
    // Same size as the round page buttons in the corners
    const cornerButton = clamp(Math.min(width, height) * 0.11, 60, 92);
    const portrait = height >= width;
    const topicRadius = clamp(Math.min(width, height) * 0.07, 28, 50);
    // Upright: a row at the bottom between the arrows. Wide: a column on the right between the corner buttons
    const topics = TOPICS.map((topic, index) => {
      const place = (index - (TOPICS.length - 1) / 2) * topicRadius * (portrait ? 2.9 : 3.3);
      return portrait
        ? { ...topic, radius: topicRadius, x: centerX + place, y: height - 20 - cornerButton / 2 }
        : { ...topic, radius: topicRadius, x: width - 16 - cornerButton / 2, y: centerY + place };
    });
    return {
      centerX, centerY, radius, topics,
      moon: { x: centerX + Math.cos(moonAngle) * radius * 1.65, y: centerY - Math.sin(moonAngle) * radius * 1.65, radius: radius * 0.27 },
      // Two tilted rings around the earth; the lower half of each passes in front of it
      satellites: [[0.7, -0.35, 0.36, 0], [-0.5, 0.4, 0.55, 2.4]].map(([speed, tilt, flatness, start]) => {
        const angle = start + time * speed;
        const alongX = Math.cos(angle) * radius * 1.28;
        const alongY = Math.sin(angle) * radius * 1.28 * flatness;
        return { x: centerX + alongX * Math.cos(tilt) - alongY * Math.sin(tilt), y: centerY + alongX * Math.sin(tilt) + alongY * Math.cos(tilt), inFront: Math.sin(angle) > 0, size: radius * 0.13 };
      }),
      rocket: this.rocketAt(time, centerX, centerY, radius),
    };
  }

  launchedAt: number | null = null;
  lastBeep: number | null = null;
  signals = [-10, -10];
  // Countdown on the ground, then straight up. Shortly after, the view changes to the inside of the rocket
  rocketAt(time: number, centerX: number, centerY: number, radius: number) {
    const countdownTime = 3;
    const padAngle = 225 * DEGREE;
    const length = radius * 0.3;
    const at = (distance: number) => ({ x: centerX + Math.cos(padAngle) * radius * distance, y: centerY - Math.sin(padAngle) * radius * distance, heading: -padAngle, length });
    const elapsed = this.launchedAt === null ? Infinity : time - this.launchedAt;
    const risingTime = elapsed - countdownTime;
    // Also when somebody left during the countdown and comes back later
    if (risingTime > 2) return { ...at(0.98), thrust: 0, countdown: null, flying: false, boarding: false };
    if (risingTime < 0) {
      const spot = at(0.98);
      const shake = Math.sin(time * 60) * radius * 0.006 * (elapsed / countdownTime);
      return { ...spot, x: spot.x + shake, thrust: elapsed > 2 ? (elapsed - 2) * 0.6 : 0, countdown: 3 - Math.floor(elapsed), flying: true, boarding: false };
    }
    return { ...at(0.98 + 0.22 * risingTime ** 2), thrust: 1, countdown: null, flying: true, boarding: risingTime > 1.2 };
  }

  locate(sceneName: string) {
    const { topics, moon, rocket } = this.layout(app.clock);
    // The round window of the rocket
    if (sceneName === 'flight') return { x: rocket.x + Math.cos(rocket.heading) * rocket.length * 0.54, y: rocket.y + Math.sin(rocket.heading) * rocket.length * 0.54, radius: rocket.length * 0.12 };
    return topics.find((topic) => topic.views.some((topicView) => topicView.name === sceneName)) ?? moon;
  }

  draw(ctx: Context, time: number) {
    const { centerX, centerY, radius, topics, moon, satellites, rocket } = this.layout(time);
    if (!rocket.flying) this.launchedAt = null;
    if (rocket.countdown !== this.lastBeep && this.launchedAt !== null) {
      if (rocket.countdown === null) playRocketRoar();
      else playPop(520, 500, 0.2);
    }
    this.lastBeep = rocket.countdown;
    const drawSatellites = (inFront: boolean) => satellites.forEach((satellite, index) => {
      if (satellite.inFront !== inFront) return;
      const towardEarth = Math.atan2(centerY - satellite.y, centerX - satellite.x);
      // Radio waves to the earth after a tap
      const signalAge = time - this.signals[index];
      for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
        const progress = signalAge * 1.2 - waveIndex * 0.35;
        if (progress <= 0 || progress >= 1) continue;
        ctx.strokeStyle = '#ffe36b';
        ctx.lineWidth = 4 * (1 - progress) + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(satellite.x, satellite.y, satellite.size * (1 + progress * 4), towardEarth - 0.5, towardEarth + 0.5);
        ctx.stroke();
      }
      drawGlow(ctx, satellite.x, satellite.y, satellite.size * 0.8, time + index * 2, 0.35);
      drawSatellite(ctx, satellite.x, satellite.y, satellite.size, towardEarth - Math.PI / 2, time);
    });
    drawSpace(ctx, { x: 0, y: 0, width: view.width, height: view.height }, time);
    ctx.strokeStyle = '#ffffff30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.65, 0, TAU);
    ctx.stroke();
    drawSatellites(false);
    drawGlobe(ctx, PLANETS[EARTH_INDEX], centerX, centerY, radius, time * 0.2, { angle: Math.PI, depth: 0.12, color: '#080b2cb8' });
    drawGlobe(ctx, MOON, moon.x, moon.y, moon.radius, 0, { angle: Math.PI, depth: 0.4 });
    drawGlow(ctx, moon.x, moon.y, moon.radius, time);
    drawLabel(ctx, planetNames[EARTH_INDEX], centerX, centerY + radius * 1.22, radius * 0.24);
    drawSatellites(true);
    // Around the middle of the waiting rocket
    if (!rocket.flying) drawGlow(ctx, rocket.x + Math.cos(rocket.heading) * rocket.length * 0.5, rocket.y + Math.sin(rocket.heading) * rocket.length * 0.5, rocket.length * 0.55, time + 1.5);
    drawRocket(ctx, rocket.x, rocket.y, rocket.heading, rocket.length, rocket.thrust, time);
    if (rocket.countdown !== null) drawLabel(ctx, String(rocket.countdown), centerX, centerY, radius * 0.75);
    if (rocket.boarding && !app.leavingName) goTo('flight', 'in');

    for (const topic of topics) {
      fillCircle(ctx, topic.x, topic.y, topic.radius, '#ffffff');
      drawEmoji(ctx, topic.icon, topic.x, topic.y, topic.radius * 1.25);
      drawLabel(ctx, topic.labels[language], topic.x, topic.y - topic.radius * 1.4, topic.radius * 0.52);
    }
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { topics, moon, satellites, rocket } = this.layout(app.clock);
    return [
      ...topics.map(({ x, y, radius }) => ({ x, y, reach: radius * 1.15 })),
      { x: moon.x, y: moon.y, reach: moon.radius * 1.3 },
      { x: rocket.x + Math.cos(rocket.heading) * rocket.length * 0.5, y: rocket.y + Math.sin(rocket.heading) * rocket.length * 0.5, reach: Math.max(rocket.length * 0.7, 30) },
      ...satellites.map(({ x, y, size }) => ({ x, y, reach: Math.max(size, 24) })),
    ];
  }

  down(x: number, y: number) {
    const { topics, moon, satellites, rocket } = this.layout(app.clock);
    const topic = topics.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < candidate.radius * 1.15);
    const rocketX = rocket.x + Math.cos(rocket.heading) * rocket.length * 0.5;
    const rocketY = rocket.y + Math.sin(rocket.heading) * rocket.length * 0.5;
    const rocketDistance = Math.hypot(rocketX - x, rocketY - y);
    const satelliteIndex = satellites.findIndex((satellite) => Math.hypot(satellite.x - x, satellite.y - y) < Math.max(satellite.size, 28));
    if (topic) this.pressed = topic.views[0].name;
    else if (rocketDistance < Math.max(rocket.length * 0.7, 34) && rocketDistance < Math.hypot(moon.x - x, moon.y - y)) this.pressed = 'rocket';
    else if (satelliteIndex >= 0) this.pressed = `satellite${satelliteIndex}`;
    else if (Math.hypot(moon.x - x, moon.y - y) < Math.max(moon.radius * 1.6, 44)) this.pressed = 'moon';
    else this.pressed = null;
  }

  up() {
    if (this.pressed === 'rocket') {
      this.launchedAt ??= app.clock;
    } else if (this.pressed?.startsWith('satellite')) {
      this.signals[Number(this.pressed.slice('satellite'.length))] = app.clock;
      playPop(900, 1300, 0.12);
    } else if (this.pressed) {
      goTo(this.pressed, 'in');
    }
    this.pressed = null;
  }

  cancel() {
    this.pressed = null;
  }

  // Only things close to the fingers; pinching the globe itself just enlarges it for a moment
  zoomTarget(x: number, y: number) {
    const { topics, moon } = this.layout(app.clock);
    const near = (spot: Spot) => Math.hypot(spot.x - x, spot.y - y) < Math.max(spot.radius * 1.5, 50);
    return topics.find(near)?.views[0].name ?? (near(moon) ? 'moon' : null);
  }
}

export const earthScene = new EarthScene();
