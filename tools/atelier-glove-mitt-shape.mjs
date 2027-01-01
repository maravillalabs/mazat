import { Vector3 } from "three";
import { bell, mix, smooth } from "./atelier-glove-pattern.mjs";

const { abs, PI, sin, cos, max, atan2, sqrt } = Math;
const seq = n => Array.from({ length: n }, (_, i) => i);
const half = 36, count = 2 * half;
const angle = i => PI * (i / half - 0.5);
const lengths = [-15, -11, -5, 2, 9, 16, 24, 33, 42, 51, 60, 69, 78, 87, 96, 105, 113, 121];
const trim = [
  [-15, 6.7], [-17, 8.4], [-20, 9.4], [-24, 9.7], [-28, 8.9], [-31, 7.1],
  [-32, 5.3], [-33, 4.5], [-34, 4.2], [-37, 4.1], [-41, 3.9], [-45, 3.7],
  [-49, 3.6], [-52, 3.5], [-55, 3.6], [-56.8, 3.3], [-57.4, 2.6], [-57.1, 1.7],
  [-56, 1.23], [-53, 1.16],
];
const thumbHole = { start: 4, end: 13, lo: 30, hi: 45 };

function weights(bones, values) {
  return Object.entries(values).filter(([, v]) => v > 0).map(([key, v]) => {
    if (bones[key] == null) throw Error("Missing joint " + key);
    return [bones[key], v];
  });
}

// The toes share a single pocket. Carry the whole cap with the middle
// finger's flexion so spreading a finger won't tear a pad in half.
function mittenBinding(form, p) {
  const bend = 0.27 * smooth(67, 159, p.x);
  return weights(form.bones, { Hand: 1 - bend, Middle1: bend });
}

function cuffPoint(form, j, i) {
  const [x, lift] = trim[j], a = angle(i);
  const wave = 0.7 * cos(9 * a) + 0.4 * sin(13 * a);
  const puff = 1 - smooth(5, 8, j);
  const height = lift + 0.95 * puff * wave;
  const g = form.armAt(x + puff * sin(7 * a) * 1.18, a);
  g.p.addScaledVector(new Vector3(0, cos(a), sin(a)), height);
  const wrist = smooth(-35, 36, g.p.x);
  return { p: g.p, weights: weights(form.bones, { LowerArm: 1 - wrist, Hand: wrist }) };
}

// Redistribute the circular wrist samples over four lobes. Put extra
// samples into the clefts to keep the silhouette round in profile.
function capColumn(i) {
  const s = (i > half ? count - i : i) - half / 2;
  const d = abs(s), a = (d - 8) * PI / 20;
  const q = d <= 8 ? 0.5 * (d / 8 - 0.07 * sin(PI * d / 4)) :
    0.5 + 0.5 * sin(a * (1 - 0.26 * cos(a)));
  return Math.sign(s) * q;
}

function grooves(q) {
  return bell(q / 0.093) + bell((q - 0.5) / 0.092) + bell((q + 0.5) / 0.092);
}

// Overstuffed palm, gathered at the wrist, with a lofted cap. Clefts
// deepen towards the tips without slicing the fabric between fingers.
function bodyPoint(form, x, i, rim) {
  const a = angle(i), q = mix(sin(a), capColumn(i), smooth(87, 121, x));
  const open = smooth(-31, 83, x);
  const width = 38 + 27 * open + 4.8 * bell((x - 38) / 39);
  const height = 30 + 5.5 * bell((x - 41) / 54) - 1.8 * open;
  const seam = 1 - 0.22 * smooth(71, 127, x) * grooves(q);
  const center = 4.3 * smooth(8, 107, x);
  let y = center + height * Math.sign(cos(a)) * sqrt(max(0, 1 - q * q)) * seam;
  const z = -5 * open + width * q;
  y -= 11.5 * bell((x - 43) / 47) * smooth(5, 32, z) * smooth(0, -19, y);
  const p = new Vector3(x, y, z);
  if (x < 36) {
    const t = smooth(-18, 16, x);
    p.y = mix(rim.p.y, p.y, t);
    p.z = mix(rim.p.z, p.z, t);
    const wrist = smooth(-35, 36, x);
    return { p, weights: weights(form.bones, { LowerArm: 1 - wrist, Hand: wrist }) };
  }
  return { p, weights: mittenBinding(form, p) };
}

function reach(q) {
  const t = abs(q), side = Math.sign(q);
  const outer = u => (55.75 + 2.75 * side) * sqrt(max(0, 1 - ((u - 0.69) / 0.31) ** 2));
  if (t >= 0.5) return outer(t);
  const arc = sqrt(max(0, 1 - (4 * t - 1) ** 2));
  return mix(44.7, outer(0.5), 2 * t) + (15.1 + 1.25 * side) * arc;
}

function crown(form, row) {
  const slices = 20, grid = [row.slice(0, half + 1)];
  for (let j = 1; j < slices; j++) {
    const f = PI * j / slices;
    grid.push(seq(half + 1).map(i => {
      const g = row[i];
      if (!i || i === half) return g;
      const q = capColumn(i), depth = reach(q);
      const x = g.p.x + depth * sin(f);
      const y = 4.3 + (g.p.y - 4.3) * cos(f) * (1 - 0.17 * grooves(q) * sin(f));
      const p = new Vector3(x, y, g.p.z);
      return { p, weights: mittenBinding(form, p) };
    }));
  }
  grid.push(seq(half + 1).map(i => row[(count - i) % count]));
  return grid;
}

function cover(mesh, grid, cap) {
  const n = grid.length - 1, w = cap ? half : count;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < w; i++) {
      const { start, end, hi, lo } = thumbHole;
      if (!cap && j >= start && j < end && i >= lo && i < hi) continue;
      const palm = cap ? j >= n / 2 : i >= half;
      const uv = ({ p }) => [512 + (palm ? 1024 : 0) + 5.9 * (p.z + 4), 196 + 5.6 * p.x];
      const k = (i + 1) % count;
      let a = grid[j][i], b = grid[j][k], c = grid[j + 1][k], d = grid[j + 1][i];
      if (a !== d && b !== c && a.p.distanceToSquared(c.p) > b.p.distanceToSquared(d.p))
        [a, b, c, d] = [b, c, d, a];
      if (b !== c) mesh.face([a, b, c], uv);
      if (a !== d) mesh.face([a, c, d], uv);
    }
  }
}

function sleeve(form, mesh) {
  const cuff = trim.map((_, j) => seq(count).map(i => cuffPoint(form, j, i)));
  const coords = [1290, 1316, 1348, 1384, 1412, 1437, 1455, 1466, 1478, 1505, 1541,
    1587, 1619, 1637, 1656, 1679, 1697, 1709, 1720, 1731];
  mesh.loft(cuff, (u, j) => [32 + 1984 * u, coords[j]]);
  const grid = lengths.map((x, j) => j
    ? cuff[0].map((g, i) => bodyPoint(form, x, i, g))
    : cuff[0]);
  // Ease each gusset corner before sewing the thumb onto the body.
  const border = boundary(grid);
  for (let pass = 0; pass < 3; pass++) {
    const loop = border.map(g => g.p.clone());
    border.forEach((g, i) => {
      const middle = loop.at(i - 1).clone().lerp(loop[(i + 1) % loop.length], 0.5);
      g.p.lerp(middle, 0.67);
    });
  }
  cover(mesh, grid, false);
  cover(mesh, crown(form, grid.at(-1)), true);
  return grid;
}

function boundary(grid) {
  const { lo, hi, start, end } = thumbHole;
  const ring = [];
  for (let i = lo; i < hi; i++) ring.push(grid[start][i]);
  for (let j = start; j < end; j++) ring.push(grid[j][hi]);
  for (let i = hi; i > lo; i--) ring.push(grid[end][i]);
  for (let j = end; j > start; j--) ring.push(grid[j][lo]);
  return ring;
}

// Ease a four-sided opening into a round thumb gusset, keeping the
// original border shared so no light can leak through a bent joint.
function thumb(form, mesh, grid) {
  const base = boundary(grid);
  const axis = new Vector3(0.66, -0.11, 0.75).normalize();
  const u = new Vector3(axis.z, 0, -axis.x).normalize(), v = axis.clone().cross(u);
  const center = new Vector3(48, -7, 45);
  const angles = base.map((g, i) => {
    const d = g.p.clone().sub(center);
    const a = atan2(d.dot(v), d.dot(u));
    const b = 2.55 + i / base.length * 2 * PI;
    return b + atan2(sin(a - b), cos(a - b)) * 0.64;
  });
  const rows = [base];
  const profile = [
    [48, -12, 62, 39.3, 30, 0.41, 0], [53, -13, 68, 35.5, 27, 0.84, -5],
    [60, -12, 74, 30, 25, 1, -10], [67, -11, 78, 25, 22.7, 1, -12],
    [73, -12, 82, 21.7, 22.3, 1, -14.2], [79, -13, 86, 23.2, 21.6],
  ];
  const tip = new Vector3(79, -13, 86);
  for (let i = 1; i <= 7; i++) {
    const a = i / 8 * PI * 0.5;
    profile.push([...tip.clone().addScaledVector(axis, 25.8 * sin(a)).toArray(), 23.2 * cos(a), 21.6 * cos(a)]);
  }
  function bind(p, k) {
    const turn = smooth(0, 1, k);
    return { p, weights: weights(form.bones, {
      Hand: 1 - 0.31 * turn, Thumb1: 0.26 * turn, Thumb2: 0.05 * turn,
    }) };
  }
  for (const [j, [x, y, z, h, w, factor = 1, tilt]] of profile.entries()) {
    const reach = tilt == null ? u.clone().multiplyScalar(h) : new Vector3(h, 0, tilt);
    rows.push(angles.map((a, i) => {
      const p = new Vector3(x, y, z).addScaledVector(reach, cos(a)).addScaledVector(v, w * sin(a));
      if (factor < 1) p.lerp(base[i].p, 1 - factor);
      return bind(p, (j + 1) / 10);
    }));
  }
  mesh.loft(rows.map(r => r.slice().reverse()), (u, j) => [32 + 960 * u, 1778 + j * 16.5]);
  const end = bind(tip.addScaledVector(axis, 25.8), 1);
  const ring = rows.at(-1);
  for (let i = 0; i < ring.length; i++)
    mesh.face([ring[i], ring[(i + 1) % ring.length], end], () => [514, 2010]);
}

const toePads = [
  [118, -47.5, 17.3, 11.9, 0.28],
  [135, -20, 19, 13.1, 0.13],
  [137, 10.6, 19.1, 13.1, -0.12],
  [123, 38, 17.7, 12.2, -0.3],
];

function pad(mesh, sample, [x, z, w, h, twist], main = false) {
  const n = main ? 48 : 26;
  const down = new Vector3(0, 1, 0);
  function point(a, radius, height) {
    // Rounded triangular metacarpal cushion with three little heels.
    const shape = main ? 1 + 0.13 * cos(3 * a) - 0.027 * cos(6 * a) +
      0.162 * bell((a - PI) / 0.263) : 1;
    const dx = shape * radius * w * cos(a);
    const dz = shape * radius * h * sin(a);
    const origin = new Vector3(x + dx * cos(twist) - dz * sin(twist), -90, z + dz * cos(twist) + dx * sin(twist));
    const hit = sample(origin, down);
    if (!hit) throw Error("Pad exceeds palm " + origin.toArray());
    const normal = hit.n.clone().lerp(new Vector3(0, -1, 0), 0.39).normalize();
    return { p: hit.p.addScaledVector(normal, height * (main ? 1.52 : 1)), weights: hit.weights };
  }
  const contour = [
    [1, -1.15], [1, 0.32], [0.976, 1.48], [0.92, 2.95],
    [0.793, 4.96], [0.61, 6.46], [0.4, 7.17], [0.197, 7.63],
  ];
  const rows = contour.map(([r, y]) => seq(n).map(i => point(i * PI * 2 / n, r, y)));
  const u0 = main ? 1056 : 1680;
  const length = main ? 576 : 336;
  mesh.loft(rows.map(r => r.slice().reverse()), (u, j) => [u0 + u * length, 1778 + 30 * j]);
  const top = point(0, 0, 7.8), ring = rows.at(-1);
  for (let i = 0; i < n; i++)
    mesh.face([ring[i], ring[(i + 1) % n], top], () => [u0 + length * 0.5, 2004]);
}

export function sewMitt(form, mesh) {
  const grid = sleeve(form, mesh);
  const sample = mesh.support();
  thumb(form, mesh, grid);
  pad(mesh, sample, [64, -5, 31.5, 37.2, 0], true);
  for (const toe of toePads) pad(mesh, sample, toe);
}
