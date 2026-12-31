import { controls } from './controls';
import { stage } from './page';
import { app, sceneNamed } from './state';

// A big astronaut's glove: points, lights up over things to tap, opens over things to drag, and closes to hold them
const CURSORS = (() => {
  const glove = (fingers: number[][], color: string) => {
    const thumb = '<rect x="4" y="26" width="10" height="20" rx="5" transform="rotate(-38 9 36)"/>';
    const palm = '<rect x="13" y="26" width="31" height="22" rx="9"/>';
    const shapes = thumb + fingers.map(([x, y, height]) => `<rect x="${x}" y="${y}" width="9" height="${height}" rx="4.5"/>`).join('') + palm;
    // Dark outline around everything first, then each finger with a thin line of its own
    return `<g fill="#22264a" stroke="#22264a" stroke-width="5">${shapes}<rect x="16" y="45" width="25" height="9" rx="3"/></g>`
      + `<g fill="${color}" stroke="#a9b3d0" stroke-width="1">${shapes}</g><rect x="14.5" y="27" width="28" height="19" rx="8" fill="${color}"/><rect x="16" y="45" width="25" height="9" rx="3" fill="#ff8a2b"/>`;
  };
  // The hand sits at 6/10 in the picture, which leaves room for the rays
  const cursor = (picture: string, x: number, y: number, fallback: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 68 68"><g transform="translate(6 10)">${picture}</g></svg>`)}") ${x + 6} ${y + 10}, ${fallback}`;
  const pointing = [[14, 4, 32], [22, 20, 16], [29.5, 21, 15], [36, 23, 14]];
  const rayLines = '<path d="M18.500-2V-7M27 1 31-3M10 1 6-3M29 9H34M8 9H3" fill="none" stroke-linecap="round"';
  const rays = `${rayLines} stroke="#22264a" stroke-width="5.500"/>${rayLines} stroke="#ffd84a" stroke-width="3"/>`;
  return {
    point: cursor(glove(pointing, '#ffffff'), 18, 4, 'default'),
    tap: cursor(rays + glove(pointing, '#ffe680'), 18, 4, 'pointer'),
    drag: cursor(glove([[12.5, 9, 28], [20.5, 4, 32], [28.5, 6, 30], [36, 12, 24]], '#ffe680'), 28, 30, 'grab'),
    dragging: cursor(glove([[13, 19, 16], [21, 17, 18], [29, 18, 17], [36, 21, 15]], '#ffe680'), 28, 30, 'grabbing'),
  };
})();
document.documentElement.style.setProperty('--cursor-tap', CURSORS.tap);
document.documentElement.style.cursor = CURSORS.point;

const mouse: { present: boolean; x: number; y: number; pressed: boolean; shown: keyof typeof CURSORS | null } = { present: false, x: 0, y: 0, pressed: false, shown: null };

export function trackMouse(event: PointerEvent): void {
  mouse.present = event.pointerType === 'mouse';
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  mouse.pressed = event.buttons > 0;
}

// Checked on every frame, because things move below a resting mouse
export function updateCursor(): void {
  if (!mouse.present) return;
  const spot = app.leavingName ? undefined : sceneNamed(app.currentName).touchables().find((candidate) => Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y) < candidate.reach);
  let kind: keyof typeof CURSORS = 'point';
  if (spot && !spot.drag) kind = 'tap';
  else if (spot && controls().dragging) kind = 'drag';
  // Keeps holding, also when the mouse is faster than the thing it drags
  if (mouse.pressed && (kind === 'drag' || mouse.shown === 'dragging')) kind = 'dragging';
  if (kind === mouse.shown) return;
  mouse.shown = kind;
  stage.style.cursor = CURSORS[kind];
}
