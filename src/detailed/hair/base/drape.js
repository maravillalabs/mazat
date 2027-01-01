import { Quaternion, Vector3 } from "three";
import { shell, sampleSuit } from "./shell.js";
import { fade, clamp, mix } from "./curves.js";
export function rig(model, frame) {
  const { doc: d } = model,
    joints = d.skins[frame.node.skin].joints;
  frame.chain = ["Head", "Neck", "UpperChest", "Chest", "Spine", "Hips"].map((name) =>
    joints.findIndex((k) => d.nodes[k].name === "J_Bip_C_" + name),
  );
  // Collect the high, closed layers that should contain the hair. Read
  // active primitives only. A deselected outfit may still have a material.
  frame.layer = cover(d);
  let envelope;
  frame.surface = () => {
    if (envelope) return envelope;
    const m = shell(5);
    sampleSuit(model, frame, m.add);
    return (envelope = m);
  };
  return frame;
}
export function dressMode(garment) {
  const slot = typeof garment === "string" ? garment : garment?.Outerwear;
  if (slot === "Outerwear-Rain" || slot === "Outerwear-Ghillie") return "mantle";
  if (["Outerwear-Initial_013", "Outerwear-Initial_014", "Outerwear-Dusk", "Outerwear-Neko"].includes(slot)) return "hood";
  const pack = typeof garment === "string" ? garment : garment?.AccessoryBack;
  if (pack?.startsWith("AccessoryBack-")) return pack.endsWith("Rucksack") ? "ruck" : "pack";
}
function cover(d) {
  const active = d.meshes.flatMap((m) => m.primitives.map((q) => d.materials[q.material]?.name || ""));
  if (active.some((n) => /Military rain poncho|Ghillie hood/i.test(n))) return "mantle";
  if (active.some((n) => / · (?:Cat ear |Drawstring |Kitten )?hood _CLOTH/i.test(n))) return "hood";
  if (active.some((n) => /Large rucksack/i.test(n))) return "ruck";
  if (active.some((n) => /^Packs · /i.test(n))) return "pack";
}
function lookup(skinIndex, skinWeight, offset, joints, y, x, z) {
  // Single, smooth ribbon of influence from skull to torso. Keep the knots rigid
  // and allow the lengths behind the shoulders to turn less than the head.
  const free = Math.max(fade(127, 206, Math.abs(x)), fade(134, 205, -z));
  const a = fade(1518 + 32 * free, 1317 - 138 * free, y),
    b = fade(1490 + 19 * free, 1338 - 77 * free, y);
  // Below the shoulders each adjacent pair shares two slots. Keep the
  // other two available for the matching spring guides, including on packs.
  const c = fade(1298, 1129, y),
    d = fade(1129, 1008, y),
    e = fade(1008, 873, y);
  const w = [1 - a, a * (1 - b), a * b * (1 - c), a * b * c * (1 - d), a * b * c * d * (1 - e), a * b * c * d * e];
  let k = offset;
  for (let i = 0; i < 6; i++) {
    if (w[i] <= 0) continue;
    let q = i;
    while (q > 0 && joints[q] === -1) q--;
    if (k > offset && skinIndex[k - 1] === joints[q]) skinWeight[k - 1] += w[i];
    else if (k - offset === 4) skinWeight[k - 1] += w[i];
    else {
      skinIndex[k] = joints[q];
      skinWeight[k] = w[i];
      k++;
    }
  }
}
function clearance(surf, x, y, z, dir) {
  const { fore, aft, index, width } = surf,
    j = index(x, y);
  if (j < 0 || y < 490) return 0;
  const depths = dir > 0 ? fore : aft;
  let depth = -Infinity;
  for (let t = -2; t <= 1; t++) {
    const k = j + width * t;
    for (let i = -2; i <= 2; i++) depth = Math.max(depth, dir * depths[k + i] - (i * i + t * t) * 0.99);
  }
  const padding = (dir > 0 ? 6 : 9) + 6 * fade(90, 145, Math.abs(x)) + 5 * fade(1400, 1375, y);
  // Allow a lengthened tendril to clear a deep chest rig. Keep the
  // normal cap at the root where the lock should rest on the shoulder.
  const span = dir > 0 ? 120 + 96 * fade(1418, 1330, y) : 120;
  const core = clamp(depth + padding - dir * z, 0, span) * fade(1459, 1395, y) * fade(239, 176, Math.abs(x));
  const out = fade(116, 166, Math.abs(x)) * fade(1447, 1281, y) * fade(735, 857, y);
  const arm = dir < 0 ? out * clamp(169 + z, 0, 88) : 0;
  return Math.max(core, arm);
}
function field() {
  const res = 10,
    W = 49,
    H = 108,
    grid = new Float32Array(W * H),
    found = new Set();
  const X = (x) => x / res + 24,
    Y = (y) => (y - 450) / res;
  function draw(x, y, q) {
    const j = clamp(Math.round(Y(y)), 0, H - 1) * W + clamp(Math.round(X(x)), 0, W - 1);
    grid[j] = Math.max(grid[j], q);
    found.add(j);
  }
  function build() {
    const flow = new Float32Array(grid.length);
    for (const j of found) {
      const fx = j % W,
        fy = (j / W) | 0;
      const value = grid[j];
      const rx = 5.7 + 0.03 * value,
        ry = 9.4 + 0.05 * value;
      for (let y = Math.max(0, Math.floor(fy - ry)); y <= Math.min(H - 1, fy + ry); y++) {
        const v = ((y - fy) / ry) ** 2;
        for (let x = Math.max(0, Math.floor(fx - rx)); x <= Math.min(W - 1, fx + rx); x++) {
          const o = y * W + x,
            q = v + ((x - fx) / rx) ** 2;
          if (q < 1) flow[o] = Math.max(flow[o], value * (1 - q) * (1 - q));
        }
      }
    }
    const r = new Float32Array(flow.length);
    for (let i = W + 1; i < r.length - W - 1; i++)
      r[i] = 0.5 * flow[i] + 0.125 * (flow[i - 1] + flow[i + 1] + flow[i - W] + flow[i + W]);
    return (x, y) => {
      const u = clamp(X(x), 0.001, W - 1.01),
        v = clamp(Y(y), 0.001, H - 1.01);
      const ix = Math.floor(u),
        iy = Math.floor(v),
        j = iy * W + ix,
        f = u - ix;
      return mix(mix(r[j], r[j + 1], f), mix(r[j + W], r[j + W + 1], f), v - iy);
    };
  }
  return { draw, build };
}
// Gather the rear lengths under a closed hood, or between the shoulders
// and the pack. The exposed bang and face-framing pieces keep their length.
// Work on the whole cross section, preserving its winding and UVs.
function tuck(layer, dir, x, y, z) {
  if (!layer || y > 1526) return;
  // A poncho closes at the throat. Taper long face-framing locks inward
  // through the opening so they never emerge through the sealed chest.
  if (dir > 0) {
    if (layer !== "mantle" || y > 1466) return;
    const h = 1466 - y;
    const weight = fade(1466, 1379, y);
    return [
      weight * (49 * Math.tanh(x / 60) - x),
      h - 78 * Math.tanh(h / 78),
      weight * (33 * Math.tanh(z / 66) - z),
    ];
  }
  const closed = layer === "mantle",
    hood = layer === "hood";
  const high = layer === "ruck";
  const close = closed || hood;
  // The short hood ends above the collar and tilts with the head.
  const lift = hood ? 1439 : closed ? 1392 : high ? 1270 : 993;
  const ceiling = close ? 1492 : high ? 1490 : 1472;
  const weight = fade(ceiling + 41, ceiling - (high ? 91 : 110), y);
  if (weight <= 0) return;
  const h = Math.max(0, ceiling - y);
  const up = h - (ceiling - lift) * Math.tanh(h / (ceiling - lift));
  let limit = close ? 148 : high ? 117 : 129;
  const lean = fade(1491, high ? 1368 : 1331, y);
  limit -= (close ? 34 : high ? 43 : 32) * lean;
  const width = close ? 96 - 37 * lean : high ? 98 - 46 * lean : 104 - 31 * lean;
  const center = close ? 60 : 44;
  const cap = (a, low, w) => w * (a < low ? a : low + (a - low) / Math.hypot(1, (a - low) / (1 - low)));
  const sx = Math.sign(x) * cap(Math.abs(x) / width, 0.54, width);
  const sz = -center - Math.sign(-z - center) * cap(Math.abs(z + center) / (limit - center), 0.56, limit - center);
  const shiftZ = weight * (sz - z),
    shiftX = weight * (sx - x);
  return [shiftX, up, shiftZ];
}
export function settle(mesh, frame, skinIndex, skinWeight) {
  const { pos: p, normal: n, parts = [] } = mesh;
  let surface;
  const back = field(),
    front = field(),
    tip = field(),
    curves = [];
  for (const { start, stride, length } of parts) {
    const end = start + stride * length;
    let ymin = 2000;
    for (let i = start; i < end; i += 3) ymin = Math.min(ymin, 1000 * p[i + 1]);
    if (ymin >= 1493) continue;
    let z = 0,
      count = 0;
    for (let i = start; i < end; i += 3)
      if (p[i + 1] * 1000 < ymin + 59) {
        z += 1000 * p[i + 2];
        count++;
      }
    const dir = z / count > -20 ? 1 : -1;
    if (dir > 0 && ymin < 1360) {
      // Take some of the original forward pitch out of locks resting on
      // the collar before we sample the local garment. Move full rings.
      for (let j = start; j < end; j += stride) {
        let x = 0,
          y = 0,
          z = 0;
        for (let b = j; b < j + stride; b += 3) {
          x += Math.abs(p[b]);
          y += p[b + 1];
          z += p[b + 2];
        }
        x *= 3000 / stride;
        y *= 3000 / stride;
        z *= 3000 / stride;
        const w = fade(1448, 1340, y) * fade(999, 1151, y) * fade(205, 115, x) * fade(32, 122, z);
        for (let b = j; b < j + stride; b += 3) p[b + 2] -= 0.026 * w;
      }
    }
    const short = ymin > 1335 && Math.abs(z / count + 25) < 46;
    curves.push({ start, stride, end, dir, short });
    if (ymin > 1440) continue;
    surface ??= frame.surface();
    for (let i = start; i < end; i += 3) {
      const y = p[i + 1] * 1000;
      if (y > 1440) continue;
      const x = p[i] * 1000,
        z = p[i + 2] * 1000;
      if (dir > 0 && z < 33 && y > 1389) continue;
      if (short) {
        const goal = Math.min(1404, 1388 + 9 * fade(117, 55, Math.abs(x))) + 6 * fade(0, 45, -z);
        if (goal > y) tip.draw(x, y, (goal - y) * fade(-112, -42, z) * fade(61, 2, z));
      } else {
        const delta = clearance(surface, x, y, z, dir);
        if (delta > 0) (dir > 0 ? front : back).draw(x, y, delta + (dir > 0 ? 1 : 4));
      }
    }
  }
  if (!curves.length) return;
  const aft = back.build(),
    fore = front.build(),
    rise = tip.build();
  const before = p.slice(),
    v = new Vector3(),
    a = new Vector3(),
    b = new Vector3(),
    rotation = new Quaternion();
  for (const { start, end, stride, dir, short } of curves) {
    let arc = 0,
      last;
    const rows = [];
    const flow = short ? rise : dir > 0 ? fore : aft;
    for (let i = start; i < end; i += stride) {
      let x = 0,
        y = 0,
        z = 0;
      for (let k = i; k < i + stride; k += 3) {
        x += p[k];
        y += p[k + 1];
        z += p[k + 2];
      }
      x *= 3000 / stride;
      y *= 3000 / stride;
      z *= 3000 / stride;
      if (y > 1551) continue;
      const amt = fade(1478, 1394, y) * (short ? fade(-115, -37, z) * fade(72, 8, z) : fade(247, 144, dir * z));
      const delta = amt * flow(x, y);
      // Round the inside corner at the back of the neck. Alternate between
      // lifting tips and laying lengths along the shoulders instead of a flat cut.
      const nape = fade(1477, 1416, y) * fade(1275, 1380, y) * fade(158, 97, Math.abs(x));
      const inside = nape * fade(-136, -66, z) * fade(27, -34, z);
      const up = 13 * inside + 6 * nape * fade(-98, -28, z) * fade(52, 21, z);
      // Give the gathered nape some breathing room near the head / neck pivot.
      const cushion =
        fade(1527, 1463, y) *
        fade(1350, 1427, y) *
        fade(-149, -99, z) *
        fade(-22, -64, z) *
        fade(109, 47, Math.abs(x));
      const shoulder =
        fade(1510, 1444, y) *
        fade(1280, 1393, y) *
        fade(-149, -95, z) *
        fade(12, -23, z) *
        fade(52, 118, Math.abs(x));
      const nested = tuck(frame.layer, dir, x, y, z);
      const riseY = nested ? nested[1] : (short ? delta + up : up * 0.53) + 10 * shoulder;
      const drift = nested
        ? nested[2]
        : -19 * cushion -
          17 * shoulder +
          (short ? 0 : dir * delta) -
          inside * 21 -
          6 * nape * fade(-149, -82, z) * fade(-36, -65, z);
      const flare = nested ? nested[0] : 17 * inside * fade(0, 34, Math.abs(x)) * Math.sign(x);

      if (last) arc += Math.hypot(x - last.x, y - last.y, z - last.z);
      last = { i, x, y, z, riseY, drift, flare, arc, nested };
      rows.push(last);
    }
    // A shoulder contact supplies a bound, not a styling knot. Low-pass
    // the displacement by distance on the original arc. A curl keeps its
    // authored shape when it passes over the edge of the garment.
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j],
        { i, x, y, z, arc } = row;
      let { drift, riseY, flare } = row;
      if (!row.nested && rows.length > 3) {
        const radius = dir < 0 ? 78 : 67;
        let total = 1,
          Z = drift,
          Y = riseY,
          X = flare;
        for (const side of [-1, 1]) {
          for (let h = j + side; h >= 0 && h < rows.length; h += side) {
            const q = rows[h],
              u = (q.arc - arc) / radius;
            if (u * u >= 1 || q.nested) break;
            const w = (1 - u * u) ** 2;
            total += w;
            Z += w * q.drift;
            Y += w * q.riseY;
            X += w * q.flare;
          }
        }
        const w = fade(1549, 1466, y);
        drift += w * dir * clamp(dir * (Z / total - drift), -4.75, 18);
        riseY += w * clamp(Y / total - riseY, -2.5, 8);
        flare += w * clamp(X / total - flare, -4, 4);
      }
      for (let k = i; k < i + stride; k += 3) {
        p[k] += 0.001 * flare;
        p[k + 1] += 0.001 * riseY;
        p[k + 2] += 0.001 * drift;
        // Broad sheets have a dropped edge well below their centreline. Keep
        // the whole hidden ring above the opening of a short hood on head turns.
        if (row.nested && dir < 0 && (frame.layer === "hood" || frame.layer === "mantle") && p[k + 1] < 1.466) {
          p[k + 1] = 1.466 - 0.04 * Math.tanh((1.466 - p[k + 1]) / 0.04);
          const fold = fade(1.466, 1.423, p[k + 1]);
          p[k + 2] += 0.034 * fold * fade(-0.067, -0.13, p[k + 2]);
          p[k] *= 1 - 0.18 * fold;
        }
        lookup(skinIndex, skinWeight, (k * 4) / 3, frame.chain, y + riseY, x, z + drift);
      }
    }
    if (!surface) continue;
    // Turn the authored crest lighting with the displaced tangent. Keep the
    // original normals (including the deliberate flattened faces) on the crown.
    for (let i = start; i < end; i += stride) {
      if (before[i + 1] > 1.511) continue;
      const lo = Math.max(start, i - stride),
        hi = Math.min(end - stride, i + stride);
      a.set(0, 0, 0);
      b.set(0, 0, 0);
      for (let j = 0; j < stride; j += 3) {
        a.add(v.fromArray(before, hi + j)).sub(v.fromArray(before, lo + j));
        b.add(v.fromArray(p, hi + j)).sub(v.fromArray(p, lo + j));
      }
      if (a.lengthSq() < 0.00000001 || b.lengthSq() < 0.00000001) continue;
      rotation.setFromUnitVectors(a.normalize(), b.normalize());
      for (let k = i; k < i + stride; k += 3) v.fromArray(n, k).applyQuaternion(rotation).toArray(n, k);
    }
  }
}
