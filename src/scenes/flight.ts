import { EARTH_INDEX, MOON, PLANETS } from '../content/planets';
import { language, MOON_NAMES, planetNames } from '../core/language';
import { clamp, shortestTurn, TAU, wrap } from '../core/math';
import { goTo } from '../core/navigation';
import { playPop, playRocketRoar } from '../core/sound';
import { app, view } from '../core/state';
import type { Body, Context, Scene } from '../core/types';
import { drawGlow, drawLabel, drawSun, fillCircle } from '../drawing/basics';
import { drawGlobe, drawPlanetMoons, PATH_DEPTH, PATH_OPENING } from '../drawing/globe';
import { drawRocket3D } from '../drawing/rocket';
import { FLAKES, STARS } from '../drawing/scatter';

// All stops on one line, ordered by their distance to the sun. position 1 apart = one planet further
interface FlightStop { name: string; body: Body; position: number; label: string; relativeSize: number }
const FLIGHT_STOPS: FlightStop[] = PLANETS.map((body, index) => ({ name: `planet${index}`, body, position: index, label: planetNames[index], relativeSize: body.size / 4.6 }));
FLIGHT_STOPS.splice(EARTH_INDEX + 1, 0, { name: 'moon', body: MOON, position: EARTH_INDEX + 0.5, label: MOON_NAMES[language], relativeSize: 0.3 });

// Where the rocket lands. At home that is the earth view it started from
const landingOf = (stop: FlightStop): string => (stop.name === 'moon' ? 'landingMoon' : stop.position === EARTH_INDEX ? stop.name : stop.name.replace('planet', 'landing'));

// How far in front of a stop the rocket waits
const FLIGHT_WAIT = 0.3;

class FlightScene implements Scene {
  parent = `planet${EARTH_INDEX}`;
  parentIcon = '🌍';
  position = EARTH_INDEX;
  // 1 = away from the sun, -1 = towards it
  direction = 1;
  destination: number | null = null;
  trip: { from: number; to: number; elapsed: number; duration: number } | null = null;
  // swing: half a round of the camera around the planet. Otherwise turning the rocket around
  turn: { progress: number; swapped: boolean; swing: boolean; newDirection: number } | null = null;
  speed = 0;
  starTravel = 0;
  // Where the finger has moved the camera, around the planet or, while flying, around the rocket
  orbit = { yaw: 0, pitch: 0 };
  touch: { startX: number; startY: number; x: number; y: number; moved: boolean; button: number | null; open: string | null; inWindow: boolean } | null = null;
  // How far each stop has moved out of the way: 0 = straight ahead, 1 = passes beside the window
  aside = FLIGHT_STOPS.map(() => 1);
  // 1 = moved out of the shadow of the destination, so it can be seen in the background
  beyond = FLIGHT_STOPS.map(() => 0);
  // 0 = right in front of the camera, 1 = circling the planet
  circling = 0;
  circleAngle = Math.PI / 2;
  queued: number | null = null;
  // Coming back from a landing: still at the same planet, with everything as it was
  returning = false;
  returnFrom() {
    this.returning = true;
  }

  enter() {
    if (this.returning) {
      this.returning = false;
      this.touch = null;
      return;
    }
    Object.assign(this, { position: EARTH_INDEX + 0.02, direction: 1, destination: null, trip: null, turn: null, speed: 0, touch: null, circling: 0, circleAngle: Math.PI / 2, queued: null });
    this.beyond.fill(0);
    this.orbit = { yaw: 0, pitch: 0 };
    this.aside.fill(1);
    this.flyTo(FLIGHT_STOPS.findIndex((stop) => stop.name === 'moon'));
  }

  flyTo(stopIndex: number) {
    if (this.turn) {
      // Finishes the turn first
      this.queued = stopIndex;
      return;
    }
    if (stopIndex === this.destination) return;
    const stop = FLIGHT_STOPS[stopIndex];
    const newDirection = stop.position > this.position ? 1 : -1;
    // Too close to stop in front of it, or behind us: turn around first
    const ahead = (stop.position - this.position) * this.direction;
    this.destination = stopIndex;
    this.trip = null;
    playRocketRoar();
    if (ahead > FLIGHT_WAIT) this.startTrip();
    else this.turn = { progress: 0, swapped: false, swing: false, newDirection: ahead > 0 ? -this.direction : newDirection };
  }

  startTrip() {
    if (this.destination === null) return;
    const to = FLIGHT_STOPS[this.destination].position - this.direction * FLIGHT_WAIT;
    this.trip = { from: this.position, to, elapsed: 0, duration: Math.min(3 + Math.abs(to - this.position), 8.5) };
  }

  layout() {
    const { width, height } = view;
    const portrait = height >= width;
    const buttonRadius = clamp(Math.min(width, height) * 0.062, 23, 40);
    const buttonRows = portrait ? 2 : 1;
    const dashHeight = buttonRadius * (3.3 * buttonRows + 0.8);
    const windowHeight = height - dashHeight;
    const spacing = Math.min(buttonRadius * 2.7, (width - 24) / (portrait ? 5 : FLIGHT_STOPS.length));
    const buttons = FLIGHT_STOPS.map((_, index) => {
      const row = portrait && index >= 5 ? 1 : 0;
      const [inRow, rowLength] = portrait ? (row === 0 ? [index, 5] : [index - 5, FLIGHT_STOPS.length - 5]) : [index, FLIGHT_STOPS.length];
      return { x: width / 2 + (inRow - (rowLength - 1) / 2) * spacing, y: windowHeight + buttonRadius * (1.65 + row * 3.3) };
    });
    const size = Math.min(width, windowHeight);
    const centerX = width / 2;
    const centerY = windowHeight * 0.42;
    const baseRadiusOf = (stop: FlightStop) => size * (0.1 + 0.09 * stop.relativeSize) * (stop.body.ring ? 0.8 : 1);
    const goal = this.destination === null ? null : FLIGHT_STOPS[this.destination];
    // Real space around the destination: x right, y up, z away from us, in screen pixels at the destination.
    // The camera is cameraDistance in front of it
    const cameraDistance = size * 1.2;
    const blendPose = this.circling * this.circling * (3 - 2 * this.circling);
    const swingYaw = this.turn?.swing ? clamp(this.turn.progress) ** 2 * (3 - 2 * clamp(this.turn.progress)) * Math.PI : 0;
    // Turned around the planet after arriving, around the rocket while flying
    const pivotZ = -cameraDistance * 0.85 * (1 - blendPose);
    const rotate = ([x, y, z]: number[], yaw: number) => {
      const turnedX = x * Math.cos(yaw) - z * Math.sin(yaw);
      const turnedZ = x * Math.sin(yaw) + z * Math.cos(yaw);
      const { pitch } = this.orbit;
      return [turnedX, y * Math.cos(pitch) + turnedZ * Math.sin(pitch), turnedZ * Math.cos(pitch) - y * Math.sin(pitch)];
    };
    const project = ([x, y, z]: number[]) => {
      const scale = cameraDistance / Math.max(cameraDistance + z, cameraDistance * 0.02);
      return { x: centerX + x * scale, y: centerY - y * scale, z, scale };
    };
    const place = (x: number, y: number, z: number) => {
      const point = rotate([x, y, z - pivotZ], this.orbit.yaw + swingYaw);
      point[2] += pivotZ;
      return { ...project(point), point };
    };
    const depthOf = (distance: number) => ((distance - FLIGHT_WAIT) / FLIGHT_WAIT) * cameraDistance;

    const visible = FLIGHT_STOPS.map((stop, index) => {
      const z = depthOf((stop.position - this.position) * this.direction);
      const worldRadius = baseRadiusOf(stop);
      let away = this.aside[index] * worldRadius * 2.4;
      let above = this.aside[index] * worldRadius * 0.4;
      if (goal && this.destination !== null && this.beyond[index] > 0) {
        // Seen from the far end of the line, so it peeks out beside the destination from both sides
        const farScale = cameraDistance / (cameraDistance + Math.abs(z));
        const goalRadius = baseRadiusOf(goal) * (goal.body.ring ? 1.9 : 1.3);
        const rank = Math.abs(index - this.destination);
        away += this.beyond[index] * Math.max(0, goalRadius / farScale + worldRadius - away);
        above += (this.beyond[index] * baseRadiusOf(goal) * Math.min(0.35 * (rank - 1) + 0.15, 1.1)) / farScale;
      }
      // Mirrored with the flight direction, so the camera can swing around and still see the same space
      const side = (index % 2 === 0 ? -1 : 1) * -this.direction;
      const spot = place(side * away, above, z);
      return { stop, index, ...spot, radius: worldRadius * spot.scale };
    }).filter((spot) => spot.z > -cameraDistance * 0.85).sort((first, second) => second.z - first.z);

    // Measured from the far side of the planet when flying outwards, because that is where the camera swings to
    const sunDistance = this.position + 1.3 + (this.direction > 0 ? 2 * FLIGHT_WAIT : 0);
    const sunScale = FLIGHT_WAIT / sunDistance;
    const sunSpot = place((Math.min(width * 0.3, size * 0.5) / sunScale) * this.direction, (windowHeight * 0.24) / sunScale, this.direction > 0 ? -depthOf(sunDistance) : depthOf(sunDistance));
    const sun = { ...sunSpot, radius: (size * clamp(0.3 / sunDistance, 0.018, 0.16) * sunSpot.scale) / sunScale, inView: sunSpot.z > -cameraDistance * 0.85 };
    return { width, height, portrait, buttonRadius, dashHeight, windowHeight, buttons, size, centerX, centerY, visible, sun, rotate, project, blendPose, cameraDistance };
  }

  arrived() {
    return this.destination !== null && !this.trip && !this.turn;
  }

  locate(sceneName: string) {
    const { visible, centerX, centerY, size } = this.layout();
    return visible.find((spot) => landingOf(spot.stop) === sceneName) ?? { x: centerX, y: centerY, radius: size * 0.2 };
  }

  draw(ctx: Context, time: number, deltaSeconds: number) {
    if (!app.leavingName) {
      const positionBefore = this.position;
      if (this.turn) {
        this.turn.progress += deltaSeconds / (this.turn.swing ? 2 : 1.4);
        // A swing is half a round of the camera; mirrored at its end, everything is in the same place again.
        // Turning around: halfway nobody sees where we are, so back off far enough for a proper approach
        if (this.turn.progress >= (this.turn.swing ? 1 : 0.5) && !this.turn.swapped && this.destination !== null) {
          this.turn.swapped = true;
          this.direction = this.turn.newDirection;
          const { position } = FLIGHT_STOPS[this.destination];
          const distance = this.turn.swing ? FLIGHT_WAIT : Math.max(Math.abs(position - this.position), 1.2);
          this.position = position - this.direction * distance;
          if (!this.turn.swing) {
            this.aside.fill(1);
            this.aside[this.destination] = 0;
            FLIGHT_STOPS.forEach((stop, index) => {
              this.beyond[index] = (stop.position - position) * this.direction > 0 ? 1 : 0;
            });
          }
        }
        if (this.turn.progress >= 1) {
          const { swing } = this.turn;
          this.turn = null;
          if (!swing) this.startTrip();
          if (this.queued !== null) {
            const next = this.queued;
            this.queued = null;
            this.flyTo(next);
          }
        }
        this.speed = 0;
      } else if (this.trip) {
        this.trip.elapsed += deltaSeconds;
        const linear = clamp(this.trip.elapsed / this.trip.duration);
        this.position = this.trip.from + (this.trip.to - this.trip.from) * linear * linear * (3 - 2 * linear);
        this.speed = deltaSeconds > 0 ? Math.abs(this.position - positionBefore) / deltaSeconds : this.speed;
        if (linear === 1) {
          this.trip = null;
          this.speed = 0;
          playPop(520, 780, 0.2);
          playPop(780, 1180, 0.4);
          // Coming from the inside, swing around to look back: neighbours and the sun are in the background then
          if (this.direction > 0) this.turn = { progress: 0, swapped: false, swing: true, newDirection: -1 };
        }
      }
      const goalPosition = this.destination === null ? this.position : FLIGHT_STOPS[this.destination].position;
      FLIGHT_STOPS.forEach((stop, index) => {
        const ease = Math.min(1, deltaSeconds * 2.2);
        this.aside[index] += ((index === this.destination ? 0 : 1) - this.aside[index]) * ease;
        let beyondTarget = (stop.position - goalPosition) * this.direction > 0 ? 1 : this.circling;
        if (index === this.destination) beyondTarget = 0;
        this.beyond[index] += (beyondTarget - this.beyond[index]) * ease;
      });
      // While flying the camera comes back behind the rocket by itself; at a planet it stays where it was put
      if (!this.touch && (this.trip || (this.turn && !this.turn.swing))) {
        const ease = Math.min(1, deltaSeconds * 2.5);
        this.orbit.yaw = shortestTurn(0, this.orbit.yaw) * (1 - ease);
        this.orbit.pitch *= 1 - ease;
      }
      // After arriving the camera rests, and the rocket leaves it to circle the planet
      const circles = !this.trip && !(this.turn && !this.turn.swing);
      if (circles && this.circling < 0.02) this.circleAngle = Math.PI / 2;
      this.circling = clamp(this.circling + (circles ? deltaSeconds / 1.8 : -deltaSeconds / 0.9));
      if (this.circling > 0) this.circleAngle += deltaSeconds * 0.75;
      this.starTravel += deltaSeconds * (circles ? 0.002 : 0.02 + this.speed * 0.55);
    }

    const { width, height, buttonRadius, windowHeight, buttons, size, centerX, centerY, visible, sun, rotate, project, blendPose } = this.layout();
    // Turning slides the old view out on one side and the new one in from the other
    const swinging = this.turn?.swing ?? false;
    let turnShift = 0;
    if (this.turn && !swinging) turnShift = this.turn.progress < 0.5 ? -((this.turn.progress * 2) ** 2) * width * 1.3 : (2 - this.turn.progress * 2) ** 2 * width * 1.3;
    const { yaw, pitch } = this.orbit;
    // Two rounds of stars per turn of the camera, so half a turn ends on the same picture
    const starYaw = yaw + (this.turn?.swing ? clamp(this.turn.progress) ** 2 * (3 - 2 * clamp(this.turn.progress)) * Math.PI : 0);

    ctx.fillStyle = '#0b1035';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, windowHeight);
    ctx.clip();

    // Stars rush by; the faster, the longer their trails
    const reach = Math.max(width, windowHeight) * 0.5;
    ctx.lineCap = 'round';
    for (const star of STARS) {
      const depth = 0.04 + 0.96 * wrap(star.phase / TAU - this.starTravel, 1);
      const trailDepth = depth + 0.004 + this.speed * 0.05;
      const starX = (wrap(star.x + starYaw / Math.PI, 1) - 0.5) * 2 * reach;
      const starY = (wrap(star.y + pitch * 0.4, 1) - 0.5) * 2 * reach;
      const shiftX = centerX + turnShift * 0.7;
      const shiftY = centerY;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = clamp((1 - depth) * 4) * 0.9;
      ctx.lineWidth = star.size * (1.6 - depth);
      ctx.beginPath();
      ctx.moveTo(shiftX + starX / depth, shiftY + starY / depth);
      ctx.lineTo(shiftX + starX / trailDepth, shiftY + starY / trailDepth);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Two poses, blended: seen from behind while flying, and on a tilted circle around the planet
    const destinationSpot = visible.find((spot) => spot.index === this.destination);
    const lean = this.turn && !swinging ? Math.sin(this.turn.progress * Math.PI) * 0.8 : 0;
    const chase = {
      x: centerX + lean * size * 0.1 + Math.sin(time * 1.1) * size * 0.012,
      y: windowHeight - size * 0.2 + Math.sin(time * 1.4) * size * 0.01,
      length: size * 0.36,
      direction: [Math.sin(lean) + Math.sin(time * 0.9) * 0.05, 0.42, -Math.cos(lean)],
    };
    const goalRadius = destinationSpot ? Math.max(destinationSpot.radius * (destinationSpot.stop.body.ring ? 2.8 : 1.9), size * 0.24) : size * 0.3;
    const circleRadius = Math.min(goalRadius, width * 0.44);
    // The circle is fixed in space, a bit tilted, and seen from wherever the camera is
    const [circleCos, circleSin] = [Math.cos(this.circleAngle), Math.sin(this.circleAngle)];
    const circleSpot = project(rotate([circleCos * circleRadius, -PATH_OPENING * circleSin * circleRadius, -PATH_DEPTH * circleSin * circleRadius], yaw));
    const flightDirection = rotate([-circleSin, -PATH_OPENING * circleCos, -PATH_DEPTH * circleCos], yaw);
    const chaseDirection = rotate([chase.direction[0], chase.direction[1], -chase.direction[2]], yaw);
    chase.direction = [chaseDirection[0], chaseDirection[1], -chaseDirection[2]];
    const circle = { x: circleSpot.x, y: circleSpot.y, length: size * 0.15 * circleSpot.scale, direction: [flightDirection[0], flightDirection[1], -flightDirection[2]] };
    const mixPose = (from: number, to: number) => from + (to - from) * blendPose;
    const mixedDirection = chase.direction.map((value, axis) => mixPose(value, circle.direction[axis]));
    const directionLength = Math.hypot(...mixedDirection) || 1;
    // Always a small flame, a big one while flying
    const thrust = mixPose(this.trip ? clamp(0.45 + this.speed * 0.8) : 0.4, 0.55);
    const drawOurRocket = () => drawRocket3D(ctx, mixPose(chase.x, circle.x), mixPose(chase.y, circle.y), mixPose(chase.length, circle.length), mixedDirection.map((value) => value / directionLength), thrust, time);

    // Everything from far to near; the rocket goes where it belongs on its circle
    const rocketZ = blendPose > 0.5 ? circleSpot.z : -Infinity;
    const items = [...visible, ...(sun.inView ? [{ ...sun, stop: null }] : [])].sort((first, second) => second.z - first.z);
    let rocketDrawn = false;
    for (const { stop, x, y, z, radius, point } of items) {
      if (!rocketDrawn && z < rocketZ) {
        drawOurRocket();
        rocketDrawn = true;
      }
      if (!stop) {
        drawSun(ctx, x + turnShift, y, radius, time, radius > size * 0.03);
        continue;
      }
      // The bright side faces the sun, wherever that is from here. Softened, so we never look at a black ball
      const toSun = [0, 1, 2].map((axis) => sun.point[axis] - point[axis]);
      const sunDistance = Math.hypot(...toSun) || 1;
      // Mirrored with the flight direction like everything else, see layout
      const turnPoint = ([right, up, away]: number[]) => rotate([right * this.direction, up, away * this.direction], starYaw);
      drawPlanetMoons(ctx, stop.body, x + turnShift, y, radius, time, false, turnPoint);
      drawGlobe(ctx, stop.body, x + turnShift, y, radius, time * 0.15 + yaw, { angle: Math.atan2(-toSun[1], toSun[0]), depth: 0.42 - (0.3 * toSun[2]) / sunDistance, color: '#080b2c80' });
      drawPlanetMoons(ctx, stop.body, x + turnShift, y, radius, time, true, turnPoint);
    }

    // Rocks between Mars and Jupiter
    const rocks = clamp(1 - Math.abs(this.position - 3.45) / 0.35) * clamp(this.speed * 4);
    if (rocks > 0) {
      ctx.globalAlpha = rocks;
      for (const flake of FLAKES.slice(0, 26)) {
        const depth = 0.08 + 0.92 * wrap(flake.y - this.starTravel * 1.4 * flake.speed, 1);
        const direction = flake.phase;
        // Never right in the middle, they fly around the window
        const away = reach * (0.22 + flake.x * 0.5);
        const rockSize = (size * 0.012 * flake.size) / depth;
        ctx.save();
        ctx.translate(centerX + (Math.cos(direction) * away) / depth, centerY + (Math.sin(direction) * away) / depth);
        ctx.rotate(time * flake.speed + flake.phase);
        ctx.fillStyle = '#8f8478';
        ctx.beginPath();
        for (const [cornerAngle, cornerReach] of [[0, 1], [0.9, 0.8], [1.8, 1.1], [2.9, 0.85], [3.9, 1.05], [5.1, 0.8]]) ctx.lineTo(Math.cos(cornerAngle) * cornerReach * rockSize, Math.sin(cornerAngle) * cornerReach * rockSize);
        ctx.fill();
        fillCircle(ctx, rockSize * 0.2, -rockSize * 0.1, rockSize * 0.25, '#6f665c');
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    if (destinationSpot && (this.arrived() || swinging)) {
      drawGlow(ctx, destinationSpot.x, destinationSpot.y, destinationSpot.radius, time);
      drawLabel(ctx, destinationSpot.stop.label, destinationSpot.x, destinationSpot.y + destinationSpot.radius + size * 0.085, size * 0.075);
    }

    if (!rocketDrawn) drawOurRocket();
    ctx.restore();

    const frame = clamp(size * 0.035, 10, 26);
    const corner = size * 0.16;
    // Dashboard: one button per stop, with little lamps that blink faster while flying
    ctx.fillStyle = '#39457f';
    ctx.beginPath();
    ctx.roundRect(frame * 0.4, windowHeight, width - frame * 0.8, height - windowHeight + corner, buttonRadius * 0.7);
    ctx.fill();
    const lampCount = Math.floor(width / 34);
    for (let lamp = 0; lamp < lampCount; lamp++) {
      const lit = Math.sin(time * (this.arrived() ? 1.5 : 7) + lamp * 1.9) > 0.2;
      fillCircle(ctx, ((lamp + 0.5) / lampCount) * width, windowHeight + buttonRadius * 0.27, buttonRadius * 0.09, lit ? ['#ff6f91', '#ffd84a', '#6fe08a'][lamp % 3] : '#222b58');
    }
    buttons.forEach((button, index) => {
      const { body, label } = FLIGHT_STOPS[index];
      fillCircle(ctx, button.x, button.y, buttonRadius * (index === this.destination ? 1.08 : 1), index === this.destination ? '#ffe36b' : '#1a2150');
      drawGlobe(ctx, body, button.x, button.y, buttonRadius * (body.ring ? 0.42 : 0.52 + 0.2 * FLIGHT_STOPS[index].relativeSize), time * 0.3, null);
      drawLabel(ctx, label, button.x, button.y + buttonRadius * 1.38, buttonRadius * 0.44);
    });
  }

  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { buttons, buttonRadius, visible, centerX, windowHeight } = this.layout();
    const spot = this.arrived() ? visible.find((candidate) => candidate.index === this.destination) : null;
    return [...buttons.map(({ x, y }) => ({ x, y, reach: buttonRadius * 1.2 })), ...(spot ? [{ x: spot.x, y: spot.y, reach: spot.radius * 1.2 }] : []),
      // Anywhere else in the picture moves the camera
      { x: centerX, y: windowHeight / 2, reach: windowHeight * 0.5, drag: true }];
  }

  down(x: number, y: number) {
    const { buttons, buttonRadius, windowHeight, visible } = this.layout();
    const button = buttons.findIndex((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < buttonRadius * 1.2);
    const spot = visible.find((candidate) => candidate.index === this.destination);
    const onDestination = this.arrived() && spot && Math.hypot(spot.x - x, spot.y - y) < Math.max(spot.radius * 1.2, 44);
    this.touch = { startX: x, startY: y, x, y, moved: false, button: button >= 0 ? button : null, open: onDestination ? landingOf(spot.stop) : null, inWindow: y < windowHeight };
  }

  move(x: number, y: number) {
    const { touch, orbit } = this;
    if (!touch || !touch.inWindow) return;
    if (!touch.moved && Math.hypot(x - touch.startX, y - touch.startY) < 10) return;
    touch.moved = true;
    orbit.yaw += (x - touch.x) * 0.008;
    orbit.pitch = clamp(orbit.pitch + (y - touch.y) * 0.006, -0.9, 1.3);
    touch.x = x;
    touch.y = y;
  }

  up() {
    const { touch } = this;
    this.touch = null;
    if (!touch || touch.moved) return;
    if (touch.button !== null) this.flyTo(touch.button);
    else if (touch.open) goTo(touch.open, touch.open === this.parent ? 'out' : 'in');
  }

  cancel() {
    this.touch = null;
  }
}

export const flightScene = new FlightScene();
