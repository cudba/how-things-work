import { goBack } from './buttons';
import { controls } from './controls';
import { trackMouse } from './cursor';
import { clamp } from './math';
import { pinch, zoomCurrentScene } from './navigation';
import { stage } from './page';
import { unlockAudio } from './sound';
import { app, pointer, sceneNamed } from './state';
import type { Point, Scene } from './types';

// One finger taps and drags, two fingers zoom
const fingers = new Map<number, Point>();
let singleFinger = false;

function pinchShape(): Point & { distance: number } {
  const [first, second] = [...fingers.values()];
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, distance: Math.max(20, Math.hypot(first.x - second.x, first.y - second.y)) };
}

function cancelTouch(scene: Scene): void {
  if (scene.cancel) scene.cancel();
  else scene.up(pointer.x, pointer.y);
}

export function setUpInput(): void {
  window.addEventListener('pointerdown', trackMouse, { capture: true });
  window.addEventListener('pointermove', trackMouse, { capture: true });
  window.addEventListener('pointerup', trackMouse, { capture: true });
  // Capture phase: unlocks before the tap itself wants to make a sound
  for (const eventName of ['pointerup', 'click']) window.addEventListener(eventName, unlockAudio, { capture: true });

  stage.addEventListener('pointerdown', (event) => {
    // Where only tapping counts, a resting second hand must not disturb the first finger
    if (fingers.size >= (controls().pinching ? 2 : 1)) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stage.setPointerCapture(event.pointerId);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const scene = sceneNamed(app.currentName);
    if (fingers.size === 2) {
      if (singleFinger) cancelTouch(scene);
      singleFinger = false;
      pinch.active = true;
    } else if (!app.leavingName) {
      singleFinger = true;
      scene.down(event.clientX, event.clientY);
    }
  });
  stage.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (fingers.size > 0 && !finger) return;
    if (finger && fingers.size === 2) {
      const before = pinchShape();
      finger.x = event.clientX;
      finger.y = event.clientY;
      const after = pinchShape();
      zoomCurrentScene(after.distance / before.distance, after.x, after.y, after.x - before.x, after.y - before.y);
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!finger) return;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (singleFinger && controls().dragging) sceneNamed(app.currentName).move?.(event.clientX, event.clientY);
  });
  const lift = (event: PointerEvent, cancelled: boolean) => {
    if (!fingers.delete(event.pointerId)) return;
    pinch.active = false;
    // After a pinch the finger that is still down does nothing until it is lifted
    if (!singleFinger) return;
    singleFinger = false;
    const scene = sceneNamed(app.currentName);
    if (cancelled) cancelTouch(scene);
    else scene.up(pointer.x, pointer.y);
  };
  stage.addEventListener('pointerup', (event) => lift(event, false));
  stage.addEventListener('pointercancel', (event) => lift(event, true));

  let wheelTimer = 0;
  let wheelBlocked = false;
  stage.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (!controls().pinching) return;
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => {
      pinch.active = false;
      wheelBlocked = false;
    }, 160);
    // Leftover scrolling must not rush through several worlds at once
    if (app.leavingName) wheelBlocked = true;
    if (wheelBlocked) return;
    pinch.active = true;
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    zoomCurrentScene(Math.exp(clamp(-pixels * (event.ctrlKey ? 0.012 : 0.002), -0.3, 0.3)), event.clientX, event.clientY);
  }, { passive: false });
  // Safari would otherwise zoom the whole page
  for (const eventName of ['gesturestart', 'gesturechange']) window.addEventListener(eventName, (event) => event.preventDefault(), { passive: false });
  window.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') goBack();
  });
}
