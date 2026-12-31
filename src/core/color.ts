// Blends hex colors by weight: [['#fff', 0.3], ['#000', 0.7]]
export function blend(weightedColors: [string, number][]) {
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
