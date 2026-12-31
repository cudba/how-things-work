export type Context = CanvasRenderingContext2D;

export interface Point { x: number; y: number }
export interface Spot extends Point { radius: number }
export interface Area { x: number; y: number; width: number; height: number }

// Bands: [from, to, color] with -1 = top and 1 = bottom. Spots: [longitude, latitude, size, color]
// Moons: [distance, size, start, speed, color], in planet sizes. Only the big ones, larger and closer than in reality
export interface Body {
  color: string;
  tilt?: number;
  cap?: string;
  ring?: boolean;
  continents?: boolean;
  bands?: [number, number, string][];
  spots?: [number, number, number, string][];
  moons?: [number, number, number, number, string][];
}
export interface Planet extends Body { size: number; year: number }

// angle: where light comes from on screen. depth: 1 = from the viewer, 0 = from the side, -1 = from behind
export interface Light { angle: number; depth: number; color?: string }

// 'in' and 'out' zoom through a spot, 'next' and 'previous' slide sideways
export type Direction = 'in' | 'out' | 'next' | 'previous';

// Something that reacts to a finger, for the mouse cursor
export interface Touchable extends Point { reach: number; drag?: boolean }

export interface Playable { playing: boolean; remaining: number }

// One full-screen world. Everything optional is a feature the page offers a button or gesture for
export interface Scene {
  parent?: string;
  parentIcon?: string;
  planetIndex?: number;
  dial?: Playable;
  draw(ctx: Context, time: number, deltaSeconds: number): void;
  touchables(): Touchable[];
  down(x: number, y: number): void;
  move?(x: number, y: number): void;
  up(x: number, y: number): void;
  // The finger became a pinch or was taken away: forget it without a tap
  cancel?(): void;
  enter?(): void;
  // Where a smaller world sits inside this one
  locate?(sceneName: string): Spot;
  returnFrom?(planetIndex: number | undefined, closeUp: boolean): void;
  zoomBy?(factor: number, x: number, y: number, moveX: number, moveY: number): void;
  zoomTarget?(x: number, y: number): string | null;
  toggleCamera?(): void;
  toggleTemperature?(): void;
}

// Keeps the types of mixed rows such as [[1, 'red'], [2, 'blue']] apart, so they can be destructured
export function rows<const Row extends readonly unknown[]>(table: readonly Row[]): readonly Row[] {
  return table;
}
