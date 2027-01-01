import { half, smooth, range } from "./atelier-tops-pattern.mjs";
import { torso, sleeve } from "./atelier-tops-sew.mjs";
import { tube } from "./atelier-tops-street.mjs";

const { sin, cos, PI } = Math;

function tunic(d) {
  function panel(u, t, f, sign) {
    const p = d.panel(u, t, f, sign);
    const a = u * half;
    const lower = smooth(3.3, 8, t);
    const side = sin(a);
    const flare = lower * (17 + 1.7 * cos(6 * a));
    p.x += sign * flare * side;
    p.z += (f ? 1 : -1) * flare * cos(a) * (f ? 0.53 : 1.21);
    p.y -= (50 - 16 * side ** 5) * lower;
    return p;
  }
  function arm(v, t, f, sign) {
    const p = d.sleeve(v, t, f, sign);
    const arc = PI * v;
    const bell = smooth(0.29, 0.91, t);
    const turn = smooth(0.77, 0.87, t);
    const radius = 11 * bell + 4.3 * turn;
    p.y += radius * cos(arc) - 4 * bell;
    p.z += radius * sin(arc) * (f ? 1 : -1);
    p.x -= sign * 11 * smooth(0.47, 1, t);
    return p;
  }
  function stand(q, t, f, sign) {
    const a = half * q;
    const p = d.stand(a, t, f, sign);
    const notch = f ? smooth(0.21, 0, q) : 0;
    const flare = 1.1 * sin(PI * t) + 2.3 * t;
    p.x += sign * (flare * sin(a) + notch * t * (1.4 + 2.4 * t));
    p.y += t * ((f ? 12 : 6) + (f ? -6 : 0) * sin(a) ** 2 - 7.3 * notch ** 2);
    p.z += (f ? 1 : -1) * flare * cos(a);
    return p;
  }
  return { ...d, panel, sleeve: arm, stand };
}

function collar(loom, d, f, sign, flip) {
  const table = loom.patch(34, 8, !flip, (i, j) => {
    const q = i / 34, t = j / 8;
    const x = 1480 + sign * 251 * (f ? q : 2 - q);
    return [d.stand(q, t, f, sign), x, 1045 + 184 * t];
  });
  loom.rims.push({ rows: table, flip: !flip, width: 2.45, dv: 20 });
  if (f) {
    const edge = table[0].map((_, k) => table.slice(1).map(row => row[34 - k]));
    loom.rims.push({ rows: edge, flip: !flip, width: 1.35, du: -16 * sign });
  }
}

// Traverse the wrap as a single continuous edge. Its tangent and the
// surface normal define a local frame for both bias trim and frog loops.
function placket(loom, d) {
  const start = d.neckUV(0, true)[1];
  function at(q) {
    const u = q * q * (1.55 - 0.55 * q);
    const t = start + 4.97 * q - 0.52 * q * (1 - q);
    return d.panel(u, t, true, 1);
  }
  function basis(q) {
    const point = at(q);
    const tangent = at(q + 0.001).sub(at(q - 0.001)).normalize();
    const u = q * q * (1.55 - 0.55 * q);
    const t = start + 4.97 * q - 0.52 * q * (1 - q);
    const du = d.panel(u + 0.001, t, true, 1).sub(point);
    const dt = d.panel(u, t + 0.001, true, 1).sub(point);
    const normal = dt.cross(du).normalize();
    const left = normal.clone().cross(tangent).normalize();
    return { point, tangent, normal, left };
  }
  const edge = loom.patch(6, 50, true, (i, j) => {
    const v = i / 3 - 1, q = j / 50;
    const { point, normal, left } = basis(q);
    const h = 2.2 + 1.2 * (1 - v * v);
    const p = point.addScaledVector(normal, h).addScaledVector(left, 6.7 * v);
    return [p, 1050 + 113 * v, 1310 + 670 * q];
  });
  const side = edge[0].map((_, k) => edge.map(row => row[k]));
  loom.rims.push({ rows: side, flip: false, width: 2.54, du: 15 });
  loom.rims.push({ rows: side.slice().reverse(), flip: true, width: 2.54, du: -15 });

  for (const q of [0.056, 0.287, 0.498, 0.691]) {
    const { point, normal, left, tangent } = basis(q);
    for (const s of [-1, 1]) {
      const path = range(17).map(i => {
        const a = PI * i / 9;
        const x = 13.5 + 10.6 * cos(a), y = sin(a) * (5.28 + 0.48 * cos(a));
        return point.clone().addScaledVector(normal, 3.62 - 1.66 * cos(a))
          .addScaledVector(left, s * x).addScaledVector(tangent, y);
      });
      tube(loom, path, path.map(() => 1.7), (u, i) => [1276 + 190 * u, 1320 + 18 * i], true);
    }
    const N = 12;
    loom.patch(N, 7, false, (i, j) => {
      const a = 2 * PI * i / N, t = PI * j / 7;
      const r = 5.74 * sin(t);
      const h = 6.35 - 4.7 * cos(t);
      const p = point.clone().addScaledVector(left, r * cos(a)).addScaledVector(tangent, -r * sin(a))
        .addScaledVector(normal, h);
      return [p, 1750 + 79 * sin(t) * cos(a), 1435 + 79 * sin(t) * sin(a)];
    });
  }
}

export function sewTunic(loom, block) {
  const d = tunic(block);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, d, sign, f, flip);
      sleeve(loom, d, sign, f, flip);
      collar(loom, d, f, sign, flip);
    }
  }
  placket(loom, d);
}
