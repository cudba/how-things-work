import { app } from './state';

// What a finger may do. The youngest only tap; everything they need has to work that way
export interface Controls { dragging: boolean; pinching: boolean }

const CONTROLS = {
  // 3 to 5 years: the adventure and every view opened from it
  little: { dragging: false, pinching: false },
  // Exploring freely, usually with a grown-up
  free: { dragging: true, pinching: true },
} satisfies Record<string, Controls>;

export const controls = (): Controls => (app.currentName === 'adventure' || app.openedFrom === 'adventure' ? CONTROLS.little : CONTROLS.free);
