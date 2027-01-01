import { clamp, line, soft, wave, stitch, seam, fold, png, covered } from "./atelier-tee-art.mjs";
import { baseball, basketball } from "./atelier-tops-ball.mjs";
import { field, flannel, serviceWear, island, lilac } from "./atelier-tops-fabrics.mjs";
import { recon } from "./atelier-bottom-camo.mjs";
import { reconStyle } from "./atelier-tops-duty.mjs";

const { abs, min, max, round } = Math;
const size = 2048;

// The body pieces leave an uninterrupted field for prints. Binding, raised
// seams, piping and buttons occupy dedicated, padded islands in the atlas.
function iris(x, y) {
  if (y < 1300) {
    const d = 480 - abs(x % 1024 - 512);
    const side = y < 488 ? -0.31 * soft(d, 11) : seam(d, y, false);
    const h = 1240 - y;
    const edge = 1 + side + fold(h, x, 27) - 0.36 * soft(y - 32, 12) - 0.19 * soft(h - 13, 4);
    return [h <= 13 ? h >= 8 && h <= 11 ? 2 : 1 : 0, edge];
  }
  const neck = y < 1590;
  const d = y - (neck ? 1360 : 1650);
  const h = (neck ? 160 : 64) - d;
  if (h < -0.1) return [1, 0.52 - 0.16 * soft(h + 10, 8)];
  const period = neck ? 16 : 10;
  const rib = 0.062 * wave(x, period) - 0.017 * wave(x, period / 2);
  const join = -0.34 * soft(d, 9) - 0.24 * line(d, 6) + 0.05 * soft(d - 9, 7);
  const turn = -0.28 * soft(h, 10) + 0.055 * soft(h - 9, 8);
  const accent = neck ? h > 23 && h < 35 : h > 19 && h < 26;
  const thread = stitch((d - 17) * 0.65, x, 13);
  return [accent ? 2 : 1, 1 + rib + join + turn + thread];
}

function welt(x, y) {
  const u = x - 699 + 0.08 * (y - 407);
  const v = y - 376;
  if (abs(u) > 79 || v < -13 || v > 148) return 0;
  const side = 66 - abs(u);
  const base = 132 - v - 0.46 * abs(u);
  const d = min(v, side, base);
  if (d < -12) return 0;
  const linework = -0.34 * line(d, 1.8) - 0.15 * soft(d + 1, 6) + 0.09 * line(d - 2.5);
  if (d < 1) return linework;
  return linework + stitch(min(side, base) - 5, side > base ? u : v, 6.3) +
    stitch(v - 16, u) - 0.075 * soft(v - 16, 6) + 0.06 * line(v - 2);
}

function buttons(x, y) {
  const u = x - 1780, v = y - 1290;
  const r = Math.hypot(u, v);
  const h = Math.hypot(abs(u) - 16, abs(v) - 16);
  const thread = abs(u) < 15 && abs(v) < 16 ? 0.37 * line(abs(u) - abs(v), 5) : 0;
  return [2, 1.02 - 0.35 * soft(r - 45, 22) - 0.43 * soft(r - 82, 11) +
    0.27 * soft(r - 67, 17) - 0.8 * clamp((10 - h) * 0.65) + thread];
}

function poplin(x, y) {
  if (y < 1005) {
    const side = 480 - abs(x % 1024 - 512);
    const tape = y > 298 && x < 1024 ? -0.25 * soft(abs(x - 512) - 32, 11) : 0;
    const shoulder = seam(y - 32, x, true);
    const relief = shoulder + seam(side, y, y > 380) + fold(974 - y, x, 19);
    return [0, 1 + relief + welt(x, y) + tape];
  }
  if (x < 885) {
    const cuff = y - 1868.4;
    const side = 414 - abs(x - 446);
    const join = seam(side, y, x > 446);
    if (cuff < 0) return [0, 1 + seam(y - 1040, x, false) + join - 0.35 * soft(cuff, 11)];
    const d = min(cuff, 1990 - y);
    const opening = abs(x - 200) - 7;
    const run = y > 1770 ? -0.24 * line(opening, 1.9) + stitch(opening - 5, y) : 0;
    return [1, 1 + seam(d, x, false) + stitch(d - 8, x) + join + run];
  }
  if (y < 1165) {
    const d = min(y - 1040, 1135 - y);
    return [1, 0.94 + seam(d, x, false) + stitch(d - 11, x) - 0.21 * line(x - 1470, 5)];
  }
  if (x < 1486) {
    const d = min(x - 930, 1430 - y);
    return [1, 1.01 + seam(d, d === x - 930 ? y : x, false) +
      0.82 * stitch(d - 8.8, d === x - 930 ? y : x) - 0.13 * soft(y - 1200, 21)];
  }
  if (x < 1660) {
    const side = 54 - abs(x - 1576);
    const hem = 2000 - y;
    return [0, 1 + seam(side, y, false) + stitch(side - 11, y, 7.5) +
      0.045 * line(side - 6, 6) + fold(hem, x, 15)];
  }
  return buttons(x, y);
}

function blazer(x, y) {
  if (y < 1005) {
    const front = x < 1024;
    const side = 480 - abs(x % 1024 - 512);
    const edge = front ? abs(x - 512) - 35 : 1024;
    const h = 974 - y;
    const welt = edge < 9 || h < 10;
    const braid = edge > 4 && edge < 8;
    const grain = 1 + seam(y - 32, x, true) + seam(side, y, false) + seam(edge, y, true) +
      fold(h, x, 16) + stitch(edge - 13, y);
    return [braid ? 2 : 0, grain * (welt ? 0.95 : 1)];
  }
  if (x < 885) {
    const h = 1990 - y;
    const braids = (h > 33 && h < 42) || (h > 50 && h < 54);
    return [h < 16 ? 1 : braids ? 2 : 0, 1 + seam(y - 1040, x, false) +
      seam(414 - abs(x - 446), y, false) + seam(h - 16, x, false) - 0.16 * soft(h - 41, 7)];
  }
  if (x < 1486 && y > 1460) {
    const edge = abs(x - 1174) - 42;
    return [1, 1 + fold(1980 - y, x, 13) - 0.23 * soft(edge, 12)];
  }
  if (y < 1165 || x < 1660) return [1, poplin(x, y)[1]];
  if (y < 1405) return buttons(x, y);
  const rim = 1980 - x;
  const top = y > 1687 ? (y - 1710) * 4 : (1663 - y) * 5;
  const d = min(rim, top);
  const braid = d > 9 && d < 23;
  const edge = min(d, x - 1710);
  return [braid ? 2 : 0, (braid ? 1 : 1.16) + seam(edge, y, false) +
    stitch(d - 31, y, 7.3) - 0.18 * soft(d - 10, 6)];
}

// Broad, tapered bamboo leaves. Each stroke is positioned in the garment
// pattern so it follows the front, independent of either character's fit.
let bamboo;
function bambooStrokes() {
  const out = new Uint8Array(1024 * 1024);
  function sweep(x, y, a, b, bend, radius, ink, leaf = false) {
    const width = Math.hypot(a, b);
    for (let n = 0; n < width * 2; n++) {
      const u = n / (width * 2), turn = bend * 4 * u * (1 - u);
      const px = x + a * u - b * turn / width, py = y + b * u + a * turn / width;
      const r = radius * (leaf ? 0.07 + Math.sin(Math.PI * u) ** 0.83 * (1.4 - 0.8 * u) : 1 - 0.42 * u);
      for (let i = round(px - r); i <= px + r; i++) for (let j = round(py - r); j <= py + r; j++)
        if ((i - px) ** 2 + (j - py) ** 2 < r * r) out[1024 * j + i] = ink;
    }
  }
  const leaf = (x, y, dx, dy, bend, size, color = 2) => sweep(x, y, dx, dy, bend, size, color, true);
  sweep(266, 956, 32, -133, -2, 6.4, 1);
  sweep(300, 816, 39, -119, -2, 5, 1);
  sweep(341, 690, 23, -78, 1.4, 3.6, 1);
  sweep(304, 811, 90, -73, -8, 3.6, 1);
  sweep(342, 688, -69, -61, -4, 2.7, 1);
  sweep(244, 955, -37, -122, 4, 5, 1);
  sweep(204, 825, -35, -84, 2, 3.2, 1);
  for (const [x,y] of [[299,819], [340,693], [206,829]]) sweep(x - 7, y - 2, 14, 4, 0, 1.6, 2);
  leaf(313, 795, 84, 24, -13, 9.2, 1);
  leaf(340, 774, 92, -12, -5, 8.3);
  leaf(372, 751, 29, -65, -6, 8);
  leaf(373, 749, 72, -41, -7, 8.4);
  leaf(335, 690, -76, -1, 10, 8, 1);
  leaf(304, 647, -68, 1, 7, 7.6);
  leaf(275, 630, -22, -41, -4, 5.4, 1);
  leaf(357, 636, 39, -43, -2, 6.5);
  leaf(364, 613, 0, -50, -3, 5.6, 1);
  leaf(209, 838, 48, -67, -6, 8.4, 1);
  leaf(200, 816, 21, -77, 3, 6.3);
  leaf(186, 788, -52, -48, 7, 8.2);
  leaf(181, 766, 1, -55, 7, 5.1, 1);
  return out;
}

function brocade(x, y) {
  if (y < 1005) {
    const side = 480 - abs(x % 1024 - 512);
    const h = 974 - y;
    const edge = min(h, side);
    const shine = 1 + seam(y - 32, x, true) + seam(edge, x, false);
    if (h < 24) return [h > 15 && h < 21 ? 2 : 1, shine];
    if (x < 512 && y > 530) {
      bamboo ??= bambooStrokes();
      const ink = bamboo[1024 * Math.floor(y) + Math.floor(x)];
      if (ink) return [ink, shine * (ink === 2 ? 0.97 : 1.04)];
    }
    const weave = 0.026 * wave(x + y, 37) * wave(x - y, 37);
    return [0, shine + weave];
  }
  if (x < 885) {
    const h = 1990 - y;
    const edge = min(h, abs(h - 121.6));
    const rim = h > 15 && h < 22 || h > 83 && h < 88 || h > 96 && h < 109;
    const join = seam(y - 1040, x, true) + seam(414 - abs(x - 446), y, false);
    return [rim ? 2 : h < 121.6 ? 1 : 0, 1 + seam(edge, x, true) + join];
  }
  if (y < 1270) {
    const h = 1229 - y;
    const d = min(abs(x - 1480), h, y - 1045);
    return [d > 9 && d < 20 ? 2 : 1, 1 + seam(d, x, false) + stitch(d - 29, x)];
  }
  if (x < 1220) {
    const d = 113 - abs(x - 1050);
    return [d > 18 && d < 43 ? 2 : 1, 1 + seam(d, y, false)];
  }
  if (x < 1550) return [2, 0.94 + 0.17 * wave(x - 1276, 190) + 0.041 * wave(x + y, 28)];
  const radius = Math.hypot(x - 1750, y - 1435);
  return [2, 1.12 - 0.34 * soft(radius - 79, 19) - 0.24 * line(radius - 56, 5)];
}

// The two carbon shoulders meet at a low chevron. The sleeve patch
// is a small original sunrise surrounded by a split speed ring.
function speedPatch(x, y) {
  const u = (x - 446) * 1.17, v = (y - 1204) * 0.782, d = Math.hypot(u, v);
  if (d > 74) return 0;
  if (d > 69 || d > 53 && d < 61) return 2;
  if (d > 64) return 1;
  if (d > 51 && abs(u - 0.51 * v) < 12) return 1;
  if (v < -4 && Math.hypot(u, v + 4) < 26) return 1;
  if (d < 45 && v >= 0 && v < 9 && abs(u) < 41) return 1;
  if (v >= 14 && v < 21 && abs(u) < 28) return 1;
  if (v > 25 && v < 31 && abs(u) < 14) return 1;
  return 2;
}

function kinetic(x, y) {
  if (y < 1005) {
    const f = x < 1024;
    const u = abs(x % 1024 - 512), side = 480 - u, h = 974 - y;
    const cap = f ? 338 - 0.782 * min(u, 182) + 0.654 * max(0, u - 182) : 314 - 0.159 * u;
    const shoulder = (f ? 0.241 : 0.27) * max(0, y - 124) + 381;
    const arm = u - shoulder;
    const edge = y - cap;
    const panel = max(edge, arm);
    const linework = 1 + seam(y - 32, x, true) + seam(side, y, true) + seam(h, x, false);
    const join = seam(h - 85, x, false) + stitch(h - 71, x, 8);
    if (h < 84) {
      const stripe = h > 54 && h < 62;
      return [stripe ? 2 : 1, linework + join + 0.046 * wave(x, 11.7)];
    }
    const collar = f ? y - 284 + u * 0.741 : y - 180;
    const tip = abs(collar) < 6 && u < (f ? 147 : 179);
    const contrast = (arm > -14 && arm < 9 && edge < 2) || tip;
    const color = contrast ? 2 : panel < 0 ? 1 : 0;
    const shade = color === 1 ? 0.028 * wave(x - y, 7.7) : 0;
    return [color, linework + join + shade + seam(panel, x, false)];
  }
  if (x < 885) {
    const side = 414 - abs(x - 446);
    const h = 1990 - y;
    const join = seam(y - 1040, x, false) + seam(side, y, true);
    if (h < 122) {
      const stripe = h > 53 && h < 78;
      return [stripe ? 2 : 1, 1 + join + seam(h, x, false) + seam(h - 122, x, false) + 0.05 * wave(x, 12)];
    }
    const badge = speedPatch(x, y);
    const cut = max(y - 1322 + 0.17 * abs(x - 446), abs(x - 446) - 192);
    const hem = -0.24 * soft(h - 122, 9) + stitch(h - 131, x);
    return [badge === 2 ? 1 : 0, 1 + join + hem + seam(cut, x, true)];
  }
  const end = 1221 - y;
  return [1, 1 + seam(end, x, true) + seam(y - 1045, x, false) + 0.017 * wave(x + y, 8)];
}

// A two-digit block number. Double outlines and clipped corners hold up
// when the back number is reduced to the small edition on the shirt front.
function number07(x, y, f) {
  const h = f ? 221 : 328;
  const v = (y - (f ? 448 : 357)) / h;
  if (v < -0.065 || v > 1.066) return null;
  const u = x / (h * (f ? 0.68 : 0.73)) + (v - 0.5) * 0.065;
  if (abs(u) > 0.8) return null;
  const z = abs(u + 0.391);
  const ends = min(v, 1 - v);
  const inside = min(0.333 - z, ends, 0.731 - z - abs(v - 0.5));
  const hole = min(0.139 - z, ends - 0.177, 0.412 - z - abs(v - 0.5));
  const zero = min(inside, -hole);
  const bar = min(u - 0.053, 0.716 - u, v, 0.184 - v);
  const seven = min(0.106 - abs(u - 0.687 + 0.47 * v), ends, 0.716 - u);
  const d = max(zero, bar, seven) * h;
  if (d < -7) return null;
  const outline = d < -4 || d > 3;
  return [outline ? 2 : 1, 1 - 0.32 * soft(d, 1.5) + 0.034 * wave(x + y, 64)];
}

function shield(x, y) {
  const u = x - 695 + 0.039 * (y - 340), v = y - 337;
  if (abs(u) > 53 || abs(v) > 73) return null;
  const edge = min(v + 41 - 0.087 * abs(u), 43 - abs(u) - 0.134 * v, 63 - v - 0.87 * abs(u));
  if (edge < 0) return null;
  if (edge < 5) return [2, 0.97];
  if (edge < 8) return [0, 1];
  const ball = Math.hypot(u, v - 3);
  const mark = abs(0.59 * u + v - 3);
  const orbit = abs(mark - 0.22 * ball);
  const gold = (ball > 17 && ball < 21) || (mark < 2.32 && ball < 35) ||
    (orbit < 1.7 && ball > 20 && ball < 29) || ball < 10;
  return [gold ? 2 : 1, 0.99 + 0.058 * wave(x + y, 3.3)];
}

function football(x, y) {
  if (y < 1005) {
    const f = x < 1024;
    const u = (x % 1024) - 512, side = 480 - abs(u);
    const hem = 974 - y;
    const number = number07(u, y, f);
    if (number) return number;
    if (f) {
      const patch = shield(x, y);
      if (patch) return patch;
      const stripe = min(abs(y - 327), abs(y - 341));
      if (stripe < 4 && abs(u + 178 + 0.65 * (y - 334)) < (y < 334 ? 28 : 17)) return [2, 1];
      if (u > 207 && u < 288 && hem > 28 && hem < 76) {
        const border = min(40.5 - abs(u - 247.5), 24 - abs(hem - 52));
        const tick = hem > 45 && hem < 57 && abs(u - 247.5) < 23 && wave(u, 12) > -0.23;
        return [border < 5 || tick ? 2 : 1, 0.92 + seam(border, y, false)];
      }
    }
    const shoulder = abs(u) - 179 - (y - 35) * 0.741;
    const panel = max(shoulder, 38 - side);
    const trim = abs(shoulder - 12) < 4 || abs(shoulder - 31) < 2.2;
    const tone = wave(u, 139) > 0 ? 1.044 : 0.94;
    const mesh = 0.032 * wave(x + y, 6.2) * wave(x - y, 6.2);
    const grain = 1 + seam(side, y, false) + seam(y - 32, x, true) + fold(hem, x, 16);
    if (panel > 0) return [trim && y < 367 ? 2 : 1, grain + seam(panel, y, true) + mesh];
    if (hem < 10) return [2, 0.95 + seam(hem, x, false)];
    return [0, grain * tone + mesh + seam(panel, y, true)];
  }
  if (x < 885) {
    const d = 414 - abs(x - 446), h = 1990 - y;
    const yoke = h > 159;
    const stripe = h > 27 && h < 44 || h > 67 && h < 75;
    const shoulder = yoke && (abs(abs(x - 446) - 20) < 5.4 || abs(x - 446) < 2.8);
    const seamwork = seam(d, y, true) + seam(y - 1040, x, false) + seam(h - 159, x, false) + seam(h, x, false);
    return [stripe || shoulder ? 2 : yoke ? 1 : 0, 1 + seamwork];
  }
  const h = 1285 - y;
  const trim = h > 102 && h < 126;
  return [trim ? 2 : 1, 1 + seam(h, x, false) + seam(h - 165, x, false) + 0.056 * wave(x, 7.1)];
}

function gabardine(x, y) {
  if (y < 1005) {
    const f = x < 1024;
    const u = abs((x % 1024) - 512), side = 480 - u;
    const hem = 974 - y;
    const edge = f ? u - 34 : u;
    const press = seam(side, y, y > 371) + seam(y - 32, x, true);
    const welt = f ? seam(edge, y, false) + stitch(edge - 13, y) : seam(edge, y, true);
    const dart = u - 191 + 0.00053 * (y - 414) ** 2;
    const shaping = f && y > 305 && y < 498 ? -0.19 * soft(dart, 3.6) + 0.052 * line(dart - 3) : 0;
    return [0, 1 + press + welt + shaping + fold(hem, x, 12)];
  }
  if (x < 885) {
    const h = 1990 - y;
    const edge = min(abs(h - 126), abs(h - 188));
    const grain = 1 + seam(y - 1040, x, false) + seam(414 - abs(x - 446), y, true);
    if (h > 188) return [0, grain - 0.28 * soft(edge, 7)];
    return [0, grain + fold(h, x, 23) + seam(edge, x, false) + stitch(edge - 9, x)];
  }
  if (x < 1630) {
    if (y < 1672) {
      const rib = y > 1500 ? 0.083 * wave(x, 12.26) - 0.029 * wave(x, 6.13) : 0;
      return [1, 1 + rib + seam(1644 - y, x, true)];
    }
    if (y < 1846) {
      const d = 61 - abs(y - 1759);
      return [0, 0.96 + seam(d, x, false) + stitch(d - 11, x)];
    }
    return [0, 1.06 + fold(1999 - y, x, 19)];
  }
  if (y < 1405 && x > 1890) {
    const side = 43.5 - abs(x - 1956.5);
    return [0, 0.948 + seam(side, y, false) + stitch(side - 13, y) + seam(163 - abs(y - 1203), x, false)];
  }
  if (y < 1196) {
    const d = min(77 - abs(x - 1758), 64 - abs(y - 1125));
    return [2, 1.14 + 0.25 * wave(x + y, 101) - 0.22 * soft(d, 5) + 0.27 * line(d - 4, 3)];
  }
  if (y < 1405) return [1, buttons(x, y)[1]];
  const rim = 1980 - x;
  const border = min(rim, y > 1687 ? (y - 1710) * 4 : (1663 - y) * 5);
  return [0, 1.035 + seam(border, y, false) + stitch(border - 14, y) - 0.12 * soft(x - 1710, 41)];
}

function waistcoat(x, y) {
  if (y < 1005) {
    const f = x < 1024, u = (x % 1024) - 512, side = 480 - abs(u);
    const h = 974 - y, seamwork = seam(y - 32, x, true) + seam(side, y, false) + fold(h, x, 14);
    const dart = (abs(u) - (f ? 159 : 226) + 0.00011 * (y - 732) ** 2);
    const press = (y > 413 && y < 919) ? -0.18 * soft(dart, 5.2) + 0.09 * line(dart - 3, 4) : 0;
    const split = f ? u - 25 : u;
    const front = seam(split, y, false) + stitch(split - 8, y);
    const grain = 0.016 * wave(x + 0.43 * y, 11.7);
    return [0, 1 + seamwork + grain + front + press];
  }
  if (x < 885) return [1, poplin(x, y)[1]];
  if (x < 1660 || y < 1405) return blazer(x, y);
  if (y < 1795) {
    const side = 135 - abs(x - 1845);
    return [side > 20 && side < 31 && x > 1830 ? 2 : 0, 1.14 + seam(side, y, true) + stitch(side - 18, y) + 0.11 * wave(x - 1857, 528) - 0.21 * soft(side - 28, 9)];
  }
  const rim = min(1956 - y, y - 1830);
  return [y < 1852 ? 2 : 0, 0.91 + seam(rim, x, true) + seam(135 - abs(x - 1845), y, false)];
}

function knit(x, y, vest) {
  if (y < 1005) {
    const h = 974 - y;
    const side = 480 - abs(x % 1024 - 512);
    const seamwork = seam(y - 32, x, false) + seam(side, y, false);
    const rib = 0.078 * wave(x, 13.71) - 0.029 * wave(x, 6.855);
    if (h < 89) {
      const stripe = (h > 20 && h < 31) || (h > 37 && h < 42);
      return [stripe ? 2 : vest ? 0 : 1, 0.99 + rib + seamwork + seam(h, x, false) - 0.14 * soft(89 - h, 8)];
    }
    const grain = vest ? 0.014 * wave(x, 6) : 0.024 * wave(x, 8) - 0.014 * wave(y, 5) * wave(x, 16);
    return [0, 1 + seamwork + grain + seam(h - 89, x, false)];
  }
  if (x < 885) {
    if (vest) {
      const hem = 1990 - y;
      const stripe = hem > 59 && hem < 75;
      return [stripe ? 2 : 1, 1 + seam(y - 1040, x, true) +
        seam(414 - abs(x - 446), y, false) + fold(hem, x, 111)];
    }
    const h = 1990 - y;
    if (h > 122) {
      return [0, 1 + seam(y - 1040, x, true) + seam(414 - abs(x - 446), y, false) +
        0.024 * wave(x, 10) - 0.014 * wave(y, 6) * wave(x, 20) + seam(h - 122, x, false)];
    }
    const stripe = (h > 26 && h < 41) || (h > 51 && h < 58);
    return [stripe ? 2 : 1, 1 + 0.07 * wave(x, 15.33) + seam(h, x, false) - 0.13 * soft(h - 122, 9)];
  }
  if (x < 1655 || y < 1400) return blazer(x, y);
  const rim = 1980 - x, d = x - 1710;
  const rib = 0.094 * wave(y, 10.5) - 0.037 * wave(y, 5.25);
  const stripe = (rim > 53 && rim < 99) || (rim > 127 && rim < 151);
  return [stripe ? 2 : vest ? 0 : 1, 1 + rib + seam(d * 0.28, y, false) +
    seam(rim * 0.27, y, false) - 0.08 * soft(rim - 54, 11)];
}

function sports(x, y, cloud) {
  if (y < 1005) {
    const u = abs(x % 1024 - 512), h = 974 - y;
    const side = 480 - u;
    const relief = 1 + seam(side, y, false) + seam(y - 32, x, true);
    if (h < 86) {
      const rib = 0.088 * wave(x, 13.72) - 0.025 * wave(x, 6.86);
      const stripe = h > 17 && h < 26 || h > 32 && h < 36;
      return [stripe ? 2 : cloud ? 1 : 0, relief + rib + seam(h, x, false) - 0.19 * soft(h - 86, 8)];
    }
    const raglan = u - 190 - 300 * (1 - (1 - clamp((y - 35) / 350)) ** 1.21);
    const yoke = y - 299 + 0.39 * u;
    const slash = 380 - u + 0.35 * max(0, y - 665) - 0.36 * max(0, 560 - y);
    const edge = cloud ? -raglan : min(yoke, slash);
    const trim = edge > 6 && edge < (cloud ? 12 : 17);
    return [trim ? 2 : edge < 0 ? 1 : 0, relief + seam(abs(edge), y, false) +
      stitch(edge - 18, y, 7.8) + seam(h - 86, x, false)];
  }
  if (x < 886) {
    const h = 1990 - y, u = abs(x - 446);
    const seamwork = 1 + seam(414 - u, y, false) + seam(y - 1040, x, false);
    if (h < 122) {
      const stripe = h > 26 && h < 41 || h > 53 && h < 59;
      return [stripe ? 2 : cloud ? 1 : 0, seamwork + 0.082 * wave(x, 15.34) +
        seam(h, x, false) - 0.17 * soft(h - 122, 11)];
    }
    const d = u - (cloud ? 1000 : 82 + 2 * wave(y, 560));
    return [d < 0 ? 1 : d > 9 && d < 22 ? 2 : 0, seamwork +
      seam(abs(d), y, false) + stitch(d - 31, y) + seam(h - 122, x, false)];
  }
  if (cloud) {
    if (y < 1590) {
      const h = 1380 - y;
      const seamwork = 1 + seam(2015 - x, y, false) + seam(x - 925, y, false);
      return [h < 0 ? 1 : h > 23 && h < 31 ? 2 : 0, seamwork -
        0.16 * soft(h, 11) + stitch(h - 40, x, 9) + seam(1550 - y, x, false)];
    }
    if (x < 1645) {
      const side = 312 - abs(x - 1260);
      const end = min(y - 1640, 1980 - y);
      const corners = end < 19 && side > 5 && side < 38;
      return [corners ? 2 : 0, 1 + seam(side, y, true) + seam(end, x, true) +
        stitch(side - 18, y) - 0.075 * soft(side - 16, 10)];
    }
    const cord = x >= 1850 && y < 1932;
    return [cord ? 1 : 2, 1 + (cord ? 0.11 * wave(x + 3 * y, 21) : 0.22 * wave(x, 112))];
  }
  if (x >= 1650) {
    const d = abs(x - 1800);
    const teeth = d < 24;
    const tooth = 0.13 * wave(y + (x > 1800 ? 0 : 3.2), 6.4) -
      0.26 * soft(d - 24, 6) + 0.13 * soft(d - 11, 9);
    return [teeth ? 1 : 0, teeth ? 0.75 + tooth : 0.92 + seam(82 - d, y, false) + stitch(d - 52, y)];
  }
  if (y < 1310) {
    const h = 1247 - y;
    return [h > 26 && h < 46 ? 2 : 0, 1 + seam(h, x, false) + 0.061 * wave(x, 13) +
      seam(y - 1040, x, true)];
  }
  if (x < 1200) {
    const d = x - 964;
    return [d > 47 && d < 74 ? 2 : 0, 1 + seam(d, y, true) + seam(120 - d, y, true) -
      0.48 * soft(d - 80, 20) - 0.18 * soft(min(y - 1390, 1918 - y), 12)];
  }
  return [2, 1 + 0.23 * wave(x, 200)];
}

function blouse(x, y, puff) {
  const stripe = d => d > 19 && d < 28 || d > 35 && d < 40;
  if (y < 1005) {
    const side = 480 - abs(x % 1024 - 512);
    const seamwork = 1 + seam(y - 32, x, true) + seam(side, y, false);
    const h = 974 - y;
    if (!puff) return [h < 45 && !stripe(h * 1.45) ? 1 : 0, seamwork +
      seam(h - 45, x, false) + seam(h, x, false)];
    if (h > 98) return [0, seamwork + seam(h - 98, x, false)];
    const d = min(h, 98 - h);
    const lace = 13 + 4.2 * wave(x, 23);
    const accent = d < 4 || abs(d - lace) < 1.7;
    return [accent ? 2 : d < lace ? 0 : 1, seamwork + seam(d, x, false) +
      stitch(d - 23, x, 8) + 0.043 * wave(x, 38)];
  }
  if (x < 885) {
    const side = 414 - abs(x - 446);
    const h = 1990 - y;
    const seamwork = 1 + seam(side, y, false) + seam(y - 1040, x, true);
    if (!puff) return [h < 217 && !stripe(h * 0.35) ? 1 : 0,
      seamwork + seam(abs(h - 217), x, true) + seam(h, x, false)];
    if (h > 230) return [0, seamwork + seam(h - 230, x, false)];
    if (h < 100) return [h < 17 ? 1 : 0, seamwork + seam(h, x, false) -
      0.29 * soft(h - 99, 19) + stitch(h - 24, x, 9)];
    const d = min(230 - h, h - 100);
    return [d < 14 ? 2 : 1, seamwork + seam(d, x, false) + stitch(d - 23, x, 10)];
  }
  if (x < 1670) {
    const d = y - 1040, h = 1263 - y;
    if (!puff && y > 1330) {
      const dist = 942 + 705 * (0.68 + 0.25 * (1940 - y) / 550) - x;
      const border = min(dist, 1940 - y);
      return [stripe(border * 0.33) ? 0 : 1, 1 + seam(border, x, false)];
    }
    if (!puff) return [stripe(h * 0.51) ? 0 : 1, 1 + seam(h, x, false) + seam(d, x, true)];
    const petal = wave(x - 942, 702 / 24);
    const eye = Math.hypot(20 * (1 - petal), h - 52);
    const trim = h < 20 || d > 31 && d < 44;
    return [trim ? 2 : eye < 10 || h < 67 + 12 * petal ? 0 : 1, 1 + seam(d, x, false) +
      seam(h, x, false) - 0.2 * soft(eye - 11, 5) + stitch(d - 61, x, 10)];
  }
  if (puff) return [0, 1];
  if (y < 1300) return [2, 0.99 + seam((y - 1040) * 0.44, x, false) +
    seam((1251 - y) * 0.44, x, false) + 0.17 * wave(x - 1838, 256)];
  const h = 1970 - y;
  return [stripe(h * 0.45) ? 0 : 2, 1 + seam(h, x, false) +
    seam(114 - abs(x - 1854), y, true)];
}

export function textile(key, colors) {
  if (key === "Recon") {
    const base = textile("Scout", reconStyle.swatches);
    const { color, zone } = recon({ color: base.map, zone: base.zone }, { ...reconStyle, colors });
    return { map: color, zone, mask: base.mask };
  }
  const data = new Uint8Array(size * size * 3);
  const zone = new Uint8Array(size * size);
  const swatch = colors.map(hex => hex.match(/\w\w/g).map(c => parseInt(c, 16)));
  const sample = {
    Lilac: lilac,
    Hoops: basketball,
    Lagoon: (x, y) => island(x, y, buttons),
    Badge: (x, y) => serviceWear(x, y, true, poplin),
    Court: (x, y) => serviceWear(x, y, false, poplin),
    Scout: field,
    Slugger: (x, y) => baseball(x, y, buttons),
    Striker: football,
    Apex: kinetic,
    Trench: gabardine,
    Jade: brocade,
    Gala: waistcoat,
    Iris: iris,
    Rose: (x, y) => blouse(x, y, true),
    Tide: (x, y) => blouse(x, y, false),
    Cloud: (x, y) => sports(x, y, true),
    Rally: (x, y) => sports(x, y, false),
    Point: poplin,
    Pine: (x, y) => flannel(x, y, poplin(x, y)[1]),
    Prefect: blazer,
    Scholar: (x, y) => knit(x, y, true),
    Loom: (x, y) => knit(x, y, false),
  }[key];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const [channel, light] = sample(x + 0.5, y + 0.5);
      const color = swatch[channel];
      for (let c = 0; c < 3; c++) data[3 * k + c] = min(255, round(color[c] * max(0.22, light)));
      zone[k] = channel + 1;
    }
  }
  const mask = key === "Iris"
    ? covered(false, { armEnd: 0, shoulder: d => round(240 + 30 * clamp((d - 75) / 37)) })
    : key === "Lilac" ? covered(true, { armStart: 203, armEnd: 422, bodyEnd: 407, shoulder: () => 246 })
    : key === "Hoops" ? covered(true, { armEnd: 0, bodyEnd: 403, shoulder: d => d < 60 ? 247 : 278 })
    : key === "Lagoon" ? covered(false, { armEnd: 147, shoulder: d => d < 111 ? 1024 : 0 })
    : key === "Court" || key === "Badge" ? covered(false, { armEnd: key === "Court" ? 138 : 149 })
    : key === "Striker" || key === "Slugger" ? covered(true, { armEnd: 154, bodyEnd: 403 })
    : key === "Apex" ? covered(false, { armEnd: 422, bodyEnd: 304 })
    : key === "Rose" ? covered(true, { armEnd: 112, bodyEnd: 399 })
    : key === "Tide" ? covered(true, { armEnd: 144, bodyEnd: 399 })
    : key === "Scholar" ? covered(false, { armEnd: 149 })
    : key === "Loom" ? covered(true, { armEnd: 422, shoulder: d => d < 45 ? 235 : 0 })
    : covered(false, { armEnd: 422 });
  return { map: png(data, 3), zone: png(zone, 1), mask };
}
