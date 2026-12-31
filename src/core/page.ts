import type { Context } from './types';

// The fixed parts of index.html
function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`index.html has no element with the id "${id}"`);
  return found;
}

function createStageCanvas(): { element: HTMLCanvasElement; ctx: Context } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw on a canvas');
  stage.append(canvas);
  return { element: canvas, ctx };
}

export const stage = element('stage');
export const backIcon = element('backIcon');
export const tabs = element('tabs');
export const buttons = {
  back: element('back'),
  sound: element('sound'),
  previous: element('previous'),
  next: element('next'),
  play: element('play'),
  camera: element('camera'),
  temperature: element('temperature'),
  fullscreen: element('fullscreen'),
  adventure: element('adventure'),
};

// Two pictures, so one world can leave while the next one comes in
export const canvases = { front: createStageCanvas(), back: createStageCanvas() };
