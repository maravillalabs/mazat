// Millimetres in the common bind frame. The knot has to span the gap
// between collar points. The blade follows the chest down to the waist.
import { stream, syncBounds } from "./fit.js";
import { project, rows, columns, ring, centerZ, start, step } from "./layers.js";

const profile = [
  // Height, Astrid and Rimor stand-off from the centre plane
  [880, 146, 128], [940, 140, 120], [990, 135, 112], [1040, 134, 109],
  [1080, 136, 109], [1110, 141, 109], [1135, 143, 108], [1155, 139, 103],
  [1175, 128, 94], [1190, 113, 82], [1210, 88, 65], [1240, 56, 42],
  [1260, 38, 31], [1280, 30, 25], [1310, 23, 20],
];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export function shirtFront(male, y) {
  const k = male ? 2 : 1;
  let i = 1;
  while (i + 1 < profile.length && y > profile[i][0]) i++;
  const a = profile[i - 1], b = profile[i];
  return a[k] + (b[k] - a[k]) * clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
}

const lift = 0.26;
const magnify = 1.5;
function projection(model, maps, rig) {
  const scale = rig === "Rimor" ? 1.17 : 1;
  const surface = new Float32Array(rows * columns);
  let neck, mounts;
  for (const mesh of model.doc.meshes) {
    for (const q of mesh.primitives) {
      const m = model.doc.materials[q.material], fabric = m.extras?.mazatFabric;
      if (fabric?.slot === "AccessoryNeck") {
        neck = q;
        mounts = model.mounts?.[fabric.key];
        continue;
      }
      const skin = /_Body_\d+_SKIN/.test(m.name);
      if (!skin && !["Tops", "InnerTop", "Onepiece"].includes(fabric?.slot)) continue;
      // Centre the existing garment rasterizer on the neck. Its origin must
      // sit behind both the collar and lapels, including the open V.
      const pos = stream(model, q.attributes.POSITION).slice();
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] *= magnify / scale;
        pos[i + 1] = pos[i + 1] / scale - lift;
        pos[i + 2] = (pos[i + 2] / scale + 0.024) * magnify + centerZ;
      }
      project(surface, {
        pos, index: stream(model, q.indices), uv: stream(model, q.attributes.TEXCOORD_0),
        map: skin ? null : maps.get(q.material),
      }, 1);
    }
  }
  return { neck, mounts, surface, scale };
}

// Expand the band as one oval above a closed collar. Over an open
// neckline the lapels can cover the sides of the band instead.
function fitChoker(model, neck, mounts, surface, scale, male) {
  const at = (y, quarter = 0) => surface[Math.round(ring(y - lift)) * columns +
    quarter * columns / 4] * 1000 / magnify;
  const front = Math.max(at(1.296), at(1.29)), side = at(1.296, 1), back = at(1.302, 2);
  if (front < 34 && back < (male ? 44 : 39) && side < (male ? 41 : 30)) return;
  const open = side > (male ? 48 : 38) && front < 36;
  const sx = open ? (male ? -8.6 : -4.6) : clamp(side - (male ? 39 : 28), 0, 20);
  const f = open ? 0 : clamp(front + 5 - (male ? 40 : 36), 1.4, 24);
  const b = open ? -1 : clamp(back + 5 - (male ? 47 : 42), 0, 16);
  const attr = neck.attributes.POSITION, p = stream(model, attr);
  const weights = stream(model, neck.attributes.WEIGHTS_0);
  const hinge = male ? 1.286 : 1.289;
  const fixed = 3 * (mounts?.[0]?.[0] ?? Infinity);
  for (let i = 0; i < p.length; i += 3) {
    // A stiff high collar moves mostly with the upper chest. The baker
    // reserves weight 0 for that bone and weight 3 for the neck.
    if (f > 0) {
      const k = i / 3 * 4;
      const transfer = weights[k + 3] * clamp(f * 0.038, 0, 0.60) *
        clamp((p[i + 2] / scale + 0.045) / 0.047, 0, 1);
      weights[k] += transfer;
      weights[k + 3] -= transfer;
    }
    if (i >= fixed) {
      const y = p[i + 1] / scale, z = p[i + 2] / scale;
      if (open && y < hinge) {
        const t = clamp((hinge - y) / 0.009, 0, 1);
        p[i] *= 1 - 0.38 * t;
        p[i + 1] += scale * (hinge - y) * 0.36;
        p[i + 2] -= scale * (z - 0.012) * 0.35 * t;
      } else if (f > 0) p[i + 2] += scale * 0.1 * clamp(hinge - y, 0, 0.025);
      p[i + 2] += scale * 0.001 * f;
      continue;
    }
    const x = p[i], z = p[i + 2] + 0.024 * scale;
    const r = Math.hypot(x, z);
    p[i] += scale * 0.001 * sx * x / r;
    p[i + 2] += scale * 0.001 * (z < 0 ? b : f) * z / r;
  }
  syncBounds(model.doc.accessors[attr], p);
}

export function fitNeckwear(model, maps, rig, id) {
  if (!/^AccessoryNeck-(Pennant|Accord|Signet|Vesper|Nocturne|Asteria)$/.test(id)) return;
  const { neck, mounts, surface, scale } = projection(model, maps, rig);
  if (!neck) return;
  const male = rig === "Rimor";
  if (id === "AccessoryNeck-Asteria") return fitChoker(model, neck, mounts, surface, scale, male);
  const halfWidth = id === "AccessoryNeck-Signet" ? 29 : 57;
  const offsets = new Float32Array(rows);
  for (let j = 0; j < rows; j++) {
    const y = 1000 * (start + lift + j * step);
    let support = 0;
    for (let k = -17; k <= 17; k++) {
      const r = surface[j * columns + (columns + k) % columns] * 1000 / magnify;
      const angle = Math.PI * 2 * k / columns;
      if (Math.abs(r * Math.sin(angle)) > halfWidth) continue;
      support = Math.max(support, r * Math.cos(angle) - 24);
    }
    offsets[j] = clamp(support - shirtFront(male, y), -21, 42);
  }
  // Bridge the gap over a placket or zipper. A single change in depth
  // across the width keeps a loop from taking on the shape of a button.
  const ease = offsets.map((_, i) => {
    let peak = -Infinity, total = 0;
    for (let k = -3; k <= 3; k++) {
      const d = offsets[clamp(i + k, 0, rows - 1)];
      peak = Math.max(peak, d - k * k * 0.74);
      total += d;
    }
    return 0.68 * peak + 0.32 * total / 7;
  });
  const delta = (y, z) => {
    const row = clamp(ring(Math.min(y, 1.271) - lift), 0, rows - 1.0001);
    const i = Math.floor(row), a = row - i;
    return ((1 - a) * ease[i] + a * ease[i + 1]) * clamp((z + 0.018) / 0.053, 0, 1);
  };
  const attr = neck.attributes.POSITION;
  const p = stream(model, attr);
  const dz = new Float32Array(p.length / 3);
  for (let i = 0; i < dz.length; i++)
    dz[i] = delta(p[3 * i + 1] / scale, p[3 * i + 2] / scale) * scale * 0.001;
  for (const [a, b] of mounts ?? []) {
    let sum = 0;
    for (let i = a; i < b; i++) sum += dz[i];
    dz.fill(sum / (b - a), a, b);
  }
  for (let i = 0; i < dz.length; i++) p[3 * i + 2] += dz[i];
  syncBounds(model.doc.accessors[attr], p);
}
