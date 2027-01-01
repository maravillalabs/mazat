import { clamp, soft, wave, stitch, seam, fold } from "./atelier-tee-art.mjs";

const { abs, max, min, hypot } = Math;

// Flat-top varsity numerals. Offset the outlines in the same local frame
// as the fill so that the border stays even at the angled corners.
const two = [
  [0, 14], [14, 0], [50, 0], [64, 14], [64, 43], [48, 56],
  [22, 68], [22, 80], [44, 80], [44, 72], [64, 72], [64, 100],
  [0, 100], [0, 63], [14, 51], [42, 38], [42, 20], [22, 20], [22, 30], [0, 30],
];
const three = [
  [0, 14], [14, 0], [50, 0], [64, 14], [64, 39], [54, 49],
  [64, 59], [64, 86], [50, 100], [14, 100], [0, 86], [0, 70],
  [22, 70], [22, 80], [42, 80], [42, 59], [20, 59], [20, 39],
  [42, 39], [42, 20], [22, 20], [22, 30], [0, 30],
];

function distance(x, y, shape) {
  let inside = false, dist = Infinity;
  for (let i = 0; i < shape.length; i++) {
    const [a, b] = shape[i], [c, d] = shape[(i + 1) % shape.length];
    const dx = c - a, dy = d - b;
    const t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy));
    dist = min(dist, (x - a - t * dx) ** 2 + (y - b - t * dy) ** 2);
    if (y > min(b, d) && y <= max(b, d) && x < a + (y - b) * dx / dy) inside = !inside;
  }
  return (inside ? 1 : -1) * Math.sqrt(dist);
}

function varsity(x, y, h, hoops) {
  const v = y / h * 100, u = x / h * 132 + (v - 50) * 0.046;
  if (v < -6 || v > 106 || abs(u) > 79) return null;
  const d = u < 0 ? distance(u + 73, v, two) : distance(u - 9, v, three);
  if (d < -5) return null;
  const fill = hoops ? 2 : 1;
  const edge = hoops ? 1 : 2;
  const grain = 0.028 * wave(x - y, 5.33) - 0.13 * soft(d - 1.9, 0.98);
  return [d < -2.05 ? edge : d < 0 ? 0 : fill, 1 + grain];
}

// The team badge is a pitched M below a star. Narrow bias strokes
// suggest the direction of the embroidered fill in a close-up.
function star(u, v) {
  const sector = Math.PI / 5;
  const a = Math.atan2(u, -v);
  const q = abs(a - Math.round(a / (2 * sector)) * 2 * sector);
  return hypot(u, v) * (Math.cos(q) + 1.95 * Math.sin(q)) < 1;
}

function pennant(x, y) {
  const u = abs(x - 688 + 0.084 * (y - 354)), v = y - 350;
  if (u > 81 || v < -108 || v > 95) return null;
  const badge = min(60 + v - u * 0.146, 65 - u - 0.064 * v, 79 - v - 0.83 * u);
  if (badge < -3) {
    return star(u / 17, (v + 81) / 17) ? [2, 1] : null;
  }
  const weave = 0.064 * wave(x + y, 4.33);
  const letter = max(min(40 - u, u - 25, 26 - v, v + 24),
    min(40 - u, 16 - v - 0.82 * u, v + 4 + 0.82 * u, v + 24));
  const chevron = abs(52 - v - 0.8 * u) < 3.7 && u < 36;
  return [badge < 1 ? 1 : badge < 9 || chevron ? 2 : letter > 0 || badge < 12 ? 0 : 1,
    1 + weave + stitch(badge - 4, x + y)];
}

export function baseball(x, y, buttons) {
  if (y < 1005) {
    const front = x < 1024, u = x % 1024 - 512;
    const art = front ? pennant(x, y) : varsity(u, y - 337, 349, false);
    if (art) return art;
    const side = 480 - abs(u), hem = 974 - y;
    const cut = abs(u) - 174 - 318 * (1 - (1 - clamp((y - 34) / 361)) ** 1.16);
    const stripe = abs(u - 56 * Math.round(u / 56));
    const pin = stripe < 1.63 && (!front || abs(u) > 21);
    const color = cut > 0 || hem < 15 || pin ? 1 : 0;
    const trim = (cut > 9 && cut < 17) || (hem > 16 && hem < 21);
    const relief = seam(abs(cut), y, false) + stitch(cut + 9, y, 8) +
      seam(side, y, true) + seam(y - 32, x, false) + fold(hem, x, 26);
    return [trim ? 2 : color, 1 + relief];
  }
  if (x < 885) {
    const h = 1990 - y, edge = 414 - abs(x - 446);
    const trim = h > 25 && h < 50 || h > 79 && h < 94;
    const tone = seam(edge, y, true) + seam(159 - h, x, false) + seam(h, x, true) + seam(y - 1040, x, false);
    return [trim ? 2 : h > 53 && h < 74 ? 0 : 1, 1 + tone + stitch(h - 119, x)];
  }
  if (y < 1185) {
    const h = 1159 - y;
    return [h > 62 && h < 84 ? 2 : 1, 1 + seam(h, x, false) +
      seam(h - 119, x, false) + 0.044 * wave(x, 9.31)];
  }
  if (x < 1360) {
    const edge = 82 - abs(x - 1080);
    return [edge > 27 ? 0 : edge < 19 ? 1 : 2, 1 + seam(edge, y, true) +
      stitch(edge - 34, y, 8) + seam(2000 - y, x, false)];
  }
  return buttons(x, y);
}

export function basketball(x, y) {
  if (y < 1005) {
    const front = x < 1024, u = x % 1024 - 512;
    const side = 480 - abs(u), hem = 974 - y;
    const number = front ? varsity(u, y - 445, 301, true) : varsity(u, y - 327, 379, true);
    if (number) return number;
    if (front && y > 338 && y < 422 && abs(u) < 177) {
      const rank = Math.round(u / 68);
      const size = rank === 0 ? 26 : 20;
      if (star((u - 68 * rank) / size, (y - 390 + abs(rank) * 6) / size)) return [1, 1];
    }
    if (front && u > 162 && u < 286 && hem > 67 && hem < 115) {
      const border = min(62 - abs(u - 224), 24 - abs(hem - 91));
      const icon = star((u - 254) / 14, (91 - hem) / 14);
      const label = (abs(hem - 97) < 4.8 || abs(hem - 85) < 2.9) && abs(u - 204) < 24;
      return [border < 5 || icon || label ? 1 : 2, 1 + seam(border, y, true)];
    }
    const stripe = side - 59 - (y < 375 ? 0.14 : -0.029) * (y - 375);
    const accent = stripe < 0 || hem < 19;
    const trim = min(abs(stripe - 16), abs(hem - 31)) < 3.4;
    const mesh = max(0, wave(x - y, 13) * wave(x + y, 13) - 0.51);
    const tone = seam(side, y, true) + seam(y - 32, x, false) + seam(abs(stripe), y, false) +
      seam(hem, x, true) + stitch(hem - 43, x);
    return [accent ? 1 : trim ? 2 : 0, 1 + tone - (accent ? 0 : 0.62 * mesh)];
  }
  const h = (y > 1400 ? 1690 : 1320) - y;
  const stripe = h > 39 && h < 55 || h > 123 && h < 131;
  return [stripe ? 2 : 1, 1 + seam(h, x, false) + seam(180 - h, x, true) +
    0.077 * wave(x, 11.85) - 0.016 * wave(x, 5.925)];
}
