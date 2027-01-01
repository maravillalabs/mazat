import { encode } from "fast-png";
import { bell, smooth } from "./atelier-glove-pattern.mjs";

const { abs, cos, PI, min, max, hypot, round } = Math;
const repeat = (x, step) => x - round(x / step) * step;
const edge = (x, w = 0.38) => smooth(w * 0.5 + 0.09, w * 0.5 - 0.09, abs(x));
const bevel = (d, w = 1) => -0.32 * edge(d, 0.47 * w) -
  0.104 * bell(d / (1.17 * w)) + 0.07 * edge(d - 0.52 * w, 0.4 * w);
function stitches(x, d, pitch = 2.54) {
  const turn = abs(repeat(x, pitch));
  return -0.39 * edge(turn, 0.77) * edge(d, 0.55) +
    (turn > 0.42 ? 0.12 * edge(d + 0.15) - 0.21 * edge(d - 0.21) : 0);
}

function face(t, s) {
  // Embroidery is upright with arms relaxed. Each feature has its own
  // satin stitch direction, with a soft pressed edge around the thread.
  const h = abs(s);
  const brow = h - 18.7;
  const lid = t - 53.4 - 4.4 * max(0, 1 - (brow / 8.6) ** 2);
  const eye = hypot(lid, max(0, abs(brow) - 8.5)) - 1.54;
  const lash = hypot(t - 54.8 - (h - 29.1) * 0.38, max(0, abs(h - 29.1) - 2.5)) - 0.78;
  const nose = max(t - 67.6, 60.8 - t, h + 0.73 * (t - 61.7) - 5.3,
    hypot(h, (t - 64.4) * 1.51) - 6.86);
  const bridge = hypot(h, max(0, abs(t - 68.1) - 2.5)) - 0.92;
  const grin = hypot(t - 70.3 - 4.8 * max(0, 1 - ((h - 6.1) / 6.1) ** 2),
    max(0, h - 12.1)) - 1.09;
  const blush = hypot(h - 24.9, (t - 67 + 0.15 * (h - 25)) * 1.76) - 7.42;
  const whiskers = min(hypot(t - 67 + 0.24 * (h - 42), max(0, abs(h - 42) - 6.1)),
    hypot(t - 75 - 0.11 * (h - 41), max(0, abs(h - 41) - 5.4))) - 0.87;
  const dark = min(eye, lash, bridge, grin, whiskers), pink = min(blush, nose);
  const d = min(dark, pink);
  if (d > 2) return [0, 1];
  if (d > 0) return [0, 1 + 0.49 * bevel(d)];
  const thread = 0.051 * cos((t + (d === dark ? 0.61 : -0.33) * s) * 10.8);
  return [nose <= 0 || pink < dark ? 1 : 2, 1 + thread + 0.61 * bevel(d)];
}

function plush(t, s, palm) {
  const h = abs(s);
  const edgeDepth = t + 12.5;
  if (edgeDepth < 0) return [0, 1 + bevel(edgeDepth, 2) + stitches(s, edgeDepth - 2)];
  if (!palm && t < 35) {
    // A rounded three-stripe tabby marking above the eyes.
    const d = min(hypot(0.37 * (t + 11), h) - 14.2,
      hypot(0.42 * (t + 10), h - 23 + 0.23 * (t + 11)) - 10.4);
    return [d < 0 ? 2 : 0, 1 + 0.38 * bevel(d) + bevel(edgeDepth, 2) + stitches(s, edgeDepth - 2)];
  }
  if (palm && edgeDepth < 4) return [0, 1 + bevel(edgeDepth, 2) + stitches(s, edgeDepth - 2)];
  if (!palm && t < 89) return face(t, s);
  const split = min(h, abs(h - 32.6));
  const seam = 0.45 * bevel(split, 1.4) - 0.05 * bell(split / 3.2);
  return [0, 1 + smooth(104, 136, t) * seam];
}

function cuff(u, y) {
  const x = u * 232;
  if (y < 1454) {
    const d = (y - 1441) / 6;
    return [0, 1 - 0.06 * cos(PI * 18 * u) * bell((y - 1370) / 52) +
      bevel(d) + stitches(x, d + 1.56) - 0.21 * bell((y - 1452) / 13)];
  }
  if (y > 1679) return [2, 0.61];
  const r = (y - 1466) / 6;
  const stripe = min(abs(r - 15) - 3.1, abs(r - 22) - 1.22);
  const k = stripe < 0 ? (r < 19 ? 0 : 1) : 2;
  const rib = cos(2 * PI * 62 * u);
  const knit = 0.078 * rib - 0.046 * cos(PI * 248 * u) +
    0.024 * cos(r * 6 + abs(repeat(u * 62, 1)) * 6.4);
  return [k, 1 + knit + 0.75 * bevel(stripe) + bevel(r - 3) + stitches(x, r - 5.31) +
    bevel(r - 29) + stitches(x, r - 31.1)];
}

function details(x, y) {
  if (x < 1024) {
    const gusset = (y - 1841) / 2.85;
    return [0, 1 + 0.72 * bevel(gusset, 1) + stitches(x / 5, gusset - 1.9)];
  }
  const large = x < 1654;
  const u = large ? (x - 1056) / 576 : (x - 1680) / 336;
  const d = (y - 1838) / 16;
  const v = d < -2.2 ? 0.57 : 1.07 - 0.32 * bell((d + 1.92) / 1.45);
  return [1, v + 0.71 * bevel(d + 0.82) +
    0.84 * stitches(u * (large ? 188 : 96), d - 1.34, 2.82)];
}

export function mittArt(palette) {
  const size = 2048;
  const swatch = palette.map(hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16)));
  const map = new Uint8Array(size * size * 3), zone = new Uint8Array(size * size);
  for (let i = 0; i < zone.length; i++) {
    const x = i % size + 0.5, y = Math.floor(i / size) + 0.5;
    const [k, value] = y < 1250 ? plush((y - 196) / 5.6, (x % 1024 - 512) / 5.9, x > 1024) :
      y < 1750 ? cuff((x - 32) / 1984, y) : details(x, y);
    for (let j = 0; j < 3; j++) map[3 * i + j] = min(255, round(swatch[k][j] * max(0.26, value)));
    zone[i] = k + 1;
  }
  const png = (data, channels) => Buffer.from(encode({ width: size, height: size, channels, data }));
  return { map: png(map, 3), zone: png(zone, 1) };
}
