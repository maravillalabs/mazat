import { encode } from "fast-png";

const { PI, abs, cos, round, hypot, max, min } = Math;
const clamp = x => max(0, min(1, x));
const stripe = (x, w, aa = 0.18) => clamp((w * 0.5 - abs(x)) / aa + 0.5);
const fall = (x, w) => clamp(1 - abs(x) / w) ** 2;
const tile = (x, w) => x - round(x / w) * w;
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
function seam(dist, run, period = 2.7) {
  if (abs(dist) > 1) return 0;
  const hole = stripe(tile(run, period), period * 0.24);
  return -0.53 * hole * stripe(dist, 0.58) +
    (1 - hole) * (0.22 * stripe(dist + 0.17, 0.37) - 0.37 * stripe(dist - 0.13, 0.4));
}
function dotGrid(x, y, size, radius) {
  const u = tile(x, size), v = tile(y + size * round(x / size) * 0.5, size);
  const d = hypot(u, v);
  return 0.19 * stripe(d - radius - 0.14, 0.25) - 0.63 * stripe(d, 2 * radius);
}
function binding(d) {
  return -0.51 * stripe(d, 0.41) - 0.18 * fall(d, 1.52) + 0.21 * stripe(d - 0.47, 0.39);
}
function operaHand(x, z, palm) {
  let value = 1;
  if (!palm && x > 0 && x < 68) {
    const t = x / 65, s = z + 3.8 + 1.7 * t;
    const d = min(abs(s), abs(abs(s) - 5.5 - 9 * t));
    const strength = ease(x / 8) * ease((67 - x) / 7);
    value += strength * (binding(d - 0.97) - 0.24 * fall(d - 1.21, 2.1));
  }
  // A curved three-point seam at the thumb gusset.
  if (x > 3 && x < 67 && z > 9) {
    const d = z - (palm ? 12 : 26) - 0.008 * (x - 26) ** 2;
    value += (0.61 * binding(d) + 0.59 * seam(d + 1.32, x)) *
      ease((x - 3) / 11) * ease((62 - x) / 9);
  }
  return [0, value];
}

function sprintHand(x, z, palm) {
  if (x < -4) return [0, 1];
  let value = 1, zone = 0;
  if (palm) {
    // Reinforced suede islands wrap around the thumb pad and the heel.
    const inside = hypot((x - 31) / 21.3, (z - 19 + 0.48 * (x - 31)) / 14.1) - 1;
    const outside = hypot((x - 32) / 27.1, (z + 20 + 0.18 * (x - 32)) / 9.2) - 1;
    const grip = min(inside, outside) * 14;
    const base = 0.82 + 0.61 * dotGrid(x, z, 2.8, 0.48);
    if (grip < 0) value = base;
    value += binding(grip) + seam(grip + 1.72, x + 0.4 * z);
    const pad = max(abs(x - 74) - 9 + abs(z + 4) ** 2 / 288, abs(z + 5) - 29);
    if (pad < 0) value = 0.77 + 0.85 * dotGrid(x, z, 2.4, 0.49);
    value += 0.86 * binding(pad);
    if (pad < -1 && x > 77) value += 0.41 * stripe(tile(z, 4.2), 0.48);
  } else {
    const digit = z < -24 ? -32.2 : z < -6 ? -15.9 : z < 11 ? 2.1 : 20.3;
    const split = abs(z - digit);
    if (x > 55 && z < 30) {
      const d = x - 84 + 0.101 * (digit + 1) - 0.59 * split;
      const h = ease((7.9 - split) / 1.5);
      if (d < 0 && d > -6.5 && split < 6.8) zone = 1;
      value += h * (binding(d) + 0.9 * binding(d + 6.5));
      const dist = hypot(tile(x - 71.2, 3.7), z - digit);
      if (x < 77 && x > 65) value -= 0.62 * stripe(dist, 1.8);
      if (d > 3 && x < 101) value += 0.85 * dotGrid(x, z, 2.75, 0.48);
    }
    if (x > 11 && x < 70 && z > 16) {
      const d = z - 28 - 0.011 * (x - 26) ** 2;
      if (d > 0 && d < 4.7) zone = 1;
      value += binding(d) + binding(d - 4.7) + seam(d + 1.44, x);
    }
  }
  if (z > 34 && x < 74) {
    const cut = x * 0.75 + z * 0.66 - 64;
    if (cut > 0) value = 0.93 + dotGrid(x, z, 3, 0.54);
    value += binding(cut);
  }
  return [zone, value];
}

// Physical dimensions in millimetres. The forearm is rolled out along
// the inside seam. Keep the motif centred on the back of the wrist.
function operaArm(a, t) {
  let zone = 0, value = 1;
  const seamEdge = 31 * (PI - abs(a)), x = 23 * a;
  value += binding(seamEdge) * 0.64 + seam(seamEdge - 2, t) * 0.8;
  const y = 303 - t;
  if (y < 0) return [0, 0.47];
  if (y < 31) {
    const cut = y - 20 + 4 * ease(1 - abs(x) / 20);
    if (cut <= 0 && y > 1.3) zone = 1;
    if (abs(cut + 1.44) < 0.7 || y < 1.3) zone = 2;
    value += binding(cut) + seam(cut - 1.79, 45 * a) +
      binding(y - 1.4) + 0.78 * seam(y - 3.44, 44 * a);
    const shape = abs(tile(a * 40, 80 * PI / 28)) + abs(y - 9.6) * 0.8;
    if (shape < 1.01 || abs(shape - 3.63) < 0.37) zone = 2;
    value += -0.28 * stripe(shape - 4.14, 0.33);
  }
  if (abs(x) < 17 && t < 103) {
    const d = max(abs(x) - 7.5, (abs(t - 48.5) - 22.4 + abs(x) * 0.88) / 1.36);
    if (d < 0) zone = 1;
    if (abs(d + 0.86) < 0.34) zone = 2;
    value += binding(d) + 0.81 * seam(d - 1.26, t);
    const stud = hypot(x, tile(t - 48.5, 11.5));
    if (abs(t - 48.5) < 17.25) value -= 0.51 * fall(stud - 2.42, 3.7);
  }
  return [zone, value];
}

function sprintArm(a, t) {
  let zone = 0, value = 1;
  const x = a * 23;
  if (t > 60) return [0, 0.45];
  if (t > 26 && t < 31) zone = 1;
  if (t > 34 && t < 55) {
    value = 0.86 + 0.115 * cos(x * 4.7);
    if (t > 43 && t < 46.6) zone = 1;
    if (t > 48.3 && t < 49.1) zone = 2;
  }
  value += binding(t - 26) + binding(t - 31) + binding(t - 34) + binding(t - 55) +
    seam(t - 36.4, x) + seam(t - 53, x) + seam(t - 57.3, x) - 0.36 * stripe(t - 59.8, 0.67);
  return [zone, value];
}

function pad(u, v, tab) {
  const x = u * (tab ? 54 : 62), y = v * (tab ? 21.4 : 42);
  const d = min(x, y, (1 - u) * (tab ? 54 : 62), (1 - v) * (tab ? 21.4 : 42));
  let zone = 0, value = 1;
  if (tab) {
    zone = 1;
    if (x < 8 || x > 49) zone = 0;
    if (x >= 8 && x < 9.5) zone = 2;
    if (d > 3.7 && x > 12 && x < 44) {
      const dist = x - 0.57 * y;
      if ((dist > 18 && dist < 24) || (dist > 27 && dist < 29)) zone = 2;
      if (dist <= 12) value += 0.61 * dotGrid(x, y, 2.2, 0.37);
    }
    value += binding(x - 8) + binding(x - 49);
  } else {
    // Ventilated back, with a swept edge inset and contrasting piping.
    const a = y - (13 - 0.17 * x);
    const b = y - (32 + 0.11 * x);
    const wing = min(a, -b);
    if (wing < 0) zone = 1;
    if (wing > -3.9 && wing < -2.64) zone = 2;
    if (wing > 2.4 && d > 5.4) value += dotGrid(x, y, 3.1, 0.71);
    value += binding(wing) + 0.74 * seam(wing - 1.61, x) + binding(wing + 4.43);
  }
  if (d < 1) zone = 0;
  value += binding(d - 0.7) + seam(d - 2.24, x + y) - 0.11 * fall(d - 2.24, 1);
  return [zone, value];
}

const tones = [0.33, 0.5, 0.65, 0.82, 1, 1.23, 1.53, 1.86];
function sample(x, y, opera) {
  if (y < 724) {
    const hand = opera ? operaHand : sprintHand;
    return hand((x % 1024 - 128) / 4.95, (y - 246) / 4.95, x > 1024);
  }
  if (y > 1936) {
    const zone = max(0, min(2, Math.floor((x - 40) / 618)));
    return [zone, tones[max(0, min(7, round((x - zone * 618 - 128) / 60)))]];
  }
  if (y > 1814) {
    if (y < 1856) return [0, 0.65];
    if (y < 1870) return [1, 1];
    if (y < 1881) return [0, 1.09];
    return [0, 0.46];
  }
  if (!opera && y > 1480)
    return pad((x % 1024 - 32) / 960, (y - 1514) / 270, x > 1024);
  const a = (x - 1024) / 992 * PI;
  return opera ? operaArm(a, 12 + 291 * (y - 754) / 1030)
    : sprintArm(a, 12 + 48 * (y - 754) / 692);
}

export function gloveArt(palette, opera) {
  const size = 2048;
  const colors = palette.map(hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16)));
  const zones = new Uint8Array(size * size);
  const map = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [zone, value] = sample(x + 0.5, y + 0.5, opera);
      const k = y * size + x;
      zones[k] = zone + 1;
      for (let c = 0; c < 3; c++) map[k * 3 + c] = min(255, round(colors[zone][c] * max(0.27, value)));
    }
  }
  const png = (data, channels) => Buffer.from(encode({ width: size, height: size, data, channels }));
  return { map: png(map, 3), zone: png(zones, 1) };
}
