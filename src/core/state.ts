import type { Scene } from './types';

// Size of the page, and where finger or mouse was last
export const view = { width: 0, height: 0 };
export const pointer = { x: 0, y: 0 };

interface AppState {
  currentName: string;
  // Still visible while the next scene comes in
  leavingName: string | null;
  // Seconds since the start, stands still while the page is hidden
  clock: number;
  // Set while a view was opened from somewhere other than its usual parent, for example from the adventure
  openedFrom: string | null;
}
export const app: AppState = { currentName: 'solar', leavingName: null, clock: 0, openedFrom: null };

const scenes = new Map<string, Scene>();

export function registerScene(name: string, scene: Scene): void {
  scenes.set(name, scene);
}

export function sceneNamed(name: string): Scene {
  const scene = scenes.get(name);
  if (!scene) throw new Error(`There is no scene called "${name}"`);
  return scene;
}

export const sceneNames = (): string[] => [...scenes.keys()];

export const parentOf = (name: string): string | undefined => app.openedFrom ?? sceneNamed(name).parent;
