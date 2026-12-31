import { readFileSync } from 'node:fs';
import { vi } from 'vitest';

// The whole app in a simulated page (jsdom) with a real canvas. Time only passes when a test says so
let nextFrame: FrameRequestCallback = () => {};
let now = 0;
const runningAnimations: { onfinish: (() => void) | null; cancel(): void }[] = [];

// defineProperty, because these do not exist in jsdom
function provide(target: object, name: string, value: unknown): void {
  Object.defineProperty(target, name, { value, configurable: true, writable: true });
}

export async function startApp(width: number, height: number) {
  vi.resetModules();
  now = 0;
  const html = readFileSync('index.html', 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script')); 
  provide(window, 'innerWidth', width);
  provide(window, 'innerHeight', height);
  provide(window, 'devicePixelRatio', 1);
  provide(window, 'matchMedia', () => ({ matches: false }));
  provide(window, 'requestAnimationFrame', (callback: FrameRequestCallback) => { nextFrame = callback; return 0; });
  provide(Element.prototype, 'setPointerCapture', () => {});
  provide(Element.prototype, 'animate', () => {
    const animation = { onfinish: null, cancel: () => {} };
    runningAnimations.push(animation);
    return animation;
  });
  await import('../src/main');
  const { app, sceneNamed } = await import('../src/core/state');
  const { canvases } = await import('../src/core/page');
  const { adventureScene } = await import('../src/game/adventure');

  const play = (seconds: number) => {
    for (let frame = 0; frame < seconds * 25; frame++) nextFrame((now += 40));
  };
  // Lets a change of scene finish
  const settle = () => {
    play(0.2);
    for (const animation of runningAnimations.splice(0)) animation.onfinish?.();
    play(0.2);
  };
  const touch = (type: string, x: number, y: number, pointerId = 1) => {
    document.getElementById('stage')?.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, pointerType: 'touch', bubbles: true }));
  };
  const tap = (x: number, y: number) => {
    touch('pointerdown', x, y);
    play(0.08);
    touch('pointerup', x, y);
    settle();
  };
  const press = (id: string) => {
    const button = document.getElementById(id);
    if (!button || button.hidden) throw new Error(`The button "${id}" is not on the page right now`);
    button.click();
    settle();
  };
  play(1);
  return { app, sceneNamed, canvases, adventureScene, play, settle, touch, tap, press };
}
