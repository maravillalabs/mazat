import { encode } from "fast-png";

// Distances in the 2K atlas. All the panel colour comes from the three
// swatches. Only construction details are baked, so lighting follows the
// material under every recolour and the main panels are clear for prints.
const { abs, cos, PI, min, max, round } = Math;
const clamp = t => min(1, max(0, t));
const line = (d, width = 1.5) => clamp(0.5 + width / 2 - abs(d));
const soft = (d, width) => clamp(1 - abs(d) / width) ** 2;
const wave = (x, period) => cos(x * PI * 2 / period);

function stitch(d, s, pitch = 7.5) {
  if (abs(d) > 3) return 0;
  const q = abs(s / pitch - round(s / pitch));
  const needle = clamp(1.15 - 6.1 * q);
  return -0.45 * needle * line(d, 1.7) +
    (1 - needle) * (0.09 * line(d + 0.91, 1.35) - 0.22 * line(d - 0.43, 1.44));
}
function seam(d, s, side) {
  if (d > 16) return 0;
  const well = -0.35 * soft(d, 5.1) - 0.31 * line(d, 1.9);
  return well + (side ? 0.079 * line(d - 2.4, 1.5) + stitch(d - 6.3, s) : -0.07 * soft(d, 7));
}
function fold(d, s, h) {
  if (d < -0.1) return -0.4 - 0.14 * soft(d + 9, 5);
  if (d > h + 12) return 0;
  const hem = -0.05 * clamp(h - d + 1) - 0.28 * line(d, 1.8) +
    0.063 * soft(d - 2.2, 2) - 0.075 * soft(d - h, 7);
  return hem + stitch(d - h, s, 8) + stitch(d - h + 6.5, s, 8) +
    0.062 * line(d - h - 1.8, 1.4) - 0.07 * line(d - h + 1, 1.5);
}
function torso(x, y, scoop) {
  const side = 480 - abs(x);
  return 1 + seam(y - 32, x, true) + seam(side, y, side > 0 && y < 488) +
    fold(1240 - y, x, scoop ? 32 : 42);
}
function sleeve(x, y, scoop) {
  const dist = 480 - abs(x);
  return 1 + seam(y - 1312, x, false) + seam(dist, y, x > 0) +
    fold(1751 - y, x, scoop ? 40 : 47);
}
function binding(x, y, scoop) {
  const d = y - 1860, h = 1984 - y;
  if (h < -0.1) return 0.51 - 0.18 * soft(h + 10, 8);
  const phase = x / 1984 * (scoop ? 202 : 161);
  const ridge = wave(phase, 1);
  const knit = 0.082 * ridge - 0.027 * wave(phase, 0.5) + 0.01 * wave(y, 5) * ridge;
  const stitchLine = stitch((d - 23) * 0.61, x, 12.4);
  return 0.98 + knit * clamp(d * 0.09) + stitchLine -
    0.46 * soft(d, 11) - 0.22 * line(d, 7) + 0.062 * soft(d - 12, 6) -
    0.055 * soft(d - 23, 15) - 0.26 * soft(h, 10) + 0.072 * soft(h - 8, 7);
}

const size = 2048;
const png = (data, channels) => Buffer.from(encode({
  width: size, height: size, channels, data,
}));

// Both bodies have the same skin UV islands. These are conservative
// interior limits. Only contact cells found by the motion bake can be cut,
// and Preserve full body bypasses the mask completely.
export function covered(scoop, { armStart = 58, armEnd, bodyEnd, shoulder } = {}) {
  const size = 1024, data = new Uint8Array(size * size).fill(255);
  for (let x = 0; x < size; x++) {
    const d = abs(x + 0.5 - size / 2);
    const arm = d > 269;
    const opening = (scoop ? 227 : 194) - (scoop ? 48 : 25) * clamp((d - 52) / 54);
    const back = (scoop ? 28 : 22) * clamp((d - 167) / 47);
    // The palms sit directly above the armpits in both UV layouts. Follow
    // the narrow gutter between them, including a texel for filtering.
    const palm = d > 102 && d < 185 ? round(min(
      187 + 0.64 * (d - 105), 199 + 0.4 * (d - 124),
      205 + 0.17 * (d - 140), 207, 207 - 2 * (d - 179),
    )) : 0;
    const first = arm ? armStart : max(palm, shoulder ? shoulder(d) : 0, round(opening + back));
    const final = arm ? armEnd ?? (scoop ? 127 : 170) : bodyEnd ?? 432;
    for (let y = first; y < final; y++) data[y * size + x] = 0;
  }
  return Buffer.from(encode({ width: size, height: size, channels: 1, data }));
}

export { clamp, line, soft, wave, stitch, seam, fold, png };

export function teeArt(colors, scoop) {
  const data = new Uint8Array(size * size * 3);
  const zone = new Uint8Array(size * size);
  const swatch = colors.map(hex => hex.match(/\w\w/g).map(c => parseInt(c, 16)));
  for (let y = 0; y < size; y++) {
    const panel = y < 1280 ? 0 : y < 1816 ? 1 : 2;
    const sample = [torso, sleeve, binding][panel], color = swatch[panel];
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const light = sample((panel === 2 ? x : x % 1024 - 512) + 0.5, y + 0.5, scoop);
      for (let c = 0; c < 3; c++) data[3 * k + c] = min(255, round(color[c] * max(0.22, light)));
      zone[k] = panel + 1;
    }
  }
  return { map: png(data, 3), zone: png(zone, 1), mask: covered(scoop) };
}
