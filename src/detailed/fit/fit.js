import { finishCut } from "./tailoring.js";
import { hangTrousers } from "../../atelier-bottom-fit.js";
import { drapeWristwear } from "../../atelier-jewel-cuff.js";
import { seatHarness } from "./pack.js";
import { conform, skirts } from "./binding.js";
import { plantar, gaiter } from "./last.js";
import { drape } from "./drape.js";
import { press } from "./contact.js";
import { tailorPoncho, finishPoncho } from "./sleeves.js";
import { smooth, field, geometric, liftNormals } from "./warp.js";

function baseline(r, kit, body) {
  // Retain the original item's small local tucks and skin overrides. Carry
  // them onto the new split vertices by their two source parent indices.
  const c = kit.change;
  if (!c) return;
  const { POSITION: p, JOINTS_0: j, WEIGHTS_0: w, NORMAL: n } = body;
  const F = r.sex === "F",
    bind = r.grid;
  if (c.ix?.length) {
    const d = new Float32Array(p.length);
    const before = geometric(p, bind.faces);
    for (let a = 0; a < c.ix.length; a++) {
      const k = c.ix[a] * 3;
      d[k] = c.delta[3 * a];
      d[k + 1] = c.delta[3 * a + 1];
      d[k + 2] = c.delta[3 * a + 2];
    }
    if (F) {
      const ids = bind.links;
      for (let i = 0, l = bind.pos.length; i < ids.length; i += 2, l += 3) {
        for (let z = 0; z < 3; z++) d[l + z] = (d[ids[i] * 3 + z] + d[ids[i + 1] * 3 + z]) * 0.5;
      }
    }
    for (let i = 0; i < p.length; i++) p[i] += d[i];
    // Changes are limited to the older vertices. The added patch keeps the
    // authored curve normals on its interior.
    liftNormals(n, n, before, geometric(p, bind.faces));
  }
  if (c.ixw?.length) {
    for (let i = 0; i < c.ixw.length; i++) {
      const k = 4 * c.ixw[i];
      let spring = false;
      if (F) for (let a = k; a < k + 4; a++) spring ||= j[a] >= r.joints.count || r.joints.bust.has(j[a]);
      if (!spring)
        for (let a = 0; a < 4; a++) {
          j[k + a] = c.j[4 * i + a];
          w[k + a] = c.w[4 * i + a];
        }
    }
  }
}
function springs(r, g, src, part) {
  if (r.sex !== "F") return;
  const { WEIGHTS_0: w, JOINTS_0: j } = g;
  const factor = 0.37 + 0.63 * smooth(0, 500, r.values.bust);
  const pants = ["Bottoms", "InnerBottom", "Onepiece"].includes(part.slot) && !part.mat.extras?.mazatFabric?.skirt;
  const p = src.POSITION;
  for (let i = 0, k = 0; i < w.length; i += 4, k += 3) {
    if (factor < 1) {
      let center = -1;
      for (let x = i; x < i + 4; x++) if (j[x] === r.joints.chest) center = x;
      if (center >= 0)
        for (let x = i; x < i + 4; x++)
          if (r.joints.bust.has(j[x])) {
            w[center] += w[x] * (1 - factor);
            w[x] *= factor;
          }
    }
    if (!pants || !r.joints.extra.size || p[k + 1] > 0.925 || p[k + 1] < 0.5 || Math.abs(p[k]) > 0.2) continue;
    const y = p[k + 1],
      z = p[k + 2],
      x = Math.abs(p[k]),
      left = p[k] > 0;
    const seat = smooth(0.718, 0.793, y) * smooth(0.915, 0.825, y) * smooth(-0.04, -0.115, z) * smooth(0, 0.042, x);
    const leg = smooth(0.53, 0.65, y) * smooth(0.789, 0.71, y) * smooth(0.008, 0.065, x);
    if (seat < 0.02 && leg < 0.02) continue;
    const parent = seat > leg ? r.joints.hips : r.joints.thighs[left ? 0 : 1];
    const joint = r.joints.extra.get("Mazat_" + (left ? "L_" : "R_") + (seat > leg ? "Seat" : "Thigh"));
    if (joint == null) continue;
    let a = -1,
      b = -1;
    for (let t = i; t < i + 4; t++) {
      if (j[t] === parent) a = t;
      if (w[t] === 0) b = t;
    }
    if (a >= 0 && b >= 0) {
      const amount = Math.min(w[a] * 0.3, Math.max(0.145 * seat, 0.057 * leg));
      if (amount <= 0.001) continue;
      w[a] -= amount;
      w[b] = amount;
      j[b] = joint;
    }
  }
}
function moveRigid(part, p, field) {
  if (!part.rigid) return;
  const from = part.src.POSITION;
  const t = new Float64Array(3);
  for (const [start, end] of part.rigid) {
    let x = 0,
      y = 0,
      z = 0;
    if (start >= end || end * 3 > p.length) throw Error("Bad mount on " + part.key);
    for (let i = start * 3; i < end * 3; i += 3) {
      x += from[i];
      y += from[i + 1];
      z += from[i + 2];
    }
    const l = end - start;
    field.sample(x / l, y / l, z / l, t);
    for (let i = start * 3; i < end * 3; i += 3) {
      p[i] = from[i] + t[0];
      p[i + 1] = from[i + 1] + t[1];
      p[i + 2] = from[i + 2] + t[2];
    }
  }
}
// On these two garments the hood and shoulder cape are separate surfaces.
// A head-only binding pulls them apart when looking down and to one side,
// exposing the ends tucked inside. Keep the crown rigid. Ease the lower
// cloth onto the same neck and chest joints as the cape, across UV seams.
function seatMantle({ POSITION: p, JOINTS_0: j, WEIGHTS_0: w, t }, [head, neck, chest], leaves) {
  if (Math.min(head, neck, chest) < 0) return;
  let bottom = Infinity,
    top = -Infinity;
  const hood = new Set();
  for (const i of t) {
    if (j[4 * i] !== head || w[4 * i] < 0.99999) continue;
    const y = p[3 * i + 1];
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
    hood.add(i);
  }
  if (bottom >= top) return;
  for (const i of hood) {
    const h = (p[3 * i + 1] - bottom) / (top - bottom);
    // The leaf fringe stops higher at the shoulder than the rain hood.
    // Give its rear quarter a little overlap on a diagonal nod.
    if (leaves && p[i * 3 + 2] < 0) {
      const fade = Math.min(1, Math.max(0, (0.58 - h) / 0.32));
      const back = Math.min(1, -p[i * 3 + 2] / (0.24 * (top - bottom)));
      p[i * 3 + 1] -= 0.082 * (top - bottom) * back * fade * fade * (3 - 2 * fade);
    }
    const v = Math.min(1, Math.max(0, (h - 0.18) / 0.42));
    if (v === 1) continue;
    const k = 4 * i;
    const headWeight = v * v * (3 - 2 * v);
    const neckWeight = (1 - headWeight) * 0.64 * v;
    const weights = [
      [head, headWeight],
      [neck, neckWeight],
      [chest, 1 - headWeight - neckWeight],
    ];
    weights.sort((a, b) => b[1] - a[1]);
    for (const [c, [joint, weight]] of weights.entries()) {
      j[k + c] = joint;
      w[k + c] = weight;
    }
    w[k + 3] = 0;
  }
}

export function adapt(r, kit, skin, clothes) {
  if (!kit.parts.length) {
    baseline(r, kit, skin);
    return;
  }
  const cage = field(r, skin),
    layers = new Map();
  for (const part of kit.parts) if (!layers.has(part.row)) layers.set(part.row, drape(r, part, skin, cage));
  baseline(r, kit, skin);
  plantar(r, kit, skin);
  for (let i = 0; i < kit.parts.length; i++) {
    const part = kit.parts[i],
      src = part.src,
      g = clothes[i];
    if (!g || part.mesh !== 1 || !src) continue;
    const p = g.POSITION,
      base = src.POSITION,
      warp = layers.get(part.row);
    const change = new Float64Array(3);
    for (let k = 0; k < base.length; k += 3) {
      const x = base[k],
        y = base[k + 1],
        z = base[k + 2];
      warp.sample(x, y, z, change);
      p[k] = x + change[0];
      p[k + 1] = y + change[1];
      p[k + 2] = z + change[2];
    }
    // The loop scarf has an empty hood behind the neck. Let the fold
    // settle against the upper back so it can support long hair naturally.
    if (part.row.id === "Outerwear-Initial_015") {
      const unit = r.sex === "F" ? 1 : 7 / 6;
      for (let k = 2; k < p.length; k += 3) p[k] += 0.48 * Math.max(0, -p[k] - 0.115 * unit);
    }
    gaiter(r, kit, part, p);
    moveRigid(part, p, warp);
    g.WEIGHTS_0.set(src.WEIGHTS_0);
    g.JOINTS_0.set(src.JOINTS_0);
    springs(r, g, src, part);
    conform(r, kit, skin, g, part);
    skirts(r, kit, g, part);
  }
  press(r.sex, skin, kit.parts, clothes);
  seatHarness(r, skin, kit.parts, clothes);
  for (let i = 0; i < kit.parts.length; i++) {
    const part = kit.parts[i],
      src = part.src,
      g = clothes[i];
    if (!g || part.mesh !== 1 || !src) continue;
    const p = g.POSITION,
      base = src.POSITION;
    hangTrousers(r.sex, part.row.id, g, kit, skin);
    tailorPoncho(r.sex, part, g, r.joints);
    if (["Outerwear-Rain", "Outerwear-Ghillie", "Outerwear-Dusk", "Outerwear-Neko"].includes(part.row.id))
      seatMantle(g, kit.hoodJoints, part.row.id === "Outerwear-Ghillie");
    part.geom ??= geometric(base, src.t);
    liftNormals(src.NORMAL, g.NORMAL, part.geom, geometric(p, src.t));
    finishCut(r.sex, part.row.id, g);
    finishPoncho(r.sex, part, g);
  }
  drapeWristwear(kit.parts, clothes, skin);
}
