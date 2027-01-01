import { soft, line, wave, stitch, seam, fold } from "./atelier-tee-art.mjs";

const { abs, max, min } = Math;

function twill(x, y) {
  return 0.011 * wave(x + y, 6.8) + 0.022 * (wave(x, 21) ** 8 + wave(y, 21) ** 8);
}

function patch(x, y) {
  const u = x - 1103, side = 149 - abs(u);
  const h = min(side, 1937 - y - 80 * (max(0, abs(u) - 85) / 64) ** 1.57);
  const trim = 1 + seam(h, y, true) + stitch(h - 15, y, 9);
  const square = min(104 - abs(u), (135 - abs(y - 1703)) * 0.62);
  if (square < 0) return [1, trim + twill(x, y) + seam(square, y, false)];
  // A woven field, crossed diagonals, and a three-bar identification tab.
  const weave = 0.038 * wave(x + y, 7) - 0.046 * wave(x - y, 7);
  const chevron = min(abs(y - 1692 - 0.63 * abs(u)), abs(y - 1731 - 0.63 * abs(u)));
  const unit = (abs(u) < 60 && chevron < 11) || (y > 1626 && y < 1644 && abs(u) < 61);
  return [unit ? 2 : 0, (unit ? 0.91 : 0.79) + weave + seam(square, y, true) + stitch(square - 12, y)];
}

export function field(x, y) {
  if (y < 1005) {
    const f = x < 1024;
    const side = 480 - abs(x % 1024 - 512);
    const edge = 974 - y;
    const upper = 302 - side - 0.774 * max(0, y - 12);
    const gusset = 47 - side - max(0, y - 475) * 0.102;
    const band = max(upper, gusset);
    const zip = f && y > 184 && y < 494 ? -0.34 * soft(16 - abs(x - 512), 6) : 0;
    return [band > 0 ? 1 : 0, 1 + seam(side, y, true) + seam(band, y, false) +
      seam(y - 32, x, false) + stitch(band - 11, y) + fold(edge, x, 28) + (band > 0 ? twill(x, y) : zip)];
  }
  if (x < 888) {
    const side = 414 - abs(x - 446), h = 1990 - y;
    const join = seam(side, y, true) + seam(y - 1040, x, true);
    const grain = 1 + join + twill(x, y);
    if (h > 122) {
      const elbow = min(124 - abs(x - 563), 106 - abs(y - 1543) - 0.133 * abs(x - 563));
      return [1, grain + seam(elbow, y, true) + stitch(elbow - 14, x) - 0.29 * soft(h - 122, 8)];
    }
    const tab = min(96 - abs(x - 298), 41 - abs(h - 63));
    return [tab > 0 ? 0 : 1, grain + seam(tab, y, true) + stitch(tab - 9, x, 9) +
      seam(61 - abs(h - 61), x, false)];
  }
  if (y < 1251) {
    const edge = min(y - 1040, 1201 - y);
    return [1, 1 + seam(edge, x, false) + stitch(edge - 14, x, 9) + twill(x, y)];
  }
  if (x < 1286) return patch(x, y);
  if (x < 1662 && y > 1546) {
    const flap = min(149 - abs(x - 1463), 1912 - y);
    return [1, 1.01 + seam(flap, y, true) + stitch(flap - 19, x) + twill(x, y)];
  }
  if (x < 1662) {
    const eye = Math.hypot(x - 1430, y - 1441);
    return [eye < 34 ? 0 : 2, 1.015 + 0.18 * wave(x, 177) - 0.54 * soft(eye - 32, 14)];
  }
  const d = abs(x - 1810);
  const tooth = d < 47 && wave(y + (x < 1810 ? 0 : 6), 14) > -0.34;
  return [tooth ? 2 : 0, (tooth ? 0.95 : 0.53) + stitch(d - 83, y)];
}

function tartan(x, y) {
  const d = t => abs(t - 140 * Math.round(t / 140));
  const a = d(x), b = d(y);
  const gold = t => abs(t - 48.3) < 1.48;
  const ridge = t => t < 22.5 || abs(t - 31.8) < 2.9;
  const grain = 0.022 * wave(x + y, 4.9) + 0.017 * wave(x - y, 8.3);
  if (gold(a) || gold(b)) return [2, 0.98 + grain];
  const line = t => abs(t - 16.6) < 1.8;
  if (line(a) || line(b)) return [0, 0.68 + grain];
  const outer = ridge(a), inner = ridge(b);
  if (outer && inner) return [1, 0.83 + grain];
  if (outer || inner) return [1, 1.35 + grain + 0.1 * wave(x - y, 7.8)];
  const herringbone = wave(x + y, 4.51) * (a < 56 && b < 56 ? 1 : -1);
  return [0, 1.004 + 0.031 * herringbone];
}

export function flannel(x, y, relief) {
  if (y > 1165 && x > 1650) return [2, relief];
  let u = x, v = y, bias = false;
  if (y < 1005) {
    const pocket = x - 699 + 0.08 * (y - 407);
    const h = y - 376;
    const inWelt = abs(pocket) < 66 && h >= 0 && h < 132 - 0.46 * abs(pocket);
    u = (x % 1024 - 512) * 0.873;
    v = y - 201;
    bias = inWelt || (x > 1024 && y < 221);
  } else if (x < 885) {
    u = x - 446;
    v = y - 1040;
    bias = y >= 1868;
  } else if (x > 1486 && y > 1165) {
    const t = -3.05 + 11.05 * (y - 1190) / 810;
    u = 0.626 * (x - 1576);
    v = 181 + (t < 0 ? 70 : 74) * t;
  } else {
    u = 0.75 * (x - 930);
    v = 0.73 * y;
    bias = true;
  }
  const [dye, value] = bias ? tartan((u + v) * 0.707, (u - v) * 0.707) : tartan(u, v);
  return [dye, value * relief];
}

export function serviceWear(x, y, duty, poplin) {
  if (y < 1005) {
    const side = 480 - abs(x % 1024 - 512);
    const hem = 974 - y;
    const press = seam(side, y, true) + fold(hem, x, 24);
    const weave = 0.025 * wave(x, 5.6) * wave(y, 6.35);
    const raglan = side - max(0, 283 - 0.697 * (y - 32));
    const yoke = duty ? y - 259 : raglan;
    const tape = x < 1024 && y > 186 && (duty || y < 437)
      ? -0.22 * soft(abs(x - 512) - 34, 8) : 0;
    const stripe = !duty && (abs(raglan - 7) < 3.1 || abs(raglan - 21) < 2.1);
    const joint = duty && x < 1024 ? 0 : seam(yoke, x, true);
    return [stripe ? 2 : 0, 1 + tape + press + joint + weave + seam(y - 32, x, true)];
  }
  if (x < 885) {
    const e = 1990 - y;
    const h = 158.33 - e;
    const edge = min(e, abs(h));
    const seamwork = 1 + seam(edge, x, false) + seam(414 - abs(x - 446), y, true) + seam(y - 1040, x, true);
    const trim = h > 81 && h < 97 || h > 118 && h < 125;
    return [h < 0 ? 0 : trim && !duty ? 2 : 1, seamwork + (duty ? stitch(edge - 13, x) : 0.039 * wave(x, 11))];
  }
  if (duty && x < 1479 && y > 1465) {
    const u = 218 - abs(x - 1174), t = 1939 - y;
    const d = 58 - abs(x - 1174);
    return [0, 1 + seam(d, y, true) + seam(min(u, t), y, true) - 0.32 * soft(y - 1641, 35)];
  }
  if (x < 1662) {
    const bias = 1430 - y;
    const stripe = !duty && x < 1481 && y > 1172 && (bias > 16 && bias < 24 || bias > 36 && bias < 41);
    return [stripe ? 2 : duty && x > 1481 && y > 1172 ? 0 : 1, poplin(x, y)[1]];
  }
  if (y < 1167) return [1, poplin(x, y)[1]];
  if (y < 1420) return poplin(x, y);
  const edge = 143 - abs(x - 1857);
  if (y < 1666) return [1, 1 + seam(min(edge, 1636 - y), y, true) + stitch(1616 - y, x)];
  if (y < 1819) {
    const d = min(57 - abs(x - (x > 1857 ? 1928 : 1785)), 34.5 - abs(y - 1752.5));
    const bars = x > 1857 && abs(x - 1928) < 44 && abs(y - 1752.5) < 12 && wave(x - 1928, 33) > -0.54;
    return [d < 6 || x > 1857 && !bars ? 1 : 2, 1.04 + seam(d, x, false) + 0.147 * wave(x - 0.71 * y, 216)];
  }
  const h = 76 - abs(y - 1920);
  return [1, 1 + seam(h, x, true) + stitch(h - 12, x, 9)];
}

// A repeat of split areca leaves, two curled hibiscus flowers, and small
// plumeria. Sample in cloth space to preserve scale across the sleeves.
let islandTile;
function tropical() {
  const n = 512, turn = (x) => x - n * Math.round(x / n);
  const tile = new Uint16Array(n * n).fill(1024);
  function stamp(x, y, angle, draw) {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
      const dx = turn(u - x), dy = turn(v - y);
      const dot = draw(dx * c + dy * s, dy * c - dx * s);
      if (dot) tile[n * v + u] = dot;
    }
  }
  const ink = (color, value) => (color << 12) | Math.round(value * 1024);
  function frond(x, y, size, angle, tone) {
    stamp(x, y, angle, (u, v) => {
      u /= size; v = v / size - 18 * Math.sin(u / 76);
      if (abs(u) > 151 || abs(v) > 83) return 0;
      const spine = (147 - u) / 74;
      if (abs(v) < spine) return ink(2, 1.13 * tone);
      let shade = 0;
      for (let i = 0; i < 8; i++) {
        const base = -144 + 30.5 * i + (v > 0 ? 7 : 0);
        const t = (u - base) / (i > 5 ? 69 : 94);
        if (t < 0 || t > 1) continue;
        const width = (12.5 - i * 0.52) * Math.sin(Math.PI * t) ** 0.84;
        const stem = (56 - 0.95 * i) * t + 7.76 * Math.sin(Math.PI * t);
        const d = abs(v) - stem;
        if (abs(d) <= width) shade = (v > 0 ? 0.75 : 1) + (d > 0 ? 0.094 : -0.05) - 0.22 * (1 - t);
      }
      return shade > 0 ? ink(2, tone * shade) : 0;
    });
  }
  function blossom(x, y, size, angle, pale = false) {
    stamp(x, y, angle, (u, v) => {
      u /= size; v /= size;
      const radius = Math.hypot(u, v);
      if (radius > 106) return 0;
      const a = Math.atan2(v, u) + radius * (pale ? 0.0082 : -0.00315);
      const petal = Math.cos(a * 5);
      const flare = 0.5 + 0.5 * petal;
      const limit = pale ? 52 + 47 * flare : 65 + 39 * flare ** 0.43 - 5 * flare ** 11 + 2.9 * Math.sin(a * 16);
      if (radius > limit) return 0;
      if (!pale && u > 0 && u < 61 && abs(v - 0.0054 * u * u) < 2.41)
        return ink(1, 1.66);
      if (!pale && (Math.hypot(u - 59, v - 17) < 5.4 || Math.hypot(u - 54, v - 10) < 3.9 ||
          Math.hypot(u - 62, v - 24) < 3.2)) return ink(1, 1.95);
      if (radius < (pale ? 9 : 14)) return ink(0, 0.79);
      const valley = radius < 53 - 31 * flare ? 0.62 : 1;
      const curl = Math.sin(5 * a) > 0.72 ? 0.086 : 0;
      const vein = 0.21 * soft(0.85 + Math.cos(5 * a + 0.76), 0.116) * max(0, 1 - radius / 87);
      return ink(1, pale ? (radius < 36 ? 1.08 : 1.57 + 0.4 * flare) : valley - vein + curl);
    });
  }
  frond(105, 16, 1.12, 2.26, 0.83);
  frond(373, 476, 1.12, 3.98, 0.81);
  frond(350, 71, 1.01, 2.76, 0.96);
  frond(228, 203, 0.84, 1.28, 0.86);
  frond(142, 331, 1.05, -0.87, 1);
  frond(468, 231, 1, -1.19, 1);
  frond(34, 317, 0.88, 1.54, 0.83);
  blossom(125, 137, 0.997, -1.064);
  blossom(365, 342, 1.082, 2.48);
  blossom(310, 140, 0.543, -2.22, true);
  blossom(102, 364, 0.584, -1.44, true);
  blossom(424, 459, 0.398, -0.3);
  blossom(173, 23, 0.31, 1.4);
  return tile;
}

export function island(x, y, buttonArt) {
  islandTile ??= tropical();
  let u, v, shadow;
  if (y < 1005) {
    const face = x < 1024;
    const side = 480 - abs(x % 1024 - 512);
    const edge = face ? abs(x - 512) - 35 : 1024, h = 974 - y;
    u = face ? 0.68 * (x - 512) : 0.966 * x;
    v = 0.929 * y;
    shadow = seam(y - 32, x, true) + seam(side, y, true) + fold(h, x, 18);
    if (edge < 32) return [2, 1 + shadow + seam(edge, y, false) + seam(edge - 32, y, false)];
  } else if (x < 885) {
    const side = 414 - abs(x - 446);
    const h = 1990 - y;
    u = 0.863 * x;
    v = 0.355 * (y - 1000);
    shadow = seam(y - 1040, x, true) + seam(side, y, true) + seam((h - 155) * 0.67, x, true);
    if (h < 155) return [2, 1 + shadow + fold(h, x, 31)];
  } else if (x < 1350) {
    const d = min(1253 - x, x - 969, 1800 - y);
    u = 0.79 * x - 157;
    v = 0.71 * y - 188;
    shadow = seam(d, y, true) + stitch(d - 11, y);
    if (d < 12) return [2, 1 + shadow];
  } else return [1, buttonArt(x, y)[1]];
  const a = islandTile[(Math.floor(v) & 511) * 512 + (Math.floor(u) & 511)];
  return [a >> 12, (a & 4095) / 1024 + shadow];
}

// Linked strands of a cable, with alternating crossings down the column.
// Treat the outer and inner lines as separate strands of the same yarn.
function cable(u, y) {
  const cycle = 1 - abs((y + 77) % 154 - 77) / 38.5;
  const peak = 21.82 * cycle;
  const first = abs(u + peak), second = abs(u - peak);
  function twist(d) {
    const nap = 0.038 * wave(1.28 * d + y, 6.7);
    return nap + 0.135 * soft(d, 9.4) - 0.213 * soft(d - 7.42, 6.2);
  }
  const between = abs(u) < 13 && abs(cycle) < 0.24;
  const upper = (y + 38.5) % 154 < 77 ? first : second;
  return between ? twist(upper) : twist(min(first, second));
}

export function lilac(x, y) {
  const body = y < 1005;
  const u = body ? abs(x % 1024 - 512) : abs(x - 446);
  const side = (body ? 480 : 414) - u;
  const h = (body ? 974 : 1990) - y;
  const edge = y - (body ? 42 : 1040);
  const welt = body ? 103 : 150;
  const trim = edge < 171, rib = h < welt;
  if (trim || rib) {
    const height = trim ? edge : h;
    const line = trim ? height : height * 171 / welt;
    const stripe = trim ? abs(line - 39) < 4.26 || abs(line - 61) < 1.94 : abs(line - 146) < 3.59;
    const texture = 0.083 * wave(u, 15) - 0.022 * wave(u, 7.5);
    const hem = trim ? seam(height, x, false) : seam(h - welt, x, true) + seam(height, x, false);
    return [stripe ? 2 : 1, 1 + texture + hem - 0.13 * soft(169 - line, 13)];
  }
  const valley = 0.054 * wave(u, 16) - 0.02 * wave(u, 8);
  const border = seam(edge - 171, x, false) - 0.23 * soft(edge - 171, 26) + seam(h - welt, x, true);
  const flank = seam(side, y, false);
  const bar = body ? u - 112 * Math.round(u / 112) : x - 446;
  const pattern = abs(bar) < 35 ? cable(bar, y) : valley;
  const eye = abs(bar) + 0.68 * abs(38.5 - (y + 38.5) % 77) < 5.32;
  return [eye ? 2 : 0, 1 + pattern + border + flank];
}
