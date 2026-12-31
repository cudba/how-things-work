import { createRandom, TAU } from '../core/math';

const random = createRandom(4242);
export const STARS = Array.from({ length: 170 }, () => ({ x: random(), y: random(), size: 0.6 + random() * 1.7, phase: random() * TAU }));
export const FLAKES = Array.from({ length: 70 }, () => ({ x: random(), y: random(), speed: 0.6 + random() * 0.7, size: 0.6 + random(), phase: random() * TAU }));
export const FLOWERS = Array.from({ length: 26 }, (_, index) => ({
  x: random(), y: random(), size: 0.7 + random() * 0.6, color: ['#ff6f91', '#ffd84a', '#ffffff', '#b57bff'][index % 4],
}));

// Tree in unit size: trunk base at 0/0, about 1 high
interface Branch { x: number; y: number; endX: number; endY: number; width: number }
interface Leaf { x: number; y: number; size: number; delay: number; autumnColor: string }
export const TREE: { branches: Branch[]; leaves: Leaf[] } = { branches: [], leaves: [] };
(function growBranch(x: number, y: number, angle: number, length: number, width: number, depth: number) {
  const endX = x + Math.cos(angle) * length;
  const endY = y + Math.sin(angle) * length;
  TREE.branches.push({ x, y, endX, endY, width });
  if (depth <= 4) TREE.leaves.push({ x: endX, y: endY, size: 0.055 + random() * 0.035, delay: random(), autumnColor: ['#f08a24', '#e2562b', '#f7bb35'][Math.floor(random() * 3)] });
  if (depth === 0) return;
  growBranch(endX, endY, angle - 0.32 - random() * 0.25, length * (0.72 + random() * 0.1), width * 0.66, depth - 1);
  growBranch(endX, endY, angle + 0.32 + random() * 0.25, length * (0.72 + random() * 0.1), width * 0.66, depth - 1);
})(0, 0, -Math.PI / 2, 0.27, 0.075, 6);
// Extra leaves inside the crown, so it looks full
for (let leafIndex = 0; leafIndex < 70; leafIndex++) {
  const angle = random() * TAU;
  const distance = Math.sqrt(random());
  TREE.leaves.push({ x: Math.cos(angle) * distance * 0.4, y: -0.72 + Math.sin(angle) * distance * 0.27, size: 0.06 + random() * 0.04, delay: random(), autumnColor: ['#f08a24', '#e2562b', '#f7bb35'][leafIndex % 3] });
}
