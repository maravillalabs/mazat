import { Vector3 } from "three";
import { types } from "./garment-block.mjs";
import { handShell, mix, smooth, bell, projector } from "./atelier-glove-pattern.mjs";

const { sin, cos, atan2, PI, abs, min, round } = Math;
const turn = PI * 2;
const seq = n => Array.from({ length: n }, (_, i) => i);
const angle = ({ p }) => atan2(p.z, p.y);
const offset = (sample, dir, distance) => ({
  p: sample.p.clone().addScaledVector(dir, distance), weights: sample.weights,
});

function stitchMesh(form, emit) {
  // Share the normal and skinning of each sewn point across all UV splits.
  const all = new Map(), faces = [];
  function vertex(g, x, y) {
    let v = all.get(g);
    if (!v) {
      v = { point: g, average: new Vector3(), uv: new Map() };
      all.set(g, v);
    }
    const k = round(1e5 * x) + "/" + round(1e5 * y);
    if (!v.uv.has(k)) v.uv.set(k, { x, y, i: emit.next() });
    return v.uv.get(k).i;
  }
  function triangle(a, b, c) {
    const norm = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
    if (norm.lengthSq() < 1e-15) throw Error("Empty glove facet");
    faces.push([a, b, c]);
    for (const g of [a, b, c]) all.get(g).average.add(norm);
  }
  function face(f, map) {
    const ids = f.map(g => vertex(g, ...map(g)));
    triangle(...f);
    emit.tri(ids, form.sign);
  }
  // Fill the strip from the near edge to the far edge. x grows along
  // each row. Increasing y follows the sleeve up the forearm.
  function patch(width, height, sample, reverse = false) {
    const rows = seq(height + 1).map(j => seq(width + 1).map(i => {
      const [point, x, y] = sample(i, j);
      return { point, id: vertex(point, x, y) };
    }));
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        let a = rows[j][i], b = rows[j + 1][i], c = rows[j + 1][i + 1], d = rows[j][i + 1];
        if (reverse) [b, d] = [d, b];
        if (a.point.p.distanceToSquared(c.point.p) > b.point.p.distanceToSquared(d.point.p))
          [a, b, c, d] = [b, c, d, a];
        triangle(a.point, b.point, c.point);
        triangle(a.point, c.point, d.point);
        emit.tri([a.id, b.id, c.id], form.sign);
        emit.tri([a.id, c.id, d.id], form.sign);
      }
    }
  }
  function loft(rows, map) {
    const count = rows[0].length;
    patch(count, rows.length - 1, (i, j) =>
      [rows[j][i % count], ...map(i / count, j)]);
  }
  function finish() {
    for (const { point, average, uv } of all.values()) {
      const { p, weights } = point;
      const v = p.clone().multiplyScalar(form.unit);
      v.x *= form.sign;
      v.add(form.center).divideScalar(1000);
      const n = point.n?.clone() ?? average.normalize();
      const sum = weights.reduce((s, [, value]) => s + value, 0);
      if (weights.length > 4 || abs(1 - sum) > 1e-5 || weights.some(([, w]) => w < 0))
        throw Error("Invalid glove binding");
      if (n.lengthSq() < 0.99) throw Error("Missing normal");
      n.x *= form.sign;
      for (const { x, y, i } of uv.values()) emit.point(i, v, n, x, y, weights);
    }
  }
  // Sample the assembled surface before adding raised details.
  function support() {
    const points = new Map();
    for (const [g, { average }] of all)
      points.set(g, { ...g, n: g.n ?? average.clone().normalize() });
    return projector(faces.map(f => f.map(g => points.get(g))));
  }
  return { face, patch, loft, support, finish };
}

function cutFingers(paths, mesh) {
  for (const ring of paths) {
    const thumb = ring[0].p.z > 36;
    const dir = thumb ? new Vector3(0.76, 0, 0.65).normalize() : new Vector3(1, 0, 0);
    // Narrow bound openings. Roll the facing back into each tube.
    const rows = [ring];
    const steps = [[0.54, 0.32], [1.7, 0.41], [2.64, 0.2], [2.86, -0.28], [1.86, -0.52]];
    for (const [reach, flare] of steps) {
      rows.push(ring.map(g => {
        const n = g.n.clone().addScaledVector(dir, -dir.dot(g.n)).normalize();
        const p = g.p.clone().addScaledVector(dir, reach).addScaledVector(n, flare);
        return { p, weights: g.weights };
      }));
    }
    mesh.loft(rows, (u, j) => [32 + 480 * u, 1848 + [0, 8, 18, 31, 44, 53][j]]);
  }
}

function arm(form, rim, opera, mesh) {
  const count = rim.length;
  let first = 0;
  for (let i = 1; i < count; i++) if (angle(rim[i]) < angle(rim[first])) first = i;
  const start = rim.slice(first).concat(rim.slice(0, first));
  const rows = [start];
  const course = opera
    ? [23, 28, 33, 38, 43, 47, 52, 57, 62, 67, 72, 78, 86, 95, 106,
        116, 128, 140, 152, 164, 176, 188, 198, 207, 215, 222, 229, 236,
        242, 248, 254, 261, 268, 275, 281, 286, 291, 296, 300, 302, 303]
    : [23, 26, 29, 32, 34, 36, 39, 42, 46, 50, 54, 57, 59, 60];
  const end = course.at(-1);
  const height = t => 754 + (opera ? 1030 : 692) * ((t - 12) / (end - 12));
  const coord = (t, a) => {
    // A gently bias-cut cuff, shorter on the elbow crease.
    const rise = opera
      ? (8 * cos(a + 0.47) - 3 * sin(2 * a)) * smooth(265, 304, t)
      : 2.5 * sin(a - 0.77) * smooth(34, 60, t);
    const x = -t - rise;
    const contact = form.armAt(x, a);
    const rad = new Vector3(0, cos(a), sin(a));
    const hem = end - t;
    const ease = opera
      ? 2.06 + 1.87 * bell((t - 232) / 28) + 0.48 * bell((t - 23) / 16) +
        0.93 * bell((t - 41 - 8 * cos(2 * a)) / 5.5) +
        0.63 * bell((t - 58 - 9 * cos(2 * a + 0.7)) / 5) +
        0.85 * bell((t - 229 + 7 * sin(a)) / 6) +
        0.79 * bell((t - 248 + 6 * cos(2 * a)) / 7) +
        0.75 * smooth(25, 17, hem) + 0.78 * bell((hem - 2) / 2)
      : 2.1 + 0.71 * smooth(21, 29, t) + 1.03 * smooth(29, 34, t) +
        0.42 * bell((t - 36) / 2) + 0.81 * bell((hem - 2) / 1.6);
    const point = offset(contact, rad, ease);
    point.radial = rad;
    return point;
  };
  for (const distance of course) {
    rows.push(start.map((g, i) => {
      const a = mix(angle(g), turn * i / count - PI, smooth(12, 28, distance));
      return coord(distance, a);
    }));
  }
  const top = rows.at(-1);
  for (let j = 0; j < 3; j++) {
    const depth = opera ? [0.61, 1.28, 1.71] : [0.77, 1.78, 2.43];
    rows.push(top.map(g => {
      const v = offset(g, g.radial, -depth[j]);
      v.p.x += [-0.57, -0.48, 1.19][j];
      return v;
    }));
  }
  const vs = [height(12), ...course.map(height), ...[7, 16, 24].map(d => height(end) + d)];
  mesh.loft(rows, (u, j) => [32 + u * 1984, vs[j]]);
  return { coord };
}

// Raised panels get their own texture islands, with the lit bevels
// modelled in relief rather than printed on the hand.
function trimUV(channel, level) {
  return [128 + channel * 618 + level * 60, 1980];
}

function sprintDetails(shell, cuff, mesh) {
  const dorsal = projector(shell);
  const down = new Vector3(0, -1, 0);
  // An abrasion pad widening from the wrist into the knuckle line.
  const stops = [0, 0.026, 0.071, 0.15, 0.24, 0.33, 0.42, 0.51, 0.6, 0.7, 0.8, 0.92, 0.97, 1];
  mesh.patch(stops.length - 1, stops.length - 1, (i, j) => {
    const u = stops[i], v = stops[j], t = v * 2 - 1;
    const x = mix(2 + 4 * abs(t) ** 3, 67 - 7 * abs(t) ** 3 + 2.5 * t, u);
    const z = -3 - 4 * u + t * (15.8 + u * 8.7);
    const point = dorsal(new Vector3(x, 54, z), down);
    const d = min(u, 1 - u, v, 1 - v);
    const height = -0.12 + 2.06 * smooth(0, 0.064, d) + 0.34 * bell((u - 0.58) / 0.22);
    const patch = offset(point, point.n, height);
    return [patch, 32 + 960 * u, 1514 + 270 * v];
  });
  // Fully wrapped elastic with a folded tab. The rounded end lifts away
  // from the tape at the release so the wearer could actually grip it.
  const tabs = [0, 0.04, 0.11, 0.26, 0.44, 0.63, 0.8, 0.92, 0.97, 1];
  mesh.patch(20, tabs.length - 1, (i, j) => {
    const u = i / 20, v = tabs[j];
    const a = mix(-1.21, 1.08 - 0.31 * abs(v * 2 - 1) ** 4, u);
    const g = cuff.coord(35.1 + 21.4 * v, a);
    const ease = 0.19 + 0.78 * smooth(0, 0.09, min(u, v, 1 - v)) + 0.48 * smooth(0.81, 1, u);
    return [offset(g, g.radial, ease), 1056 + 960 * u, 1514 + 270 * v];
  });
}

function operaDetails(shell, cuff, mesh) {
  const dorsal = projector(shell);
  const down = new Vector3(0, -1, 0);
  // Three hand-sewn points fanning out from the wrist.
  for (const k of [-1, 0, 1]) {
    mesh.patch(4, 15, (i, j) => {
      const u = i / 4, v = j / 15;
      const x = mix(-1 + abs(k) * 5, 67 - abs(k) * 4, v);
      const z = -3.8 - 1.7 * v + k * (5.5 + 9 * v) + (u - 0.5) * 2.1;
      const g = dorsal(new Vector3(x, 54, z), down);
      const raised = 0.14 + 0.54 * sin(PI * u) * smooth(0, 0.2, min(v, 1 - v));
      const shade = [3, 4, 5, 4, 3][i];
      return [offset(g, g.n, raised), ...trimUV(0, shade)];
    }, true);
  }
  // Domed shank buttons sit on the placket, naturally following the
  // orientation and skinning of the fabric directly beneath each one.
  for (const t of [37, 48.5, 60]) {
    const center = cuff.coord(t, 0);
    const up = center.radial;
    const z = new Vector3(0, -up.z, up.y);
    const profiles = [[2.4, -0.13, 2], [3.12, 0.63, 3], [2.88, 1.54, 6],
      [2.21, 2.04, 4], [1.6, 2.16, 3], [1.18, 2.41, 5]];
    const rows = profiles.map(([radius, height]) => seq(14).map(i => {
      const a = turn * i / 14;
      const g = offset(center, up, height * 0.76);
      g.p.x += cos(a) * radius;
      g.p.addScaledVector(z, sin(a) * radius);
      return g;
    }));
    const tip = offset(center, up, 2.04);
    mesh.loft(rows, (_, j) => trimUV(2, profiles[j][2]));
    const ring = rows.at(-1);
    for (let i = 0; i < ring.length; i++)
      mesh.face([ring[i], tip, ring[(i + 1) % ring.length]], g => trimUV(2, g === tip ? 6 : 5));
  }
}

function buildHalf(form, opera, mesh) {
  const { shell, rim, fingers } = handShell(form, opera);
  for (const f of shell) {
    const palm = f[0].n.y + f[1].n.y + f[2].n.y < -0.34;
    mesh.face(f, ({ p }) => [(palm ? 1152 : 128) + p.x * 4.95, 246 + p.z * 4.95]);
  }
  cutFingers(fingers, mesh);
  const cuff = arm(form, rim, opera, mesh);
  if (opera) operaDetails(shell, cuff, mesh);
  else sprintDetails(shell, cuff, mesh);
}

export function gloveMesh(forms, opera) {
  return pairedMesh(forms, (form, mesh) => buildHalf(form, opera, mesh));
}

export function pairedMesh(forms, sew) {
  const positions = [], normals = [], tex = [], joints = [], weights = [], index = [];
  let n = 0;
  const emit = {
    next: () => n++,
    tri([a, b, c], sign) { index.push(a, sign > 0 ? b : c, sign > 0 ? c : b); },
    point(i, p, normal, x, y, links) {
      p.toArray(positions, i * 3);
      normal.toArray(normals, i * 3);
      tex[i * 2] = x / 2048;
      tex[i * 2 + 1] = y / 2048;
      for (let k = 0; k < 4; k++) {
        joints[4 * i + k] = links[k]?.[0] ?? 0;
        weights[4 * i + k] = links[k]?.[1] ?? 0;
      }
    },
  };
  for (const form of forms) {
    const mesh = stitchMesh(form, emit);
    sew(form, mesh);
    mesh.finish();
  }
  const streams = [positions, normals, tex, joints, weights, index];
  if (n >= 65536 || streams.some(arr => !arr.every(Number.isFinite))) throw Error("Invalid glove");
  if (tex.some(x => x < 0 || x > 1)) throw Error("Glove UVs exceed atlas");
  // Validate each triangle with the exported winding and welded normal.
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), outward = new Vector3();
  for (let i = 0; i < index.length; i += 3) {
    const u = index[i] * 3, v = index[i + 1] * 3, w = index[i + 2] * 3;
    if (positions[u] * positions[v] <= 0 || positions[u] * positions[w] <= 0)
      throw Error("Glove crosses the body");
    outward.fromArray(normals, u).add(a.fromArray(normals, v)).add(b.fromArray(normals, w));
    a.fromArray(positions, u);
    b.fromArray(positions, v).sub(a);
    c.fromArray(positions, w).sub(a);
    if (b.cross(c).dot(outward) <= 0) throw Error("Inverted glove facet");
  }
  const bytes = Buffer.concat(streams.map((a, k) => Buffer.from(new types[k](a).buffer)));
  return { bytes, n, count: index.length };
}
