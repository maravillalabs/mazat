import { stream, syncBounds } from "./fit.js";
import { coverage } from "./layers.js";

// These accessories have a fitted, two-sided skin envelope. Measure the
// extra space occupied by visible fabric, independently on each limb.
// Distances are millimetres in bind space before physique deformation.
const pieces = {
  "AccessoryArm-Rivet": "wrist",
  "AccessoryArm-Remedy": "wrist",
  "AccessoryArm-Taffeta": "wrist",
  "AccessoryArm-Corolla": "watch",
  "AccessoryLeg-Relay": "thigh",
  "AccessoryLeg-Drop": "thigh",
  "AccessoryLeg-Aster": "thigh",
  "AccessoryLeg-Pulse": "shin",
  "AccessoryArm-Orbit": "watch",
  "AccessoryArm-Tempo": "wrist",
  "AccessoryArm-Kite": "bell",
  "AccessoryShoulder-Aegis": "shoulder",
};
// A dress has one skirt spanning both legs. Only project outfits whose
// trousers actually wrap each thigh, or the bands would stretch to the hem.
const trouserSuits = new Set([
  "Onepiece-Overalls", "Onepiece-Relay", "Onepiece-Flier",
  "Onepiece-109", "Onepiece-110", "Onepiece-Aviator", "Onepiece-a5920488d270de9b",
  "Onepiece-Initial_1001", "Onepiece-Initial_1002",
]);

function profile(kind, male) {
  const leg = kind === "thigh" || kind === "shin";
  const arm = !leg;
  const factor = male ? (leg ? 1.18 : 1.25) : 1;
  const [start, end, cx, cz, limit] = {
    thigh: [602, 697, male ? 87 : 81, -3, 45],
    shin: [219, 450, male ? 93 : 81, male ? -46 : -40, 36],
    watch: [451, 491, male ? 1431 : 1234, -28, 47],
    wrist: [399, 495, male ? 1431 : 1234, -28, 47],
    bell: [325, 496, male ? 1431 : 1233, -29, 49],
    shoulder: [135, 232, male ? 1419 : 1225, -21, 29],
  }[kind];
  return { kind, leg, arm, start, end, cx, cz, limit, factor };
}

const count = 48;
const rows = 13;
const wrap = (k) => (k + count) % count;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const angle = (x, z) => Math.atan2(z, x) * count / (Math.PI * 2);
function local(p, i, { arm, cx, cz, start, end, factor }) {
  const x = 1000 * Math.abs(p[i]);
  const y = 1000 * p[i + 1];
  const u = (arm ? y : x) - cx;
  const z = 1000 * p[i + 2] - cz;
  const t = ((arm ? x : y) / factor - start) * (rows - 1) / (end - start);
  return { a: angle(u, z), t, u, z, r: Math.hypot(u, z) };
}

// A visible triangle can span a whole band, even if none of its vertices
// are in the band. Rasterize its interior instead of taking vertex maxima.
function project(out, frame, side, part) {
  const { p, t, uv, png } = part;
  const vertices = [];
  for (let j = 0; j < p.length; j += 3) {
    if (p[j] * side < 0) continue;
    const axis = (frame.arm ? Math.abs(p[j]) : p[j + 1]) * 1000 / frame.factor;
    if (axis < frame.start - 165 || axis > frame.end + 165) continue;
    const point = local(p, j, frame);
    if (point.r < 8 || point.r > 140) continue;
    vertices[j / 3] = point;
  }
  for (let i = 0; i < t.length; i += 3) {
    const a = vertices[t[i]], b = vertices[t[i + 1]], c = vertices[t[i + 2]];
    if (!a || !b || !c) continue;
    const top = Math.max(0, Math.ceil(Math.min(a.t, b.t, c.t)));
    const end = Math.min(rows - 1, Math.floor(Math.max(a.t, b.t, c.t)));
    if (top > end) continue;
    const bx = b.a - a.a - count * Math.round((b.a - a.a) / count);
    const cx = c.a - a.a - count * Math.round((c.a - a.a) / count);
    const by = b.t - a.t, cy = c.t - a.t;
    const det = bx * cy - cx * by;
    if (Math.abs(det) < 1e-6) continue;
    const x0 = Math.ceil(a.a + Math.min(0, bx, cx));
    const x1 = Math.floor(a.a + Math.max(0, bx, cx));
    for (let y = top; y <= end; y++)
      for (let x = x0; x <= x1; x++) {
        const v = ((x - a.a) * cy - (y - a.t) * cx) / det;
        const w = ((y - a.t) * bx - (x - a.a) * by) / det;
        const u = 1 - v - w;
        if (Math.min(u, v, w) < -1e-6) continue;
        const r = u * a.r + v * b.r + w * c.r;
        const k = wrap(x) + y * count;
        if (r <= out[k]) continue;
        if (png) {
          part.visible ??= coverage(png);
          const tex = (j) => u * uv[2 * t[i] + j] + v * uv[2 * t[i + 1] + j] + w * uv[2 * t[i + 2] + j];
          if (!part.visible(tex(0), tex(1))) continue;
        }
        out[k] = r;
      }
  }
}

// A wrap binds the loose fabric underneath it. Expanding a cuff around
// the widest fold instead can turn it into a cone with holes at the back.
// Use the skin profile for this limb, easing into the free sleeve on each
// side of the cuff. Preserve the order of multiple layers at the seam.
function gatherSleeve(frame, side, support, skin) {
  const { start, end, kind, factor } = frame;
  const seen = new Set();
  for (const { p, skin: body, accessor } of support) {
    if (body || seen.has(accessor)) continue;
    seen.add(accessor);
    let changed = false;
    for (let i = 0; i < p.length; i += 3) {
      const x = side * p[i] * 1000 / factor;
      const t = clamp(Math.min(x - start + 68, end + 58 - x) / 54, 0, 1);
      if (!t) continue;
      const q = local(p, i, frame);
      if (q.r < 20 || q.r > 140) continue;
      const row = clamp(Math.round(q.t), 0, rows - 1);
      const radius = skin[row * count + wrap(Math.round(q.a))];
      if (!radius) continue;
      const ease = kind === "bell" ? 9 + 10 * (row / (rows - 1)) ** 2 : 6;
      const extra = q.r - radius - ease * factor;
      if (extra <= 0) continue;
      const pull = (extra - 6 * Math.tanh(extra / 6)) * t * t * (3 - 2 * t) / q.r;
      p[i + 1] -= q.u * pull / 1000;
      p[i + 2] -= q.z * pull / 1000;
      changed = true;
    }
    if (changed) syncBounds(accessor, p);
  }
}

function clearance(frame, side, support) {
  const skin = new Float32Array(count * rows);
  const cloth = new Float32Array(count * rows);
  for (const layer of support) if (layer.skin) project(skin, frame, side, layer);
  if (frame.arm && frame.kind !== "shoulder") gatherSleeve(frame, side, support, skin);
  for (const layer of support) if (!layer.skin) project(cloth, frame, side, layer);
  // Transfer broad fabric ease, with a short falloff across UV seams and
  // shirt hems. Preserve the stand-off between adjacent straps and hardware.
  const delta = new Float32Array(count * rows);
  const shoulder = frame.kind === "shoulder";
  // The outer rim on a wrist wrap also has to clear a folded cuff seam.
  const margin = shoulder ? 0 : !frame.arm ? 1.5 : frame.kind === "wrist" ? 5.1 : frame.kind === "watch" ? 3.6 : 2.4;
  for (let k = 0; k < delta.length; k++) {
    if (!skin[k] || !cloth[k]) continue;
    // A bell already flares at the wrist. Retain the curve without
    // adding the full thickness of the inner cuff at the open end.
    const ease = frame.kind === "bell" ? 17 * (Math.floor(k / count) / (rows - 1)) ** 1.85 : 0;
    const lift = clamp(cloth[k] - skin[k] + margin - ease, 0, frame.limit);
    if (!lift) continue;
    const col = k % count;
    const row = (k - col) / count;
    for (let t = Math.max(0, row - 3); t <= Math.min(rows - 1, row + 3); t++) {
      for (let d = -3; d <= 3; d++) {
        const off = t * count + wrap(col + d);
        delta[off] = Math.max(delta[off], lift - 0.66 * Math.abs(row - t) - 0.62 * Math.abs(d));
      }
    }
  }
  return (x, y) => {
    const i = Math.floor(x), a = x - i;
    const f = clamp(y, 0, rows - 1.00001), j = Math.floor(f), b = f - j;
    const left = wrap(i) + j * count, right = wrap(i + 1) + j * count;
    return ((1 - b) * (delta[left] * (1 - a) + delta[right] * a) +
      b * (delta[left + count] * (1 - a) + delta[right + count] * a)) / 1000;
  };
}

// Measure before fitWaist removes hidden skin triangles at the upper thigh.
export function fitLimbGear(model, maps, rig) {
  const { doc } = model;
  const gear = [], supports = [];
  for (const mesh of doc.meshes)
    for (const prim of mesh.primitives) {
      const mat = doc.materials[prim.material];
      const f = mat.extras?.mazatFabric;
      const id = f?.key?.split(".")[0];
      const kind = pieces[id];
      if (kind) {
        gear.push({ kind, prim, mounts: model.mounts?.[f.key] ?? [] });
        continue;
      }
      const skin = /_Body_\d+_SKIN/.test(mat.name);
      const arm = ["Tops", "Outerwear", "InnerTop", "Onepiece"].includes(f?.slot);
      const leg = (f?.slot === "Bottoms" && !f.skirt) || trouserSuits.has(id);
      if (skin || arm || leg) supports.push({ skin, arm, leg, prim });
    }
  if (!gear.length) return;
  // The detailed fitting pass runs after skinning. Keep its cuff samples
  // on the same opaque sleeve panels as the initial fit, including when a
  // short shirt shares the geometry of a long-sleeved pattern.
  if (gear.some(g => g.kind === "wrist" || g.kind === "watch")) {
    model.sleeveMaps = new Map();
    for (const { arm, prim } of supports)
      if (arm && maps.has(prim.material)) model.sleeveMaps.set(prim.material, maps.get(prim.material));
  }
  // The seamless bodysuit can replace the material on part of the skin
  // rather than add a separate shell. Both subsets share one position
  // stream. Count both in the same body envelope.
  const body = new Set(supports.filter((p) => p.skin).map((p) => p.prim.attributes.POSITION));
  for (const part of supports) {
    if (!body.has(part.prim.attributes.POSITION)) continue;
    part.skin = true;
    part.arm = part.leg = false;
  }
  const frames = new Map();
  for (const { kind, prim, mounts } of gear) {
    const frame = profile(kind, rig === "Rimor");
    const group = frame.arm ? "arm" : "leg";
    if (!frames.has(group)) {
      const layers = supports.filter((p) => p[group]);
      if (!layers.length) continue;
      // Decode a sleeve or trouser mask just once for the whole outfit.
      frames.set(group, [...layers, ...supports.filter((p) => p.skin)].map(({ prim, skin }) => ({
        accessor: doc.accessors[prim.attributes.POSITION],
        p: stream(model, prim.attributes.POSITION),
        t: stream(model, prim.indices),
        uv: stream(model, prim.attributes.TEXCOORD_0),
        png: !skin && maps.get(prim.material),
        skin,
      })));
    }
    const support = frames.get(group);
    const a = prim.attributes.POSITION;
    const p = stream(model, a);
    const next = p.slice();
    for (const side of [-1, 1]) {
      const { min, max } = doc.accessors[a];
      if (side > 0 ? max?.[0] <= 0 : min?.[0] >= 0) continue;
      const lift = clearance(frame, side, support);
      for (let i = 0; i < p.length; i += 3) {
        if (p[i] * side < 0) continue;
        const { u, z, r, a, t } = local(p, i, frame);
        if (r < 1) continue;
        const d = lift(a, t) / r;
        if (frame.arm) next[i + 1] += u * d;
        else next[i] = side * Math.max(0.002, Math.abs(p[i]) + u * d);
        next[i + 2] += z * d;
      }
    }
    // Preserve watch faces and rigid pouches with one offset per mount.
    for (const [start, end] of mounts) {
      const offset = [0, 0, 0];
      for (let i = 3 * start; i < 3 * end; i++) offset[i % 3] += (next[i] - p[i]) / (end - start);
      for (let i = 3 * start; i < 3 * end; i++) next[i] = p[i] + offset[i % 3];
    }
    p.set(next);
    syncBounds(doc.accessors[a], p);
  }
}

export { count as limbColumns, rows as limbRows, project as projectLimb, local as limbLocal };
