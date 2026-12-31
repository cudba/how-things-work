'use strict';

const TAU = Math.PI * 2;
const DEGREE = Math.PI / 180;
const EARTH_TILT = 23.5 * DEGREE;
const EARTH_INDEX = 2;

// ---------------------------------------------------------------- helpers

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const wrap = (value, size) => ((value % size) + size) % size;
const shortestTurn = (from, to) => wrap(to - from + Math.PI, TAU) - Math.PI;

// Seeded, so trees, stars and snow look the same on every frame and visit
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// Blends hex colors by weight: [['#fff', 0.3], ['#000', 0.7]]
function blend(weightedColors) {
  let red = 0, green = 0, blue = 0, total = 0;
  for (const [color, weight] of weightedColors) {
    const value = parseInt(color.slice(1), 16);
    red += (value >> 16) * weight;
    green += ((value >> 8) & 255) * weight;
    blue += (value & 255) * weight;
    total += weight;
  }
  return `rgb(${Math.round(red / total)},${Math.round(green / total)},${Math.round(blue / total)})`;
}

// ---------------------------------------------------------------- names

// From the sun outwards
const PLANET_NAMES = {
  en: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
  de: ['Merkur', 'Venus', 'Erde', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'],
  fr: ['Mercure', 'Vénus', 'Terre', 'Mars', 'Jupiter', 'Saturne', 'Uranus', 'Neptune'],
  it: ['Mercurio', 'Venere', 'Terra', 'Marte', 'Giove', 'Saturno', 'Urano', 'Nettuno'],
  rm: ['Mercur', 'Venus', 'Terra', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'],
  es: ['Mercurio', 'Venus', 'Tierra', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Neptuno'],
  nl: ['Mercurius', 'Venus', 'Aarde', 'Mars', 'Jupiter', 'Saturnus', 'Uranus', 'Neptunus'],
};
const MOON_NAMES = { en: 'Moon', de: 'Mond', fr: 'Lune', it: 'Luna', rm: 'Glina', es: 'Luna', nl: 'Maan' };
// First browser language we have names for. 'de-CH' counts as 'de'
const language = navigator.languages.map((tag) => tag.toLowerCase().split('-')[0]).find((tag) => Object.hasOwn(PLANET_NAMES, tag)) ?? 'en';
const planetNames = PLANET_NAMES[language];
document.documentElement.lang = language;

// ---------------------------------------------------------------- content

// Bands: [from, to, color] with -1 = top and 1 = bottom. Spots: [longitude, latitude, size, color]
// Moons: [distance, size, start, speed, color], in planet sizes. Only the big ones, larger and closer than in reality
const PLANETS = [
  {
    color: '#b5a79a', size: 1.5, year: 0.24,
    spots: [[0, 20, 0.2, '#94867a'], [50, -30, 0.26, '#94867a'], [110, 35, 0.16, '#94867a'], [170, -5, 0.28, '#94867a'], [230, 40, 0.2, '#94867a'], [290, -35, 0.18, '#94867a'], [325, 5, 0.12, '#94867a']],
  },
  {
    color: '#f0c070', size: 2.3, year: 0.62,
    bands: [[-0.75, -0.5, '#f8d797'], [-0.2, 0.1, '#e0a552'], [0.4, 0.62, '#f8d797']],
  },
  {
    color: '#3f9be8', size: 2.5, year: 1, continents: true, tilt: EARTH_TILT,
  },
  {
    color: '#dd6b45', size: 1.9, year: 1.9, tilt: 0.4, cap: '#fff4ea',
    // Phobos and Deimos
    moons: [[1.3, 0.075, 0, 0.9, '#a89684'], [1.6, 0.055, 2.5, 0.55, '#c2b19d']],
    spots: [[10, 10, 0.32, '#b84e30'], [90, -20, 0.38, '#b84e30'], [140, 30, 0.16, '#ef9168'], [210, 5, 0.34, '#b84e30'], [300, -30, 0.24, '#ef9168']],
  },
  {
    color: '#e8c39a', size: 4.6, year: 5, tilt: 0.05,
    // Io, Europa, Ganymede and Callisto: the four big ones of about a hundred
    moons: [[1.22, 0.07, 0.5, 0.95, '#f2d65c'], [1.34, 0.06, 2.6, 0.7, '#f3ead6'], [1.47, 0.09, 4.4, 0.5, '#b39d86'], [1.6, 0.085, 1.4, 0.36, '#7d7168']],
    bands: [[-0.8, -0.62, '#c98f62'], [-0.42, -0.16, '#b9744b'], [0.12, 0.34, '#c98f62'], [0.58, 0.74, '#d9a87a']],
    spots: [[30, -22, 0.24, '#d2492f'], [30, -22, 0.14, '#ee7656']],
  },
  {
    color: '#ecd08c', size: 3.6, year: 9, tilt: 0.42, ring: true,
    // Rhea, Titan and Iapetus
    moons: [[2.16, 0.055, 3.6, 0.6, '#e6e6ee'], [2.28, 0.11, 0.8, 0.42, '#eda94a'], [2.42, 0.05, 5.2, 0.3, '#cfc6b6']],
    bands: [[-0.7, -0.5, '#d9b469'], [-0.2, 0.05, '#f6e2ae'], [0.35, 0.55, '#d9b469']],
  },
  {
    color: '#93e0e3', size: 2.9, year: 16, tilt: 1.65,
    // Ariel, Titania and Oberon
    moons: [[1.22, 0.06, 1, 0.8, '#e3e9ee'], [1.34, 0.08, 3.2, 0.55, '#c9bdb4'], [1.46, 0.075, 5.1, 0.4, '#b5a59b']],
    bands: [[-0.5, -0.3, '#b3edee'], [0.2, 0.45, '#7dd0d6']],
  },
  {
    color: '#4468e0', size: 2.8, year: 28, tilt: 0.49,
    // Triton, which circles the wrong way round
    moons: [[1.42, 0.11, 0.6, -0.55, '#f3d3cc']],
    bands: [[-0.6, -0.42, '#6286f0'], [0.25, 0.4, '#3553bd']],
    spots: [[0, -18, 0.2, '#2a41a0'], [150, 25, 0.13, '#dfe8ff'], [165, 28, 0.1, '#dfe8ff']],
  },
];

const MOON = {
  color: '#efe9d6',
  spots: [[-28, 28, 0.3, '#d3ccb8'], [12, 38, 0.2, '#d3ccb8'], [30, 8, 0.24, '#d3ccb8'], [-42, -8, 0.22, '#d3ccb8'], [-5, -42, 0.13, '#dcd5c2'], [38, -34, 0.15, '#dcd5c2'], [-20, -22, 0.09, '#dcd5c2']],
};

// Rough [longitude, latitude] outlines
const CONTINENTS = [
  [[-17, 15], [-10, 30], [10, 37], [32, 31], [43, 12], [51, 11], [40, -5], [35, -22], [20, -35], [12, -17], [9, 4], [-8, 5]],
  [[-9, 37], [-5, 48], [5, 58], [12, 70], [30, 71], [70, 73], [105, 77], [140, 72], [178, 68], [160, 58], [142, 52], [130, 42], [121, 30], [108, 20], [105, 9], [98, 14], [90, 22], [80, 8], [72, 20], [58, 25], [55, 17], [44, 13], [35, 30], [36, 37], [25, 38], [15, 40], [3, 42]],
  [[-166, 66], [-125, 70], [-95, 72], [-80, 65], [-60, 55], [-66, 45], [-80, 32], [-81, 25], [-95, 29], [-97, 19], [-85, 12], [-80, 8], [-95, 15], [-108, 24], [-118, 34], [-124, 46], [-135, 58], [-155, 58]],
  [[-78, 8], [-60, 9], [-35, -7], [-40, -22], [-57, -37], [-68, -54], [-74, -45], [-70, -18], [-81, -5]],
  [[114, -22], [130, -12], [142, -11], [153, -27], [146, -39], [130, -32], [115, -34]],
];

// Index = quarter of the orbit, counter-clockwise starting on the right
const SEASON_ICONS = ['⛄', '🌸', '🌻', '🍂'];

// ---------------------------------------------------------------- sound

let soundEnabled = true;
let audioContext = null;

// Browsers only allow sound after a finger was lifted or a button clicked, so this runs on each of those
function unlockAudio() {
  if (!window.AudioContext) return;
  // Lets iPhones play it even with the silent switch on
  if ('audioSession' in navigator) navigator.audioSession.type = 'playback';
  audioContext ??= new AudioContext();
  if (audioContext.state !== 'running') audioContext.resume();
}

function playPop(fromFrequency, toFrequency, seconds = 0.15) {
  if (!soundEnabled || !audioContext) return;
  const now = audioContext.currentTime + 0.01;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  // Triangle has overtones, which small phone speakers can play; low pure tones get lost
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(fromFrequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(toFrequency, now + seconds);
  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}

// Rushing noise that swells and fades
function playRocketRoar() {
  if (!soundEnabled || !audioContext) return;
  const seconds = 3.5;
  const now = audioContext.currentTime + 0.01;
  const noise = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate * seconds), audioContext.sampleRate);
  const samples = noise.getChannelData(0);
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) samples[sampleIndex] = Math.random() * 2 - 1;
  const source = audioContext.createBufferSource();
  source.buffer = noise;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(500, now);
  filter.frequency.exponentialRampToValueAtTime(1800, now + seconds);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.exponentialRampToValueAtTime(0.5, now + 0.4);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start(now);
}

// ---------------------------------------------------------------- drawing

const view = { width: 0, height: 0 };
const pointer = { x: 0, y: 0 };
const random = createRandom(4242);
const STARS = Array.from({ length: 170 }, () => ({ x: random(), y: random(), size: 0.6 + random() * 1.7, phase: random() * TAU }));
const FLAKES = Array.from({ length: 70 }, () => ({ x: random(), y: random(), speed: 0.6 + random() * 0.7, size: 0.6 + random(), phase: random() * TAU }));
const FLOWERS = Array.from({ length: 26 }, (_, index) => ({
  x: random(), y: random(), size: 0.7 + random() * 0.6, color: ['#ff6f91', '#ffd84a', '#ffffff', '#b57bff'][index % 4],
}));

// Tree in unit size: trunk base at 0/0, about 1 high
const TREE = { branches: [], leaves: [] };
(function growBranch(x, y, angle, length, width, depth) {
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

function fillCircle(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, TAU);
  ctx.fill();
}

function drawLabel(ctx, text, x, y, size) {
  ctx.font = `bold ${size}px ui-rounded, "Arial Rounded MT Bold", "Nunito", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.28;
  ctx.strokeStyle = '#0b1035b0';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

// Base at x/y. heading: screen direction of the nose. length: whole rocket. thrust: 0 = no flame, 1 = full flame
function drawRocket(ctx, x, y, heading, length, thrust, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading + Math.PI / 2);
  ctx.scale(length, length);
  if (thrust > 0) {
    const flame = thrust * (0.45 + 0.1 * Math.sin(time * 40));
    for (const [width, reach, color] of [[0.13, flame, '#ff8a2b'], [0.07, flame * 0.6, '#ffe36b']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-width, -0.1);
      ctx.quadraticCurveTo(-width, reach * 0.4, 0, reach);
      ctx.quadraticCurveTo(width, reach * 0.4, width, -0.1);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e0453f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.12, -0.42);
    ctx.lineTo(side * 0.3, -0.02);
    ctx.lineTo(side * 0.12, -0.12);
    ctx.fill();
  }
  ctx.fillStyle = '#f7f7ff';
  ctx.beginPath();
  ctx.moveTo(-0.13, -0.08);
  ctx.bezierCurveTo(-0.24, -0.5, -0.14, -0.8, 0, -1);
  ctx.bezierCurveTo(0.14, -0.8, 0.24, -0.5, 0.13, -0.08);
  ctx.fill();
  ctx.fillStyle = '#e0453f';
  ctx.beginPath();
  ctx.moveTo(-0.125, -0.77);
  ctx.quadraticCurveTo(-0.07, -0.9, 0, -1);
  ctx.quadraticCurveTo(0.07, -0.9, 0.125, -0.77);
  ctx.fill();
  fillCircle(ctx, 0, -0.54, 0.1, '#8a94b8');
  fillCircle(ctx, 0, -0.54, 0.07, '#7fd3ff');
  ctx.restore();
}

// The same rocket from any side. x/y: middle of the rocket. direction of the nose: [right, up, towards the viewer], length 1.
// The body is a stack of round slices, drawn from far to near
function drawRocket3D(ctx, x, y, length, direction, thrust, time) {
  const [dirX, dirY, dirZ] = direction;
  // Two directions across the body, for the fins
  const flat = Math.hypot(dirX, dirZ);
  const across = flat > 0.05 ? [dirZ / flat, 0, -dirX / flat] : [1, 0, 0];
  const over = [dirY * across[2] - dirZ * across[1], dirZ * across[0] - dirX * across[2], dirX * across[1] - dirY * across[0]];
  // along: 0 = engine, 1 = nose. sideways: distance from the axis
  const project = (along, sideways = 0, turn = 0) => {
    const [pointX, pointY, pointZ] = [0, 1, 2].map((axis) => direction[axis] * (along - 0.45) + sideways * (Math.cos(turn) * across[axis] + Math.sin(turn) * over[axis]));
    const scale = 1 / (1 - pointZ * 0.55);
    return { x: x + pointX * length * scale, y: y - pointY * length * scale, scale };
  };
  const axisAngle = Math.atan2(-dirY, dirX);
  // Light comes from the upper left; this is the side of the body that catches it
  const lightSide = -Math.sin(axisAngle) * -0.7 + Math.cos(axisAngle) * -0.7 > 0 ? 1 : -1;
  const drawSlice = (along, radius, thickness, dark, light) => {
    const spot = project(along);
    const wide = radius * length * spot.scale;
    const thin = Math.max(wide * Math.abs(dirZ), thickness * length);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, thin, wide, axisAngle, 0, TAU);
    ctx.fill();
    if (!light) return;
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.ellipse(spot.x - Math.sin(axisAngle) * lightSide * wide * 0.2, spot.y + Math.cos(axisAngle) * lightSide * wide * 0.2, thin, wide * 0.76, axisAngle, 0, TAU);
    ctx.fill();
  };
  const drawFins = (inFront) => {
    for (let fin = 0; fin < 4; fin++) {
      const turn = Math.PI / 4 + (fin * Math.PI) / 2;
      const facing = Math.cos(turn) * across[2] + Math.sin(turn) * over[2];
      if (facing >= 0 !== inFront) continue;
      ctx.fillStyle = facing >= 0 ? '#e0453f' : '#b5322f';
      ctx.strokeStyle = '#9c2826';
      ctx.lineWidth = length * 0.012;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const [along, sideways] of [[0.4, 0.14], [0.08, 0.36], [-0.06, 0.36], [0.06, 0.1]]) {
        const corner = project(along, sideways, turn);
        ctx.lineTo(corner.x, corner.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  const drawBody = () => {
    const slices = 90;
    for (let step = 0; step <= slices; step++) {
      const along = dirZ < 0 ? 1 - step / slices : step / slices;
      const radius = along < 0.07 ? 0.1 : along < 0.5 ? 0.125 + 0.045 * Math.sin(((along - 0.07) / 0.43) * Math.PI / 2) : 0.17 * (1 - ((along - 0.5) / 0.5) ** 1.9);
      const [dark, light] = along < 0.07 ? ['#59627f', '#8a94b8'] : along > 0.74 ? ['#b5322f', '#e8544c'] : along > 0.18 && along < 0.23 ? ['#b5322f', '#e8544c'] : ['#c3cae0', '#ffffff'];
      drawSlice(along, radius, 2.2 / slices, dark, light);
    }
  };
  const drawFlame = () => {
    if (thrust <= 0) return;
    const flameLength = thrust * (0.5 + 0.06 * Math.sin(time * 37) + 0.04 * Math.sin(time * 61));
    for (const [reach, radius, color] of [[1, 0.115, '#ff7a26'], [0.7, 0.08, '#ffb52e'], [0.42, 0.045, '#fff3b0']]) {
      for (let step = 0; step <= 16; step++) {
        const part = dirZ < 0 ? step / 16 : 1 - step / 16;
        drawSlice(-part * reach * flameLength, radius * (1 - part ** 1.5), 0.02, color, null);
      }
    }
  };
  // Round window, when that side can be seen
  const drawWindow = () => {
    const turn = Math.atan2(over[2], across[2]);
    const facing = Math.cos(turn) * across[2] + Math.sin(turn) * over[2];
    if (facing < 0.25) return;
    const spot = project(0.56, 0.15, turn);
    for (const [size, color] of [[0.078, '#8a94b8'], [0.055, '#7fd3ff']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, size * length * facing, size * length, axisAngle, 0, TAU);
      ctx.fill();
    }
  };

  if (dirZ >= 0) drawFlame();
  drawFins(false);
  drawBody();
  drawWindow();
  drawFins(true);
  if (dirZ < 0) {
    // Looking into the engine
    drawSlice(0, 0.085, 0.004, '#2b2f45', null);
    drawFlame();
  }
}

function drawSatellite(ctx, x, y, size, rotation, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size, size);
  ctx.fillStyle = '#c9d0e4';
  ctx.fillRect(-0.9, -0.04, 1.8, 0.08);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f6fe0';
    ctx.fillRect(side * 0.68 - 0.32, -0.24, 0.64, 0.48);
    ctx.fillStyle = '#9cc4ff';
    for (const line of [-0.12, 0.1]) ctx.fillRect(side * 0.68 + line, -0.24, 0.03, 0.48);
  }
  ctx.fillStyle = '#ffcf5a';
  ctx.fillRect(-0.22, -0.28, 0.44, 0.56);
  // Dish pointing down
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0.36, 0.22, Math.PI, TAU);
  ctx.fill();
  fillCircle(ctx, 0, -0.36, 0.07, wrap(time, 1) < 0.5 ? '#ff5d5d' : '#7a2b2b');
  ctx.restore();
}

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const emojiOffsets = new Map();

// Emoji fonts place their pictures differently on every system, so 'middle' is rarely the middle.
// Draws each emoji once in secret and finds how far its visible part is off, as part of the font size
function emojiOffset(emoji) {
  const known = emojiOffsets.get(emoji);
  if (known) return known;
  const fontSize = 64;
  const canvasSize = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = canvasSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = `${fontSize}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, canvasSize / 2, canvasSize / 2);
  const { data } = ctx.getImageData(0, 0, canvasSize, canvasSize);
  let [left, top, right, bottom] = [canvasSize, canvasSize, -1, -1];
  for (let y = 0; y < canvasSize; y++) {
    for (let x = 0; x < canvasSize; x++) {
      if (data[(y * canvasSize + x) * 4 + 3] < 50) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  // Nothing readable, for example with strict privacy settings: leave it where the font puts it
  const measured = right > left && right - left < canvasSize - 2;
  const offset = measured
    ? { x: ((left + right + 1) / 2 - canvasSize / 2) / fontSize, y: ((top + bottom + 1) / 2 - canvasSize / 2) / fontSize }
    : { x: 0, y: 0 };
  emojiOffsets.set(emoji, offset);
  return offset;
}

function drawEmoji(ctx, emoji, x, y, size) {
  const offset = emojiOffset(emoji);
  ctx.font = `${size}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(emoji, x - offset.x * size, y - offset.y * size);
}

// The same centered emoji as a picture for page buttons. Follows the font size of the button
function createEmojiIcon(emoji) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  canvas.className = 'emoji';
  drawEmoji(canvas.getContext('2d'), emoji, 80, 80, 120);
  return canvas;
}

function drawSpace(ctx, area, time, shiftX = 0, shiftY = 0) {
  const gradient = ctx.createLinearGradient(area.x, area.y, area.x, area.y + area.height);
  gradient.addColorStop(0, '#0b1035');
  gradient.addColorStop(1, '#2a1c5a');
  ctx.fillStyle = gradient;
  ctx.fillRect(area.x, area.y, area.width, area.height);
  drawStars(ctx, area, time, shiftX, shiftY);
}

function drawStars(ctx, area, time, shiftX = 0, shiftY = 0) {
  ctx.save();
  for (const star of STARS) {
    ctx.globalAlpha = 0.55 + 0.4 * Math.sin(time * 1.5 + star.phase);
    fillCircle(ctx, area.x + wrap(star.x + shiftX, 1) * area.width, area.y + wrap(star.y + shiftY, 1) * area.height, star.size, '#fff');
  }
  ctx.restore();
}

function drawFace(ctx, x, y, radius, lookX, lookY, time) {
  const lookAngle = Math.atan2(lookY - y, lookX - x);
  const blink = wrap(time, 4) < 0.14 ? 0.1 : 1;
  for (const side of [-1, 1]) {
    const eyeX = x + side * radius * 0.33;
    const eyeY = y - radius * 0.12;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(eyeX, eyeY, radius * 0.19, radius * 0.23 * blink, 0, 0, TAU);
    ctx.fill();
    if (blink === 1) fillCircle(ctx, eyeX + Math.cos(lookAngle) * radius * 0.08, eyeY + Math.sin(lookAngle) * radius * 0.1, radius * 0.1, '#22264a');
    fillCircle(ctx, x + side * radius * 0.56, y + radius * 0.2, radius * 0.1, '#ff7f7f88');
  }
  ctx.strokeStyle = '#22264a';
  ctx.lineWidth = radius * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y + radius * 0.12, radius * 0.27, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawSun(ctx, x, y, radius, time, withFace) {
  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2.6);
  glow.addColorStop(0, '#ffd84a99');
  glow.addColorStop(1, '#ffd84a00');
  fillCircle(ctx, x, y, radius * 2.6, glow);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.fillStyle = '#ffb52e';
  for (let rayIndex = 0; rayIndex < 12; rayIndex++) {
    ctx.rotate(TAU / 12);
    const tip = radius * (1.32 + 0.07 * Math.sin(time * 2.5 + rayIndex * 2));
    ctx.beginPath();
    ctx.moveTo(radius * 0.95, -radius * 0.2);
    ctx.lineTo(tip, 0);
    ctx.lineTo(radius * 0.95, radius * 0.2);
    ctx.fill();
  }
  ctx.restore();
  fillCircle(ctx, x, y, radius, '#ffd84a');
  if (withFace) drawFace(ctx, x, y, radius, pointer.x, pointer.y, time);
}

// Night side of a ball at 0/0. lightAngle: where light comes from on screen.
// lightDepth: 1 = light from the viewer (all bright), 0 = from the side, -1 = from behind (all dark)
function drawNightSide(ctx, radius, lightAngle, lightDepth, color) {
  ctx.save();
  ctx.rotate(lightAngle);
  ctx.beginPath();
  ctx.arc(0, 0, radius, Math.PI / 2, Math.PI * 1.5);
  ctx.ellipse(0, 0, Math.abs(lightDepth) * radius, radius, 0, -Math.PI / 2, Math.PI / 2, lightDepth > 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawGlobe(ctx, body, x, y, radius, spin, light) {
  const tilt = body.tilt ?? 0;
  const drawRingHalf = (startAngle) => {
    ctx.save();
    ctx.rotate(tilt);
    for (const [ringRadius, width, color] of [[1.5, 0.2, '#c9a86a'], [1.78, 0.24, '#f0dcae'], [2.03, 0.12, '#b8965a']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = radius * width;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * ringRadius, radius * ringRadius * PATH_OPENING, 0, startAngle, startAngle + Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  };

  ctx.save();
  ctx.translate(x, y);
  if (body.ring) drawRingHalf(Math.PI);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.clip();
  ctx.rotate(tilt);
  ctx.fillStyle = body.color;
  ctx.fillRect(-radius * 1.5, -radius * 1.5, radius * 3, radius * 3);
  for (const [from, to, color] of body.bands ?? []) {
    ctx.fillStyle = color;
    ctx.fillRect(-radius, from * radius, radius * 2, (to - from) * radius);
  }
  for (const [longitude, latitude, size, color] of body.spots ?? []) {
    const turn = longitude * DEGREE + spin;
    const facing = Math.cos(turn) * Math.cos(latitude * DEGREE);
    if (facing <= 0.02) continue;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(Math.sin(turn) * Math.cos(latitude * DEGREE) * radius, -Math.sin(latitude * DEGREE) * radius, size * radius * Math.max(0.15, Math.cos(turn)), size * radius * 0.85, 0, 0, TAU);
    ctx.fill();
  }
  if (body.continents) {
    ctx.fillStyle = '#5cc25a';
    for (const outline of CONTINENTS) {
      let anyVisible = false;
      ctx.beginPath();
      for (const [longitude, latitude] of outline) {
        const turn = longitude * DEGREE + spin;
        let pointX = Math.sin(turn) * Math.cos(latitude * DEGREE);
        let pointY = -Math.sin(latitude * DEGREE);
        if (Math.cos(turn) > 0) {
          anyVisible = true;
        } else {
          // Points on the far side are pushed to the rim, so the outline ends there
          const distance = Math.hypot(pointX, pointY) || 1;
          pointX /= distance;
          pointY /= distance;
        }
        ctx.lineTo(pointX * radius, pointY * radius);
      }
      if (anyVisible) ctx.fill();
    }
  }
  if (body.continents || body.cap) {
    ctx.fillStyle = body.cap ?? '#ffffff';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(0, side * radius, radius * 0.42, radius * 0.13, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  if (light) drawNightSide(ctx, radius, light.angle, light.depth, light.color ?? '#080b2ca0');
  if (body.ring) drawRingHalf(0);
  ctx.restore();
}

// Paths around a planet are seen from above at an angle of about 33 degrees: how far they open up on screen, and the depth that is left
const PATH_OPENING = 0.55;
const PATH_DEPTH = Math.sqrt(1 - PATH_OPENING ** 2);

// The moons on one side of their planet: call before the planet for those behind it, and after for those in front.
// turnPoint can turn [right, up, away] for a moving camera
function drawPlanetMoons(ctx, planet, x, y, radius, time, inFront, turnPoint = (point) => point) {
  // Too small to see
  if (!planet.moons || radius < 12) return;
  const tilt = planet.tilt ?? 0;
  for (const [distance, size, start, speed, color] of planet.moons) {
    const angle = start + time * speed;
    const right = Math.cos(angle) * distance;
    const down = Math.sin(angle) * distance * PATH_OPENING;
    // The moons circle around the middle of the planet, so their path is tilted like the planet
    const [moonX, moonY, away] = turnPoint([right * Math.cos(tilt) - down * Math.sin(tilt), -(right * Math.sin(tilt) + down * Math.cos(tilt)), -Math.sin(angle) * distance * PATH_DEPTH]);
    if (away < 0 !== inFront) continue;
    const moonRadius = Math.max(size * radius, 1.3);
    fillCircle(ctx, x + moonX * radius, y - moonY * radius, moonRadius, color);
    // A bit of shadow and two craters make it a ball
    if (moonRadius < 4) continue;
    fillCircle(ctx, x + moonX * radius - moonRadius * 0.3, y - moonY * radius - moonRadius * 0.2, moonRadius * 0.24, '#00000022');
    fillCircle(ctx, x + moonX * radius + moonRadius * 0.3, y - moonY * radius + moonRadius * 0.3, moonRadius * 0.17, '#00000022');
  }
}

// Soft light around something: "this one is worth a tap"
function drawGlow(ctx, x, y, radius, time) {
  const glow = ctx.createRadialGradient(x, y, radius * 0.95, x, y, radius * 1.35);
  glow.addColorStop(0, '#ffe9a000');
  glow.addColorStop(0.15, '#ffe9a080');
  glow.addColorStop(1, '#ffe9a000');
  ctx.save();
  ctx.globalAlpha = 0.8 + 0.15 * Math.sin(time * 0.9);
  fillCircle(ctx, x, y, radius * 1.35, glow);
  ctx.restore();
}

function drawHouse(ctx, x, groundY, size, snowAmount, night) {
  ctx.fillStyle = night ? '#5a4a78' : '#fff3dc';
  ctx.fillRect(x - size * 0.5, groundY - size * 0.62, size, size * 0.62);
  ctx.fillStyle = night ? '#43305c' : '#8a5a3a';
  ctx.fillRect(x + size * 0.2, groundY - size * 1.2, size * 0.15, size * 0.4);
  const drawRoof = (color, lowerEdge) => {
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

// A child dressed for the season weights. Feet at x/y
function drawChild(ctx, x, y, height, weights, time) {
  const [winter, , summer] = weights;
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(time * 3)) * height * 0.05);
  ctx.scale(height, height);
  ctx.lineCap = 'round';
  const skin = '#f3c39c';
  const jacket = blendSeasons(weights, ['#3b6fd4', '#ffcf3f', '#ff5d5d', '#d9772b']);
  const drawLimb = (fromX, fromY, toX, toY, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  };
  const wave = Math.sin(time * 4) * 0.06;
  for (const side of [-1, 1]) {
    drawLimb(side * 0.08, -0.3, side * 0.09, -0.05, 0.1, skin);
    // Trousers get shorter towards summer, sleeves too
    drawLimb(side * 0.08, -0.3, side * 0.09, -0.07 - 0.13 * summer, 0.12, '#3c4a86');
    drawLimb(side * 0.09, -0.03, side * 0.12, -0.03, 0.08, blendSeasons(weights, ['#7a3f2a', '#e04f4f', '#ffffff', '#3f8f5a']));
    const handX = side * 0.3;
    const handY = side === 1 ? -0.68 + wave : -0.34;
    drawLimb(side * 0.13, -0.5, handX, handY, 0.075, skin);
    const sleeve = 1 - 0.6 * summer;
    drawLimb(side * 0.13, -0.5, side * 0.13 + (handX - side * 0.13) * sleeve, -0.5 + (handY + 0.5) * sleeve, 0.1, jacket);
    if (winter > 0.5) fillCircle(ctx, handX, handY, 0.065, '#e0453f');
  }
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(0, -0.42, 0.17, 0.19, 0, 0, TAU);
  ctx.fill();
  fillCircle(ctx, 0, -0.79, 0.215, '#7a4a2c');
  fillCircle(ctx, 0, -0.76, 0.19, skin);
  drawFace(ctx, 0, -0.76, 0.2, 5, -5, time);
  const summerWear = clamp(summer * 3 - 1.5);
  if (summerWear > 0) {
    ctx.globalAlpha = summerWear;
    drawLimb(-0.1, -0.79, 0.1, -0.79, 0.03, '#22264a');
    for (const side of [-1, 1]) fillCircle(ctx, side * 0.075, -0.78, 0.062, '#22264a');
    ctx.globalAlpha = 1;
  }
  const winterWear = clamp(winter * 3 - 1.2);
  if (winterWear > 0) {
    ctx.globalAlpha = winterWear;
    drawLimb(-0.11, -0.57, 0.11, -0.57, 0.09, '#e0453f');
    drawLimb(0.09, -0.55, 0.12, -0.38, 0.08, '#e0453f');
    ctx.fillStyle = '#e0453f';
    ctx.beginPath();
    ctx.arc(0, -0.86, 0.2, Math.PI, TAU);
    ctx.fill();
    drawLimb(-0.18, -0.87, 0.18, -0.87, 0.07, '#ffffff');
    fillCircle(ctx, 0, -1.08, 0.06, '#ffffff');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawHill(ctx, area, startHeight, bulge, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(area.x, area.y + area.height * startHeight);
  ctx.quadraticCurveTo(area.x + area.width * 0.5, area.y + area.height * (startHeight - bulge), area.x + area.width, area.y + area.height * (startHeight + bulge * 0.2));
  ctx.lineTo(area.x + area.width, area.y + area.height);
  ctx.lineTo(area.x, area.y + area.height);
  ctx.fill();
}

// ---------------------------------------------------------------- orbit control

// Something that can be dragged around a circle, sent to a spot, or left running by itself
function createDial(startAngle, autoSpeed) {
  return {
    angle: startAngle,
    playing: true,
    dragAngle: null,
    remaining: 0,
    // Always travels forward, so the order of seasons and moon shapes stays right
    sendTo(targetAngle) {
      this.playing = false;
      this.remaining = wrap(targetAngle - this.angle, TAU);
      if (this.remaining > TAU - 0.05) this.remaining = 0;
    },
    // While dragging the finger decides; afterwards it keeps running if it was running before
    dragTo(angle) {
      this.remaining = 0;
      this.dragAngle = angle;
    },
    update(deltaSeconds) {
      if (this.dragAngle !== null) {
        this.angle += shortestTurn(this.angle, this.dragAngle) * Math.min(1, deltaSeconds * 12);
      } else if (this.remaining > 0) {
        const step = Math.min(this.remaining, clamp(this.remaining * 2, 0.4, 9) * deltaSeconds);
        this.angle += step;
        this.remaining -= step;
      } else if (this.playing) {
        this.angle += autoSpeed * deltaSeconds;
      }
      this.angle = wrap(this.angle, TAU);
    },
  };
}

function splitView() {
  const { width, height } = view;
  const gap = 4;
  // Upright, the top strip is kept free for buttons and tabs
  const top = clamp(Math.min(width, height) * 0.11, 60, 92) + 24;
  const half = (height - top) / 2;
  return width > height
    ? { space: { x: 0, y: 0, width: width / 2 - gap, height }, ground: { x: width / 2 + gap, y: 0, width: width / 2 - gap, height } }
    : { space: { x: 0, y: top, width, height: half - gap }, ground: { x: 0, y: top + half + gap, width, height: half - gap } };
}

function drawSplitBackground(ctx) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#0b1035';
  ctx.fillRect(0, 0, view.width, splitView().space.y + 1);
}

function drawInside(ctx, area, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.width, area.height);
  ctx.clip();
  draw();
  ctx.restore();
}

// ---------------------------------------------------------------- scene: solar system

const solarScene = {
  sunBounce: 0,
  pressed: null,
  dial: { playing: true, remaining: 0 },
  angles: PLANETS.map((_, index) => index * 2.4 + 0.6),
  // pan is the sun's distance from the middle of the screen. flatness: 1 = from above, small = from the side
  camera: { zoom: 1, panX: 0, panY: 0, yaw: 0, flatness: 1, target: null },
  // Commutes between the earth and the other planets. progress below 0 = waiting
  rocket: { from: EARTH_INDEX, to: 3, progress: -0.2 },
  layout() {
    const { width, height } = view;
    const { zoom, panX, panY, yaw, flatness } = this.camera;
    const orbitX = width * 0.45 * zoom;
    const orbitY = clamp(height * 0.42, 0, width * 0.45 * 1.5) * zoom;
    const unit = Math.max(Math.min(width, height) / 100, 4.6) * zoom;
    const centerX = width / 2 + panX;
    const centerY = height / 2 + panY;
    const planets = PLANETS.map((planet, index) => {
      const orbit = 0.25 + (index * 0.75) / 7;
      const angle = this.angles[index] + yaw;
      return { index, orbit, radius: planet.size * unit, x: centerX + Math.cos(angle) * orbitX * orbit, y: centerY - Math.sin(angle) * orbitY * flatness * orbit };
    });
    return { centerX, centerY, orbitX, orbitY: orbitY * flatness, planets, sunRadius: Math.min(orbitX, orbitY) * 0.14 };
  },
  locate(sceneName) {
    return this.layout().planets[Number(sceneName.slice('planet'.length))];
  },
  limitPan() {
    const { camera } = this;
    // Fully zoomed out the sun is always in the middle
    const reach = Math.min(camera.zoom, (camera.zoom - 1) * 2) / 2;
    camera.panX = clamp(camera.panX, -view.width * reach, view.width * reach);
    camera.panY = clamp(camera.panY, -view.height * reach, view.height * reach);
  },
  // Called before coming back from a planet. Pinching out continues close to the planet, the button shows everything
  returnFrom(planetIndex, closeUp) {
    const { camera } = this;
    Object.assign(camera, { zoom: 1, panX: 0, panY: 0, target: null });
    if (!closeUp) return;
    camera.zoom = (Math.min(view.width, view.height) * 0.13) / this.layout().planets[planetIndex].radius;
    const planet = this.layout().planets[planetIndex];
    camera.panX = view.width / 2 - planet.x;
    camera.panY = view.height / 2 - planet.y;
    camera.target = planetIndex;
    this.limitPan();
  },
  zoomBy(factor, x, y, moveX, moveY) {
    const { camera } = this;
    const screenSize = Math.min(view.width, view.height);
    const before = this.layout();
    if (factor > 1) {
      // Keep following the same planet while it is near the middle, otherwise take the one closest to the fingers
      const current = camera.target === null ? null : before.planets[camera.target];
      if (!current || camera.zoom < 1.6 || Math.hypot(current.x - view.width / 2, current.y - view.height / 2) > screenSize * 0.35) {
        const nearest = before.planets.reduce((best, planet) => (Math.hypot(planet.x - x, planet.y - y) - planet.radius < Math.hypot(best.x - x, best.y - y) - best.radius ? planet : best));
        camera.target = Math.hypot(before.centerX - x, before.centerY - y) < before.sunRadius ? null : nearest.index;
      }
    }
    const maxZoom = camera.target === null ? (camera.zoom * screenSize * 0.4) / before.sunRadius : 40;
    const zoom = clamp(camera.zoom * factor, 1, Math.max(maxZoom, camera.zoom));
    const change = zoom / camera.zoom;
    const anchorX = x - view.width / 2;
    const anchorY = y - view.height / 2;
    camera.zoom = zoom;
    camera.panX = anchorX - (anchorX - camera.panX) * change + moveX;
    camera.panY = anchorY - (anchorY - camera.panY) * change + moveY;
    if (zoom === 1) camera.target = null;
    this.limitPan();
    // Close enough: glide into the planet's own world
    if (factor > 1 && camera.target !== null && this.layout().planets[camera.target].radius > screenSize * 0.19) goTo(`planet${camera.target}`, 'in');
  },
  draw(ctx, time, deltaSeconds) {
    const { camera, pressed } = this;
    if (!leavingName) {
      const followed = camera.target !== null && camera.zoom > 1 ? camera.target : null;
      const before = followed === null ? null : this.layout().planets[followed];
      // All planets share one clock, so they always keep their places relative to each other
      let timePassed = this.dial.playing ? (deltaSeconds * 0.16) / camera.zoom : 0;
      if (pressed && pressed.planetIndex !== null) {
        // The finger on one planet turns that clock, forwards or backwards; holding still stops it
        const turn = pressed.angle === null ? 0 : shortestTurn(this.angles[pressed.planetIndex], pressed.angle) * Math.min(1, deltaSeconds * 14);
        timePassed = turn * Math.sqrt(PLANETS[pressed.planetIndex].year);
      }
      PLANETS.forEach((planet, index) => {
        // Outer planets are slower, but not as extremely slow as in reality
        this.angles[index] += timePassed / Math.sqrt(planet.year);
      });
      if (followed !== null && !pressed) {
        // Move along with the planet and slowly bring it to the middle
        const after = this.layout().planets[followed];
        const centering = Math.min(1, deltaSeconds * 2.5) * clamp((camera.zoom - 1.3) / 1.5);
        camera.panX += before.x - after.x + (view.width / 2 - before.x) * centering;
        camera.panY += before.y - after.y + (view.height / 2 - before.y) * centering;
        this.limitPan();
      }
    }

    const { centerX, centerY, orbitX, orbitY, planets, sunRadius } = this.layout();
    const { rocket } = this;
    if (!leavingName && this.dial.playing) rocket.progress += deltaSeconds / 8;
    if (rocket.progress > 1) {
      const others = PLANETS.map((_, index) => index).filter((index) => index !== EARTH_INDEX && index !== rocket.from);
      const next = rocket.to === EARTH_INDEX ? others[Math.floor(Math.random() * others.length)] : EARTH_INDEX;
      Object.assign(rocket, { from: rocket.to, to: next, progress: -0.25 });
    }
    const area = { x: 0, y: 0, width: view.width, height: view.height };
    drawSpace(ctx, area, time, camera.yaw * 0.3 + (camera.panX / view.width) * 0.06, (camera.panY / view.height) * 0.06 + camera.flatness * 0.3);
    ctx.strokeStyle = '#ffffff30';
    ctx.lineWidth = 2;
    for (const { index, orbit } of planets) {
      const held = pressed?.planetIndex === index;
      ctx.strokeStyle = held ? '#ffe36b' : '#ffffff30';
      ctx.lineWidth = held ? 5 : 2;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX * orbit, orbitY * orbit, 0, 0, TAU);
      ctx.stroke();
    }
    this.sunBounce = Math.max(0, this.sunBounce - deltaSeconds);
    // Lower on screen = closer to us, so planets can pass behind and in front of the sun
    const items = [...planets, { index: null, y: centerY }].sort((first, second) => first.y - second.y);
    for (const { index, x, y, radius } of items) {
      if (index === null) {
        drawSun(ctx, centerX, centerY, sunRadius * (1 + 0.25 * Math.sin(this.sunBounce * 14) * this.sunBounce), time, true);
        continue;
      }
      drawPlanetMoons(ctx, PLANETS[index], x, y, radius, time, false);
      drawGlobe(ctx, PLANETS[index], x, y, radius, time * 0.5, { angle: Math.atan2(centerY - y, centerX - x), depth: 0.35 });
      drawPlanetMoons(ctx, PLANETS[index], x, y, radius, time, true);
      if (index === EARTH_INDEX) {
        drawGlobe(ctx, MOON, x + Math.cos(time) * radius * 1.7, y - Math.sin(time) * radius * 1.7, radius * 0.28, 0, null);
        drawGlow(ctx, x, y, radius, time);
      }
      const badgeSize = clamp(view.width / 65, 9, 14) * Math.min(1.6, Math.sqrt(camera.zoom));
      const badgeY = y + radius + badgeSize * 1.3;
      fillCircle(ctx, x, badgeY, badgeSize, '#ffffffe6');
      ctx.fillStyle = '#22264a';
      ctx.font = `bold ${badgeSize * 1.4}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1), x, badgeY + 1);
      drawLabel(ctx, planetNames[index], x, badgeY + badgeSize * 2.1, badgeSize * 1.35);
    }

    if (rocket.progress > 0) {
      const from = planets[rocket.from];
      const to = planets[rocket.to];
      // The path bends away from the sun, so the rocket never flies through it
      const middleX = (from.x + to.x) / 2 - centerX;
      const middleY = (from.y + to.y) / 2 - centerY;
      const middleDistance = Math.hypot(middleX, middleY) || 1;
      const bend = Math.hypot(to.x - from.x, to.y - from.y) * 0.45 + sunRadius * 2;
      const bendX = centerX + middleX + (middleX / middleDistance) * bend;
      const bendY = centerY + middleY + (middleY / middleDistance) * bend;
      const pathPoint = (progress) => {
        const rest = 1 - progress;
        return { x: rest * rest * from.x + 2 * rest * progress * bendX + progress * progress * to.x, y: rest * rest * from.y + 2 * rest * progress * bendY + progress * progress * to.y };
      };
      const travelled = rocket.progress * rocket.progress * (3 - 2 * rocket.progress);
      const spot = pathPoint(travelled);
      const behind = pathPoint(travelled - 0.01);
      const ahead = pathPoint(travelled + 0.01);
      // Grows after the start and shrinks for the landing
      const visible = clamp(Math.sin(rocket.progress * Math.PI) * 4);
      const rocketLength = Math.max(Math.min(view.width, view.height) * 0.045, 22) * Math.sqrt(camera.zoom) * visible;
      for (let dotIndex = 1; dotIndex <= 7; dotIndex++) {
        const dotProgress = travelled - dotIndex * 0.022;
        if (dotProgress <= 0) break;
        const dot = pathPoint(dotProgress);
        fillCircle(ctx, dot.x, dot.y, rocketLength * 0.07 * (1 - dotIndex / 9), '#ffffff90');
      }
      drawRocket(ctx, spot.x, spot.y, Math.atan2(ahead.y - behind.y, ahead.x - behind.x), rocketLength, 0.8, time);
    }
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { centerX, centerY, sunRadius, planets } = this.layout();
    // Tapping opens, dragging moves; opening is the more useful hint
    return [...planets.map(({ x, y, radius }) => ({ x, y, reach: Math.max(radius * 1.3, 26) })), { x: centerX, y: centerY, reach: sunRadius * 1.1 }];
  },
  down(x, y) {
    const { centerX, centerY, planets, sunRadius } = this.layout();
    const candidates = [
      ...planets.map((planet) => ({ planetIndex: planet.index, distance: Math.hypot(planet.x - x, planet.y - y), reach: Math.max(planet.radius * 1.4, 42) })),
      { planetIndex: null, sun: true, distance: Math.hypot(centerX - x, centerY - y), reach: sunRadius * 1.1 },
    ].filter((candidate) => candidate.distance < candidate.reach);
    candidates.sort((first, second) => first.distance / first.reach - second.distance / second.reach);
    this.pressed = { planetIndex: candidates[0]?.planetIndex ?? null, sun: candidates[0]?.sun ?? false, startX: x, startY: y, x, y, dragging: false, angle: null };
  },
  move(x, y) {
    const { pressed, camera } = this;
    if (!pressed) return;
    // Small wobbles still count as a tap
    if (!pressed.dragging && Math.hypot(x - pressed.startX, y - pressed.startY) < 10) return;
    pressed.dragging = true;
    if (pressed.planetIndex !== null) {
      const { centerX, centerY, orbitX, orbitY } = this.layout();
      pressed.angle = Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX) - camera.yaw;
    } else if (camera.zoom > 1.3) {
      camera.target = null;
      camera.panX += x - pressed.x;
      camera.panY += y - pressed.y;
      this.limitPan();
    } else {
      // Turn the whole solar system: sideways spins it, up and down tips it
      camera.yaw += (x - pressed.x) * 0.006 * (y > view.height / 2 + camera.panY ? 1 : -1);
      camera.flatness = clamp(camera.flatness + (y - pressed.y) * 0.003, 0.18, 1);
    }
    pressed.x = x;
    pressed.y = y;
  },
  up() {
    const { pressed } = this;
    this.pressed = null;
    if (!pressed || pressed.dragging) return;
    if (pressed.sun) {
      this.sunBounce = 1;
      playPop(300, 700, 0.3);
    } else if (pressed.planetIndex !== null) {
      goTo(`planet${pressed.planetIndex}`, 'in');
    }
  },
  cancel() {
    this.pressed = null;
  },
};

// ---------------------------------------------------------------- scenes: one planet up close

function createPlanetScene(index) {
  const planet = PLANETS[index];
  return {
    parent: 'solar',
    parentIcon: '☀️',
    planetIndex: index,
    bounce: 0,
    draw(ctx, time, deltaSeconds) {
      const { width, height } = view;
      const radius = Math.min(width, height) * (planet.ring ? 0.2 : 0.29);
      this.bounce = Math.max(0, this.bounce - deltaSeconds);
      const jump = Math.abs(Math.sin(this.bounce * TAU)) * this.bounce * radius * 0.4;
      const y = height * 0.47 - jump + Math.sin(time) * radius * 0.03;
      drawSpace(ctx, { x: 0, y: 0, width, height }, time);
      drawPlanetMoons(ctx, planet, width / 2, y, radius, time, false);
      drawGlobe(ctx, planet, width / 2, y, radius, time * 0.3 + this.bounce * 3, { angle: -2.6, depth: 0.55, color: '#080b2c66' });
      drawFace(ctx, width / 2, y, radius * 0.8, pointer.x, pointer.y, time);
      drawPlanetMoons(ctx, planet, width / 2, y, radius, time, true);
      drawLabel(ctx, planetNames[index], width / 2, height * 0.835, clamp(Math.min(width, height) * 0.075, 26, 60));
      // As many dots as the planet's number, for counting
      const dotSize = Math.min(width / 40, 13);
      for (let dotIndex = 0; dotIndex < PLANETS.length; dotIndex++) {
        fillCircle(ctx, width / 2 + (dotIndex - 3.5) * dotSize * 2.7, height * 0.9, dotSize * (dotIndex === index ? 1.25 : 0.85), dotIndex <= index ? '#ffd84a' : '#ffffff30');
      }
    },
    touchables() {
      return [{ ...closeUpOf(`planet${index}`), reach: closeUpOf(`planet${index}`).radius }];
    },
    down() {},
    cancel() {},
    up() {
      this.bounce = 1;
      playPop(260, 620, 0.25);
    },
  };
}

// ---------------------------------------------------------------- scene: earth, entry to seasons and moon

// Earth shows one button per topic; a topic's views are tabs inside it.
// New idea = new line in views. Only a really different subject needs a new topic
const TOPICS = [
  {
    icon: '🕒',
    labels: { en: 'Time', de: 'Zeit', fr: 'Temps', it: 'Tempo', rm: 'Temp', es: 'Tiempo', nl: 'Tijd' },
    views: [
      { name: 'day', icon: '☀️', labels: { en: 'Day', de: 'Tag', fr: 'Jour', it: 'Giorno', rm: 'Di', es: 'Día', nl: 'Dag' } },
      { name: 'seasons', icon: '🍂', labels: { en: 'Seasons', de: 'Jahreszeiten', fr: 'Saisons', it: 'Stagioni', rm: 'Stagiuns', es: 'Estaciones', nl: 'Seizoenen' } },
      { name: 'year', icon: '🎂', labels: { en: 'Year', de: 'Jahr', fr: 'Année', it: 'Anno', rm: 'Onn', es: 'Año', nl: 'Jaar' } },
    ],
  },
  {
    icon: '🌳',
    labels: { en: 'Nature', de: 'Natur', fr: 'Nature', it: 'Natura', rm: 'Natira', es: 'Naturaleza', nl: 'Natuur' },
    views: [
      { name: 'weather', icon: '🌧️', labels: { en: 'Weather', de: 'Wetter', fr: 'Météo', it: 'Meteo', rm: 'Aura', es: 'Clima', nl: 'Weer' } },
      { name: 'life', icon: '🌱', labels: { en: 'Tree', de: 'Baum', fr: 'Arbre', it: 'Albero', rm: 'Planta', es: 'Árbol', nl: 'Boom' } },
      { name: 'animals', icon: '🐣', labels: { en: 'Animals', de: 'Tiere', fr: 'Animaux', it: 'Animali', rm: 'Animals', es: 'Animales', nl: 'Dieren' } },
    ],
  },
];

const earthScene = {
  parent: 'solar',
  parentIcon: '☀️',
  planetIndex: EARTH_INDEX,
  pressed: null,
  layout(time) {
    const { width, height } = view;
    const radius = Math.min(width, height) * 0.24;
    const centerX = width / 2;
    const centerY = height / 2;
    const moonAngle = 0.5 + time * 0.12;
    // Same size as the round page buttons in the corners
    const cornerButton = clamp(Math.min(width, height) * 0.11, 60, 92);
    const portrait = height >= width;
    const topicRadius = clamp(Math.min(width, height) * 0.07, 28, 50);
    // Upright: a row at the bottom between the arrows. Wide: a column on the right between the corner buttons
    const topics = TOPICS.map((topic, index) => {
      const place = (index - (TOPICS.length - 1) / 2) * topicRadius * (portrait ? 2.9 : 3.3);
      return portrait
        ? { ...topic, radius: topicRadius, x: centerX + place, y: height - 20 - cornerButton / 2 }
        : { ...topic, radius: topicRadius, x: width - 16 - cornerButton / 2, y: centerY + place };
    });
    return {
      centerX, centerY, radius, topics,
      moon: { x: centerX + Math.cos(moonAngle) * radius * 1.65, y: centerY - Math.sin(moonAngle) * radius * 1.65, radius: radius * 0.27 },
      // Two tilted rings around the earth; the lower half of each passes in front of it
      satellites: [[0.7, -0.35, 0.36, 0], [-0.5, 0.4, 0.55, 2.4]].map(([speed, tilt, flatness, start]) => {
        const angle = start + time * speed;
        const alongX = Math.cos(angle) * radius * 1.28;
        const alongY = Math.sin(angle) * radius * 1.28 * flatness;
        return { x: centerX + alongX * Math.cos(tilt) - alongY * Math.sin(tilt), y: centerY + alongX * Math.sin(tilt) + alongY * Math.cos(tilt), inFront: Math.sin(angle) > 0, size: radius * 0.13 };
      }),
      rocket: this.rocketAt(time, centerX, centerY, radius),
    };
  },
  launchedAt: null,
  lastBeep: null,
  signals: [-10, -10],
  // Countdown on the ground, then straight up. Shortly after, the view changes to the inside of the rocket
  rocketAt(time, centerX, centerY, radius) {
    const countdownTime = 3;
    const padAngle = 225 * DEGREE;
    const length = radius * 0.3;
    const at = (distance) => ({ x: centerX + Math.cos(padAngle) * radius * distance, y: centerY - Math.sin(padAngle) * radius * distance, heading: -padAngle, length });
    const elapsed = this.launchedAt === null ? Infinity : time - this.launchedAt;
    const risingTime = elapsed - countdownTime;
    // Also when somebody left during the countdown and comes back later
    if (risingTime > 2) return { ...at(0.98), thrust: 0, countdown: null, flying: false, boarding: false };
    if (risingTime < 0) {
      const spot = at(0.98);
      const shake = Math.sin(time * 60) * radius * 0.006 * (elapsed / countdownTime);
      return { ...spot, x: spot.x + shake, thrust: elapsed > 2 ? (elapsed - 2) * 0.6 : 0, countdown: 3 - Math.floor(elapsed), flying: true, boarding: false };
    }
    return { ...at(0.98 + 0.22 * risingTime ** 2), thrust: 1, countdown: null, flying: true, boarding: risingTime > 1.2 };
  },
  locate(sceneName) {
    const { topics, moon, rocket } = this.layout(clock);
    // The round window of the rocket
    if (sceneName === 'flight') return { x: rocket.x + Math.cos(rocket.heading) * rocket.length * 0.54, y: rocket.y + Math.sin(rocket.heading) * rocket.length * 0.54, radius: rocket.length * 0.12 };
    return topics.find((topic) => topic.views.some((topicView) => topicView.name === sceneName)) ?? moon;
  },
  draw(ctx, time) {
    const { centerX, centerY, radius, topics, moon, satellites, rocket } = this.layout(time);
    if (!rocket.flying) this.launchedAt = null;
    if (rocket.countdown !== this.lastBeep && this.launchedAt !== null) {
      if (rocket.countdown === null) playRocketRoar();
      else playPop(520, 500, 0.2);
    }
    this.lastBeep = rocket.countdown;
    const drawSatellites = (inFront) => satellites.forEach((satellite, index) => {
      if (satellite.inFront !== inFront) return;
      const towardEarth = Math.atan2(centerY - satellite.y, centerX - satellite.x);
      // Radio waves to the earth after a tap
      const signalAge = time - this.signals[index];
      for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
        const progress = signalAge * 1.2 - waveIndex * 0.35;
        if (progress <= 0 || progress >= 1) continue;
        ctx.strokeStyle = '#ffe36b';
        ctx.lineWidth = 4 * (1 - progress) + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(satellite.x, satellite.y, satellite.size * (1 + progress * 4), towardEarth - 0.5, towardEarth + 0.5);
        ctx.stroke();
      }
      drawSatellite(ctx, satellite.x, satellite.y, satellite.size, towardEarth - Math.PI / 2, time);
    });
    drawSpace(ctx, { x: 0, y: 0, width: view.width, height: view.height }, time);
    ctx.strokeStyle = '#ffffff30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.65, 0, TAU);
    ctx.stroke();
    drawSatellites(false);
    drawGlobe(ctx, PLANETS[EARTH_INDEX], centerX, centerY, radius, time * 0.2, { angle: Math.PI, depth: 0.5, color: '#080b2c66' });
    drawGlobe(ctx, MOON, moon.x, moon.y, moon.radius, 0, { angle: Math.PI, depth: 0.4 });
    drawGlow(ctx, moon.x, moon.y, moon.radius, time);
    drawLabel(ctx, planetNames[EARTH_INDEX], centerX, centerY + radius * 1.22, radius * 0.24);
    drawSatellites(true);
    drawRocket(ctx, rocket.x, rocket.y, rocket.heading, rocket.length, rocket.thrust, time);
    if (rocket.countdown !== null) drawLabel(ctx, String(rocket.countdown), centerX, centerY, radius * 0.75);
    if (rocket.boarding && !leavingName) goTo('flight', 'in');

    for (const topic of topics) {
      fillCircle(ctx, topic.x, topic.y, topic.radius, '#ffffff');
      drawEmoji(ctx, topic.icon, topic.x, topic.y, topic.radius * 1.25);
      drawLabel(ctx, topic.labels[language], topic.x, topic.y - topic.radius * 1.4, topic.radius * 0.52);
    }
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { topics, moon, satellites, rocket } = this.layout(clock);
    return [
      ...topics.map(({ x, y, radius }) => ({ x, y, reach: radius * 1.15 })),
      { x: moon.x, y: moon.y, reach: moon.radius * 1.3 },
      { x: rocket.x + Math.cos(rocket.heading) * rocket.length * 0.5, y: rocket.y + Math.sin(rocket.heading) * rocket.length * 0.5, reach: Math.max(rocket.length * 0.7, 30) },
      ...satellites.map(({ x, y, size }) => ({ x, y, reach: Math.max(size, 24) })),
    ];
  },
  down(x, y) {
    const { topics, moon, satellites, rocket } = this.layout(clock);
    const topic = topics.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < candidate.radius * 1.15);
    const rocketX = rocket.x + Math.cos(rocket.heading) * rocket.length * 0.5;
    const rocketY = rocket.y + Math.sin(rocket.heading) * rocket.length * 0.5;
    const rocketDistance = Math.hypot(rocketX - x, rocketY - y);
    const satelliteIndex = satellites.findIndex((satellite) => Math.hypot(satellite.x - x, satellite.y - y) < Math.max(satellite.size, 28));
    if (topic) this.pressed = topic.views[0].name;
    else if (rocketDistance < Math.max(rocket.length * 0.7, 34) && rocketDistance < Math.hypot(moon.x - x, moon.y - y)) this.pressed = 'rocket';
    else if (satelliteIndex >= 0) this.pressed = `satellite${satelliteIndex}`;
    else if (Math.hypot(moon.x - x, moon.y - y) < Math.max(moon.radius * 1.6, 44)) this.pressed = 'moon';
    else this.pressed = null;
  },
  up() {
    if (this.pressed === 'rocket') {
      this.launchedAt ??= clock;
    } else if (this.pressed?.startsWith('satellite')) {
      this.signals[Number(this.pressed.slice('satellite'.length))] = clock;
      playPop(900, 1300, 0.12);
    } else if (this.pressed) {
      goTo(this.pressed, 'in');
    }
    this.pressed = null;
  },
  cancel() {
    this.pressed = null;
  },
  // Only things close to the fingers; pinching the globe itself just enlarges it for a moment
  zoomTarget(x, y) {
    const { topics, moon } = this.layout(clock);
    const near = (spot) => Math.hypot(spot.x - x, spot.y - y) < Math.max(spot.radius * 1.5, 50);
    return topics.find(near)?.views[0].name ?? (near(moon) ? 'moon' : null);
  },
};

// ---------------------------------------------------------------- scene: seasons

// season runs 0..4: 0 winter, 1 spring, 2 summer, 3 autumn. Neighbours blend into each other
function seasonWeights(season) {
  return [0, 1, 2, 3].map((index) => {
    const distance = Math.abs(wrap(season - index + 2, 4) - 2);
    return Math.max(0, 1 - distance);
  });
}

const blendSeasons = (weights, colors) => blend(colors.map((color, index) => [color, weights[index]]));
const groundColor = (weights) => blendSeasons(weights, ['#f4f9ff', '#9bdc6c', '#5fb83f', '#cda64c']);

function drawTree(ctx, x, groundY, size, season, time) {
  const weights = seasonWeights(season);
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(size, size);
  ctx.transform(1, 0, Math.sin(time * 1.2) * 0.02, 1, 0, 0);
  ctx.strokeStyle = '#7a5038';
  ctx.lineCap = 'round';
  for (const branch of TREE.branches) {
    ctx.lineWidth = branch.width;
    ctx.beginPath();
    ctx.moveTo(branch.x, branch.y);
    ctx.lineTo(branch.endX, branch.endY);
    ctx.stroke();
  }
  for (const leaf of TREE.leaves) {
    // Leaves sprout one by one from winter to spring and drop one by one after autumn
    let amount = 1;
    if (season < 1) amount = clamp(season * 1.6 - leaf.delay * 0.6);
    if (season > 3) amount = clamp(1 - ((season - 3) * 1.6 - leaf.delay * 0.6));
    if (amount > 0) fillCircle(ctx, leaf.x, leaf.y, leaf.size * amount, blendSeasons(weights, [season > 2 ? leaf.autumnColor : '#ffc4dc', leaf.delay > 0.35 ? '#ffb0d0' : '#a5dd7c', leaf.delay > 0.5 ? '#3f9e3a' : '#55b548', leaf.autumnColor]));
  }
  ctx.restore();
}

// The space half is real 3D. World: sun at 0/0/0, x right, y up, z towards the viewer, orbit radius 1.
// 'ride' camera travels along with the earth: sun always on the left, earth on the right, so only the lean changes.
// 'overview' camera stands still and shows the whole orbit. A finger can turn both.
const seasonsScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(Math.PI * 0.5, 0.22),
  camera: { mode: 'ride', blend: 0, yaw: -Math.PI / 2, pitch: 0.65, yawOffset: 0, pitchOffset: 0, focusX: 0, focusZ: 0, zoom: 1 },
  turning: null,
  enter() {
    // Starts with the overview and then flies down to the earth
    Object.assign(this.camera, { mode: 'ride', blend: 0, yaw: -Math.PI / 2, pitch: 0.65, yawOffset: 0, pitchOffset: 0, focusX: 0, focusZ: 0, zoom: 1 });
  },
  toggleCamera() {
    Object.assign(this.camera, { mode: this.camera.mode === 'ride' ? 'overview' : 'ride', yawOffset: 0, pitchOffset: 0, zoom: 1 });
  },
  zoomBy(factor) {
    const zoom = this.camera.zoom * factor;
    if (zoom < 0.6) goTo(this.parent, 'out', true);
    else this.camera.zoom = Math.min(zoom, 2.6);
  },
  updateCamera(deltaSeconds) {
    const { camera, dial } = this;
    const riding = camera.mode === 'ride';
    camera.blend += ((riding ? 1 : 0) - camera.blend) * Math.min(1, deltaSeconds * 1.8);
    // Hold still while the earth is dragged, otherwise it would run away from the finger
    if (dial.dragAngle !== null) return;
    const yawTarget = (riding ? dial.angle - 112 * DEGREE : -Math.PI / 2) + camera.yawOffset;
    const pitchTarget = (riding ? 0.22 : 0.65) + camera.pitchOffset;
    const ease = Math.min(1, deltaSeconds * 2.2);
    camera.yaw += shortestTurn(camera.yaw, yawTarget) * ease;
    camera.pitch += (pitchTarget - camera.pitch) * ease;
    // Zooming in moves the earth to the middle
    const closeness = clamp(camera.zoom - 1);
    const focus = 0.5 * camera.blend * (1 - closeness) + closeness;
    camera.focusX += (Math.cos(dial.angle) * focus - camera.focusX) * ease;
    camera.focusZ += (-Math.sin(dial.angle) * focus - camera.focusZ) * ease;
  },
  layout() {
    const { space, ground } = splitView();
    const { yaw, pitch, blend, zoom, focusX, focusZ } = this.camera;
    const centerX = space.x + space.width / 2;
    const centerY = space.y + space.height * 0.47;
    const unit = (Math.min(space.width * 0.33, space.height * 0.5) * (1 - blend) + Math.min(space.width * 0.54, space.height * 0.62) * blend) * zoom;

    // Camera axes in world coordinates
    const right = [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const toward = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw)];
    const up = [toward[1] * right[2] - toward[2] * right[1], toward[2] * right[0] - toward[0] * right[2], toward[0] * right[1] - toward[1] * right[0]];
    // Direction in world -> [screen right, screen up, towards viewer]
    const turn = (vector) => [right, up, toward].map((axis) => axis[0] * vector[0] + axis[1] * vector[1] + axis[2] * vector[2]);
    const project = (angle) => {
      const [x, y, depth] = turn([Math.cos(angle) - focusX, 0, -Math.sin(angle) - focusZ]);
      const scale = 5 / (5 - depth);
      return { x: centerX + x * unit * scale, y: centerY - y * unit * scale, depth, scale };
    };
    const [sunX, sunY, sunDepth] = turn([-focusX, 0, -focusZ]);
    const sunScale = 5 / (5 - sunDepth);
    const sun = { x: centerX + sunX * unit * sunScale, y: centerY - sunY * unit * sunScale, depth: sunDepth, radius: unit * 0.19 * sunScale };
    const earth = project(this.dial.angle);
    earth.radius = unit * 0.27 * earth.scale;

    const iconRadius = clamp(Math.min(space.width, space.height) * 0.062, 22, 40);
    const icons = SEASON_ICONS.map((_, index) => ({
      angle: (index * Math.PI) / 2, x: centerX + (index - 1.5) * iconRadius * 2.5, y: space.y + space.height - iconRadius * 1.6,
    }));
    return { space, ground, unit, turn, project, sun, earth, icons, iconRadius };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    this.updateCamera(deltaSeconds);
    const layout = this.layout();
    drawSplitBackground(ctx);
    drawInside(ctx, layout.space, () => this.drawOrbit(ctx, layout, time));
    drawInside(ctx, layout.ground, () => this.drawLandscape(ctx, layout.ground, time));
  },
  drawOrbit(ctx, { space, turn, project, sun, earth, icons, iconRadius }, time) {
    const angle = this.dial.angle;
    const season = angle / (Math.PI / 2);
    const weights = seasonWeights(season);

    // Stars slide past when the camera turns, so the journey around the sun can be felt
    drawSpace(ctx, space, time, (this.camera.yaw / TAU) * 3, this.camera.pitch * 0.4);

    ctx.lineCap = 'round';
    for (let segment = 0; segment < 96; segment++) {
      const from = project((segment / 96) * TAU);
      const to = project(((segment + 1) / 96) * TAU);
      // Each quarter of the orbit wears its season's color
      ctx.strokeStyle = blendSeasons(seasonWeights((segment / 96) * 4), ['#e6f1ff', '#ff9cc4', '#5fc650', '#f08a24']);
      ctx.lineWidth = 5 * from.scale;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }

    const drawEarth = () => {
      const { x: earthX, y: earthY, radius } = earth;
      const beamLength = Math.hypot(earthX - sun.x, earthY - sun.y) || 1;
      const sideX = (-(earthY - sun.y) / beamLength) * radius;
      const sideY = ((earthX - sun.x) / beamLength) * radius;
      ctx.fillStyle = '#ffe36b30';
      ctx.beginPath();
      ctx.moveTo(sun.x, sun.y);
      ctx.lineTo(earthX + sideX, earthY + sideY);
      ctx.lineTo(earthX - sideX, earthY - sideY);
      ctx.fill();

      // The axis always points the same way in the world; that is the whole secret of the seasons
      const axis = [Math.sin(EARTH_TILT), Math.cos(EARTH_TILT), 0];
      const toSun = [-Math.cos(angle), 0, Math.sin(angle)];
      // Noon at the equator: sun direction made perpendicular to the axis. East is 90 degrees further around the axis
      const alongAxis = toSun[0] * axis[0];
      const noon = toSun.map((value, index) => value - alongAxis * axis[index]);
      const noonLength = Math.hypot(...noon);
      noon.forEach((value, index) => { noon[index] = value / noonLength; });
      const east = [axis[1] * noon[2] - axis[2] * noon[1], axis[2] * noon[0] - axis[0] * noon[2], axis[0] * noon[1] - axis[1] * noon[0]];
      const [axisView, noonView, eastView, sunView] = [axis, noon, east, toSun].map(turn);
      // Longitude 10 (our house in Europe) always has noon, so house and landscape show the same moment
      const surface = (longitude, latitude) => {
        const around = (longitude - 10) * DEGREE;
        const flat = Math.cos(latitude * DEGREE);
        return [0, 1, 2].map((index) => flat * Math.cos(around) * noonView[index] + flat * Math.sin(around) * eastView[index] + Math.sin(latitude * DEGREE) * axisView[index]);
      };

      const drawPole = (direction, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = radius * 0.1;
        ctx.beginPath();
        ctx.moveTo(earthX + axisView[0] * radius * 0.97 * direction, earthY - axisView[1] * radius * 0.97 * direction);
        ctx.lineTo(earthX + axisView[0] * radius * 1.4 * direction, earthY - axisView[1] * radius * 1.4 * direction);
        ctx.stroke();
      };
      const house = surface(10, 47);
      const drawOurHouse = () => {
        ctx.save();
        ctx.translate(earthX + house[0] * radius, earthY - house[1] * radius);
        ctx.rotate(Math.atan2(house[0], house[1]));
        drawHouse(ctx, 0, radius * 0.08, radius * 0.5, clamp(weights[0] * 1.5), false);
        ctx.restore();
      };
      drawPole(axisView[2] > 0 ? -1 : 1, '#ff6f91');
      if (house[2] < 0) drawOurHouse();

      ctx.save();
      ctx.translate(earthX, earthY);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.clip();
      ctx.fillStyle = '#3f9be8';
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      // Land wears its season: when the north is white, the south is green, and the other way round
      const poleX = axisView[0] * radius + 0.01;
      const poleY = -axisView[1] * radius;
      const landColors = ctx.createLinearGradient(poleX, poleY, -poleX, -poleY);
      const seasonColors = ['#ffffff', '#a4e070', '#37a23c', '#ee8f2f'];
      const north = blendSeasons(weights, seasonColors);
      const south = blendSeasons(seasonWeights(wrap(season + 2, 4)), seasonColors);
      for (const [stop, color] of [[0, north], [0.38, north], [0.5, '#4fbf55'], [0.62, south], [1, south]]) landColors.addColorStop(stop, color);
      const capOutline = (latitude) => Array.from({ length: 24 }, (_, index) => [index * 15, latitude]);
      for (const [outline, color] of [...CONTINENTS.map((continent) => [continent, landColors]), [capOutline(74), '#ffffff'], [capOutline(-72), '#ffffff']]) {
        const points = outline.map(([longitude, latitude]) => surface(longitude, latitude));
        if (!points.some((point) => point[2] > 0)) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const [pointX, pointY, depth] of points) {
          // Points on the far side are pushed to the rim, so the outline ends there
          const stretch = depth > 0 ? 1 : 1 / (Math.hypot(pointX, pointY) || 1);
          ctx.lineTo(pointX * stretch * radius, -pointY * stretch * radius);
        }
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(earthX, earthY);
      drawNightSide(ctx, radius, Math.atan2(-sunView[1], sunView[0]), sunView[2], '#080b2ca8');
      ctx.restore();

      drawPole(axisView[2] > 0 ? 1 : -1, '#ff6f91');
      if (house[2] >= 0) drawOurHouse();
    };

    const drawOurSun = () => drawSun(ctx, sun.x, sun.y, sun.radius, time, true);
    if (earth.depth < sun.depth) {
      drawEarth();
      drawOurSun();
    } else {
      drawOurSun();
      drawEarth();
    }

    const currentSeason = Math.round(season) % 4;
    icons.forEach((icon, index) => {
      const active = index === currentSeason;
      fillCircle(ctx, icon.x, icon.y, iconRadius * (active ? 1.15 : 1), active ? '#ffe36b' : '#5a5f96');
      drawEmoji(ctx, SEASON_ICONS[index], icon.x, icon.y, iconRadius * 1.25);
    });
  },
  drawLandscape(ctx, area, time) {
    const season = this.dial.angle / (Math.PI / 2);
    const weights = seasonWeights(season);
    const [winter, spring, summer, autumn] = weights;
    const size = Math.min(area.width, area.height);
    const atX = (fraction) => area.x + area.width * fraction;
    const atY = (fraction) => area.y + area.height * fraction;

    const sky = ctx.createLinearGradient(0, area.y, 0, atY(0.75));
    sky.addColorStop(0, blendSeasons(weights, ['#9db9d3', '#7cc8f2', '#2f9ff2', '#8fb3d1']));
    sky.addColorStop(1, blendSeasons(weights, ['#e6eef6', '#dff5ff', '#bfe8ff', '#ffe0b0']));
    ctx.fillStyle = sky;
    ctx.fillRect(area.x, area.y, area.width, area.height);

    // Sun path: low in winter, high in summer
    const sunY = atY(0.47 - 0.33 * (1 - Math.cos(this.dial.angle)) / 2);
    const horizonY = atY(0.68);
    ctx.strokeStyle = '#fff4b8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 16]);
    ctx.beginPath();
    ctx.ellipse(atX(0.5), horizonY, area.width * 0.42, horizonY - sunY, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    drawSun(ctx, atX(0.5), sunY, size * (0.065 + 0.02 * summer), time, false);

    drawHill(ctx, area, 0.7, 0.14, blendSeasons(weights, ['#dfeaf5', '#84cb5c', '#4ca336', '#b98f3f']));
    drawHill(ctx, area, 0.78, 0.05, groundColor(weights));

    drawHouse(ctx, atX(0.76), atY(0.82), size * 0.24, clamp(winter * 1.5), false);
    // Chimney smoke when it is cold
    ctx.save();
    for (let puffIndex = 0; puffIndex < 4; puffIndex++) {
      const progress = wrap(time * 0.25 + puffIndex / 4, 1);
      ctx.globalAlpha = winter * (1 - progress) * 0.8;
      fillCircle(ctx, atX(0.76) + size * (0.066 + progress * 0.06), atY(0.82) - size * (0.3 + progress * 0.2), size * (0.015 + progress * 0.03), '#ffffff');
    }
    ctx.restore();

    drawTree(ctx, atX(0.29), atY(0.86), size * 0.44, season, time);

    const flowerAmount = clamp(spring + summer * 0.9);
    for (const flower of FLOWERS) {
      const flowerX = atX(0.03 + flower.x * 0.94);
      const flowerY = atY(0.87 + flower.y * 0.11);
      const petalSize = size * 0.011 * flower.size * flowerAmount;
      if (petalSize < 0.3) continue;
      ctx.strokeStyle = '#3f8f3a';
      ctx.lineWidth = petalSize * 0.6;
      ctx.beginPath();
      ctx.moveTo(flowerX, flowerY + petalSize * 4);
      ctx.lineTo(flowerX, flowerY);
      ctx.stroke();
      for (let petalIndex = 0; petalIndex < 5; petalIndex++) {
        const petalAngle = (petalIndex * TAU) / 5;
        fillCircle(ctx, flowerX + Math.cos(petalAngle) * petalSize, flowerY + Math.sin(petalAngle) * petalSize, petalSize * 0.75, flower.color);
      }
      fillCircle(ctx, flowerX, flowerY, petalSize * 0.6, '#ffab2e');
    }

    // Fallen leaves gather under the tree
    if (season > 2.3) {
      FLAKES.slice(0, 40).forEach((flake, index) => {
        ctx.fillStyle = ['#f08a24', '#e2562b', '#f7bb35'][index % 3];
        ctx.beginPath();
        ctx.ellipse(atX(0.29) + (flake.x - 0.5) * size * 0.6, atY(0.86 + flake.y * 0.05), size * 0.017 * autumn, size * 0.009 * autumn, flake.phase, 0, TAU);
        ctx.fill();
      });
    }

    drawChild(ctx, atX(0.55), atY(0.94), size * 0.25, weights, time);

    // Each season has a visitor
    const visitors = [
      ['⛄', winter, 0.87, 0.91, 0.16],
      ['🐰', spring, 0.87, 0.92, 0.11],
      ['🦋', summer, 0.5 + Math.sin(time * 0.9) * 0.12, 0.6 + Math.sin(time * 2.3) * 0.05, 0.08],
      ['🐝', summer, 0.84 + Math.cos(time * 1.1) * 0.08, 0.87 + Math.sin(time * 3) * 0.03, 0.06],
      ['🦔', autumn, 0.85 + Math.sin(time * 0.4) * 0.05, 0.93, 0.1],
    ];
    for (const [emoji, weight, x, y, scale] of visitors) {
      const amount = clamp(weight * 2 - 0.7);
      if (amount > 0) drawEmoji(ctx, emoji, atX(x), atY(y), size * scale * amount);
    }

    // Snow, petals or leaves in the air
    ctx.save();
    FLAKES.forEach((flake, index) => {
      const x = atX(wrap(flake.x + Math.sin(time * 0.8 + flake.phase) * 0.03, 1));
      const y = atY(wrap(flake.y + time * 0.11 * flake.speed, 1));
      ctx.globalAlpha = clamp(winter * 1.6 - 0.4);
      if (ctx.globalAlpha > 0) fillCircle(ctx, x, y, size * 0.007 * flake.size, '#ffffff');
      if (index % 4 !== 0) return;
      ctx.globalAlpha = Math.max(clamp(autumn * 1.6 - 0.4), spring * 0.7);
      if (ctx.globalAlpha === 0) return;
      ctx.fillStyle = autumn > spring ? ['#f08a24', '#e2562b', '#f7bb35'][index % 3] : '#ffc4dc';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.016, size * 0.008, time * 2 + flake.phase, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, earth } = this.layout();
    return [...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })), { x: earth.x, y: earth.y, reach: earth.radius * 1.2, drag: true }];
  },
  down(x, y) {
    const { space, earth, icons, iconRadius } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
    } else if (Math.hypot(earth.x - x, earth.y - y) < Math.max(earth.radius * 1.4, 44)) {
      this.dial.dragTo(this.dial.angle);
    } else {
      this.turning = { x, y };
    }
  },
  move(x, y) {
    if (this.turning) {
      const { camera } = this;
      const yawChange = (this.turning.x - x) * 0.009;
      const pitchBase = camera.mode === 'ride' ? 0.22 : 0.65;
      const pitchBefore = camera.pitchOffset;
      camera.pitchOffset = clamp(pitchBefore + (y - this.turning.y) * 0.006, 0.05 - pitchBase, 1.45 - pitchBase);
      camera.yawOffset += yawChange;
      camera.yaw += yawChange;
      camera.pitch += camera.pitchOffset - pitchBefore;
      this.turning = { x, y };
    } else if (this.dial.dragAngle !== null) {
      // Nearest spot on the orbit. Turning far costs extra, so the earth does not jump between front and back
      const { project, unit } = this.layout();
      let best = { cost: Infinity, angle: this.dial.angle };
      for (let step = -60; step <= 60; step++) {
        const angle = this.dial.dragAngle + step * 0.025;
        const spot = project(angle);
        const cost = Math.hypot(spot.x - x, spot.y - y) + Math.abs(step) * 0.025 * unit * 0.15;
        if (cost < best.cost) best = { cost, angle };
      }
      this.dial.dragTo(best.angle);
    }
  },
  up() {
    this.turning = null;
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: moon phases

// Seen from above the north pole with the sun on the left: left = new moon, right = full moon
const moonPhase = (angle) => wrap((angle - Math.PI) / TAU, 1);

// The moon as we see it from the northern half of the earth. phase: 0 new, 0.25 half, 0.5 full
function drawMoonFromEarth(ctx, x, y, radius, phase, nightColor) {
  drawGlobe(ctx, MOON, x, y, radius, 0, { angle: phase < 0.5 ? 0 : Math.PI, depth: -Math.cos(phase * TAU), color: nightColor });
}

const moonScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(Math.PI * 1.25, 0.3),
  layout() {
    const { space, ground } = splitView();
    const orbit = Math.min(space.width * 0.27, space.height * 0.3);
    const centerX = space.x + space.width * 0.55;
    const centerY = space.y + space.height / 2;
    const icons = [0, 1, 2, 3].map((index) => {
      const angle = (index * Math.PI) / 2;
      return { angle, x: centerX + Math.cos(angle) * orbit * 1.42, y: centerY - Math.sin(angle) * orbit * 1.42 };
    });
    const moonX = centerX + Math.cos(this.dial.angle) * orbit;
    const moonY = centerY - Math.sin(this.dial.angle) * orbit;
    return { space, ground, orbit, centerX, centerY, icons, iconRadius: orbit * 0.17, earthRadius: orbit * 0.34, moonRadius: orbit * 0.2, moonX, moonY };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    const { space, ground, orbit, centerX, centerY, icons, iconRadius, earthRadius, moonRadius, moonX, moonY } = this.layout();
    const phase = moonPhase(this.dial.angle);
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      // Sunlight streaming in from the left
      ctx.strokeStyle = '#ffe36b55';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([22, 34]);
      ctx.lineDashOffset = -time * 40;
      for (let rayIndex = 0; rayIndex < 7; rayIndex++) {
        const rayY = centerY + (rayIndex - 3) * orbit * 0.42;
        ctx.beginPath();
        ctx.moveTo(space.x, rayY);
        ctx.lineTo(space.x + space.width, rayY);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      drawSun(ctx, space.x, centerY, Math.min(space.width * 0.1, space.height * 0.2), time, false);

      ctx.strokeStyle = '#ffffff50';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(centerX, centerY, orbit, 0, TAU);
      ctx.stroke();

      const currentQuarter = Math.round(this.dial.angle / (Math.PI / 2)) % 4;
      icons.forEach((icon, index) => {
        fillCircle(ctx, icon.x, icon.y, iconRadius * 1.1, index === currentQuarter ? '#ffe36b' : '#ffffff30');
        fillCircle(ctx, icon.x, icon.y, iconRadius * 0.88, '#1b2150');
        drawMoonFromEarth(ctx, icon.x, icon.y, iconRadius * 0.72, moonPhase(icon.angle), '#2c3468');
      });

      // What the earth is looking at
      const lookAngle = this.dial.angle;
      ctx.fillStyle = '#9fdcff38';
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(moonX + Math.sin(lookAngle) * moonRadius, moonY + Math.cos(lookAngle) * moonRadius);
      ctx.lineTo(moonX - Math.sin(lookAngle) * moonRadius, moonY - Math.cos(lookAngle) * moonRadius);
      ctx.fill();

      drawGlobe(ctx, PLANETS[EARTH_INDEX], centerX, centerY, earthRadius, time * 0.4, { angle: Math.PI, depth: 0 });
      drawFace(ctx, centerX, centerY, earthRadius * 0.9, moonX, moonY, time);
      // The half facing the sun is always bright, wherever the moon is
      drawGlobe(ctx, MOON, moonX, moonY, moonRadius, 0, { angle: Math.PI, depth: 0, color: '#1b2150e0' });
    });

    drawInside(ctx, ground, () => {
      const brightness = (1 - Math.cos(phase * TAU)) / 2;
      const size = Math.min(ground.width, ground.height);
      const skyMoonX = ground.x + ground.width / 2;
      const skyMoonY = ground.y + ground.height * 0.36;
      const skyMoonRadius = size * 0.23;
      const sky = ctx.createLinearGradient(0, ground.y, 0, ground.y + ground.height);
      sky.addColorStop(0, '#10163f');
      sky.addColorStop(1, blend([['#232a63', 1 - brightness], ['#4a5aa8', brightness]]));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      drawStars(ctx, { ...ground, height: ground.height * 0.75 }, time);

      ctx.save();
      ctx.globalAlpha = brightness;
      const glow = ctx.createRadialGradient(skyMoonX, skyMoonY, skyMoonRadius * 0.8, skyMoonX, skyMoonY, skyMoonRadius * 2);
      glow.addColorStop(0, '#fff6cc77');
      glow.addColorStop(1, '#fff6cc00');
      fillCircle(ctx, skyMoonX, skyMoonY, skyMoonRadius * 2, glow);
      ctx.restore();
      drawMoonFromEarth(ctx, skyMoonX, skyMoonY, skyMoonRadius, phase, '#1f2654');

      // Moonlight brightens the meadow
      drawHill(ctx, ground, 0.8, 0.12, blend([['#1d2a4d', 1 - brightness], ['#3d5f86', brightness]]));
      drawHill(ctx, ground, 0.86, 0.05, blend([['#16213f', 1 - brightness], ['#2f4d70', brightness]]));
      drawHouse(ctx, ground.x + ground.width * 0.76, ground.y + ground.height * 0.89, size * 0.18, 0, true);
      drawEmoji(ctx, '🦉', ground.x + ground.width * 0.3, ground.y + ground.height * 0.87, size * 0.12);
    });
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, moonX, moonY, moonRadius } = this.layout();
    return [{ x: moonX, y: moonY, reach: moonRadius * 1.2, drag: true }, ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.4 }))];
  },
  down(x, y) {
    const { space, centerX, centerY, icons, iconRadius, moonRadius, moonX, moonY } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.4);
    if (icon && Math.hypot(moonX - x, moonY - y) > moonRadius * 1.2) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
      return;
    }
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  },
  move(x, y) {
    if (this.dial.dragAngle === null) return;
    const { centerX, centerY } = this.layout();
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  },
  up() {
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: weather, the journey of water

// One round of the dial is one journey: sea -> cloud -> rain or snow -> river -> sea
const weatherScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(0, TAU / 26),
  cold: false,
  coldness: 0,
  scrub: null,
  toggleTemperature() {
    this.cold = !this.cold;
  },
  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const progress = this.dial.angle / TAU;
    const ramp = (from, to) => {
      const linear = clamp((progress - from) / (to - from));
      return linear * linear * (3 - 2 * linear);
    };
    const seaY = height * 0.72;
    const mountainHeight = Math.min(height * 0.34, width * 0.5);
    const cloudAmount = ramp(0.03, 0.24) * (1 - ramp(0.6, 0.8));
    const iconRadius = clamp(size * 0.05, 22, 40);
    // Next to the play button on narrow screens
    const iconsX = Math.max(width / 2, 100 + iconRadius * 4.9);
    const icons = ['☀️', '☁️', this.cold ? '🌨️' : '🌧️', '💧'].map((icon, index) => ({
      icon, angle: ((index + 0.5) / 4) * TAU, x: iconsX + (index - 1.5) * iconRadius * 2.5, y: height - iconRadius * 1.7,
    }));
    return {
      width, height, size, progress, ramp, seaY, mountainHeight, icons, iconRadius,
      sun: { x: width * 0.66, y: height * 0.13, radius: size * 0.075 },
      cloud: { x: width * (0.24 + 0.47 * ramp(0.25, 0.48)), y: seaY - mountainHeight - size * 0.15, radius: size * 0.17 * (0.35 + 0.65 * cloudAmount), amount: cloudAmount },
    };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    this.coldness += ((this.cold ? 1 : 0) - this.coldness) * Math.min(1, deltaSeconds * 2);
    const { coldness } = this;
    const { width, height, size, progress, ramp, seaY, mountainHeight, icons, iconRadius, sun, cloud } = this.layout();
    // How strongly each of the four steps is happening; neighbours overlap a little
    const [rising, drifting, falling, flowing] = [0, 1, 2, 3].map((index) => {
      const distance = Math.abs(wrap(progress - (index + 0.5) / 4 + 0.5, 1) - 0.5);
      return clamp((0.165 - distance) / 0.06);
    });
    const snowCover = coldness * ramp(0.52, 0.72) * (1 - ramp(0.78, 0.97));

    // A drop of water with a face, so the same little friends can be followed around
    const drawDrop = (x, y, dropSize, color = '#3fa4f0') => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - dropSize * 1.7);
      ctx.quadraticCurveTo(x + dropSize * 0.35, y - dropSize * 0.9, x + dropSize * 0.87, y - dropSize * 0.5);
      ctx.arc(x, y, dropSize, -Math.PI / 6, Math.PI * 7 / 6);
      ctx.quadraticCurveTo(x - dropSize * 0.35, y - dropSize * 0.9, x, y - dropSize * 1.7);
      ctx.fill();
      for (const side of [-1, 1]) {
        fillCircle(ctx, x + side * dropSize * 0.35, y - dropSize * 0.12, dropSize * 0.24, '#fff');
        fillCircle(ctx, x + side * dropSize * 0.35, y - dropSize * 0.12, dropSize * 0.13, '#22264a');
      }
      ctx.strokeStyle = '#22264a';
      ctx.lineWidth = dropSize * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + dropSize * 0.2, dropSize * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    };

    // Sky: darker while it rains
    const gloom = falling * 0.6;
    const sky = ctx.createLinearGradient(0, 0, 0, seaY);
    sky.addColorStop(0, blend([['#4fb0f5', (1 - coldness) * (1 - gloom)], ['#9db9d3', coldness * (1 - gloom) + 0.001], ['#7d8fa8', gloom]]));
    sky.addColorStop(1, blend([['#d9f3ff', (1 - coldness) * (1 - gloom)], ['#eaf1f8', coldness * (1 - gloom) + 0.001], ['#bccada', gloom]]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Rainbow after warm rain
    const rainbow = ramp(0.68, 0.8) * (1 - ramp(0.88, 0.98)) * (1 - coldness) * 0.75;
    if (rainbow > 0) {
      ctx.save();
      ctx.globalAlpha = rainbow;
      ['#e8483f', '#f59331', '#ffd84a', '#55bd55', '#3f8fe8', '#8a5bd6'].forEach((color, index) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 0.022;
        ctx.beginPath();
        ctx.arc(width * 0.5, seaY, Math.min(width * 0.46, seaY * 0.68) - index * size * 0.021, Math.PI, TAU);
        ctx.stroke();
      });
      ctx.restore();
    }

    drawSun(ctx, sun.x, sun.y, sun.radius * (1 + 0.25 * rising), time, true);

    // Mountain with snow on top; more snow after a snowfall
    const peakX = width * 0.77;
    const peakY = seaY - mountainHeight;
    const slope = Math.min(width * 0.32, mountainHeight * 1.15);
    ctx.fillStyle = '#8b86ad';
    ctx.beginPath();
    ctx.moveTo(peakX + slope * 0.55, seaY - mountainHeight * 0.62);
    ctx.lineTo(peakX + slope * 1.5, seaY);
    ctx.lineTo(peakX - slope * 0.4, seaY);
    ctx.fill();
    ctx.fillStyle = '#a19cc2';
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX + slope, seaY);
    ctx.lineTo(peakX - slope, seaY);
    ctx.fill();
    const snowDepth = 0.2 + 0.6 * snowCover;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    // Zigzag lower edge
    for (let corner = 0; corner <= 6; corner++) {
      const across = 1 - corner / 3;
      const depth = snowDepth * (corner % 2 === 0 ? 1 : 0.72);
      ctx.lineTo(peakX + across * slope * depth, peakY + mountainHeight * depth);
    }
    ctx.fill();

    // Rain or snow, in front of the mountain and behind the meadow
    if (falling > 0) {
      ctx.save();
      ctx.globalAlpha = falling;
      const top = cloud.y + cloud.radius * 0.4;
      FLAKES.forEach((flake, index) => {
        const snowing = index / FLAKES.length < coldness;
        const fall = wrap(flake.y + time * (snowing ? 0.16 : 0.75) * flake.speed, 1);
        const x = cloud.x + (flake.x - 0.5) * size * 0.46 + (snowing ? Math.sin(time * 1.5 + flake.phase) * size * 0.02 : 0);
        const y = top + (seaY - top) * fall;
        if (snowing) {
          fillCircle(ctx, x, y, size * 0.007 * flake.size, '#ffffff');
        } else if (index % 9 === 0) {
          drawDrop(x, y, size * 0.017);
        } else {
          ctx.strokeStyle = '#3f8fe0';
          ctx.lineWidth = size * 0.005;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + size * 0.025);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    // Sea
    const drawWater = (offset, color, speed) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let step = 0; step <= 40; step++) {
        const x = (step / 40) * width * 0.62;
        ctx.lineTo(x, seaY + offset + Math.sin(x / (size * 0.035) + time * speed) * size * 0.006);
      }
      ctx.lineTo(width * 0.62, height);
      ctx.fill();
    };
    drawWater(0, '#5cb8f5', 1.5);
    const boatX = width * (0.17 + 0.05 * Math.sin(time * 0.3));
    drawEmoji(ctx, '⛵', boatX, seaY - size * 0.03 + Math.sin(time * 1.5) * size * 0.005, size * 0.1);
    drawWater(size * 0.025, '#2f8fe0', -1.2);
    drawEmoji(ctx, '🐠', width * (0.2 + 0.09 * Math.sin(time * 0.5)), seaY + (height - seaY) * 0.3, size * 0.055);

    // Meadow
    const grass = blend([['#79c653', 1 - snowCover], ['#f4f9ff', snowCover]]);
    ctx.fillStyle = grass;
    ctx.beginPath();
    ctx.moveTo(width * 0.34, height);
    ctx.quadraticCurveTo(width * 0.42, seaY + size * 0.02, width * 0.52, seaY + size * 0.005);
    ctx.quadraticCurveTo(width * 0.75, seaY - size * 0.05, width, seaY - size * 0.03);
    ctx.lineTo(width, height);
    ctx.fill();

    // River from the mountain to the sea. It swells once the rain has fallen or the snow melts
    const river = [[peakX - slope * 0.1, seaY - mountainHeight * 0.45], [peakX + slope * 0.35, seaY - mountainHeight * 0.1], [width * 0.58, seaY - mountainHeight * 0.12], [width * 0.44, seaY + size * 0.06]];
    const riverPoint = (position) => {
      const rest = 1 - position;
      return [0, 1].map((axis) => rest ** 3 * river[0][axis] + 3 * rest ** 2 * position * river[1][axis] + 3 * rest * position ** 2 * river[2][axis] + position ** 3 * river[3][axis]);
    };
    const riverWidth = size * (0.007 + 0.028 * flowing);
    ctx.lineCap = 'round';
    for (let step = 0; step < 30; step++) {
      const [fromX, fromY] = riverPoint(step / 30);
      const [toX, toY] = riverPoint((step + 1) / 30);
      // Wider towards the sea
      ctx.lineWidth = riverWidth * (0.6 + (step / 30) * 0.9);
      ctx.strokeStyle = '#3f9fec';
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = flowing;
    for (let dropIndex = 0; dropIndex < 6; dropIndex++) {
      const [x, y] = riverPoint(wrap(time * 0.16 + dropIndex / 6, 1));
      if (flowing > 0) drawDrop(x, y - size * 0.008 + Math.sin(time * 8 + dropIndex) * size * 0.003, size * 0.019, '#1f7fd6');
    }
    ctx.restore();

    // Pines and house
    for (const [x, depth, treeSize] of [[0.66, 0.05, 0.1], [0.72, 0.1, 0.12], [0.95, 0.07, 0.13]]) {
      const treeX = width * x;
      const treeY = seaY + size * depth;
      const treeHeight = size * treeSize;
      ctx.fillStyle = '#7a5038';
      ctx.fillRect(treeX - treeHeight * 0.06, treeY - treeHeight * 0.15, treeHeight * 0.12, treeHeight * 0.2);
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = blend([['#2f8a4a', 1 - snowCover * 0.75], ['#ffffff', snowCover * 0.75]]);
        ctx.beginPath();
        ctx.moveTo(treeX, treeY - treeHeight * (0.65 + layer * 0.22));
        ctx.lineTo(treeX + treeHeight * (0.34 - layer * 0.07), treeY - treeHeight * (0.12 + layer * 0.24));
        ctx.lineTo(treeX - treeHeight * (0.34 - layer * 0.07), treeY - treeHeight * (0.12 + layer * 0.24));
        ctx.fill();
      }
    }
    drawHouse(ctx, width * 0.84, seaY + size * 0.09, size * 0.12, snowCover, false);

    // The sun warms the sea, and drops float up
    if (rising > 0) {
      ctx.save();
      ctx.globalAlpha = rising;
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      ctx.setLineDash([size * 0.035, size * 0.045]);
      ctx.lineDashOffset = -time * size * 0.12;
      for (const targetX of [0.07, 0.2, 0.33]) {
        const direction = Math.atan2(seaY - sun.y, width * targetX - sun.x);
        ctx.beginPath();
        ctx.moveTo(sun.x + Math.cos(direction) * sun.radius * 1.9, sun.y + Math.sin(direction) * sun.radius * 1.9);
        ctx.lineTo(width * targetX, seaY - size * 0.02);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let dropIndex = 0; dropIndex < 12; dropIndex++) {
        const rise = wrap(time * 0.17 + dropIndex / 12, 1);
        const startX = width * (0.05 + 0.34 * FLAKES[dropIndex].x);
        const x = startX + (cloud.x - startX) * rise ** 2 * 0.75 + Math.sin(time * 2 + dropIndex * 1.7) * size * 0.012;
        const y = seaY + (cloud.y - seaY) * rise;
        ctx.globalAlpha = rising * clamp(rise * 8) * clamp((1 - rise) * 5);
        // The higher, the paler: water turns into something you can hardly see
        drawDrop(x, y, size * 0.02 * (1 - rise * 0.35), blend([['#3fa4f0', 1 - rise], ['#d5efff', rise]]));
      }
      ctx.restore();
    }

    // Wind pushes the cloud
    if (drifting > 0) {
      ctx.save();
      ctx.globalAlpha = drifting * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = size * 0.009;
      ctx.lineCap = 'round';
      for (const [row, delay] of [[-0.5, 0], [0.05, 0.35], [0.6, 0.7]]) {
        const gust = wrap(time * 0.7 + delay, 1);
        const windX = cloud.x - cloud.radius * (2.7 - gust * 0.7);
        const windY = cloud.y + row * cloud.radius;
        ctx.globalAlpha = drifting * Math.sin(gust * Math.PI);
        ctx.beginPath();
        ctx.moveTo(windX - cloud.radius * 0.7, windY);
        ctx.lineTo(windX, windY);
        ctx.arc(windX, windY - cloud.radius * 0.15, cloud.radius * 0.15, Math.PI / 2, -Math.PI * 0.9, true);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cloud: many drops huddled together. White first, grey when it is full
    if (cloud.amount > 0.01) {
      const heaviness = ramp(0.36, 0.52);
      const bob = Math.sin(time * 1.1) * size * 0.006;
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4);
      ctx.translate(cloud.x, cloud.y + bob);
      ctx.scale(cloud.radius, cloud.radius);
      for (const [color, shift] of [[blend([['#d3e4f2', 1 - heaviness], ['#75839c', heaviness]]), 0.09], [blend([['#ffffff', 1 - heaviness], ['#a3b0c6', heaviness]]), 0]]) {
        for (const [x, y, radius] of [[-0.85, 0.15, 0.45], [-0.4, -0.2, 0.55], [0.15, -0.35, 0.65], [0.7, -0.05, 0.5], [1.05, 0.25, 0.33], [-0.2, 0.2, 0.5], [0.4, 0.22, 0.48]]) fillCircle(ctx, x, y + shift, radius, color);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4) * 0.55;
      [[-0.85, 0.2], [-0.55, -0.3], [0.15, -0.65], [0.65, -0.25], [0.95, 0.25], [-0.45, 0.42], [0.55, 0.45]].forEach(([x, y], index) => {
        drawDrop(cloud.x + (x + Math.sin(time * 1.3 + index * 2) * 0.05) * cloud.radius, cloud.y + bob + (y + Math.cos(time * 1.6 + index) * 0.04) * cloud.radius, size * 0.013);
      });
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp(cloud.amount * 4);
      drawFace(ctx, cloud.x + cloud.radius * 0.08, cloud.y + bob, cloud.radius * 0.6, cloud.x, seaY, time);
      ctx.restore();
    }

    const currentStep = Math.floor(progress * 4) % 4;
    icons.forEach((icon, index) => {
      const active = index === currentStep;
      fillCircle(ctx, icon.x, icon.y, iconRadius * (active ? 1.15 : 1), active ? '#ffe36b' : '#ffffffb0');
      drawEmoji(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.25);
    });
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, sun, cloud } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: sun.x, y: sun.y, reach: sun.radius * 1.4 },
      { x: cloud.x, y: cloud.y, reach: cloud.amount > 0.2 ? cloud.radius * 1.2 : 0 },
    ];
  },
  down(x, y) {
    const { icons, iconRadius, sun, cloud } = this.layout();
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    // The sun starts the warming, the cloud lets it rain
    let target = icon?.angle ?? null;
    if (Math.hypot(sun.x - x, sun.y - y) < sun.radius * 1.4) target = icons[0].angle;
    if (cloud.amount > 0.2 && Math.hypot(cloud.x - x, cloud.y - y) < cloud.radius * 1.2) target = icons[2].angle;
    if (icon) target = icon.angle;
    this.scrub = { startX: x, angle: this.dial.angle, target };
  },
  move(x) {
    // Swiping sideways moves the journey forwards and backwards
    if (!this.scrub || (this.dial.dragAngle === null && Math.abs(x - this.scrub.startX) < 10)) return;
    this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  },
  up() {
    if (this.scrub?.target != null && this.dial.dragAngle === null) {
      this.dial.sendTo(this.scrub.target);
      playPop(400, 800);
    }
    this.cancel();
  },
  cancel() {
    this.scrub = null;
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: day and night

// Seen from above the north pole, sun on the left. The dial is where our house is:
// right = midnight, top = morning, left = noon, bottom = evening
const dayScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  // One hour takes 1.5 seconds
  dial: createDial(Math.PI * 0.6, TAU / 36),
  clockTouch: null,
  layout() {
    const { space, ground } = splitView();
    const orbit = Math.min(space.width * 0.27, space.height * 0.3);
    const centerX = space.x + space.width * 0.55;
    const centerY = space.y + space.height / 2;
    const icons = ['😴', '🌅', '☀️', '🌇'].map((icon, index) => {
      const angle = (index * Math.PI) / 2;
      return { icon, angle, x: centerX + Math.cos(angle) * orbit * 1.42, y: centerY - Math.sin(angle) * orbit * 1.42 };
    });
    const clockRadius = Math.min(space.width, space.height) * 0.15;
    const clock = { x: space.x + space.width - clockRadius * 1.2, y: space.y + space.height - clockRadius * 1.2, radius: clockRadius };
    return { space, ground, orbit, centerX, centerY, icons, iconRadius: Math.max(orbit * 0.19, 18), earthRadius: orbit * 0.78, clock };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    const { angle } = this.dial;
    const { space, ground, orbit, centerX, centerY, icons, iconRadius, earthRadius, clock } = this.layout();
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      ctx.strokeStyle = '#ffe36b70';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.setLineDash([22, 34]);
      ctx.lineDashOffset = -time * 40;
      // The rays stop at the earth, that is why the other side is dark
      for (let rayIndex = -2; rayIndex <= 2; rayIndex++) {
        const offset = rayIndex * 0.4;
        ctx.beginPath();
        ctx.moveTo(space.x, centerY + offset * earthRadius);
        ctx.lineTo(centerX - Math.sqrt(1 - offset ** 2) * earthRadius, centerY + offset * earthRadius);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      drawSun(ctx, space.x, centerY, Math.min(space.width * 0.1, space.height * 0.2), time, false);

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.beginPath();
      ctx.arc(0, 0, earthRadius, 0, TAU);
      ctx.clip();
      ctx.fillStyle = '#3f9be8';
      ctx.fillRect(-earthRadius, -earthRadius, earthRadius * 2, earthRadius * 2);
      ctx.fillStyle = '#5cc25a';
      for (const outline of CONTINENTS) {
        if (!outline.some(([, latitude]) => latitude > 0)) continue;
        ctx.beginPath();
        for (const [longitude, latitude] of outline) {
          // Everything south of the equator is out of sight behind the rim
          const distance = Math.cos(Math.max(0, latitude) * DEGREE) * earthRadius;
          const turn = angle + (longitude - 10) * DEGREE;
          ctx.lineTo(Math.cos(turn) * distance, -Math.sin(turn) * distance);
        }
        ctx.fill();
      }
      fillCircle(ctx, 0, 0, earthRadius * 0.17, '#ffffff');
      drawNightSide(ctx, earthRadius, Math.PI, 0, '#080b2cc0');
      ctx.restore();

      // Which way the earth spins
      ctx.strokeStyle = '#ffffffb0';
      ctx.fillStyle = '#ffffffb0';
      ctx.lineWidth = 4;
      for (const start of [0.25, 0.25 + Math.PI]) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, earthRadius * 0.36, -start, -start - 1.7, true);
        ctx.stroke();
        const tipAngle = start + 1.7;
        ctx.save();
        ctx.translate(centerX + Math.cos(tipAngle) * earthRadius * 0.36, centerY - Math.sin(tipAngle) * earthRadius * 0.36);
        ctx.rotate(-tipAngle - Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(earthRadius * 0.12, 0);
        ctx.lineTo(-earthRadius * 0.03, -earthRadius * 0.08);
        ctx.lineTo(-earthRadius * 0.03, earthRadius * 0.08);
        ctx.fill();
        ctx.restore();
      }

      const current = Math.round(angle / (Math.PI / 2)) % 4;
      icons.forEach((icon, index) => {
        fillCircle(ctx, icon.x, icon.y, iconRadius * 1.15, index === current ? '#ffe36b' : '#5a5f96');
        drawEmoji(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.4);
      });

      ctx.save();
      ctx.translate(centerX + Math.cos(angle) * earthRadius, centerY - Math.sin(angle) * earthRadius);
      ctx.rotate(Math.PI / 2 - angle);
      drawHouse(ctx, 0, earthRadius * 0.05, earthRadius * 0.34, 0, Math.cos(angle) > 0.05);
      ctx.restore();

      // Clock: the hour hand goes round twice per spin, so the face is bright by day and dark by night
      const hours = 12 + ((angle - Math.PI) / TAU) * 24;
      const dark = clamp(0.5 + Math.cos(angle) * 4);
      const ink = blend([['#22264a', 1 - dark], ['#ffffff', dark]]);
      fillCircle(ctx, clock.x, clock.y, clock.radius * 1.1, '#ffb52e');
      fillCircle(ctx, clock.x, clock.y, clock.radius, blend([['#ffffff', 1 - dark], ['#2b3576', dark]]));
      ctx.font = `bold ${clock.radius * 0.27}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      for (let hour = 1; hour <= 12; hour++) {
        const direction = (hour / 12) * TAU;
        ctx.fillText(String(hour), clock.x + Math.sin(direction) * clock.radius * 0.8, clock.y - Math.cos(direction) * clock.radius * 0.8);
      }
      for (const [turns, reach, width, color] of [[hours, 0.62, 0.05, ink], [hours / 12, 0.45, 0.1, '#e0453f']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = clock.radius * width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(clock.x, clock.y);
        ctx.lineTo(clock.x + Math.sin(turns * TAU) * clock.radius * reach, clock.y - Math.cos(turns * TAU) * clock.radius * reach);
        ctx.stroke();
      }
      fillCircle(ctx, clock.x, clock.y, clock.radius * 0.08, '#e0453f');
    });

    drawInside(ctx, ground, () => {
      const size = Math.min(ground.width, ground.height);
      const atX = (fraction) => ground.x + ground.width * fraction;
      const atY = (fraction) => ground.y + ground.height * fraction;
      // 1 at noon, 0 at sunrise and sunset, -1 at midnight
      const height = -Math.cos(angle);
      const night = clamp(0.35 - height * 2.2);
      const glow = clamp(1 - Math.abs(height) * 2.2);
      const day = Math.max(0.001, 1 - night);
      const sky = ctx.createLinearGradient(0, ground.y, 0, atY(0.75));
      sky.addColorStop(0, blend([['#3f9ff0', day], ['#0d1238', night], ['#7a6cc0', glow * 0.6]]));
      sky.addColorStop(1, blend([['#cfeeff', day], ['#2c3670', night], ['#ff9d5c', glow * 1.6]]));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(ground.x, ground.y, ground.width, ground.height);
      ctx.clip();
      if (night > 0.3) drawStars(ctx, { ...ground, height: ground.height * 0.75 }, time);
      ctx.restore();

      // Sun and moon take turns: up on the left, down on the right
      const travel = angle - Math.PI / 2;
      drawSun(ctx, atX(0.5 - 0.4 * Math.cos(travel)), atY(0.74 - 0.56 * Math.sin(travel)), size * 0.09, time, true);
      drawGlobe(ctx, MOON, atX(0.5 + 0.4 * Math.cos(travel)), atY(0.74 + 0.56 * Math.sin(travel)), size * 0.075, 0, null);

      drawHill(ctx, ground, 0.72, 0.12, blend([['#84cb5c', day], ['#1d2f55', night]]));
      drawHill(ctx, ground, 0.8, 0.05, blend([['#7ac653', day], ['#16243f', night]]));
      drawHouse(ctx, atX(0.74), atY(0.85), size * 0.28, 0, night > 0.6);

      if (night > 0.6) {
        // Everybody sleeps, except the owl
        for (let letterIndex = 0; letterIndex < 3; letterIndex++) {
          const rise = wrap(time * 0.3 + letterIndex / 3, 1);
          ctx.save();
          ctx.globalAlpha = Math.sin(rise * Math.PI) * clamp((night - 0.6) * 4);
          drawLabel(ctx, 'z', atX(0.74) + size * (0.02 + Math.sin(rise * 5) * 0.03 + rise * 0.06), atY(0.85) - size * (0.36 + rise * 0.22), size * (0.05 + rise * 0.05));
          ctx.restore();
        }
        drawEmoji(ctx, '🦉', atX(0.24), atY(0.84), size * 0.13 * clamp((night - 0.6) * 4));
      } else {
        drawChild(ctx, atX(0.42), atY(0.94), size * 0.32, [0, 1, 0, 0], time);
        // Morning: rooster. Noon: ball. Evening: supper
        const morning = clamp(Math.sin(angle) * 2 - 1);
        const noon = clamp(height * 2 - 1);
        const evening = clamp(-Math.sin(angle) * 2 - 1);
        if (morning > 0) drawEmoji(ctx, '🐓', atX(0.18), atY(0.87) - Math.abs(Math.sin(time * 4)) * size * 0.02, size * 0.16 * morning);
        if (noon > 0) drawEmoji(ctx, '⚽', atX(0.18), atY(0.92) - Math.abs(Math.sin(time * 3)) * size * 0.2, size * 0.1 * noon);
        if (evening > 0) drawEmoji(ctx, '🍲', atX(0.18), atY(0.9), size * 0.14 * evening);
      }
    });
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, clock: clockFace, centerX, centerY, earthRadius } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.4 })),
      { x: clockFace.x, y: clockFace.y, reach: clockFace.radius * 1.1, drag: true },
      { x: centerX, y: centerY, reach: earthRadius * 1.25, drag: true },
    ];
  },
  down(x, y) {
    const { space, centerX, centerY, icons, iconRadius, clock } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    if (Math.hypot(clock.x - x, clock.y - y) < clock.radius * 1.1) {
      this.clockTouch = Math.atan2(y - clock.y, x - clock.x);
      this.dial.dragTo(this.dial.angle);
      return;
    }
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.4);
    if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
      return;
    }
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  },
  move(x, y) {
    if (this.dial.dragAngle === null) return;
    const { centerX, centerY, clock } = this.layout();
    if (this.clockTouch !== null) {
      // One turn of the hour hand is half a turn of the earth
      const direction = Math.atan2(y - clock.y, x - clock.x);
      this.dial.dragTo(this.dial.dragAngle + shortestTurn(this.clockTouch, direction) / 2);
      this.clockTouch = direction;
      return;
    }
    this.dial.dragTo(Math.atan2(centerY - y, x - centerX));
  },
  up() {
    this.clockTouch = null;
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: years and birthdays

const BIRTHDAY_ANGLE = Math.PI / 2;
const MAX_AGE = 6;

// Once around the sun = one more candle
const yearScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(BIRTHDAY_ANGLE, TAU / 9),
  years: 0,
  lastAge: 0,
  enter() {
    this.startOver();
    this.dial.playing = true;
  },
  startOver() {
    this.years = 0;
    this.lastAge = 0;
    this.dial.angle = BIRTHDAY_ANGLE;
    this.dial.remaining = 0;
  },
  layout() {
    const { space, ground } = splitView();
    const iconRadius = clamp(Math.min(space.width, space.height) * 0.055, 19, 36);
    const centerX = space.x + space.width / 2;
    const centerY = space.y + space.height * 0.45;
    const orbitX = Math.min(space.width * 0.36, space.height * 0.42);
    const orbitY = Math.min(orbitX, space.height * 0.29);
    // Right of the play button on wide screens
    const iconsX = Math.max(centerX, space.x + (view.width > view.height ? 100 : 0) + iconRadius * 7.2);
    const icons = Array.from({ length: MAX_AGE }, (_, index) => ({
      age: index + 1, angle: BIRTHDAY_ANGLE, x: iconsX + (index - (MAX_AGE - 1) / 2) * iconRadius * 2.35, y: space.y + space.height - iconRadius * 1.6,
    }));
    return { space, ground, centerX, centerY, orbitX, orbitY, icons, iconRadius };
  },
  draw(ctx, time, deltaSeconds) {
    const angleBefore = this.dial.angle;
    this.dial.update(deltaSeconds);
    const { angle } = this.dial;
    // The dial only knows its place on the circle, so full rounds are counted here
    this.years = wrap(this.years + shortestTurn(angleBefore, angle) / TAU, MAX_AGE + 1);
    // Tiny tolerance, because flights stop exactly on the birthday
    const age = Math.floor(this.years + 0.005) % (MAX_AGE + 1);
    const yearPart = wrap(angle - BIRTHDAY_ANGLE + 0.03, TAU) / TAU;
    if (age > this.lastAge) {
      playPop(520, 780, 0.2);
      playPop(780, 1180, 0.45);
    }
    this.lastAge = age;

    const { space, ground, centerX, centerY, orbitX, orbitY, icons, iconRadius } = this.layout();
    drawSplitBackground(ctx);

    drawInside(ctx, space, () => {
      drawSpace(ctx, space, time);
      ctx.strokeStyle = '#ffffff40';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX, orbitY, 0, 0, TAU);
      ctx.stroke();
      // The part of this year that is already over
      ctx.strokeStyle = '#ffd84a';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, orbitX, orbitY, 0, -BIRTHDAY_ANGLE, -BIRTHDAY_ANGLE - yearPart * TAU, true);
      ctx.stroke();
      drawSun(ctx, centerX, centerY, orbitY * 0.34, time, true);
      const earthRadius = orbitY * 0.24;
      const cakeY = centerY - orbitY;
      fillCircle(ctx, centerX, cakeY, earthRadius * 1.15, '#ff9cc4');
      drawEmoji(ctx, '🎂', centerX, cakeY, earthRadius * 1.4);
      const earthX = centerX + Math.cos(angle) * orbitX;
      const earthY = centerY - Math.sin(angle) * orbitY;
      drawGlobe(ctx, PLANETS[EARTH_INDEX], earthX, earthY, earthRadius, time * 2, { angle: Math.atan2(centerY - earthY, centerX - earthX), depth: 0.35 });
      for (const icon of icons) {
        const reached = icon.age <= age;
        fillCircle(ctx, icon.x, icon.y, iconRadius * (icon.age === age ? 1.15 : 1), reached ? '#ffe36b' : '#5a5f96');
        ctx.font = `bold ${iconRadius * 1.25}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = reached ? '#22264a' : '#ffffff';
        ctx.fillText(String(icon.age), icon.x, icon.y + 1);
      }
    });

    drawInside(ctx, ground, () => {
      const size = Math.min(ground.width, ground.height);
      const atX = (fraction) => ground.x + ground.width * fraction;
      const atY = (fraction) => ground.y + ground.height * fraction;
      // The birthday is in spring; every year passes through all seasons
      const season = angle / (Math.PI / 2);
      const weights = seasonWeights(season);
      const sky = ctx.createLinearGradient(0, ground.y, 0, atY(0.75));
      sky.addColorStop(0, blendSeasons(weights, ['#9db9d3', '#7cc8f2', '#2f9ff2', '#8fb3d1']));
      sky.addColorStop(1, blendSeasons(weights, ['#e6eef6', '#dff5ff', '#bfe8ff', '#ffe0b0']));
      ctx.fillStyle = sky;
      ctx.fillRect(ground.x, ground.y, ground.width, ground.height);
      drawHill(ctx, ground, 0.7, 0.1, blendSeasons(weights, ['#dfeaf5', '#84cb5c', '#4ca336', '#b98f3f']));
      drawTree(ctx, atX(0.2), atY(0.84), size * 0.42, season, time);
      drawHill(ctx, ground, 0.84, 0.03, groundColor(weights));

      // Growing: the child gets a bit bigger all year long
      const floorY = atY(0.93);
      const heightAt = (years) => size * (0.2 + 0.075 * years);
      const post = { x: atX(0.5) + size * 0.17, width: size * 0.07 };
      ctx.fillStyle = '#f2d7a6';
      ctx.fillRect(post.x, floorY - heightAt(MAX_AGE + 1), post.width, heightAt(MAX_AGE + 1));
      for (let mark = 1; mark <= MAX_AGE; mark++) {
        const reached = mark <= age;
        ctx.fillStyle = reached ? '#e0453f' : '#b89868';
        ctx.fillRect(post.x, floorY - heightAt(mark) - size * 0.004, post.width * 0.4, size * 0.008);
        ctx.font = `bold ${size * 0.05}px ui-rounded, "Arial Rounded MT Bold", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(mark), post.x + post.width * 0.72, floorY - heightAt(mark));
      }
      if (age === 0) drawEmoji(ctx, '👶', atX(0.5), floorY - size * 0.09 + Math.sin(time * 3) * size * 0.006, size * (0.15 + 0.05 * yearPart));
      // The drawn child is 1.05 units tall from feet to hair
      else drawChild(ctx, atX(0.5), floorY, heightAt(age + yearPart) / 1.05, weights, time);

      // Cake with one candle per year, around the birthday
      const party = age === 0 ? 0 : clamp((0.2 - yearPart) * 12);
      if (party > 0) {
        const cakeX = atX(0.5) + size * 0.4;
        const cakeWidth = size * 0.3 * party;
        const cakeTop = floorY - cakeWidth * 0.55;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cakeX, floorY, cakeWidth * 0.62, cakeWidth * 0.09, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#c98148';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop, cakeWidth, cakeWidth * 0.55);
        ctx.fillStyle = '#fff3dc';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop + cakeWidth * 0.28, cakeWidth, cakeWidth * 0.06);
        ctx.fillStyle = '#ff9cc4';
        ctx.fillRect(cakeX - cakeWidth / 2, cakeTop, cakeWidth, cakeWidth * 0.12);
        for (let drip = 0; drip < 6; drip++) fillCircle(ctx, cakeX + ((drip + 0.5) / 6 - 0.5) * cakeWidth, cakeTop + cakeWidth * 0.12, cakeWidth / 12, '#ff9cc4');
        for (let candle = 0; candle < age; candle++) {
          const candleX = cakeX + (candle - (age - 1) / 2) * cakeWidth * 0.15;
          ctx.fillStyle = ['#4aa3e8', '#ffd84a', '#5fc650'][candle % 3];
          ctx.fillRect(candleX - cakeWidth * 0.025, cakeTop - cakeWidth * 0.24, cakeWidth * 0.05, cakeWidth * 0.24);
          ctx.fillStyle = '#ff9a2e';
          ctx.beginPath();
          ctx.ellipse(candleX, cakeTop - cakeWidth * 0.31, cakeWidth * 0.032, cakeWidth * (0.065 + 0.012 * Math.sin(time * 12 + candle * 2)), 0, 0, TAU);
          ctx.fill();
        }
        // Confetti
        ctx.save();
        ctx.globalAlpha = party;
        FLAKES.forEach((flake, index) => {
          ctx.fillStyle = ['#ff6f91', '#ffd84a', '#4aa3e8', '#5fc650', '#b57bff'][index % 5];
          ctx.save();
          ctx.translate(atX(flake.x), atY(wrap(flake.y + time * 0.17 * flake.speed, 1)));
          ctx.rotate(time * 3 + flake.phase);
          ctx.fillRect(-size * 0.01, -size * 0.005, size * 0.02, size * 0.01);
          ctx.restore();
        });
        ctx.restore();
      }
    });
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { icons, iconRadius, centerX, centerY, orbitX, orbitY } = this.layout();
    return [
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: centerX + Math.cos(this.dial.angle) * orbitX, y: centerY - Math.sin(this.dial.angle) * orbitY, reach: orbitY * 0.34, drag: true },
    ];
  },
  down(x, y) {
    const { space, centerX, centerY, orbitX, orbitY, icons, iconRadius } = this.layout();
    if (x > space.x + space.width || y > space.y + space.height) return;
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (icon) {
      // Younger again: begin as a baby and fly all the rounds
      if (icon.age < this.years - 0.005) this.startOver();
      this.dial.playing = false;
      this.dial.remaining = Math.max(0, icon.age - this.years) * TAU;
      playPop(400, 800);
      return;
    }
    this.dial.dragTo(Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX));
  },
  move(x, y) {
    if (this.dial.dragAngle === null) return;
    const { centerX, centerY, orbitX, orbitY } = this.layout();
    this.dial.dragTo(Math.atan2(-(y - centerY) / orbitY, (x - centerX) / orbitX));
  },
  up() {
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: circle of life

// One round: seed -> sprout -> tree -> fallen tree -> bugs and worms -> soil -> next seed.
// The dial runs clockwise from the top, like the ring of pictures on screen
const lifeScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(0, TAU / 36),
  scrub: null,
  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const portrait = height >= width;
    const ring = portrait
      ? { x: width / 2, y: height * 0.21, radius: size * 0.18 }
      : { x: width * 0.8, y: height * 0.28, radius: size * 0.145 };
    const iconRadius = Math.max(ring.radius * 0.29, 17);
    const icons = ['🌰', '🌱', '🌳', '🪵', '🐛', '🪱'].map((icon, index) => {
      const angle = (index / 6) * TAU;
      return { icon, angle, x: ring.x + Math.sin(angle) * ring.radius, y: ring.y - Math.cos(angle) * ring.radius };
    });
    return { width, height, size, ring, icons, iconRadius, groundY: height * 0.66, treeX: width * (portrait ? 0.34 : 0.36), treeSize: size * (portrait ? 0.62 : 0.52) };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    const { width, height, size, ring, icons, iconRadius, groundY, treeX, treeSize } = this.layout();
    const progress = this.dial.angle / TAU;
    const ramp = (from, to) => {
      const linear = clamp((progress - from) / (to - from));
      return linear * linear * (3 - 2 * linear);
    };
    const growth = ramp(0.03, 0.33);
    const falling = ramp(0.44, 0.49);
    const rotting = ramp(0.54, 0.82);
    const bugs = ramp(0.52, 0.6) * (1 - ramp(0.8, 0.88));
    // Dark, rich soil: made from the old tree, used up by the new one
    const richness = Math.max(ramp(0.6, 0.83), 1 - ramp(0.08, 0.36));

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#5bb8f5');
    sky.addColorStop(1, '#e2f6ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    drawSun(ctx, width * 0.12, height * 0.24, size * 0.06, time, true);
    ctx.fillStyle = '#a5dc84';
    ctx.beginPath();
    ctx.ellipse(width * 0.75, groundY + size * 0.05, width * 0.6, size * 0.2, 0, Math.PI, TAU);
    ctx.fill();

    // The tree. Small ones are drawn as a sprout with two leaves
    const sproutHeight = treeSize * 0.17 * ramp(0.05, 0.16);
    const treeScale = treeSize * growth;
    // Leaves turn orange, drop, and then the old bare tree tips over
    const season = 1.8 + 2.15 * ramp(0.36, 0.44);
    const standing = 1 - ramp(0.5, 0.58);
    if (growth > 0.2 && standing > 0) {
      ctx.save();
      ctx.globalAlpha = standing * clamp((growth - 0.2) * 8);
      ctx.translate(treeX, groundY + size * 0.01);
      ctx.rotate(falling * falling * 88 * DEGREE + Math.sin(time * 9) * 0.012 * ramp(0.42, 0.44) * (1 - falling));
      drawTree(ctx, 0, 0, treeScale, season, time);
      ctx.restore();
    }
    const sproutAlpha = clamp((0.32 - growth) * 8);
    if (sproutHeight > 0 && sproutAlpha > 0) {
      const sway = Math.sin(time * 2) * sproutHeight * 0.05;
      const topY = groundY - sproutHeight;
      ctx.save();
      ctx.globalAlpha = sproutAlpha;
      ctx.strokeStyle = '#4ca336';
      ctx.lineWidth = Math.max(2, sproutHeight * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(treeX, groundY + size * 0.01);
      ctx.quadraticCurveTo(treeX, groundY - sproutHeight * 0.5, treeX + sway, topY);
      ctx.stroke();
      ctx.fillStyle = '#6fce4f';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(treeX + sway + side * sproutHeight * 0.27, topY - sproutHeight * 0.08, sproutHeight * 0.3, sproutHeight * 0.14, side * -0.45, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Slice through the ground
    const soil = ctx.createLinearGradient(0, groundY, 0, height);
    soil.addColorStop(0, '#a8764a');
    soil.addColorStop(1, '#7a5233');
    ctx.fillStyle = soil;
    ctx.fillRect(0, groundY, width, height - groundY);
    const patchX = treeX + treeSize * 0.28;
    ctx.save();
    ctx.globalAlpha = richness * 0.9;
    ctx.fillStyle = '#4a2f1e';
    ctx.beginPath();
    ctx.ellipse(patchX, groundY, treeSize * 0.52, (height - groundY) * 0.55, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
    for (const star of STARS.slice(0, 26)) fillCircle(ctx, star.x * width, groundY + size * 0.05 + star.y * (height - groundY), size * 0.005 * star.size, '#c79b6d80');

    // Roots: the crown mirrored into the ground
    const rootAlpha = 1 - ramp(0.56, 0.72);
    const rootSize = treeSize * Math.max(growth, 0.2 * ramp(0.02, 0.1));
    if (rootSize > 0 && rootAlpha > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundY, width, height - groundY);
      ctx.clip();
      ctx.globalAlpha = rootAlpha;
      ctx.translate(treeX, groundY - rootSize * 0.03);
      ctx.scale(rootSize * 0.85, -Math.min(rootSize * 0.42, (height - groundY) * 0.75));
      ctx.strokeStyle = '#d8b184';
      ctx.lineCap = 'round';
      for (const branch of TREE.branches) {
        ctx.lineWidth = branch.width * 0.9;
        ctx.beginPath();
        ctx.moveTo(branch.x, branch.y);
        ctx.lineTo(branch.endX, branch.endY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Grass edge
    ctx.fillStyle = '#6cbd48';
    ctx.fillRect(0, groundY - size * 0.012, width, size * 0.03);
    ctx.strokeStyle = '#6cbd48';
    ctx.lineWidth = size * 0.007;
    ctx.lineCap = 'round';
    FLAKES.forEach((flake) => {
      ctx.beginPath();
      ctx.moveTo(flake.x * width, groundY);
      ctx.lineTo(flake.x * width + Math.sin(time * 1.5 + flake.phase) * size * 0.006, groundY - size * (0.018 + 0.014 * flake.y));
      ctx.stroke();
    });

    // The fallen trunk crumbles piece by piece
    const logAlpha = ramp(0.485, 0.53);
    const logLength = treeSize * 0.62;
    const logThickness = treeSize * 0.1;
    if (logAlpha > 0 && rotting < 1) {
      ctx.save();
      ctx.globalAlpha = logAlpha;
      const pieces = 12;
      for (let piece = 0; piece < pieces; piece++) {
        // Each piece starts to shrink at its own moment
        const left = 1 - clamp(rotting * 1.7 - FLAKES[piece].x * 0.7);
        if (left <= 0) continue;
        const pieceWidth = logLength / pieces;
        const pieceHeight = logThickness * (0.25 + 0.75 * left);
        ctx.fillStyle = blend([['#80573c', 1 - rotting], ['#4a2f1e', rotting]]);
        ctx.globalAlpha = logAlpha * clamp(left * 4);
        ctx.fillRect(treeX + piece * pieceWidth, groundY - pieceHeight, pieceWidth + 1, pieceHeight);
        // Moss
        ctx.fillStyle = '#6fae4a';
        ctx.globalAlpha *= clamp(ramp(0.5, 0.6) * 1.2) * (piece % 3 === 0 ? 1 : 0.4);
        ctx.fillRect(treeX + piece * pieceWidth, groundY - pieceHeight, pieceWidth + 1, logThickness * 0.14);
      }
      ctx.globalAlpha = logAlpha * (1 - ramp(0.6, 0.72));
      for (const [ringSize, color] of [[0.5, '#e0b783'], [0.34, '#c79560'], [0.18, '#e0b783']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(treeX, groundY - logThickness * 0.5, logThickness * ringSize * 0.55, logThickness * ringSize, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Goodness: golden dots leave the old wood, rest in the soil and climb into the new tree
    const sinking = ramp(0.56, 0.62) * (1 - ramp(0.84, 0.9));
    const climbing = ramp(0.06, 0.12) * (1 - ramp(0.3, 0.38));
    for (let dotIndex = 0; dotIndex < 16; dotIndex++) {
      const flake = FLAKES[dotIndex + 20];
      const restX = patchX + (flake.x - 0.5) * treeSize * 0.75;
      const restY = groundY + (height - groundY) * (0.12 + flake.y * 0.26);
      const resting = Math.max(ramp(0.7, 0.82), 1 - ramp(0.1, 0.32)) * 0.7;
      ctx.save();
      ctx.globalAlpha = resting;
      fillCircle(ctx, restX, restY + Math.sin(time * 1.5 + flake.phase) * size * 0.004, size * 0.007, '#ffd84a');
      const way = wrap(time * 0.3 * flake.speed + flake.phase, 1);
      if (sinking > 0) {
        ctx.globalAlpha = sinking * Math.sin(way * Math.PI);
        fillCircle(ctx, treeX + flake.x * logLength, groundY - logThickness * 0.5 + (restY - groundY) * way, size * 0.008, '#ffd84a');
      }
      if (climbing > 0) {
        // First along the ground to the root, then up the stem
        const toRoot = clamp(way * 2);
        const upStem = clamp(way * 2 - 1);
        ctx.globalAlpha = climbing * Math.sin(way * Math.PI);
        fillCircle(ctx, restX + (treeX - restX) * toRoot, restY + (groundY - restY) * toRoot - Math.max(sproutHeight, treeScale * 0.4) * upStem, size * 0.008, '#ffd84a');
      }
      ctx.restore();
    }

    // Worms live in the soil; many more come when there is something to eat
    [[0.02, 0.2, 1], [0.3, 0.36, -1], [0.5, 0.17, 1], [0.15, 0.5, -1]].forEach(([offset, depth, direction], wormIndex) => {
      const amount = wormIndex === 1 ? 1 : bugs;
      if (amount <= 0) return;
      const wormX = treeX + treeSize * offset + Math.sin(time * 0.35 + wormIndex * 2) * size * 0.06;
      const wormY = groundY + (height - groundY) * depth;
      const wormLength = size * 0.11 * amount;
      const bodyPoint = (part) => [wormX + direction * (part - 0.5) * wormLength * (1 + 0.12 * Math.sin(time * 3)), wormY + Math.sin(part * 7 - time * 4) * size * 0.011];
      ctx.strokeStyle = '#f29a9a';
      ctx.lineWidth = size * 0.023 * amount;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let step = 0; step <= 14; step++) ctx.lineTo(...bodyPoint(step / 14));
      ctx.stroke();
      const [headX, headY] = bodyPoint(1);
      for (const side of [-1, 1]) {
        fillCircle(ctx, headX + side * size * 0.006 * amount, headY - size * 0.004, size * 0.0055 * amount, '#ffffff');
        fillCircle(ctx, headX + side * size * 0.006 * amount, headY - size * 0.004, size * 0.003 * amount, '#22264a');
      }
    });

    // Bugs on the wood, mushrooms beside it
    if (bugs > 0) {
      const trunkTop = groundY - logThickness * (1 - rotting * 0.8);
      [[0.08, 0.06], [0.75, 0.085], [1.06, 0.055]].forEach(([along, mushroomSize]) => drawEmoji(ctx, '🍄', treeX + logLength * along, groundY - size * mushroomSize * 0.42 * bugs, size * mushroomSize * bugs));
      ['🐞', '🐜', '🐛', '🐌'].forEach((bug, index) => {
        const along = 0.5 + 0.44 * Math.sin(time * (0.25 + index * 0.07) + index * 1.7);
        drawEmoji(ctx, bug, treeX + logLength * along, trunkTop - size * 0.02 - Math.abs(Math.sin(time * 6 + index)) * size * 0.004, size * 0.052 * bugs);
      });
    }

    // The big tree is a home
    const visitors = ramp(0.28, 0.33) * (1 - ramp(0.4, 0.43));
    if (visitors > 0) {
      drawEmoji(ctx, '🐿️', treeX + treeSize * 0.22, groundY - size * 0.035, size * 0.08 * visitors);
      drawEmoji(ctx, '🐦', treeX - treeSize * 0.16, groundY - treeSize * 0.86 + Math.sin(time * 3) * size * 0.005, size * 0.06 * visitors);
      drawEmoji(ctx, '🦋', treeX + treeSize * (0.3 + 0.2 * Math.sin(time * 0.8)), groundY - treeSize * (0.45 + 0.1 * Math.sin(time * 1.7)), size * 0.05 * visitors);
    }

    // A bird brings the next seed. It lands exactly where the round starts again
    const flight = clamp((progress - 0.87) / 0.12);
    const seedDrop = clamp((progress - 0.93) / 0.05);
    if (flight > 0 && flight < 1) {
      const birdX = width * (1.1 - flight * 1.2) + (treeX - width * 0.5) * Math.sin(flight * Math.PI);
      const birdY = groundY - size * 0.42 + Math.sin(time * 5) * size * 0.012;
      drawEmoji(ctx, '🐦', birdX, birdY, size * 0.1);
      if (seedDrop === 0) drawEmoji(ctx, '🌰', birdX - size * 0.045, birdY + size * 0.045, size * 0.045);
    }
    const seedY = groundY + size * 0.05;
    const seedAlpha = Math.max(seedDrop > 0 ? 1 : 0, 1 - ramp(0.08, 0.16));
    if (seedAlpha > 0 && (seedDrop > 0 || progress < 0.2)) {
      ctx.save();
      ctx.globalAlpha = seedAlpha;
      const dropped = progress < 0.5 ? 1 : seedDrop ** 2;
      const seedStartY = groundY - size * 0.37;
      drawEmoji(ctx, '🌰', treeX, seedStartY + (seedY - seedStartY) * dropped, size * 0.055);
      ctx.restore();
    }

    drawPictureRing(ctx, ring, icons, iconRadius, this.dial.angle, time);
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { ring, icons, iconRadius } = this.layout();
    return [...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })), { x: ring.x, y: ring.y, reach: ring.radius + iconRadius * 1.35, drag: true }];
  },
  down(x, y) {
    const { ring, icons, iconRadius } = this.layout();
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
    } else if (Math.hypot(ring.x - x, ring.y - y) < ring.radius + iconRadius * 1.35) {
      this.scrub = { onRing: true };
      this.dial.dragTo(Math.atan2(x - ring.x, ring.y - y));
    } else {
      this.scrub = { onRing: false, startX: x, angle: this.dial.angle };
    }
  },
  move(x, y) {
    if (!this.scrub) return;
    const { ring } = this.layout();
    if (this.scrub.onRing) this.dial.dragTo(Math.atan2(x - ring.x, ring.y - y));
    // Swiping sideways anywhere else moves time forwards and backwards
    else if (this.dial.dragAngle !== null || Math.abs(x - this.scrub.startX) > 10) this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  },
  up() {
    this.scrub = null;
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: life of animals

// Six stages per animal. actor: emoji or a '@' drawing. size and positions are parts of the screen size.
// friends: [picture, x, height above ground, size]. food flies to the actor. The last stage is always the end,
// where the young of the stage before are already waiting to start the next round
const ANIMALS = [
  {
    icon: '🐔', place: 'meadow', after: ['🌼', '🌷', '🌱', '🌼'],
    stages: [
      { actor: '@nest', size: 0.3 },
      { actor: '🐣', size: 0.2 },
      { actor: '🐥', size: 0.24, food: '🪱' },
      { actor: '🐔', size: 0.36, food: '🌾' },
      { actor: '🐔', size: 0.36, friends: [['🐓', 0.3, 0, 0.38], ['@nest', -0.3, 0, 0.22]], heart: true },
      { actor: '🐔', size: 0.36, friends: [['@nest', -0.3, 0, 0.22]] },
    ],
  },
  {
    icon: '🦋', place: 'meadow', after: ['🌼', '🌷', '🌸', '🌱'],
    stages: [
      { actor: '@leafEggs', size: 0.28 },
      { actor: '🐛', size: 0.22, food: '🍃' },
      { actor: '@cocoon', size: 0.34 },
      { actor: '🦋', size: 0.32, fly: 0.12, friends: [['🌷', -0.26, 0, 0.18], ['🌼', 0.27, 0, 0.15]] },
      { actor: '🦋', size: 0.3, fly: 0.12, friends: [['🦋', 0.28, 0.18, 0.26], ['@leafEggs', -0.3, 0, 0.2]], heart: true },
      { actor: '🦋', size: 0.3, friends: [['@leafEggs', -0.3, 0, 0.2]] },
    ],
  },
  {
    icon: '🐸', place: 'pond', after: ['🌼', '🌿', '🌱', '🌷'],
    stages: [
      { actor: '@spawn', size: 0.28 },
      { actor: '@tadpole', size: 0.22, food: '🌿' },
      { actor: '@tadpoleLegs', size: 0.28 },
      { actor: '🐸', size: 0.32, food: '🪰' },
      { actor: '🐸', size: 0.32, friends: [['🐸', 0.3, 0, 0.27], ['@spawn', -0.3, 0, 0.2]], heart: true },
      { actor: '🐸', size: 0.32, friends: [['@spawn', -0.3, 0, 0.2]] },
    ],
  },
  {
    icon: '🐢', place: 'beach', after: ['🌱', '🐚', '🦀', '🌿'],
    stages: [
      { actor: '@sandEggs', size: 0.28 },
      { actor: '🐢', size: 0.13, friends: [['🐢', 0.2, 0, 0.11], ['🐢', -0.2, 0.01, 0.11]] },
      { actor: '🐢', size: 0.24, food: '🌿' },
      { actor: '🐢', size: 0.4 },
      { actor: '🐢', size: 0.4, friends: [['🐢', 0.34, 0, 0.32], ['@sandEggs', -0.33, 0, 0.2]], heart: true },
      { actor: '🐢', size: 0.4, friends: [['@sandEggs', -0.33, 0, 0.2]] },
    ],
  },
  {
    // No egg: whales are born and drink milk, like us
    icon: '🐳', place: 'sea', after: ['🦀', '🐙', '🐠', '🦐'],
    stages: [
      { actor: '🐋', size: 0.15, friends: [['🐋', 0.12, 0.2, 0.42]] },
      { actor: '🐋', size: 0.22, friends: [['🐋', 0.12, 0.24, 0.42]] },
      { actor: '🐋', size: 0.34, food: '🦐' },
      { actor: '🐳', size: 0.52 },
      { actor: '🐳', size: 0.5, friends: [['🐋', -0.28, -0.06, 0.15], ['🐋', 0.24, 0.3, 0.36]], heart: true },
      { actor: '🐳', size: 0.5, friends: [['🐋', -0.28, 0.24, 0.17]] },
    ],
  },
];

// Pictures that do not exist as emoji. Everything else is drawn as emoji
function drawPicture(ctx, picture, x, y, size, time) {
  if (!picture.startsWith('@')) {
    drawEmoji(ctx, picture, x, y, size);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = 'round';
  if (picture === '@nest') {
    for (const [eggX, turn] of [[-0.2, -0.2], [0.2, 0.2], [0, 0]]) {
      ctx.fillStyle = eggX === 0 ? '#fff6e6' : '#f3e2c6';
      ctx.beginPath();
      ctx.ellipse(eggX, 0.03, 0.15, 0.2, turn, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#a4733f';
    ctx.beginPath();
    ctx.ellipse(0, 0.18, 0.48, 0.3, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#c99655';
    ctx.lineWidth = 0.035;
    for (let straw = 0; straw < 9; straw++) {
      const strawX = -0.42 + straw * 0.105;
      ctx.beginPath();
      ctx.moveTo(strawX - 0.06, 0.16 + (straw % 2) * 0.06);
      ctx.lineTo(strawX + 0.09, 0.25 - (straw % 3) * 0.04);
      ctx.stroke();
    }
  } else if (picture === '@sandEggs') {
    for (const [eggX, eggY] of [[-0.2, 0.08], [0.2, 0.08], [-0.02, -0.06], [0.05, 0.14]]) {
      fillCircle(ctx, eggX, eggY, 0.15, '#e6dcc8');
      fillCircle(ctx, eggX - 0.015, eggY - 0.015, 0.13, '#fffaf0');
    }
    ctx.fillStyle = '#e2b96c';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 0.52, 0.32, 0, Math.PI, TAU);
    ctx.fill();
  } else if (picture === '@leafEggs') {
    ctx.fillStyle = '#58b544';
    ctx.beginPath();
    ctx.moveTo(-0.5, 0.25);
    ctx.quadraticCurveTo(-0.15, -0.35, 0.5, -0.2);
    ctx.quadraticCurveTo(0.25, 0.4, -0.5, 0.25);
    ctx.fill();
    ctx.strokeStyle = '#3f8f3a';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.5, 0.25);
    ctx.quadraticCurveTo(0, 0.08, 0.42, -0.16);
    ctx.stroke();
    for (const [eggX, eggY] of [[-0.12, 0], [0.02, -0.08], [0.06, 0.06], [0.18, -0.04]]) fillCircle(ctx, eggX, eggY, 0.055, '#fffbe0');
  } else if (picture === '@cocoon') {
    ctx.strokeStyle = '#7a5038';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(-0.5, -0.4);
    ctx.quadraticCurveTo(0, -0.5, 0.5, -0.38);
    ctx.stroke();
    // Wiggles: something is changing inside
    ctx.translate(0, -0.43);
    ctx.rotate(Math.sin(time * 5) * 0.06 * clamp(Math.sin(time * 0.9) * 3));
    ctx.fillStyle = '#9ccf5c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(0.26, 0.12, 0.24, 0.55, 0, 0.8);
    ctx.bezierCurveTo(-0.24, 0.55, -0.26, 0.12, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#79ad3f';
    ctx.lineWidth = 0.025;
    for (const [stripeY, reach] of [[0.22, 0.16], [0.36, 0.17], [0.5, 0.13]]) {
      ctx.beginPath();
      ctx.moveTo(-reach, stripeY);
      ctx.quadraticCurveTo(0, stripeY + 0.07, reach, stripeY);
      ctx.stroke();
    }
  } else if (picture === '@spawn') {
    for (const [eggX, eggY] of [[-0.26, 0.1], [0, 0.16], [0.26, 0.1], [-0.14, -0.1], [0.14, -0.1], [0, -0.26]]) {
      fillCircle(ctx, eggX, eggY, 0.17, '#e4f7ffc0');
      fillCircle(ctx, eggX + Math.sin(time * 2 + eggX * 9) * 0.02, eggY, 0.06, '#2b3a2b');
    }
  } else {
    // Tadpole, swimming to the left; the older one already has legs
    const wag = Math.sin(time * 8) * 0.1;
    ctx.strokeStyle = '#4d6b3c';
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(0.25, wag, picture === '@tadpole' ? 0.48 : 0.36, -wag);
    ctx.stroke();
    if (picture === '@tadpoleLegs') {
      ctx.strokeStyle = '#6fa04f';
      ctx.lineWidth = 0.06;
      for (const [legX, side] of [[0.05, 1], [0.05, -1], [-0.22, 1]]) {
        ctx.beginPath();
        ctx.moveTo(legX, side * 0.12);
        ctx.lineTo(legX + 0.1, side * 0.28);
        ctx.lineTo(legX + 0.01, side * (0.34 + wag * 0.2));
        ctx.stroke();
      }
    }
    ctx.fillStyle = picture === '@tadpole' ? '#4d6b3c' : '#6fa04f';
    ctx.beginPath();
    ctx.ellipse(-0.14, 0, 0.27, 0.2, 0, 0, TAU);
    ctx.fill();
    fillCircle(ctx, -0.25, -0.06, 0.06, '#ffffff');
    fillCircle(ctx, -0.265, -0.06, 0.035, '#22264a');
  }
  ctx.restore();
}

// Pictures in a circle, clockwise from the top, with a hand pointing at the current one
function drawPictureRing(ctx, ring, icons, iconRadius, angle, time) {
  fillCircle(ctx, ring.x, ring.y, ring.radius + iconRadius * 1.35, '#ffffff70');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = iconRadius * 0.3;
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, ring.radius, 0, TAU);
  ctx.stroke();
  const current = Math.round((angle / TAU) * icons.length) % icons.length;
  icons.forEach((icon, index) => {
    fillCircle(ctx, icon.x, icon.y, iconRadius * (index === current ? 1.15 : 0.95), index === current ? '#ffe36b' : '#ffffff');
    drawPicture(ctx, icon.icon, icon.x, icon.y, iconRadius * 1.2, time);
  });
  ctx.save();
  ctx.translate(ring.x, ring.y);
  ctx.rotate(angle);
  ctx.fillStyle = '#e8743f';
  ctx.beginPath();
  ctx.moveTo(0, -ring.radius * 0.6);
  ctx.lineTo(ring.radius * 0.13, 0);
  ctx.lineTo(-ring.radius * 0.13, 0);
  ctx.fill();
  ctx.restore();
  fillCircle(ctx, ring.x, ring.y, ring.radius * 0.15, '#e8743f');
}

const animalsScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  dial: createDial(0, TAU / 30),
  selected: 0,
  scrub: null,
  layout() {
    const { width, height } = view;
    const size = Math.min(width, height);
    const portrait = height >= width;
    const animal = ANIMALS[this.selected];
    const ring = portrait
      ? { x: width / 2, y: height * 0.21, radius: size * 0.18 }
      : { x: width * 0.8, y: height * 0.32, radius: size * 0.17 };
    const iconRadius = Math.max(ring.radius * 0.29, 17);
    const icons = animal.stages.map((stage, index) => {
      const angle = (index / animal.stages.length) * TAU;
      // The end is shown by what grows out of it
      const icon = index === animal.stages.length - 1 ? animal.after[0] : stage.heart ? '❤️' : stage.actor;
      return { icon, angle, x: ring.x + Math.sin(angle) * ring.radius, y: ring.y - Math.cos(angle) * ring.radius };
    });
    const choiceRadius = clamp(size * 0.055, 21, 40);
    const choicesX = Math.max(width / 2, 100 + choiceRadius * 5.8);
    const choices = ANIMALS.map(({ icon }, index) => ({ icon, index, x: choicesX + (index - (ANIMALS.length - 1) / 2) * choiceRadius * 2.4, y: height - choiceRadius * 1.6 }));
    return { width, height, size, animal, ring, icons, iconRadius, choices, choiceRadius, groundY: height * (animal.place === 'sea' ? 0.8 : 0.72), centerX: width * (portrait ? 0.5 : 0.38) };
  },
  draw(ctx, time, deltaSeconds) {
    this.dial.update(deltaSeconds);
    const { width, height, size, animal, ring, icons, iconRadius, choices, choiceRadius, groundY, centerX } = this.layout();
    const stageCount = animal.stages.length;
    const position = (this.dial.angle / TAU) * stageCount;
    const underwater = animal.place === 'sea';

    // Where it lives
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, underwater ? '#4fb6ea' : '#6fc3f7');
    sky.addColorStop(1, underwater ? '#14508f' : '#e4f6ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (underwater) {
      for (let bubble = 0; bubble < 16; bubble++) {
        const flake = FLAKES[bubble];
        fillCircle(ctx, flake.x * width + Math.sin(time + flake.phase) * size * 0.01, groundY * (1 - wrap(flake.y + time * 0.06 * flake.speed, 1)), size * 0.007 * flake.size, '#ffffff50');
      }
      ctx.fillStyle = '#d9c08a';
      ctx.fillRect(0, groundY, width, height - groundY);
      for (const [plantX, plantHeight] of [[0.08, 0.2], [0.14, 0.14], [0.88, 0.17], [0.95, 0.23]]) {
        ctx.strokeStyle = '#2f9a68';
        ctx.lineWidth = size * 0.016;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(width * plantX, groundY + size * 0.02);
        ctx.quadraticCurveTo(width * plantX + Math.sin(time + plantX * 9) * size * 0.05, groundY - size * plantHeight * 0.5, width * plantX + Math.sin(time * 1.1 + plantX * 9) * size * 0.03, groundY - size * plantHeight);
        ctx.stroke();
      }
    } else {
      drawSun(ctx, width * 0.12, height * 0.24, size * 0.055, time, true);
      if (animal.place === 'beach') {
        ctx.fillStyle = '#3f9fe4';
        ctx.fillRect(0, groundY - size * 0.17, width, size * 0.2);
        ctx.strokeStyle = '#ffffff90';
        ctx.lineWidth = size * 0.006;
        for (let row = 0; row < 3; row++) {
          const waveX = wrap(time * 0.02 + row * 0.37, 1) * width;
          ctx.beginPath();
          ctx.arc(waveX, groundY - size * (0.13 - row * 0.035), size * 0.03, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#a5dc84';
        ctx.beginPath();
        ctx.ellipse(width * 0.7, groundY + size * 0.04, width * 0.65, size * 0.2, 0, Math.PI, TAU);
        ctx.fill();
      }
      ctx.fillStyle = animal.place === 'beach' ? '#f0d596' : '#74c44f';
      ctx.fillRect(0, groundY - size * 0.05, width, height);
      if (animal.place === 'pond') {
        ctx.fillStyle = '#4aaee6';
        ctx.beginPath();
        ctx.ellipse(centerX, groundY + size * 0.01, size * 0.47, size * 0.1, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffffff70';
        ctx.lineWidth = size * 0.005;
        for (const offset of [0, 0.5]) {
          const spread = wrap(time * 0.25 + offset, 1);
          ctx.save();
          ctx.globalAlpha = 1 - spread;
          ctx.beginPath();
          ctx.ellipse(centerX, groundY + size * 0.01, size * 0.4 * spread, size * 0.085 * spread, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    animal.stages.forEach((stage, index) => {
      // -0.5 .. 0.5 while this stage is shown; neighbours fade over
      const offset = wrap(position - index + stageCount / 2, stageCount) - stageCount / 2;
      const alpha = clamp((0.6 - Math.abs(offset)) / 0.2);
      if (alpha <= 0) return;
      const ending = index === stageCount - 1;
      const gone = ending ? clamp((offset + 0.3) / 0.45) : 0;
      ctx.save();
      ctx.globalAlpha = alpha;

      // Grows a bit within each stage
      const actorSize = size * stage.size * (ending || stage.heart ? 1 : 1 + offset * 0.2);
      const still = stage.actor.startsWith('@') && !stage.actor.startsWith('@tadpole');
      const swimHeight = underwater ? size * 0.24 : 0;
      const flyHeight = size * (stage.fly ?? 0) * (1 + 0.3 * Math.sin(time * 1.7));
      const actorX = centerX + (still || ending ? 0 : Math.sin(time * 0.9) * size * 0.03);
      // The whale sinks to the bottom of the sea
      const lift = swimHeight * (ending ? 1 - clamp((offset + 0.55) / 0.35) : 1);
      const actorY = groundY - actorSize * 0.45 - lift - flyHeight - (still || ending || underwater ? 0 : Math.abs(Math.sin(time * 3)) * size * 0.012) + (underwater && !ending ? Math.sin(time * 1.2) * size * 0.012 : 0);

      for (const [picture, friendX, friendHeight, friendSize] of stage.friends ?? []) {
        // Babies grow while the old one goes
        const grown = size * friendSize * (ending ? 1 + 0.15 * (offset + 0.5) : 1);
        drawPicture(ctx, picture, centerX + size * friendX, groundY - grown * 0.45 - size * friendHeight + (picture.startsWith('@') ? 0 : Math.sin(time * 2 + friendX * 9) * size * 0.008), grown, time + friendX);
      }

      ctx.save();
      ctx.globalAlpha = alpha * (1 - gone);
      ctx.translate(actorX, actorY);
      // Lies down to rest at the end
      if (ending) ctx.rotate(-0.3 * clamp((offset + 0.55) / 0.3));
      if (gone < 1) drawPicture(ctx, stage.actor, 0, 0, actorSize, time);
      ctx.restore();

      if (stage.food) {
        for (let bite = 0; bite < 3; bite++) {
          const way = wrap(time * 0.35 + bite / 3, 1);
          const startX = centerX - size * (0.36 - bite * 0.05);
          const startY = actorY - size * (0.1 - bite * 0.09);
          ctx.globalAlpha = alpha * clamp(way * 5) * clamp((1 - way) * 5);
          drawEmoji(ctx, stage.food, startX + (actorX - actorSize * 0.35 - startX) * way, startY + (actorY - startY) * way + Math.sin(way * 9) * size * 0.01, size * 0.07 * (1 - way * 0.4));
        }
        ctx.globalAlpha = alpha;
      }
      if (stage.heart) {
        for (let heart = 0; heart < 3; heart++) {
          const rise = wrap(time * 0.3 + heart / 3, 1);
          ctx.globalAlpha = alpha * Math.sin(rise * Math.PI);
          drawEmoji(ctx, '❤️', centerX + size * 0.15 + Math.sin(rise * 6 + heart) * size * 0.03, actorY - actorSize * 0.4 - rise * size * 0.14, size * 0.06);
        }
        ctx.globalAlpha = alpha;
      }
      if (ending) {
        // Turns into food for others: golden dots sink into the ground, and new life comes out of it
        for (let dotIndex = 0; dotIndex < 18; dotIndex++) {
          const flake = FLAKES[dotIndex];
          const way = wrap(flake.y + time * 0.3 * flake.speed, 1);
          ctx.globalAlpha = alpha * Math.sin(way * Math.PI) * clamp(gone * 3) * clamp((1.25 - gone) * 4);
          fillCircle(ctx, centerX + (flake.x - 0.5) * actorSize, groundY - actorSize * 0.5 * (1 - way) + size * 0.05 * way, size * 0.008, '#ffd84a');
        }
        ctx.globalAlpha = alpha;
        animal.after.forEach((picture, growIndex) => {
          const grown = clamp(gone * 2 - 0.4 - growIndex * 0.15);
          const pictureSize = size * 0.12 * grown;
          if (grown > 0) drawEmoji(ctx, picture, centerX + size * (growIndex - 1.1) * 0.13 + (underwater ? Math.sin(time + growIndex * 2) * size * 0.02 : 0), groundY - pictureSize * 0.4, pictureSize);
        });
      }
      ctx.restore();
    });

    drawPictureRing(ctx, ring, icons, iconRadius, this.dial.angle, time);
    for (const choice of choices) {
      const active = choice.index === this.selected;
      fillCircle(ctx, choice.x, choice.y, choiceRadius * (active ? 1.12 : 0.98), active ? '#ffe36b' : '#ffffffc0');
      drawEmoji(ctx, choice.icon, choice.x, choice.y, choiceRadius * 1.25);
    }
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { ring, icons, iconRadius, choices, choiceRadius } = this.layout();
    return [
      ...choices.map(({ x, y }) => ({ x, y, reach: choiceRadius * 1.2 })),
      ...icons.map(({ x, y }) => ({ x, y, reach: iconRadius * 1.25 })),
      { x: ring.x, y: ring.y, reach: ring.radius + iconRadius * 1.35, drag: true },
    ];
  },
  down(x, y) {
    const { ring, icons, iconRadius, choices, choiceRadius } = this.layout();
    const choice = choices.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < choiceRadius * 1.2);
    const icon = icons.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < iconRadius * 1.25);
    if (choice) {
      this.selected = choice.index;
      this.dial.angle = 0;
      this.dial.remaining = 0;
      this.dial.playing = true;
      playPop(500, 1000);
    } else if (icon) {
      this.dial.sendTo(icon.angle);
      playPop(400, 800);
    } else if (Math.hypot(ring.x - x, ring.y - y) < ring.radius + iconRadius * 1.35) {
      this.scrub = { onRing: true };
      this.dial.dragTo(Math.atan2(x - ring.x, ring.y - y));
    } else {
      this.scrub = { onRing: false, startX: x, angle: this.dial.angle };
    }
  },
  move(x, y) {
    if (!this.scrub) return;
    const { ring } = this.layout();
    if (this.scrub.onRing) this.dial.dragTo(Math.atan2(x - ring.x, ring.y - y));
    else if (this.dial.dragAngle !== null || Math.abs(x - this.scrub.startX) > 10) this.dial.dragTo(this.scrub.angle + ((x - this.scrub.startX) / view.width) * Math.PI);
  },
  up() {
    this.scrub = null;
    this.dial.dragAngle = null;
  },
};

// ---------------------------------------------------------------- scene: flying the rocket, seen from behind

// All stops on one line, ordered by their distance to the sun. position 1 apart = one planet further
const FLIGHT_STOPS = PLANETS.map((body, index) => ({ name: `planet${index}`, body, position: index, label: planetNames[index], relativeSize: body.size / 4.6 }));
FLIGHT_STOPS.splice(EARTH_INDEX + 1, 0, { name: 'moon', body: MOON, position: EARTH_INDEX + 0.5, label: MOON_NAMES[language], relativeSize: 0.3 });
// How far in front of a stop the rocket waits
const FLIGHT_WAIT = 0.3;

const flightScene = {
  parent: `planet${EARTH_INDEX}`,
  parentIcon: '🌍',
  position: EARTH_INDEX,
  // 1 = away from the sun, -1 = towards it
  direction: 1,
  destination: null,
  trip: null,
  turn: null,
  speed: 0,
  starTravel: 0,
  // Where the finger has moved the camera, around the planet or, while flying, around the rocket
  orbit: { yaw: 0, pitch: 0 },
  touch: null,
  // How far each stop has moved out of the way: 0 = straight ahead, 1 = passes beside the window
  aside: FLIGHT_STOPS.map(() => 1),
  // 1 = moved out of the shadow of the destination, so it can be seen in the background
  beyond: FLIGHT_STOPS.map(() => 0),
  // 0 = right in front of the camera, 1 = circling the planet
  circling: 0,
  circleAngle: Math.PI / 2,
  queued: null,
  enter() {
    Object.assign(this, { position: EARTH_INDEX + 0.02, direction: 1, destination: null, trip: null, turn: null, speed: 0, touch: null, circling: 0, circleAngle: Math.PI / 2, queued: null });
    this.beyond.fill(0);
    this.orbit = { yaw: 0, pitch: 0 };
    this.aside.fill(1);
    this.flyTo(FLIGHT_STOPS.findIndex((stop) => stop.name === 'moon'));
  },
  flyTo(stopIndex) {
    if (this.turn) {
      // Finishes the turn first
      this.queued = stopIndex;
      return;
    }
    if (stopIndex === this.destination) return;
    const stop = FLIGHT_STOPS[stopIndex];
    const newDirection = stop.position > this.position ? 1 : -1;
    // Too close to stop in front of it, or behind us: turn around first
    const ahead = (stop.position - this.position) * this.direction;
    this.destination = stopIndex;
    this.trip = null;
    playRocketRoar();
    if (ahead > FLIGHT_WAIT) this.startTrip();
    else this.turn = { progress: 0, swapped: false, swing: false, newDirection: ahead > 0 ? -this.direction : newDirection };
  },
  startTrip() {
    const to = FLIGHT_STOPS[this.destination].position - this.direction * FLIGHT_WAIT;
    this.trip = { from: this.position, to, elapsed: 0, duration: Math.min(3 + Math.abs(to - this.position), 8.5) };
  },
  layout() {
    const { width, height } = view;
    const portrait = height >= width;
    const buttonRadius = clamp(Math.min(width, height) * 0.062, 23, 40);
    const rows = portrait ? 2 : 1;
    const dashHeight = buttonRadius * (3.3 * rows + 0.8);
    const windowHeight = height - dashHeight;
    const spacing = Math.min(buttonRadius * 2.7, (width - 24) / (portrait ? 5 : FLIGHT_STOPS.length));
    const buttons = FLIGHT_STOPS.map((stop, index) => {
      const row = portrait && index >= 5 ? 1 : 0;
      const [inRow, rowLength] = portrait ? (row === 0 ? [index, 5] : [index - 5, FLIGHT_STOPS.length - 5]) : [index, FLIGHT_STOPS.length];
      return { x: width / 2 + (inRow - (rowLength - 1) / 2) * spacing, y: windowHeight + buttonRadius * (1.65 + row * 3.3) };
    });
    const size = Math.min(width, windowHeight);
    const centerX = width / 2;
    const centerY = windowHeight * 0.42;
    const baseRadiusOf = (stop) => size * (0.15 + 0.15 * stop.relativeSize) * (stop.body.ring ? 0.8 : 1);
    const goal = this.destination === null ? null : FLIGHT_STOPS[this.destination];
    // Real space around the destination: x right, y up, z away from us, in screen pixels at the destination.
    // The camera is cameraDistance in front of it
    const cameraDistance = size * 1.2;
    const blendPose = this.circling * this.circling * (3 - 2 * this.circling);
    const swingYaw = this.turn?.swing ? clamp(this.turn.progress) ** 2 * (3 - 2 * clamp(this.turn.progress)) * Math.PI : 0;
    // Turned around the planet after arriving, around the rocket while flying
    const pivotZ = -cameraDistance * 0.85 * (1 - blendPose);
    const rotate = ([x, y, z], yaw) => {
      const turnedX = x * Math.cos(yaw) - z * Math.sin(yaw);
      const turnedZ = x * Math.sin(yaw) + z * Math.cos(yaw);
      const { pitch } = this.orbit;
      return [turnedX, y * Math.cos(pitch) + turnedZ * Math.sin(pitch), turnedZ * Math.cos(pitch) - y * Math.sin(pitch)];
    };
    const project = ([x, y, z]) => {
      const scale = cameraDistance / Math.max(cameraDistance + z, cameraDistance * 0.02);
      return { x: centerX + x * scale, y: centerY - y * scale, z, scale };
    };
    const place = (x, y, z) => {
      const point = rotate([x, y, z - pivotZ], this.orbit.yaw + swingYaw);
      point[2] += pivotZ;
      return { ...project(point), point };
    };
    const depthOf = (distance) => ((distance - FLIGHT_WAIT) / FLIGHT_WAIT) * cameraDistance;

    const visible = FLIGHT_STOPS.map((stop, index) => {
      const z = depthOf((stop.position - this.position) * this.direction);
      const worldRadius = baseRadiusOf(stop);
      let away = this.aside[index] * worldRadius * 2.4;
      let above = this.aside[index] * worldRadius * 0.4;
      if (goal && this.beyond[index] > 0) {
        // Seen from the far end of the line, so it peeks out beside the destination from both sides
        const farScale = cameraDistance / (cameraDistance + Math.abs(z));
        const goalRadius = baseRadiusOf(goal) * (goal.body.ring ? 1.9 : 1.3);
        const rank = Math.abs(index - this.destination);
        away += this.beyond[index] * Math.max(0, goalRadius / farScale + worldRadius - away);
        above += (this.beyond[index] * baseRadiusOf(goal) * Math.min(0.35 * (rank - 1) + 0.15, 1.1)) / farScale;
      }
      // Mirrored with the flight direction, so the camera can swing around and still see the same space
      const side = (index % 2 === 0 ? -1 : 1) * -this.direction;
      const spot = place(side * away, above, z);
      return { stop, index, ...spot, radius: worldRadius * spot.scale };
    }).filter((spot) => spot.z > -cameraDistance * 0.85).sort((first, second) => second.z - first.z);

    // Measured from the far side of the planet when flying outwards, because that is where the camera swings to
    const sunDistance = this.position + 1.3 + (this.direction > 0 ? 2 * FLIGHT_WAIT : 0);
    const sunScale = FLIGHT_WAIT / sunDistance;
    const sunSpot = place((Math.min(width * 0.3, size * 0.5) / sunScale) * this.direction, (windowHeight * 0.24) / sunScale, this.direction > 0 ? -depthOf(sunDistance) : depthOf(sunDistance));
    const sun = { ...sunSpot, radius: (size * clamp(0.3 / sunDistance, 0.018, 0.16) * sunSpot.scale) / sunScale, inView: sunSpot.z > -cameraDistance * 0.85 };
    return { width, height, portrait, buttonRadius, dashHeight, windowHeight, buttons, size, centerX, centerY, visible, sun, rotate, project, blendPose, cameraDistance };
  },
  arrived() {
    return this.destination !== null && !this.trip && !this.turn;
  },
  locate(sceneName) {
    const { visible, centerX, centerY, size } = this.layout();
    return visible.find((spot) => spot.stop.name === sceneName) ?? { x: centerX, y: centerY, radius: size * 0.2 };
  },
  draw(ctx, time, deltaSeconds) {
    if (!leavingName) {
      const positionBefore = this.position;
      if (this.turn) {
        this.turn.progress += deltaSeconds / (this.turn.swing ? 2 : 1.4);
        // A swing is half a round of the camera; mirrored at its end, everything is in the same place again.
        // Turning around: halfway nobody sees where we are, so back off far enough for a proper approach
        if (this.turn.progress >= (this.turn.swing ? 1 : 0.5) && !this.turn.swapped) {
          this.turn.swapped = true;
          this.direction = this.turn.newDirection;
          const { position } = FLIGHT_STOPS[this.destination];
          const distance = this.turn.swing ? FLIGHT_WAIT : Math.max(Math.abs(position - this.position), 1.2);
          this.position = position - this.direction * distance;
          if (!this.turn.swing) {
            this.aside.fill(1);
            this.aside[this.destination] = 0;
            FLIGHT_STOPS.forEach((stop, index) => {
              this.beyond[index] = (stop.position - position) * this.direction > 0 ? 1 : 0;
            });
          }
        }
        if (this.turn.progress >= 1) {
          const { swing } = this.turn;
          this.turn = null;
          if (!swing) this.startTrip();
          if (this.queued !== null) {
            const next = this.queued;
            this.queued = null;
            this.flyTo(next);
          }
        }
        this.speed = 0;
      } else if (this.trip) {
        this.trip.elapsed += deltaSeconds;
        const linear = clamp(this.trip.elapsed / this.trip.duration);
        this.position = this.trip.from + (this.trip.to - this.trip.from) * linear * linear * (3 - 2 * linear);
        this.speed = deltaSeconds > 0 ? Math.abs(this.position - positionBefore) / deltaSeconds : this.speed;
        if (linear === 1) {
          this.trip = null;
          this.speed = 0;
          playPop(520, 780, 0.2);
          playPop(780, 1180, 0.4);
          // Coming from the inside, swing around to look back: neighbours and the sun are in the background then
          if (this.direction > 0) this.turn = { progress: 0, swapped: false, swing: true, newDirection: -1 };
        }
      }
      const goalPosition = this.destination === null ? this.position : FLIGHT_STOPS[this.destination].position;
      FLIGHT_STOPS.forEach((stop, index) => {
        const ease = Math.min(1, deltaSeconds * 2.2);
        this.aside[index] += ((index === this.destination ? 0 : 1) - this.aside[index]) * ease;
        let beyondTarget = (stop.position - goalPosition) * this.direction > 0 ? 1 : this.circling;
        if (index === this.destination) beyondTarget = 0;
        this.beyond[index] += (beyondTarget - this.beyond[index]) * ease;
      });
      // While flying the camera comes back behind the rocket by itself; at a planet it stays where it was put
      if (!this.touch && (this.trip || (this.turn && !this.turn.swing))) {
        const ease = Math.min(1, deltaSeconds * 2.5);
        this.orbit.yaw = shortestTurn(0, this.orbit.yaw) * (1 - ease);
        this.orbit.pitch *= 1 - ease;
      }
      // After arriving the camera rests, and the rocket leaves it to circle the planet
      const circles = !this.trip && !(this.turn && !this.turn.swing);
      if (circles && this.circling < 0.02) this.circleAngle = Math.PI / 2;
      this.circling = clamp(this.circling + (circles ? deltaSeconds / 1.8 : -deltaSeconds / 0.9));
      if (this.circling > 0) this.circleAngle += deltaSeconds * 0.75;
      this.starTravel += deltaSeconds * (circles ? 0.002 : 0.02 + this.speed * 0.55);
    }

    const { width, height, buttonRadius, windowHeight, buttons, size, centerX, centerY, visible, sun, rotate, project, blendPose } = this.layout();
    // Turning slides the old view out on one side and the new one in from the other
    const swinging = this.turn?.swing ?? false;
    let turnShift = 0;
    if (this.turn && !swinging) turnShift = this.turn.progress < 0.5 ? -((this.turn.progress * 2) ** 2) * width * 1.3 : (2 - this.turn.progress * 2) ** 2 * width * 1.3;
    const { yaw, pitch } = this.orbit;
    // Two rounds of stars per turn of the camera, so half a turn ends on the same picture
    const starYaw = yaw + (swinging ? clamp(this.turn.progress) ** 2 * (3 - 2 * clamp(this.turn.progress)) * Math.PI : 0);

    ctx.fillStyle = '#0b1035';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, windowHeight);
    ctx.clip();

    // Stars rush by; the faster, the longer their trails
    const reach = Math.max(width, windowHeight) * 0.5;
    ctx.lineCap = 'round';
    for (const star of STARS) {
      const depth = 0.04 + 0.96 * wrap(star.phase / TAU - this.starTravel, 1);
      const trailDepth = depth + 0.004 + this.speed * 0.05;
      const starX = (wrap(star.x + starYaw / Math.PI, 1) - 0.5) * 2 * reach;
      const starY = (wrap(star.y + pitch * 0.4, 1) - 0.5) * 2 * reach;
      const shiftX = centerX + turnShift * 0.7;
      const shiftY = centerY;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = clamp((1 - depth) * 4) * 0.9;
      ctx.lineWidth = star.size * (1.6 - depth);
      ctx.beginPath();
      ctx.moveTo(shiftX + starX / depth, shiftY + starY / depth);
      ctx.lineTo(shiftX + starX / trailDepth, shiftY + starY / trailDepth);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Two poses, blended: seen from behind while flying, and on a tilted circle around the planet
    const destinationSpot = visible.find((spot) => spot.index === this.destination);
    const lean = this.turn && !swinging ? Math.sin(this.turn.progress * Math.PI) * 0.8 : 0;
    const chase = {
      x: centerX + lean * size * 0.1 + Math.sin(time * 1.1) * size * 0.012,
      y: windowHeight - size * 0.2 + Math.sin(time * 1.4) * size * 0.01,
      length: size * 0.36,
      direction: [Math.sin(lean) + Math.sin(time * 0.9) * 0.05, 0.42, -Math.cos(lean)],
    };
    const goalRadius = destinationSpot ? destinationSpot.radius * (destinationSpot.stop.body.ring ? 2.45 : 1.6) : size * 0.3;
    const circleRadius = Math.min(goalRadius, width * 0.44);
    // The circle is fixed in space, a bit tilted, and seen from wherever the camera is
    const [circleCos, circleSin] = [Math.cos(this.circleAngle), Math.sin(this.circleAngle)];
    const circleSpot = project(rotate([circleCos * circleRadius, -PATH_OPENING * circleSin * circleRadius, -PATH_DEPTH * circleSin * circleRadius], yaw));
    const flightDirection = rotate([-circleSin, -PATH_OPENING * circleCos, -PATH_DEPTH * circleCos], yaw);
    const chaseDirection = rotate([chase.direction[0], chase.direction[1], -chase.direction[2]], yaw);
    chase.direction = [chaseDirection[0], chaseDirection[1], -chaseDirection[2]];
    const circle = { x: circleSpot.x, y: circleSpot.y, length: size * 0.19 * circleSpot.scale, direction: [flightDirection[0], flightDirection[1], -flightDirection[2]] };
    const mixPose = (from, to) => from + (to - from) * blendPose;
    const mixedDirection = chase.direction.map((value, axis) => mixPose(value, circle.direction[axis]));
    const directionLength = Math.hypot(...mixedDirection) || 1;
    // Always a small flame, a big one while flying
    const thrust = mixPose(this.trip ? clamp(0.45 + this.speed * 0.8) : 0.4, 0.55);
    const drawOurRocket = () => drawRocket3D(ctx, mixPose(chase.x, circle.x), mixPose(chase.y, circle.y), mixPose(chase.length, circle.length), mixedDirection.map((value) => value / directionLength), thrust, time);

    // Everything from far to near; the rocket goes where it belongs on its circle
    const rocketZ = blendPose > 0.5 ? circleSpot.z : -Infinity;
    const items = [...visible, ...(sun.inView ? [{ ...sun, stop: null }] : [])].sort((first, second) => second.z - first.z);
    let rocketDrawn = false;
    for (const { stop, x, y, z, radius, point } of items) {
      if (!rocketDrawn && z < rocketZ) {
        drawOurRocket();
        rocketDrawn = true;
      }
      if (!stop) {
        drawSun(ctx, x + turnShift, y, radius, time, radius > size * 0.03);
        continue;
      }
      // The bright side faces the sun, wherever that is from here. Softened, so we never look at a black ball
      const toSun = [0, 1, 2].map((axis) => sun.point[axis] - point[axis]);
      const sunDistance = Math.hypot(...toSun) || 1;
      // Mirrored with the flight direction like everything else, see layout
      const turnPoint = ([right, up, away]) => rotate([right * this.direction, up, away * this.direction], starYaw);
      drawPlanetMoons(ctx, stop.body, x + turnShift, y, radius, time, false, turnPoint);
      drawGlobe(ctx, stop.body, x + turnShift, y, radius, time * 0.15 + yaw, { angle: Math.atan2(-toSun[1], toSun[0]), depth: 0.42 - (0.3 * toSun[2]) / sunDistance, color: '#080b2c80' });
      drawPlanetMoons(ctx, stop.body, x + turnShift, y, radius, time, true, turnPoint);
    }

    // Rocks between Mars and Jupiter
    const rocks = clamp(1 - Math.abs(this.position - 3.45) / 0.35) * clamp(this.speed * 4);
    if (rocks > 0) {
      ctx.globalAlpha = rocks;
      for (const flake of FLAKES.slice(0, 26)) {
        const depth = 0.08 + 0.92 * wrap(flake.y - this.starTravel * 1.4 * flake.speed, 1);
        const direction = flake.phase;
        // Never right in the middle, they fly around the window
        const away = reach * (0.22 + flake.x * 0.5);
        const rockSize = (size * 0.012 * flake.size) / depth;
        ctx.save();
        ctx.translate(centerX + (Math.cos(direction) * away) / depth, centerY + (Math.sin(direction) * away) / depth);
        ctx.rotate(time * flake.speed + flake.phase);
        ctx.fillStyle = '#8f8478';
        ctx.beginPath();
        for (const [cornerAngle, cornerReach] of [[0, 1], [0.9, 0.8], [1.8, 1.1], [2.9, 0.85], [3.9, 1.05], [5.1, 0.8]]) ctx.lineTo(Math.cos(cornerAngle) * cornerReach * rockSize, Math.sin(cornerAngle) * cornerReach * rockSize);
        ctx.fill();
        fillCircle(ctx, rockSize * 0.2, -rockSize * 0.1, rockSize * 0.25, '#6f665c');
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    if (destinationSpot && (this.arrived() || swinging)) {
      drawGlow(ctx, destinationSpot.x, destinationSpot.y, destinationSpot.radius, time);
      drawLabel(ctx, destinationSpot.stop.label, destinationSpot.x, destinationSpot.y + destinationSpot.radius + size * 0.085, size * 0.075);
    }

    if (!rocketDrawn) drawOurRocket();
    ctx.restore();

    const frame = clamp(size * 0.035, 10, 26);
    const corner = size * 0.16;
    // Dashboard: one button per stop, with little lamps that blink faster while flying
    ctx.fillStyle = '#39457f';
    ctx.beginPath();
    ctx.roundRect(frame * 0.4, windowHeight, width - frame * 0.8, height - windowHeight + corner, buttonRadius * 0.7);
    ctx.fill();
    const lampCount = Math.floor(width / 34);
    for (let lamp = 0; lamp < lampCount; lamp++) {
      const lit = Math.sin(time * (this.arrived() ? 1.5 : 7) + lamp * 1.9) > 0.2;
      fillCircle(ctx, ((lamp + 0.5) / lampCount) * width, windowHeight + buttonRadius * 0.27, buttonRadius * 0.09, lit ? ['#ff6f91', '#ffd84a', '#6fe08a'][lamp % 3] : '#222b58');
    }
    buttons.forEach((button, index) => {
      const { body, label } = FLIGHT_STOPS[index];
      fillCircle(ctx, button.x, button.y, buttonRadius * (index === this.destination ? 1.08 : 1), index === this.destination ? '#ffe36b' : '#1a2150');
      drawGlobe(ctx, body, button.x, button.y, buttonRadius * (body.ring ? 0.42 : 0.52 + 0.2 * FLIGHT_STOPS[index].relativeSize), time * 0.3, null);
      drawLabel(ctx, label, button.x, button.y + buttonRadius * 1.38, buttonRadius * 0.44);
    });
  },
  // For the mouse cursor: what can be tapped, or dragged
  touchables() {
    const { buttons, buttonRadius, visible, centerX, windowHeight } = this.layout();
    const spot = this.arrived() ? visible.find((candidate) => candidate.index === this.destination) : null;
    return [...buttons.map(({ x, y }) => ({ x, y, reach: buttonRadius * 1.2 })), ...(spot ? [{ x: spot.x, y: spot.y, reach: spot.radius * 1.2 }] : []),
      // Anywhere else in the picture moves the camera
      { x: centerX, y: windowHeight / 2, reach: windowHeight * 0.5, drag: true }];
  },
  down(x, y) {
    const { buttons, buttonRadius, windowHeight, visible } = this.layout();
    const button = buttons.findIndex((candidate) => Math.hypot(candidate.x - x, candidate.y - y) < buttonRadius * 1.2);
    const spot = visible.find((candidate) => candidate.index === this.destination);
    const onDestination = this.arrived() && spot && Math.hypot(spot.x - x, spot.y - y) < Math.max(spot.radius * 1.2, 44);
    this.touch = { startX: x, startY: y, x, y, moved: false, button: button >= 0 ? button : null, open: onDestination ? spot.stop.name : null, inWindow: y < windowHeight };
  },
  move(x, y) {
    const { touch, orbit } = this;
    if (!touch || !touch.inWindow) return;
    if (!touch.moved && Math.hypot(x - touch.startX, y - touch.startY) < 10) return;
    touch.moved = true;
    orbit.yaw += (x - touch.x) * 0.008;
    orbit.pitch = clamp(orbit.pitch + (y - touch.y) * 0.006, -0.9, 1.3);
    touch.x = x;
    touch.y = y;
  },
  up() {
    const { touch } = this;
    this.touch = null;
    if (!touch || touch.moved) return;
    if (touch.button !== null) this.flyTo(touch.button);
    else if (touch.open) goTo(touch.open, 'in');
  },
  cancel() {
    this.touch = null;
  },
};

// ---------------------------------------------------------------- navigation

const SCENES = { solar: solarScene, seasons: seasonsScene, moon: moonScene, weather: weatherScene, day: dayScene, year: yearScene, life: lifeScene, animals: animalsScene, flight: flightScene };
PLANETS.forEach((_, index) => {
  SCENES[`planet${index}`] = index === EARTH_INDEX ? earthScene : createPlanetScene(index);
});

const stage = document.getElementById('stage');
const buttons = Object.fromEntries(['back', 'sound', 'previous', 'next', 'play', 'camera', 'temperature', 'fullscreen'].map((id) => [id, document.getElementById(id)]));
const backIcon = document.getElementById('backIcon');
const tabs = document.getElementById('tabs');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let [frontCanvas, backCanvas] = document.querySelectorAll('#stage canvas');
let currentName = 'solar';
let leavingName = null;
let clock = 0;

// ---------------------------------------------------------------- mouse cursor

// A big astronaut's glove: points, lights up over things to tap, opens over things to drag, and closes to hold them
const CURSORS = (() => {
  const glove = (fingers, color) => {
    const thumb = '<rect x="4" y="26" width="10" height="20" rx="5" transform="rotate(-38 9 36)"/>';
    const palm = '<rect x="13" y="26" width="31" height="22" rx="9"/>';
    const shapes = thumb + fingers.map(([x, y, height]) => `<rect x="${x}" y="${y}" width="9" height="${height}" rx="4.5"/>`).join('') + palm;
    // Dark outline around everything first, then each finger with a thin line of its own
    return `<g fill="#22264a" stroke="#22264a" stroke-width="5">${shapes}<rect x="16" y="45" width="25" height="9" rx="3"/></g>`
      + `<g fill="${color}" stroke="#a9b3d0" stroke-width="1">${shapes}</g><rect x="14.5" y="27" width="28" height="19" rx="8" fill="${color}"/><rect x="16" y="45" width="25" height="9" rx="3" fill="#ff8a2b"/>`;
  };
  // The hand sits at 6/10 in the picture, which leaves room for the rays
  const cursor = (picture, x, y, fallback) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68" viewBox="0 0 68 68"><g transform="translate(6 10)">${picture}</g></svg>`)}") ${x + 6} ${y + 10}, ${fallback}`;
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

// Checked on every frame, because things move below a resting mouse
const mouse = { present: false, x: 0, y: 0, pressed: false, shown: '' };
function updateCursor() {
  if (!mouse.present) return;
  const spot = leavingName ? null : SCENES[currentName].touchables().find((candidate) => Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y) < candidate.reach);
  let kind = 'point';
  if (spot) kind = spot.drag ? 'drag' : 'tap';
  // Keeps holding, also when the mouse is faster than the thing it drags
  if (mouse.pressed && (kind === 'drag' || mouse.shown === 'dragging')) kind = 'dragging';
  if (kind === mouse.shown) return;
  mouse.shown = kind;
  stage.style.cursor = CURSORS[kind];
}

function updateButtons() {
  const scene = SCENES[currentName];
  buttons.back.hidden = !scene.parent;
  // Takes the free corner in the outermost view. iPhones do not support it, there the button stays away
  buttons.fullscreen.hidden = Boolean(scene.parent) || !document.fullscreenEnabled;
  backIcon.replaceChildren(...(scene.parentIcon ? [createEmojiIcon(scene.parentIcon)] : []));
  buttons.previous.hidden = buttons.next.hidden = scene.planetIndex === undefined;
  buttons.play.hidden = !scene.dial;
  const views = TOPICS.find((topic) => topic.views.some((topicView) => topicView.name === currentName))?.views ?? [];
  tabs.hidden = views.length === 0;
  const currentIndex = views.findIndex((topicView) => topicView.name === currentName);
  tabs.replaceChildren(...views.map((topicView, index) => {
    const tab = document.createElement('button');
    const icon = createEmojiIcon(topicView.icon);
    const label = document.createElement('small');
    label.textContent = topicView.labels[language];
    tab.replaceChildren(icon, label);
    if (index === currentIndex) tab.className = 'active';
    else tab.addEventListener('click', () => goTo(topicView.name, index > currentIndex ? 'next' : 'previous'));
    return tab;
  }));
  buttons.camera.hidden = !scene.toggleCamera;
  buttons.temperature.hidden = !scene.toggleTemperature;
}

// How far the current picture is pinched, for scenes without a camera of their own. Screen = point * scale + x/y
const pinch = { scale: 1, x: 0, y: 0, active: false };

// Where the smaller world's round center sits when that world fills the screen
function closeUpOf(name) {
  const planetIndex = SCENES[name].planetIndex;
  const screenSize = Math.min(view.width, view.height);
  if (planetIndex === undefined) return { x: view.width / 2, y: view.height / 2, radius: screenSize * 0.38, edge: 1 };
  if (planetIndex === EARTH_INDEX) return { x: view.width / 2, y: view.height / 2, radius: screenSize * 0.24, edge: 1.03 };
  return { x: view.width / 2, y: view.height * 0.47, radius: screenSize * (PLANETS[planetIndex].ring ? 0.2 : 0.29), edge: PLANETS[planetIndex].ring ? 2.2 : 1.03 };
}

// direction: 'in' and 'out' zoom through the tapped spot, 'next' and 'previous' slide sideways
function goTo(name, direction, pinched = false) {
  if (leavingName) return;
  const zooming = direction === 'in' || direction === 'out';
  if (direction === 'out') SCENES[name].returnFrom?.(SCENES[currentName].planetIndex, pinched);
  const innerName = direction === 'in' ? name : currentName;
  const outerName = direction === 'in' ? currentName : name;
  const spot = zooming ? SCENES[outerName].locate(innerName) : null;
  const start = { ...pinch };
  Object.assign(pinch, { scale: 1, x: 0, y: 0 });

  leavingName = currentName;
  currentName = name;
  [frontCanvas, backCanvas] = [backCanvas, frontCanvas];
  updateButtons();
  SCENES[name].enter?.();
  if (direction === 'out') playPop(700, 250, 0.4);
  else playPop(250, 700, 0.4);

  let leavingFrames = [];
  let enteringFrames = [];
  let duration = 600;
  if (reducedMotion.matches) {
    leavingFrames = [{ opacity: 1 }, { opacity: 0 }];
    enteringFrames = [{ opacity: 0 }, { opacity: 1 }];
    duration = 300;
  } else if (zooming) {
    // Both worlds move as one: the small world grows out of its spot in the big one, seen through a round window
    const closeUp = closeUpOf(innerName);
    const ratio = closeUp.radius / spot.radius;
    const pinchedPoint = (point) => ({ x: point.x * start.scale + start.x, y: point.y * start.scale + start.y });
    const from = direction === 'in' ? { scale: start.scale / ratio, ...pinchedPoint(spot) } : { scale: start.scale, ...pinchedPoint(closeUp) };
    const to = direction === 'in' ? { scale: 1, x: closeUp.x, y: closeUp.y } : { scale: 1 / ratio, x: spot.x, y: spot.y };
    const zoomDistance = Math.abs(Math.log(to.scale / from.scale));
    duration = 400 + zoomDistance * 260;
    const windowSmall = closeUp.radius * closeUp.edge;
    const windowFull = Math.hypot(view.width, view.height) * 0.6;
    const place = (point, scale, x, y) => `translate(${x - point.x * scale}px, ${y - point.y * scale}px) scale(${scale})`;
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
  const timing = { duration, easing: zooming ? 'linear' : 'ease-in-out', fill: 'both' };
  const leavingAnimation = backCanvas.animate(leavingFrames, timing);
  const enteringAnimation = frontCanvas.animate(enteringFrames, timing);
  enteringAnimation.onfinish = () => {
    backCanvas.style.visibility = 'hidden';
    leavingAnimation.cancel();
    enteringAnimation.cancel();
    leavingName = null;
  };
}

// Pinch or mouse wheel. Scenes with a camera zoom themselves, the others are scaled as a picture
function zoomCurrentScene(factor, x, y, moveX = 0, moveY = 0) {
  const scene = SCENES[currentName];
  if (leavingName) return;
  if (scene.zoomBy) {
    scene.zoomBy(factor, x, y, moveX, moveY);
    return;
  }
  const scale = clamp(pinch.scale * factor, 0.5, scene.zoomTarget ? 3 : 1.35);
  const change = scale / pinch.scale;
  pinch.x = x - (x - pinch.x) * change + moveX;
  pinch.y = y - (y - pinch.y) * change + moveY;
  pinch.scale = scale;
  if (scale < 0.72 && scene.parent) goTo(scene.parent, 'out', true);
  else if (scale > 1.7 && scene.zoomTarget) {
    const target = scene.zoomTarget((x - pinch.x) / scale, (y - pinch.y) / scale);
    if (target) goTo(target, 'in');
  }
}

function goToNeighbour(step) {
  const index = wrap(SCENES[currentName].planetIndex + step, PLANETS.length);
  goTo(`planet${index}`, step > 0 ? 'next' : 'previous');
}

buttons.sound.replaceChildren(createEmojiIcon('🔊'));
buttons.camera.replaceChildren(createEmojiIcon('🎥'));
buttons.temperature.replaceChildren(createEmojiIcon('🌡️'));

function showFullscreenState() {
  const arrows = document.fullscreenElement ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6';
  buttons.fullscreen.innerHTML = `<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round"><path d="${arrows}"/></svg>`;
}
showFullscreenState();
document.addEventListener('fullscreenchange', showFullscreenState);
buttons.fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch (error) {
    console.warn('Fullscreen was refused by the browser', error);
  }
});
buttons.back.addEventListener('click', () => goTo(SCENES[currentName].parent, 'out'));
buttons.previous.addEventListener('click', () => goToNeighbour(-1));
buttons.next.addEventListener('click', () => goToNeighbour(1));
buttons.play.addEventListener('click', () => {
  const { dial } = SCENES[currentName];
  dial.playing = !dial.playing;
  dial.remaining = 0;
});
buttons.temperature.addEventListener('click', () => {
  weatherScene.toggleTemperature();
  buttons.temperature.classList.toggle('cold', weatherScene.cold);
  playPop(weatherScene.cold ? 900 : 400, weatherScene.cold ? 400 : 900, 0.3);
});
buttons.camera.addEventListener('click', () => SCENES[currentName].toggleCamera());
buttons.sound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  buttons.sound.replaceChildren(createEmojiIcon(soundEnabled ? '🔊' : '🔇'));
  playPop(500, 900);
});

for (const eventName of ['pointerdown', 'pointermove', 'pointerup']) {
  window.addEventListener(eventName, (event) => {
    mouse.present = event.pointerType === 'mouse';
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.pressed = event.buttons > 0;
  }, { capture: true });
}

// Capture phase: unlocks before the tap itself wants to make a sound
for (const eventName of ['pointerup', 'click']) window.addEventListener(eventName, unlockAudio, { capture: true });

// One finger taps and drags, two fingers zoom
const fingers = new Map();
let singleFinger = false;
const pinchShape = () => {
  const [first, second] = [...fingers.values()];
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, distance: Math.max(20, Math.hypot(first.x - second.x, first.y - second.y)) };
};
stage.addEventListener('pointerdown', (event) => {
  if (fingers.size >= 2) return;
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  stage.setPointerCapture(event.pointerId);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (fingers.size === 2) {
    if (singleFinger) (SCENES[currentName].cancel ?? SCENES[currentName].up).call(SCENES[currentName]);
    singleFinger = false;
    pinch.active = true;
  } else if (!leavingName) {
    singleFinger = true;
    SCENES[currentName].down(event.clientX, event.clientY);
  }
});
stage.addEventListener('pointermove', (event) => {
  const finger = fingers.get(event.pointerId);
  if (fingers.size > 0 && !finger) return;
  if (fingers.size === 2) {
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
  if (singleFinger) SCENES[currentName].move?.(event.clientX, event.clientY);
});
for (const eventName of ['pointerup', 'pointercancel']) {
  stage.addEventListener(eventName, (event) => {
    if (!fingers.delete(event.pointerId)) return;
    pinch.active = false;
    // After a pinch the finger that is still down does nothing until it is lifted
    if (!singleFinger) return;
    singleFinger = false;
    const scene = SCENES[currentName];
    if (eventName === 'pointercancel' && scene.cancel) scene.cancel();
    else scene.up();
  });
}
let wheelTimer = 0;
let wheelBlocked = false;
stage.addEventListener('wheel', (event) => {
  event.preventDefault();
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => {
    pinch.active = false;
    wheelBlocked = false;
  }, 160);
  // Leftover scrolling must not rush through several worlds at once
  if (leavingName) wheelBlocked = true;
  if (wheelBlocked) return;
  pinch.active = true;
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
  zoomCurrentScene(Math.exp(clamp(-pixels * (event.ctrlKey ? 0.012 : 0.002), -0.3, 0.3)), event.clientX, event.clientY);
}, { passive: false });
// Safari would otherwise zoom the whole page
for (const eventName of ['gesturestart', 'gesturechange']) window.addEventListener(eventName, (event) => event.preventDefault(), { passive: false });
window.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && SCENES[currentName].parent) goTo(SCENES[currentName].parent, 'out');
});

function resize() {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  for (const canvas of [frontCanvas, backCanvas]) {
    canvas.width = Math.round(view.width * pixelRatio);
    canvas.height = Math.round(view.height * pixelRatio);
    canvas.getContext('2d').setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
}
window.addEventListener('resize', resize);

let previousTimestamp = null;
let shownPlayState = null;
function renderFrame(timestamp) {
  const deltaSeconds = previousTimestamp === null ? 0 : Math.min((timestamp - previousTimestamp) / 1000, 0.05);
  previousTimestamp = timestamp;
  clock += deltaSeconds;
  if (leavingName) SCENES[leavingName].draw(backCanvas.getContext('2d'), clock, deltaSeconds);
  SCENES[currentName].draw(frontCanvas.getContext('2d'), clock, deltaSeconds);

  if (!leavingName) {
    if (!pinch.active) {
      const ease = Math.min(1, deltaSeconds * 10);
      pinch.scale += (1 - pinch.scale) * ease;
      pinch.x -= pinch.x * ease;
      pinch.y -= pinch.y * ease;
    }
    frontCanvas.style.transform = Math.abs(pinch.scale - 1) < 0.002 ? 'none' : `translate(${pinch.x}px, ${pinch.y}px) scale(${pinch.scale})`;
  }

  updateCursor();

  const playing = SCENES[currentName].dial?.playing ?? false;
  if (playing !== shownPlayState) {
    shownPlayState = playing;
    buttons.play.innerHTML = `<svg viewBox="0 0 24 24"><path d="${playing ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'}"/></svg>`;
  }
  requestAnimationFrame(renderFrame);
}

backCanvas.style.visibility = 'hidden';
resize();
updateButtons();
requestAnimationFrame(renderFrame);
