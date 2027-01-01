import { smooth } from "./warp.js";
// Several legacy garments are body UV shells. Find their corresponding
// anatomical vertices once in donor space. Two sides of a seam must share
// skinning as well as position or a bend opens a gap between them.
const tables = {};
const key = (x, y, z) => x + 256 * (y + 256 * z);
function bindTable(s, a) {
  if (tables[s]) return tables[s];
  const p = a.pos;
  const u = 1 / (0.027 * a.scale),
    buckets = new Map();
  for (const i of a.visible) {
    const k = 3 * i,
      h = key(Math.floor(p[k] * u), Math.floor(p[k + 1] * u), Math.floor(p[k + 2] * u));
    if (!buckets.has(h)) buckets.set(h, []);
    buckets.get(h).push(i);
  }
  return (tables[s] = { buckets, u, p });
}
function match(s, body, src) {
  const { buckets, u, p } = bindTable(s, body.grid);
  const n = src.POSITION.length / 3,
    links = new Int32Array(n);
  const uv = src.TEXCOORD_0,
    v = src.POSITION,
    b = body.TEXCOORD_0;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    const q = i * 3,
      x = v[q],
      y = v[q + 1],
      z = v[q + 2];
    const h = key(Math.floor(x * u), Math.floor(y * u), Math.floor(z * u));
    let best = 0.045 ** 2,
      id = -1;
    for (let a = -1; a <= 1; a++)
      for (let c = -1; c <= 1; c++)
        for (let d = -1; d <= 1; d++) {
          const cells = buckets.get(h + key(a, c, d));
          if (!cells) continue;
          for (const vi of cells) {
            const q = vi * 3;
            const du = uv[i * 2] - b[vi * 2],
              dv = uv[i * 2 + 1] - b[vi * 2 + 1];
            const diff =
              (p[q] - x) ** 2 +
              (p[q + 1] - y) ** 2 +
              (p[q + 2] - z) ** 2 +
              Math.min(0.00025, (du ** 2 + dv ** 2) * 0.31);
            if (diff < best) {
              id = vi;
              best = diff;
            }
          }
        }
    if (id >= 0 && Math.abs(uv[i * 2] - b[id * 2]) + Math.abs(uv[i * 2 + 1] - b[id * 2 + 1]) < 0.00015) hit++;
    links[i] = id;
  }
  return hit > 0.65 * n ? links : null;
}
const memo = new WeakMap();
export function conform(r, kit, skin, g, part) {
  const src = part.src,
    w = g.WEIGHTS_0,
    j = g.JOINTS_0;
  if (!["Tops", "Onepiece", "Bottoms", "InnerBottom", "InnerTop"].includes(part.slot)) return;
  const s = r.sex;
  if (src.POSITION.length === 5035 * 3) {
    if (!memo.has(src.POSITION)) memo.set(src.POSITION, match(s, skin, src));
    const links = memo.get(src.POSITION);
    if (!links) return;
    for (let i = 0; i < links.length; i++) {
      const a = links[i];
      if (a < 0) continue;
      const y = src.POSITION[3 * i + 1] / (s === "F" ? 1 : 1.166);
      if (part.slot === "Tops" && y < 0.94) continue;
      if (part.slot === "Onepiece" && y > 0.966 && /skirt|dress/i.test(part.row.name)) continue;
      for (let t = 0; t < 4; t++) {
        w[4 * i + t] = skin.WEIGHTS_0[4 * a + t];
        j[4 * i + t] = skin.JOINTS_0[4 * a + t];
      }
    }
  } else if (part.slot === "Bottoms" && part.key?.startsWith("Bottoms-003.")) {
    // Match the outside of the hip to its own upper leg. Preserve the bridge
    // between legs and the waistband shared by the shirt unless near a thigh.
    const unit = s === "F" ? 1 : 1.166;
    for (let a = 0; a < w.length; a += 4) {
      const k = a * 0.75,
        y = src.POSITION[k + 1] / unit,
        x = src.POSITION[k] / unit;
      const t = smooth(0.858, 0.755, y) * smooth(0.015, 0.093, Math.abs(x)) * smooth(0.59, 0.708, y);
      if (t <= 0) continue;
      const side = r.joints.thighs[x > 0 ? 0 : 1];
      const other = r.joints.thighs[x > 0 ? 1 : 0];
      let target = -1;
      for (let i = a; i < a + 4; i++) if (j[i] === side) target = i;
      if (target < 0) continue;
      for (let i = a; i < a + 4; i++)
        if (j[i] === r.joints.hips || j[i] === other) {
          const q = w[i] * t * 0.82;
          w[target] += q;
          w[i] -= q;
        }
    }
  }
}
// Rebind draped panels around the moving legs. Centre bridges stay shared,
// each thigh carries its side of the cloth, and the very outside of a full
// skirt stays mainly on the pelvis. No new bones, drivers or pose scripts.
export function skirts(r, kit, g, part) {
  // Continuous skirts are bound to the finished rig by fitSkirts().
  if (part.mat.extras?.mazatFabric?.skirt) return;
  const cloak = part.slot === "Outerwear" && /poncho/i.test(part.row.name);
  const robe =
    part.slot === part.row.slot &&
    ["Onepiece", "Bottoms", "Tops"].includes(part.slot) &&
    /dress|yukata|gown|robe|tunic|apron|skirt|academy uniform|coat|tailcoat/i.test(part.row.name);
  if ((!cloak && !robe) || part.rigid?.length || part.src.POSITION.length === 5035 * 3) return;
  const w = g.WEIGHTS_0,
    j = g.JOINTS_0,
    v = part.src.POSITION,
    F = r.sex === "F",
    u = F ? 1 : 1.166;
  const ids = [r.joints.hips, ...r.joints.thighs, ...r.joints.knees];
  const map = new Map();
  for (let k = 0, a = 0; k < v.length; k += 3, a += 4) {
    const x = v[k] / u,
      y = v[k + 1] / u,
      z = v[k + 2] / u,
      ax = Math.abs(x);
    if (cloak && y < 1.165 && y > 0.67 && z > 0.045) {
      const panel =
        smooth(1.165, 1.026, y) * smooth(0.675, 0.831, y) * smooth(0.034, 0.148, z) * smooth(0.237, 0.099, ax);
      // Maintain folds in the fabric, bridging from the chest to the high hip.
      // In particular a freely hanging panel shouldn't tuck into the waistband.
      const ceiling = (F ? 0.211 : 0.196) - 0.033 * smooth(0.05, 0.2, ax);
      g.POSITION[k + 2] += u * panel * 0.84 * Math.max(0, ceiling - g.POSITION[k + 2] / u);
    }
    if (y > (cloak ? 0.895 : 0.829) || y < 0.108 || ax > 0.388) continue;
    const zone = smooth(cloak ? 0.895 : 0.829, cloak ? 0.693 : 0.717, y);
    const mid = smooth(0.015, 0.065, Math.abs(z)),
      center = smooth(-0.051, 0.051, x);
    const side = smooth(0.36, 0.152, ax);
    const front = smooth(-0.1, 0.12, z);
    const radial = Math.hypot(x * 0.8, z);
    const far = smooth(0.16, 0.32, radial);
    const influence = zone * (cloak ? 0.87 : 0.84) * side * (0.8 + 0.2 * mid);
    if (influence < 0.005) continue;
    // Keep the front over the bent kneecap. Let the rear panel travel with
    // the shin earlier, so the shin never shears sideways through a long cut.
    // The vented back of the trench is cut in two. Lifting both tails
    // with the ankle makes them swing through each other in a crouch.
    const relief = part.row.id === "Tops-Trench"
      ? 1 - 0.95 * smooth(-0.023, -0.131, z) * smooth(0.821, 0.682, y) : 1;
    const follow = cloak ? 0.9 : (0.985 - 0.24 * far) * relief;
    const low = smooth(0.536 - 0.092 * front, 0.42 - 0.103 * front, y);
    const weights = [
      1 - follow,
      follow * center * (1 - low),
      follow * (1 - center) * (1 - low),
      follow * center * low,
      follow * (1 - center) * low,
    ];
    map.clear();
    for (let n = 0; n < 4; n++) if (w[a + n]) map.set(j[a + n], w[a + n] * (1 - influence));
    for (let n = 0; n < 5; n++) if (weights[n]) map.set(ids[n], (map.get(ids[n]) || 0) + influence * weights[n]);
    const best = Array.from(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const sum = best.reduce((t, p) => t + p[1], 0);
    for (let n = 0; n < 4; n++) {
      w[a + n] = best[n] ? best[n][1] / sum : 0;
      j[a + n] = best[n] ? best[n][0] : 0;
    }
  }
}
