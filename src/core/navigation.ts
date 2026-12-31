import { EARTH_INDEX, PLANETS } from '../content/planets';
import { clamp, wrap } from './math';
import { canvases } from './page';
import { playPop } from './sound';
import { app, parentOf, sceneNamed, view } from './state';
import type { Direction, Point } from './types';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Told after every change of scene, for buttons and the like
const navigationListeners: (() => void)[] = [];
export const onNavigate = (listener: () => void) => navigationListeners.push(listener);

// How far the current picture is pinched, for scenes without a camera of their own. Screen = point * scale + x/y
export const pinch = { scale: 1, x: 0, y: 0, active: false };

// Where the smaller world's round center sits when that world fills the screen
export function closeUpOf(name: string) {
  const planetIndex = sceneNamed(name).planetIndex;
  const screenSize = Math.min(view.width, view.height);
  if (planetIndex === undefined) return { x: view.width / 2, y: view.height / 2, radius: screenSize * 0.38, edge: 1 };
  if (planetIndex === EARTH_INDEX) return { x: view.width / 2, y: view.height / 2, radius: screenSize * 0.24, edge: 1.03 };
  return { x: view.width / 2, y: view.height * 0.47, radius: screenSize * (PLANETS[planetIndex].ring ? 0.2 : 0.29), edge: PLANETS[planetIndex].ring ? 2.2 : 1.03 };
}

// direction: 'in' and 'out' zoom through the tapped spot, 'next' and 'previous' slide sideways
export function goTo(name: string, direction: Direction, pinched = false) {
  if (app.leavingName) return;
  const zooming = direction === 'in' || direction === 'out';
  if (direction === 'out') sceneNamed(name).returnFrom?.(sceneNamed(app.currentName).planetIndex, pinched);
  const innerName = direction === 'in' ? name : app.currentName;
  const outerName = direction === 'in' ? app.currentName : name;
  const spot = zooming ? sceneNamed(outerName).locate?.(innerName) : undefined;
  const start = { ...pinch };
  Object.assign(pinch, { scale: 1, x: 0, y: 0 });

  app.leavingName = app.currentName;
  app.currentName = name;
  // Back where the detour began
  if (name === app.openedFrom) app.openedFrom = null;
  [canvases.front, canvases.back] = [canvases.back, canvases.front];
  const frontCanvas = canvases.front.element;
  const backCanvas = canvases.back.element;
  navigationListeners.forEach((listener) => listener());
  sceneNamed(name).enter?.();
  if (direction === 'out') playPop(700, 250, 0.4);
  else playPop(250, 700, 0.4);

  let leavingFrames: Keyframe[] = [];
  let enteringFrames: Keyframe[] = [];
  let duration = 600;
  if (reducedMotion.matches) {
    leavingFrames = [{ opacity: 1 }, { opacity: 0 }];
    enteringFrames = [{ opacity: 0 }, { opacity: 1 }];
    duration = 300;
  } else if (spot) {
    // Both worlds move as one: the small world grows out of its spot in the big one, seen through a round window
    const closeUp = closeUpOf(innerName);
    const ratio = closeUp.radius / spot.radius;
    const pinchedPoint = (point: Point) => ({ x: point.x * start.scale + start.x, y: point.y * start.scale + start.y });
    const from = direction === 'in' ? { scale: start.scale / ratio, ...pinchedPoint(spot) } : { scale: start.scale, ...pinchedPoint(closeUp) };
    const to = direction === 'in' ? { scale: 1, x: closeUp.x, y: closeUp.y } : { scale: 1 / ratio, x: spot.x, y: spot.y };
    const zoomDistance = Math.abs(Math.log(to.scale / from.scale));
    duration = 400 + zoomDistance * 260;
    const windowSmall = closeUp.radius * closeUp.edge;
    const windowFull = Math.hypot(view.width, view.height) * 0.6;
    const place = (point: Point, scale: number, x: number, y: number) => `translate(${x - point.x * scale}px, ${y - point.y * scale}px) scale(${scale})`;
    for (let step = 0; step <= 30; step++) {
      const linear = step / 30;
      const progress = linear * linear * (3 - 2 * linear);
      // Multiplying steps feel like an even zoom; adding steps would not
      const scale = from.scale * (to.scale / from.scale) ** progress;
      const x = from.x + (to.x - from.x) * progress;
      const y = from.y + (to.y - from.y) * progress;
      const inside = direction === 'in' ? progress : 1 - progress;
      const windowRadius = windowSmall + (windowFull - windowSmall) * inside ** 3;
      const innerFrame = { transform: place(closeUp, scale, x, y), clipPath: `circle(${windowRadius}px at ${closeUp.x}px ${closeUp.y}px)`, opacity: clamp(inside * 5) };
      const outerFrame = { transform: place(spot, scale * ratio, x, y) };
      enteringFrames.push(direction === 'in' ? innerFrame : outerFrame);
      leavingFrames.push(direction === 'in' ? outerFrame : innerFrame);
    }
  } else {
    const side = direction === 'next' ? 1 : -1;
    leavingFrames = [{ transform: 'none' }, { transform: `translateX(${-100 * side}%)` }];
    enteringFrames = [{ transform: `translateX(${100 * side}%)` }, { transform: 'none' }];
  }

  // The smaller world stays on top while zooming
  frontCanvas.style.zIndex = direction === 'out' ? '0' : '1';
  backCanvas.style.zIndex = direction === 'out' ? '1' : '0';
  frontCanvas.style.visibility = 'visible';
  frontCanvas.style.transform = backCanvas.style.transform = 'none';
  const timing: KeyframeAnimationOptions = { duration, easing: zooming ? 'linear' : 'ease-in-out', fill: 'both' };
  const leavingAnimation = backCanvas.animate(leavingFrames, timing);
  const enteringAnimation = frontCanvas.animate(enteringFrames, timing);
  enteringAnimation.onfinish = () => {
    backCanvas.style.visibility = 'hidden';
    leavingAnimation.cancel();
    enteringAnimation.cancel();
    app.leavingName = null;
  };
}

// Pinch or mouse wheel. Scenes with a camera zoom themselves, the others are scaled as a picture
export function zoomCurrentScene(factor: number, x: number, y: number, moveX: number = 0, moveY: number = 0) {
  const scene = sceneNamed(app.currentName);
  if (app.leavingName) return;
  if (scene.zoomBy) {
    scene.zoomBy(factor, x, y, moveX, moveY);
    return;
  }
  const scale = clamp(pinch.scale * factor, 0.5, scene.zoomTarget ? 3 : 1.35);
  const change = scale / pinch.scale;
  pinch.x = x - (x - pinch.x) * change + moveX;
  pinch.y = y - (y - pinch.y) * change + moveY;
  pinch.scale = scale;
  const parent = parentOf(app.currentName);
  if (scale < 0.72 && parent) goTo(parent, 'out', true);
  else if (scale > 1.7 && scene.zoomTarget) {
    const target = scene.zoomTarget((x - pinch.x) / scale, (y - pinch.y) / scale);
    if (target) goTo(target, 'in');
  }
}

export function goToNeighbour(step: number): void {
  const { planetIndex } = sceneNamed(app.currentName);
  if (planetIndex === undefined) return;
  goTo(`planet${wrap(planetIndex + step, PLANETS.length)}`, step > 0 ? 'next' : 'previous');
}

// Lets a pinched picture spring back once the fingers are gone
export function settlePinch(deltaSeconds: number): void {
  if (app.leavingName) return;
  if (!pinch.active) {
    const ease = Math.min(1, deltaSeconds * 10);
    pinch.scale += (1 - pinch.scale) * ease;
    pinch.x -= pinch.x * ease;
    pinch.y -= pinch.y * ease;
  }
  canvases.front.element.style.transform = Math.abs(pinch.scale - 1) < 0.002 ? 'none' : `translate(${pinch.x}px, ${pinch.y}px) scale(${pinch.scale})`;
}
