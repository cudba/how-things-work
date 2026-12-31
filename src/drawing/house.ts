import type { Context } from '../core/types';

export function drawHouse(ctx: Context, x: number, groundY: number, size: number, snowAmount: number, night: boolean) {
  ctx.fillStyle = night ? '#5a4a78' : '#fff3dc';
  ctx.fillRect(x - size * 0.5, groundY - size * 0.62, size, size * 0.62);
  ctx.fillStyle = night ? '#43305c' : '#8a5a3a';
  ctx.fillRect(x + size * 0.2, groundY - size * 1.2, size * 0.15, size * 0.4);
  const drawRoof = (color: string, lowerEdge: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, groundY - size * 1.2);
    ctx.lineTo(x + size * 0.64 * lowerEdge, groundY - size * (1.2 - 0.62 * lowerEdge));
    ctx.lineTo(x - size * 0.64 * lowerEdge, groundY - size * (1.2 - 0.62 * lowerEdge));
    ctx.fill();
  };
  drawRoof(night ? '#37254f' : '#d9503f', 1);
  if (snowAmount > 0) drawRoof('#ffffff', 0.85 * snowAmount);
  ctx.fillStyle = night ? '#37254f' : '#a4683f';
  ctx.fillRect(x - size * 0.33, groundY - size * 0.4, size * 0.25, size * 0.4);
  ctx.fillStyle = night ? '#ffd84a' : '#8fd0f5';
  ctx.fillRect(x + size * 0.08, groundY - size * 0.42, size * 0.25, size * 0.22);
}
