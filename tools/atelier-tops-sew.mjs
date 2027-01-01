import { Vector3 } from "three";
import { half, mix, range } from "./atelier-tops-pattern.mjs";

const { abs, sin, cos, min, PI } = Math;
const width = 18, sleeveArc = 16, ring = width + sleeveArc;
const rows = 25;
const X = (u, front, sign) => (front ? 512 : 1536) + 480 * u * (front ? sign : -sign);
const Y = t => t < 0 ? 382 + 70 * t : 382 + 74 * t;

// Flatten a radial patch at the neck into the horizontal courses of the
// body panels. Keep UVs continuous over the upper chest and the back.
export function torso(loom, d, sign, front, flip) {
  const { patch, rims } = loom;
  const rings = d.rings ?? 10;
  patch(ring, rings, flip, (i, j) => {
    const a = half * i / ring;
    const [x, y] = d.neckUV(a, front);
    const u = mix(x, min(1, i / width), j / rings);
    const t = mix(y, 5 * (min(1, (ring - i) / sleeveArc) - 1), j / rings);
    return [d.panel(u, t, front, sign), X(u, front, sign), Y(t)];
  });
  const lower = patch(width, rows, flip, (i, j) => {
    const u = i / width, t = 8 * j / rows;
    return [d.panel(u, t, front, sign), X(u, front, sign), Y(t)];
  });
  rims.push({ rows: lower, flip, width: 1.75, dv: 16 });
}

export function pointCollar(loom, d, sign) {
  const { patch, rims } = loom;
  for (const front of [true, false]) {
    const flip = front !== (sign > 0);
    const stand = patch(ring, 5, flip, (i, j) => {
      const u = i / ring, v = j / 5;
      const x = 1470 + 265 * sign * (front ? u : 2 - u);
      return [d.stand(half * u, v, front, sign), x, 1040 + 95 * v];
    });
    rims.push({ rows: stand, flip, width: 1.3, dv: 14 });
  }
  const flip = sign > 0;
  const N = 34;
  const layers = [0, 0.08, 0.18, 0.33, 0.5, 0.68, 0.83, 0.95, 1];
  const leaf = patch(N, layers.length - 1, flip, (i, j) => {
    const u = i / N, t = layers[j];
    return [d.leaf(u, t, sign), 930 + 520 * u, 1200 + 230 * t];
  });
  rims.push({ rows: leaf, flip, width: 2, dv: 16 });
  const opening = range(N).map(i => leaf.map(row => row[N - i]));
  rims.push({ rows: opening, flip, width: 2, du: -16 });
}

// Closed bevelled front and a shallow well for four holes and a thread
// cross. Back rim enters the cloth slightly so no gap appears in motion.
export function button(loom, frame, radius = 5, depth = 2.8) {
  const { dx, point, normal } = frame;
  const dy = normal.clone().cross(dx).normalize();
  const profile = [[0.76, -0.27], [1, 0.05], [1, 0.67], [0.89, 1], [0.69, 1], [0.56, 0.73], [0, 0.73]];
  const N = 12;
  loom.patch(N, profile.length - 1, false, (i, j) => {
    const a = 2 * PI * i / N;
    const [r, z] = profile[j];
    const x = cos(a) * r, y = sin(a) * r;
    const p = point.clone().addScaledVector(normal, z * depth)
      .addScaledVector(dx, x * radius).addScaledVector(dy, y * radius);
    return [p, 1780 + 82 * x, 1290 + 82 * y];
  });
}

export function shirtFront(loom, d, end = 8) {
  const start = d.neckUV(0, true)[1];
  const levels = range(45).map(i => mix(start, end, i / 45));
  const flap = [-1, -0.94, -0.83, -0.37, 0, 0.37, 0.83, 0.94, 1];
  loom.patch(flap.length - 1, levels.length - 1, true, (i, j) => {
    const u = flap[i], t = levels[j];
    const height = abs(u) === 1 ? -0.45 : abs(u) > 0.9 ? 1.45 : 2.55;
    const { point } = d.front(13.5 * u, t, height);
    return [point, 1576 + 54 * u, 1190 + 810 * j / (levels.length - 1)];
  });
  const normal = new Vector3(0, 0.39, 0.92).normalize();
  const point = d.stand(0, 0.52, true, 1);
  button(loom, { normal, point, dx: new Vector3(1, 0, 0) }, 4.7, 2.6);
  for (const t of [-2.01, -0.22, 1.58, 3.46, 5.29, 7.05])
    if (t < end - 0.2) button(loom, d.front(0, t, 2.85));
}

export function sleeve(loom, d, sign, front, flip) {
  const course = [
    ...range(22).map(i => 0.77 * i / 22),
    0.802, 0.827, 0.846, 0.859, 0.872, 0.883, 0.899, 0.93, 0.965, 0.99, 1,
  ];
  const cut = d.cut.wrist;
  const arm = loom.patch(sleeveArc, course.length - 1, flip, (i, j) => {
    const v = 1 - i / sleeveArc;
    const base = d.sleeve(v, 0, front, sign);
    const dist = d.end - abs(base.x);
    const u = course[j];
    const t = u < 0.872 ? u / 0.872 * (1 - cut / dist) : 1 - (1 - u) / 0.128 * (cut / dist);
    const x = 446 + (front ? -414 : 414) * v;
    return [d.sleeve(v, t, front, sign), x, 1040 + 950 * u];
  });
  loom.rims.push({ rows: arm, flip, width: 2, dv: 15 });
  if (front && ["Point", "Prefect", "Gala"].includes(d.key)) {
    const v = 0.61, a = PI * v;
    const t = 1 - cut * 0.5 / (d.end - abs(d.sleeve(v, 0, true, sign).x));
    const normal = new Vector3(0, cos(a), sin(a));
    const point = d.sleeve(v, t, true, sign);
    button(loom, { point, normal, dx: new Vector3(1, 0, 0) }, 4.7, 2.6);
  }
}

export function sew(loom, d) {
  for (const sign of [-1, 1]) {
    for (const front of [true, false]) {
      const flip = front === (sign > 0);
      torso(loom, d, sign, front, flip);
      sleeve(loom, d, sign, front, flip);
    }
    pointCollar(loom, d, sign);
  }
  shirtFront(loom, d);
}
