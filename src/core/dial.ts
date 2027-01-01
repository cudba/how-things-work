import { clamp, shortestTurn, TAU, wrap } from './math';
import type { Playable } from './types';

// Something that can be dragged around a circle, sent to a spot, or left running by itself
export interface Dial extends Playable {
  angle: number;
  dragAngle: number | null;
  sendTo(targetAngle: number): void;
  dragTo(angle: number): void;
  update(deltaSeconds: number): void;
}

// autoSpeed: per second. A function can slow down and speed up along the way
export function createDial(startAngle: number, autoSpeed: number | ((angle: number) => number)): Dial {
  return {
    angle: startAngle,
    playing: true,
    dragAngle: null,
    remaining: 0,
    // Always travels forward, so the order of seasons and moon shapes stays right
    sendTo(targetAngle: number) {
      this.playing = false;
      this.remaining = wrap(targetAngle - this.angle, TAU);
      if (this.remaining > TAU - 0.05) this.remaining = 0;
    },
    // While dragging the finger decides; afterwards it keeps running if it was running before
    dragTo(angle: number) {
      this.remaining = 0;
      this.dragAngle = angle;
    },
    update(deltaSeconds: number) {
      if (this.dragAngle !== null) {
        this.angle += shortestTurn(this.angle, this.dragAngle) * Math.min(1, deltaSeconds * 12);
      } else if (this.remaining > 0) {
        const step = Math.min(this.remaining, clamp(this.remaining * 2, 0.4, 9) * deltaSeconds);
        this.angle += step;
        this.remaining -= step;
      } else if (this.playing) {
        this.angle += (typeof autoSpeed === 'number' ? autoSpeed : autoSpeed(this.angle)) * deltaSeconds;
      }
      this.angle = wrap(this.angle, TAU);
    },
  };
}
