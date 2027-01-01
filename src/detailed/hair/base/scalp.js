import { clamp, mix, fade, noise } from "./curves.js";
import { pigment } from "./ink.js";
// Analytic hairlines, drawn in the UV frame shared by Mazat's male and
// female starters. The front sits across the top edge of this space.
const normal = [
  [0, 109],
  [15, 111],
  [44, 111],
  [85, 115],
  [123, 124],
  [162, 138],
  [195, 161],
  [236, 198],
  [282, 244],
  [320, 288],
  [355, 343],
  [390, 401],
  [417, 449],
  [423, 463],
  [425, 469],
];
const narrow = [
  [0, 130],
  [13, 135],
  [39, 141],
  [72, 142],
  [116, 154],
  [150, 171],
  [177, 191],
  [207, 215],
  [247, 254],
  [284, 293],
  [321, 339],
  [348, 380],
  [388, 434],
  [409, 453],
  [424, 468],
];
const cropped = [
  [0, 811], [85, 809], [146, 801], [184, 789],
  [215, 769], [236, 739], [250, 702], [263, 664],
  [276, 632], [290, 603], [308, 583], [343, 554],
  [366, 516], [396, 493], [425, 469],
];
const nape = [
  [0, 889],
  [41, 889],
  [78, 887],
  [121, 890],
  [161, 882],
  [200, 872],
  [248, 855],
  [274, 837],
  [292, 799],
  [317, 693],
  [340, 603],
  [360, 526],
  [378, 498],
  [411, 477],
  [425, 469],
];
function value(keys, x) {
  const i = keys.findIndex((k) => k[0] >= x);
  if (i < 1) return keys[i === 0 ? 0 : keys.length - 1][1];
  const [l, a] = keys[i - 1],
    [r, b] = keys[i],
    t = (x - l) / (r - l);
  const [u, c] = keys[i - 2] || [l, a],
    [v, d] = keys[i + 1] || [r, b];
  return (
    mix(a, b, t * t * (3 - 2 * t)) +
    t * (1 - t) * (r - l) * (((1 - t) * (b - c)) / (r - u) - (t * (d - a)) / (v - l))
  );
}
let maps = {};
function layout(slim, fadeCut) {
  const key = 2 * Number(fadeCut) + Number(slim);
  if (maps[key]) return maps[key];
  const size = 1024,
    contour = [],
    back = [];
  const lines = [];
  for (const s of [-1, 1]) {
    let x = slim ? 7 : 14,
      k = 0;
    while (x < 397) {
      const d = (p) => noise(k + 987 * s, p),
        w = 12 + d(1) * 22,
        q = x / 384;
      const width = w * (0.31 + d(0) * 0.36),
        length = 3 + 4 * d(4) + 6 * q;
      lines.push({
        x: x * s,
        w: width,
        h: length,
        s,
        lift: 0.29 + d(4) * 0.6,
        lean: s * (0.29 + d(5) * 0.86 - 0.84 * q),
        curve: s * (0.36 - d(2)),
      });
      x += w;
      k++;
    }
  }
  for (let i = 0; i < size; i++) {
    const x = i - 511.5,
      d = Math.abs(x);
    if (d > 425) {
      contour.push(465);
      back.push(456);
      continue;
    }
    const b = fade(398, 265, d);
    let top = value(slim ? narrow : normal, d);
    top +=
      b * (2.1 * Math.sin(x * 0.058) + 1.9 * Math.sin(x * 0.029) - 3.1 * Math.exp(-Math.pow((x - 14) * 0.073, 2)));
    let end = value(fadeCut ? cropped : nape, d);
    end +=
      (fadeCut ? 0.27 : 1) *
      b *
      (3.8 * Math.sin(0.092 * x) * Math.sin(0.036 * x + 0.7) + 3.2 * Math.cos(0.035 * x));
    contour.push(top);
    back.push(end);
  }
  const pix = new Uint8Array(size * size),
    coverage = new Uint8Array(size * size);
  for (let i = 0; i < size; i++) {
    let front = contour[i],
      end = back[i];
    if (end < front) continue;
    const side = fade(190, 356, Math.abs(i - 512));
    const nearby = lines.filter((b) => Math.abs(i - 512 - b.x) < 53);
    for (let j = Math.max(0, Math.floor(front) - 28); j <= end + 4; j++) {
      const u = i - 512;
      const y = j - front,
        f = end - j;
      const idx = j * size + i;
      let edge = y,
        light = 0,
        ink = 0;
      if (y < 59) {
        for (const b of nearby) {
          const t = clamp((y + b.h) / (b.h + 45));
          const x = u - b.x + b.lean * Math.min(y, 41) - Math.sin(t * Math.PI) * b.curve * 13;
          const a = clamp((y + 0.7 * b.h) / b.h);
          const taper = Math.max(0, 1 - Math.abs(x) / (b.w * (0.08 + 0.66 * a)));
          const tip = b.h * (1 - Math.abs(x) / (b.w * 0.6));
          edge = Math.max(edge, Math.min(y + tip, (y + b.h) * 0.85));
          if (taper > 0.16) light = Math.max(light, fade(1, 0.38, t) * b.lift * (0.42 + 0.58 * taper));
          if (taper < 0.17 && taper > 0 && x * b.s > 0) ink = Math.max(ink, (1 - t) * 0.6);
        }
      }
      const rim = 1 - fade(1, 11, edge),
        undercut = 1 - fade(11, 110, Math.min(f, y + 20));
      let shade =
        0.23 + 0.3 * ink - 0.22 * light - 0.14 * rim - 0.11 * undercut - 0.06 * side + 0.24 * fade(26, 110, y);
      if (fadeCut) shade = mix(shade, 0.19 - 0.51 * fade(84, 2, f) + 0.12 * fade(101, 174, f), fade(320, 540, j));
      coverage[idx] = Math.round(255 * fade(-1, 1, Math.min(f, edge)));
      pix[idx] = Math.round(clamp(shade, -0.35, 0.65) * 225 + 80);
    }
  }
  return (maps[key] = { coverage, pix });
}
export function cap(id, hex, taper = false, paint = pigment) {
  const { coverage, pix } = layout(id === "Base-001", taper),
    { main, ink, sheen } = paint(hex);
  const width = 1024,
    height = 1024,
    rgba = new Uint32Array(width * height),
    colors = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const f = (i - 80) / 225;
    const [r, g, b] = main.map((q, k) => Math.round(clamp(mix(q, f < 0 ? sheen[k] : ink[k], Math.abs(f)), 0, 255)));
    colors[i] = r | (g << 8) | (b << 16);
  }
  for (let i = 0; i < pix.length; i++) rgba[i] = colors[pix[i]] | (coverage[i] << 24);
  return { width, height, channels: 4, data: new Uint8Array(rgba.buffer) };
}
