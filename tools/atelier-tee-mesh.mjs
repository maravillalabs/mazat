import { Vector3 } from "three";
import { draft } from "./atelier-tee-pattern.mjs";
import { types } from "./garment-block.mjs";

const { abs, sin, cos, PI, min, max } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const range = n => Array.from({ length: n + 1 }, (_, i) => i);

// Sample a smooth field of named joint influences on the pattern. Distribute
// the chest movement across the whole front panel. Keep the cuff in a single
// plane and fade the arm rotation into the torso below the sleeve cap.
function skinning(doc, male, longSleeves, tails, armBlend) {
  const body = doc.nodes.find(n => n.name === "Body" && n.mesh != null);
  const joints = new Map(doc.skins[body.skin].joints.map((k, i) => [doc.nodes[k].name, i]));
  const id = name => {
    if (!joints.has(name)) throw Error("Missing joint " + name);
    return joints.get(name);
  };
  const hips = id("J_Bip_C_Hips"), spine = id("J_Bip_C_Spine");
  const chest = id("J_Bip_C_Chest"), upper = id("J_Bip_C_UpperChest"), neck = id("J_Bip_C_Neck");
  const sides = ["R", "L"].map(s => ({
    shoulder: id("J_Bip_" + s + "_Shoulder"),
    arm: id("J_Bip_" + s + "_UpperArm"),
    elbow: id("J_Bip_" + s + "_LowerArm"),
    spring: id("J_Sec_" + s + "_Bust1"),
    leg: tails && id("J_Bip_" + s + "_UpperLeg"),
  }));
  return ({ x, y, z }, j, w) => {
    const a = abs(x), side = sides[x > 0 ? 1 : 0];
    const front = smooth(-20, 100, z), center = smooth(110, 20, a) * front;
    const influences = [];
    let available = 1;
    function share(bone, fraction) {
      const strength = min(available, fraction * available);
      if (strength <= 0.00001) return;
      influences.push([bone, strength]);
      available -= strength;
    }
    const reach = a - (male ? 151 : 106);
    const under = smooth(1230, 1155, y);
    const turn = male ? smooth(-105, 76, reach) : smooth(-67, 73, reach);
    const sleeve = smooth(male ? -8 : 26, 76, reach) * smooth(1110, 1174, y);
    const scye = male
      ? smooth(1104, 1212, y) * (1 - 0.68 * under * front)
      : smooth(1124, 1231, y) * (1 - 0.81 * smooth(-18, 62, z) * smooth(1255, 1192, y));
    const roll = male ? 0.29 * smooth(142, 178, a) * smooth(7, 38, z) * smooth(1170, 1211, y) : 0;
    const arm = mix(turn * scye, 1, mix(sleeve, 1, roll)) * (armBlend ? armBlend(a, y, z, male) : 1);
    const elbow = smooth(58, 212, reach) * smooth(19, -57, z) * 0.24;
    // Past the short sleeve block the back of the elbow turns towards
    // the forearm before the front. Follow this bend through the fold.
    const station = a - (male ? 20 : 0) + 40 * smooth(9, -55, z);
    const lower = longSleeves ? mix(elbow, 1, smooth(296, 355, station)) : elbow;
    share(side.elbow, arm * lower);
    share(side.arm, arm);
    share(neck, smooth(1200, 1285, y) * smooth(86, 19, a) * smooth(23, -60, z) * 0.58);
    share(side.shoulder, smooth(17, 99, a) * smooth(1143, 1258, y) * (1 - front * 0.42));
    if (!male) {
      const support = smooth(1060, 1122, y) * smooth(1215, 1156, y) * smooth(55, 135, z);
      const left = smooth(-47, 47, x);
      const spring = 0.32 * support * (1 - 0.35 * smooth(78, 119, a));
      share(sides[0].spring, spring * (1 - left));
      share(sides[1].spring, spring * left / (1 - spring * (1 - left)));
    }
    share(upper, smooth(1009, 1216 - 82 * front, y));
    share(chest, smooth(909, 1084, y));
    share(spine, smooth(887 - center * 61, 1037 - center * 56, y));
    if (tails && y < 863) {
      // Separate coat tails follow their nearest thigh. Ease out the
      // contribution at the waist and soften it across the seat seam.
      const drop = smooth(873, 614, y);
      const support = smooth(0, 36, a);
      const degree = drop * mix(0.082, 0.91, smooth(-83, 60, z));
      const opposite = 0.5 * degree * (1 - support);
      share(sides[x > 0 ? 0 : 1].leg, opposite);
      share(side.leg, (degree - opposite) / (1 - opposite));
    }
    share(hips, 1);
    const top = influences.sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((s, b) => s + b[1], 0);
    for (let i = 0; i < 4; i++) {
      j.push(top[i]?.[0] ?? 0);
      w.push((top[i]?.[1] ?? 0) / total);
    }
  };
}

const columns = 18, aperture = 15, arc = columns + aperture;
const collarDepth = [0, 0.12, 0.4, 0.73, 0.92, 1];
const relief = [0, 0.78, 1.32, 1.7, 1.6, 1.1];

// Move outwards from the cut line along the surface perpendicular to the
// neck. Solve in the induced metric so the tape stays a constant width over
// the changing shoulder slope. The two shoulder tips lie on shared seams.
export function collar(d, front, sign, i) {
  const angle = i * PI / (arc * 2);
  const a = d.neck.width / d.shoulder;
  const b = front ? d.neck.front : d.neck.back;
  const centerU = i === 0 ? 0 : a * sin(angle);
  const centerV = i === arc ? 0 : b * cos(angle);
  const surface = (u, v) => d.upper(u, v, front, sign);
  const origin = surface(centerU, centerV), h = 0.0001;
  const du = surface(centerU + h, centerV).sub(origin).divideScalar(h);
  const dv = surface(centerU, centerV + h).sub(origin).divideScalar(h);
  const tangent = du.clone().multiplyScalar(a * cos(angle)).addScaledVector(dv, -b * sin(angle));
  let x = -dv.dot(tangent), y = du.dot(tangent);
  if (!i) x = 0;
  if (i === arc) y = 0;
  const q = d.neck.binding / du.clone().multiplyScalar(x).addScaledVector(dv, y).length();
  x *= q; y *= q;
  const u = centerU + x, v = centerV + y;
  const n = du.cross(dv).normalize().multiplyScalar(sign * (front ? -1 : 1));
  if (i === arc) n.set(0, 1, 0);
  if (!i) n.setX(0).normalize();
  const points = collarDepth.map((t, k) =>
    surface(u - t * x, v - t * y).addScaledVector(n, relief[k]));
  return { u, v, points };
}

// Check the stitched pattern, treating all UV splits at a point as one
// vertex. A shirt has a single connected shell with four boundary rings.
function verifyShell(p, t, vertexCount) {
  const edges = new Map();
  for (let i = 0; i < t.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = p[t[i + j]].ids[0], b = p[t[i + (j + 1) % 3]].ids[0];
      const key = min(a, b) * 65536 + max(a, b);
      if (!edges.has(key)) edges.set(key, [a, b]);
      else {
        const link = edges.get(key);
        if (!link || link[0] !== b || link[1] !== a) throw Error("Invalid seam");
        edges.set(key, null);
      }
    }
  }
  const boundary = new Map();
  for (const link of edges.values()) {
    if (!link) continue;
    if (boundary.has(link[0])) throw Error("Forked edge");
    boundary.set(link[0], link[1]);
  }
  const openings = [];
  while (boundary.size) {
    const first = boundary.keys().next().value;
    let i = first, length = 0;
    do {
      const next = boundary.get(i);
      if (!boundary.delete(i)) throw Error("Open seam");
      i = next;
      length++;
    } while (i !== first);
    openings.push(length);
  }
  const expected = [2 * aperture, 2 * aperture, 4 * columns, 4 * arc];
  if (openings.sort((a, b) => a - b).join() !== expected.join() ||
      vertexCount - edges.size + t.length / 3 !== -2)
    throw Error("Unstitched panel");
}

export function blank(doc, male, { longSleeves = false, tails = false, armBlend, verify } = {}) {
  const unit = male ? 0.00117 : 0.001;
  const p = [], uv = [], t = [];
  const bind = skinning(doc, male, longSleeves, tails, armBlend);
  const vertices = new Map();
  function vertex(point, u, v) {
    // Every shared position (including UV splits) has one smoothing group
    // and a single set of weights. Ignore roundoff on mirrored boundaries.
    const key = point.toArray().map(n => Math.round(n * 1e5)).join("/");
    if (!vertices.has(key)) vertices.set(key, { point, normal: new Vector3(), ids: [] });
    const g = vertices.get(key);
    for (const j of g.ids) {
      if (Math.abs(uv[2 * j] * 2048 - u) < 1e-6 && Math.abs(uv[2 * j + 1] * 2048 - v) < 1e-6)
        return j;
    }
    const i = p.length;
    p.push(g);
    g.ids.push(i);
    uv.push(u / 2048, v / 2048);
    return i;
  }
  function patch(w, h, reverse, point) {
    const rows = range(h).map(j => range(w).map(i => vertex(...point(i, j))));
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        let a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
        if (reverse) [b, d] = [d, b];
        if (p[a].point.distanceToSquared(p[c].point) > p[b].point.distanceToSquared(p[d].point))
          [a, b, c, d] = [b, c, d, a];
        if (a !== b && b !== c && c !== a) t.push(a, b, c);
        if (a !== c && c !== d && d !== a) t.push(a, c, d);
      }
    }
    return rows;
  }
  const rims = [];
  function normals(first) {
    for (let i = first; i < t.length; i += 3) {
      const [a, b, c] = t.slice(i, i + 3).map(k => p[k]);
      const n = b.point.clone().sub(a.point).cross(c.point.clone().sub(a.point));
      if (n.lengthSq() < 1e-12) throw Error("Degenerate triangle " + i / 3);
      for (const v of [a, b, c]) v.normal.add(n);
    }
  }
  function finish() {
    normals(0);
    // Turn the cut edges back towards the lining. A short facing gives the
    // neck and the openings thickness at a grazing angle.
    const start = t.length;
    const edge = new Map();
    for (const { rows, flip, width, dv = 0, du = 0 } of rims) {
      const rim = rows.at(-1);
      const facing = rim.map((k, i) => {
        const g = p[k];
        if (!edge.has(g)) {
          const outward = g.point.clone().sub(p[rows.at(-2)[i]].point).normalize();
          const inward = g.normal.clone().normalize().negate();
          const lip = (shift, depth) => g.point.clone()
            .addScaledVector(outward, shift * width).addScaledVector(inward, depth * width);
          edge.set(g, [lip(0.36, 0.45), lip(0.01, 1), lip(-1.05, 1.2)]);
        }
        return edge.get(g);
      });
      patch(rim.length - 1, 3, flip, (i, j) => {
        const k = rim[i], point = j === 0 ? p[k].point : facing[i][j - 1];
        return [point, uv[2 * k] * 2048 + du * j / 3, uv[2 * k + 1] * 2048 + dv * j / 3];
      });
    }
    normals(start);
    const positions = [], normal = [], joints = [], weights = [];
    for (const g of p) {
      positions.push(...g.point.toArray().map(x => x * unit));
      normal.push(...g.normal.clone().normalize().toArray());
      bind(g.point, joints, weights);
    }
    if (p.length > 65535 || uv.some(x => x < 0 || x > 1)) throw Error("Pattern overflow");
    if (verify) verify(p, t, vertices.size);
    const streams = [positions, normal, uv, joints, weights, t];
    if (streams.some(a => !a.every(Number.isFinite))) throw Error("Invalid mesh");
    const bytes = Buffer.concat(streams.map((a, k) => Buffer.from(new types[k](a).buffer)));
    return { bytes, n: p.length, count: t.length };
  }
  return { patch, rims, finish };
}

export function teeMesh(doc, male, scoop) {
  const draftBlock = draft(male, scoop);
  const { patch, rims, finish } = blank(doc, male, { verify: verifyShell });
  for (const sign of [-1, 1]) {
    for (const front of [true, false]) {
      const invert = front === (sign > 0);
      const center = front ? 512 : 1536;
      const dir = front ? sign : -sign;
      const panelU = u => center + 480 * dir * u;
      const neck = range(arc).map(i => collar(draftBlock, front, sign, i));
      // A radial patch connects the curved neckline to the lower pattern
      // and both sleeves. Each half has uninterrupted UVs across the chest.
      const rings = 9;
      patch(arc, rings, invert, (i, j) => {
        const u = mix(neck[i].u, min(1, i / columns), j / rings);
        const v = mix(neck[i].v, min(1, (arc - i) / aperture), j / rings);
        return [draftBlock.panel(u, 5 * (v - 1), front, sign), panelU(u), 32 + 456 * v];
      });
      const lower = patch(columns, 24, invert, (i, j) => {
        const u = i / columns, v = j / 24;
        return [draftBlock.panel(u, 8 * v, front, sign), panelU(u), 488 + 752 * v];
      });
      rims.push({ rows: lower, flip: invert, width: 1.6, dv: 14 });
      const span = scoop ? 10 : 12;
      const sleeve = patch(aperture, span, invert, (i, j) => {
        const v = 1 - i / aperture, t = j / span;
        const x = (sign > 0 ? 512 : 1536) + (front ? -480 : 480) * v;
        return [draftBlock.sleeve(v, t, front, sign), x, 1312 + 439 * t];
      });
      rims.push({ rows: sleeve, flip: invert, width: 1.55, dv: 14 });
      const tape = patch(arc, collarDepth.length - 1, !invert, (i, j) => {
        const u = sign * (front ? i / arc : 2 - i / arc);
        return [neck[i].points[j], 1024 + 496 * u, 1860 + 124 * collarDepth[j]];
      });
      rims.push({ rows: tape, flip: !invert, width: 2.5, dv: 20 });
    }
  }
  return finish();
}
