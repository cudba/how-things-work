import { type Context, rows } from '../core/types';
import { drawFace, fillCircle } from './basics';

// A child in a space suit. Feet at x/y. airborne 0..1: knees and arms come up while hopping
export function drawAstronaut(ctx: Context, x: number, y: number, height: number, facing: number, airborne: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height * facing, height);
  ctx.lineCap = 'round';
  const line = (points: number[][], width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [pointX, pointY] of points) ctx.lineTo(pointX, pointY);
    ctx.stroke();
  };
  const suit = '#f4f6fb';
  const shade = '#c6cde0';
  // Backpack with the air to breathe
  ctx.fillStyle = '#9aa5c4';
  ctx.beginPath();
  ctx.roundRect(-0.27, -0.66, 0.2, 0.36, 0.06);
  ctx.fill();
  const kick = airborne * 0.12;
  for (const [legX, color] of rows([[-0.08, shade], [0.08, suit]])) {
    const footX = legX + (legX > 0 ? kick : -kick * 0.7);
    const footY = -0.05 - (legX > 0 ? kick * 0.9 : kick * 0.2);
    line([[legX, -0.3], [legX + (legX > 0 ? kick * 0.9 : 0), -0.17], [footX, footY]], 0.14, color);
    line([[footX - 0.02, footY + 0.01], [footX + 0.05, footY + 0.01]], 0.1, '#6f7ba0');
  }
  const swing = Math.sin(time * 2.2) * 0.02;
  line([[-0.12, -0.52], [-0.24 - airborne * 0.05, -0.42 - airborne * 0.2 + swing]], 0.11, shade);
  ctx.fillStyle = suit;
  ctx.beginPath();
  ctx.roundRect(-0.17, -0.63, 0.34, 0.4, 0.12);
  ctx.fill();
  // Little control panel
  ctx.fillStyle = '#ff8a2b';
  ctx.fillRect(-0.05, -0.47, 0.06, 0.04);
  ctx.fillStyle = '#4aa3e8';
  ctx.fillRect(0.03, -0.47, 0.06, 0.04);
  line([[0.12, -0.52], [0.26 + airborne * 0.05, -0.44 - airborne * 0.24 - swing]], 0.11, suit);
  fillCircle(ctx, 0.27 + airborne * 0.05, -0.44 - airborne * 0.24 - swing, 0.06, '#ff8a2b');
  fillCircle(ctx, -0.25 - airborne * 0.05, -0.41 - airborne * 0.2 + swing, 0.055, '#e0762a');

  // Helmet with the face behind the glass
  fillCircle(ctx, 0, -0.79, 0.235, suit);
  fillCircle(ctx, 0.02, -0.79, 0.19, '#7a4a2c');
  fillCircle(ctx, 0.03, -0.765, 0.17, '#f3c39c');
  ctx.restore();
  drawFace(ctx, x + 0.03 * height * facing, y - 0.765 * height, 0.18 * height, x + facing * height * 3, y - height * (0.5 + airborne), time);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height * facing, height);
  fillCircle(ctx, 0.02, -0.79, 0.19, '#9fd8ff38');
  ctx.strokeStyle = '#ffffffc0';
  ctx.lineWidth = 0.025;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0.02, -0.79, 0.15, -2.6, -1.9);
  ctx.stroke();
  ctx.restore();
}

// A little research car, as they really drive on Mars. Wheels at y; turning: seconds for the wheels, 0 = parked
export function drawRover(ctx: Context, x: number, y: number, width: number, facing: number, turning: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width * facing, width);
  ctx.lineCap = 'round';
  for (const wheelX of [-0.34, 0, 0.34]) {
    fillCircle(ctx, wheelX, -0.09, 0.105, '#3b3f52');
    fillCircle(ctx, wheelX, -0.09, 0.05, '#aab2c9');
    ctx.strokeStyle = '#3b3f52';
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.moveTo(wheelX + Math.cos(turning * 5) * 0.05, -0.09 + Math.sin(turning * 5) * 0.05);
    ctx.lineTo(wheelX - Math.cos(turning * 5) * 0.05, -0.09 - Math.sin(turning * 5) * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = '#f1f3f9';
  ctx.beginPath();
  ctx.roundRect(-0.4, -0.38, 0.78, 0.2, 0.06);
  ctx.fill();
  ctx.fillStyle = '#2f6fe0';
  ctx.beginPath();
  ctx.moveTo(-0.5, -0.47);
  ctx.lineTo(0.12, -0.47);
  ctx.lineTo(0.06, -0.38);
  ctx.lineTo(-0.44, -0.38);
  ctx.fill();
  // Camera on a mast, its eyes
  ctx.strokeStyle = '#c3cadd';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(0.27, -0.36);
  ctx.lineTo(0.27, -0.68);
  ctx.stroke();
  ctx.fillStyle = '#f1f3f9';
  ctx.beginPath();
  ctx.roundRect(0.14, -0.84, 0.28, 0.17, 0.05);
  ctx.fill();
  for (const eyeX of [0.22, 0.35]) {
    fillCircle(ctx, eyeX, -0.755, 0.052, '#22264a');
    fillCircle(ctx, eyeX + 0.014, -0.77, 0.018, '#ffffff');
  }
  ctx.restore();
}

// Hot air balloon with somebody in the basket. x/y: bottom of the basket, size: height of the whole thing
export function drawBalloon(ctx: Context, x: number, y: number, size: number, colors: [string, string], sway: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.strokeStyle = '#6b5136';
  ctx.lineWidth = size * 0.008;
  for (const ropeX of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(ropeX * size * 0.075, -size * 0.1);
    ctx.lineTo(ropeX * size * 0.15, -size * 0.46);
    ctx.stroke();
  }
  drawAstronaut(ctx, 0, -size * 0.02, size * 0.3, 1, 0.25 + 0.1 * Math.sin(time), time);
  ctx.fillStyle = '#a8743f';
  ctx.beginPath();
  ctx.roundRect(-size * 0.09, -size * 0.12, size * 0.18, size * 0.12, size * 0.02);
  ctx.fill();
  ctx.fillStyle = '#c4905a';
  ctx.fillRect(-size * 0.1, -size * 0.125, size * 0.2, size * 0.025);
  // The balloon in stripes, each a slice of the same shape
  for (const [part, color] of rows([[1, colors[0]], [0.62, colors[1]], [0.24, colors[0]]])) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * 0.13 * part, -size * 0.44);
    ctx.bezierCurveTo(-size * 0.36 * part, -size * 0.64, -size * 0.3 * part, -size, 0, -size);
    ctx.bezierCurveTo(size * 0.3 * part, -size, size * 0.36 * part, -size * 0.64, size * 0.13 * part, -size * 0.44);
    ctx.fill();
  }
  ctx.restore();
}
