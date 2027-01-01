// Detailed sleeves finish their last folds after the common limb fit.
// Sample that final surface in each cuff's own fitted arm frame.
import { limbColumns as count, limbRows as rows, projectLimb, limbLocal } from "./limb-fit.js";
import { geometric, liftNormals } from "./detailed/fit/warp.js";

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const cell = (a, t) => (a + count) % count + clamp(t, 0, rows - 1) * count;

function armFrame(side, cuff, skin) {
  let start = Infinity, end = -Infinity;
  for (let i = 0; i < cuff.length; i += 3) {
    const x = side * cuff[i] * 1000;
    if (x <= 0) continue;
    start = Math.min(start, x);
    end = Math.max(end, x);
  }
  if (start > end) return;
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < skin.length; i += 3) {
    const x = side * skin[i] * 1000;
    if (x < start - 5 || x > end + 5) continue;
    y0 = Math.min(y0, skin[i + 1]);
    y1 = Math.max(y1, skin[i + 1]);
    z0 = Math.min(z0, skin[i + 2]);
    z1 = Math.max(z1, skin[i + 2]);
  }
  if (!(y0 < y1)) return;
  return { arm: true, factor: 1, start, end, cx: 500 * (y0 + y1), cz: 500 * (z0 + z1) };
}

// Spread a folded seam across neighbouring rays before interpolation.
// Smooth twice across the width and around the circumference, leaving
// enough room for the ends of a rigid clasp on the outside of a curve.
function smooth(data, da, dt) {
  const spread = data.map((v, i) => {
    const x = i % count, y = (i - x) / count;
    let peak = v;
    for (let k = -8; k <= 8; k++)
      peak = Math.max(peak, data[cell(x + da * k, y + dt * k)] - 0.29 * k * k);
    return peak;
  });
  return spread.map((v, i) => {
    const x = i % count, y = (i - x) / count;
    const at = (k) => spread[cell(x + da * k, y + dt * k)];
    return (6 * v + 4 * (at(1) + at(-1)) + at(2) + at(-2)) / 16;
  });
}

function seat(side, frame, sleeves, p, target) {
  const surface = new Float32Array(rows * count);
  for (const sleeve of sleeves) projectLimb(surface, frame, side, sleeve);
  if (!surface.some(Boolean)) return;
  const offsets = new Float32Array(surface.length).fill(-5.5);
  const points = [];
  for (let i = 0; i < p.length; i += 3) {
    if (side * p[i] <= 0) continue;
    const q = limbLocal(p, i, frame);
    if (q.r < 5) continue;
    points.push({ ...q, i });
    const k = cell(Math.round(q.a), Math.round(q.t));
    if (surface[k]) offsets[k] = Math.max(offsets[k], Math.min(13, surface[k] + 2.92 - q.r));
  }
  const delta = smooth(smooth(offsets, 1, 0), 0, 1);
  for (const { i, u, z, r, a, t } of points) {
    const x = Math.floor(a), y = Math.floor(t);
    const f = a - x, g = t - y;
    const line = (j) => (1 - f) * delta[cell(x, j)] + f * delta[cell(x + 1, j)];
    const d = ((1 - g) * line(y) + g * line(y + 1)) / (1000 * r);
    target[i + 1] += u * d;
    target[i + 2] += z * d;
  }
  return true;
}

// Some long shirt sleeves are weighted to a thumb at the opening. A
// closing fist can then pull the shirt back through the wrap. Secure the
// folded end on this side to the same forearm joint as its fitted cuff.
function holdSeam(side, frame, gear, sleeves) {
  const vertex = gear.POSITION.findIndex((x, i) => i % 3 === 0 && side * x > 0) / 3;
  const forearm = gear.JOINTS_0[vertex * 4];
  for (const { p, top, key, joints, weights } of sleeves) {
    if (!top) continue;
    for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
      const x = 1000 * p[i] * side;
      if (x < frame.start - 72 || x > frame.end + 54) continue;
      const u = 1000 * p[i + 1] - frame.cx, z = 1000 * p[i + 2] - frame.cz;
      const radius = Math.hypot(u, z);
      if (radius > 87 || radius < 8) continue;
      // The school blazer encloses an independent white shirt. Stop the
      // compressed shirt folds from breaking the jacket's outer surface.
      if (key === "Tops-023.0") {
        const tuck = clamp(Math.min(x - frame.start + 72, frame.end + 54 - x) / 40, 0, 1);
        p[i + 1] -= 0.0032 * tuck * u / radius;
        p[i + 2] -= 0.0032 * tuck * z / radius;
      }
      if (x < frame.start) continue;
      joints[j] = forearm;
      joints[j + 1] = joints[j + 2] = joints[j + 3] = 0;
      weights[j] = 1;
      weights[j + 1] = weights[j + 2] = weights[j + 3] = 0;
    }
  }
}

export function drapeWristwear(parts, clothes, skin) {
  const pieces = [], sleeves = [];
  for (const [i, part] of parts.entries()) {
    if (!clothes[i]) continue;
    if (/^AccessoryArm-(Rivet|Corolla|Taffeta|Remedy)$/.test(part.row.id)) pieces.push(i);
    if (["Tops", "InnerTop", "Onepiece", "Outerwear"].includes(part.slot))
      sleeves.push({ p: clothes[i].POSITION, t: clothes[i].t, uv: clothes[i].TEXCOORD_0,
        png: part.sleeve, top: part.slot === "Tops", key: part.key,
        joints: clothes[i].JOINTS_0, weights: clothes[i].WEIGHTS_0 });
  }
  if (!sleeves.length) return;
  for (const i of pieces) {
    const { POSITION: p, NORMAL: n, t } = clothes[i];
    const target = p.slice();
    let changed = false;
    for (const side of [-1, 1]) {
      const frame = armFrame(side, p, skin.POSITION);
      if (!frame || !seat(side, frame, sleeves, p, target)) continue;
      holdSeam(side, frame, clothes[i], sleeves);
      changed = true;
    }
    if (!changed) continue;
    // Keep the pearl spheres and facets of the stones rigid.
    for (const [start, end] of parts[i].rigid ?? []) {
      const offset = [0, 0, 0];
      for (let j = 3 * start; j < 3 * end; j++) offset[j % 3] += (target[j] - p[j]) / (end - start);
      for (let j = 3 * start; j < 3 * end; j++) target[j] = p[j] + offset[j % 3];
    }
    liftNormals(n, n, geometric(p, t), geometric(target, t));
    p.set(target);
  }
}
