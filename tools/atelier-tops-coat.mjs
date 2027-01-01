import { Vector3 } from "three";
import { curve } from "./atelier-tee-pattern.mjs";
import { half, bell, mix, range, smooth } from "./atelier-tops-pattern.mjs";
import { pointCollar, shirtFront, button, sleeve, torso } from "./atelier-tops-sew.mjs";

const { PI, sin, cos, min } = Math;
const W = 18, H = 16, L = 25, A = W + H;

// A separate shirt front overlaps the inside of the open jacket. Its
// turned hem remains visible between the sides of the longer outer shell.
export function shirt(loom, d, end = 7.47) {
  const N = 21, H = 13;
  for (const sign of [-1, 1]) {
    const { patch, rims } = loom;
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      const X = u => 1174 + (f ? sign : -sign) * 365 * u;
      patch(N + H, 9, flip, (i, j) => {
        const [a, b] = d.neckUV(half * i / (N + H), f);
        const u = mix(a, 0.66 * min(1, i / N), j / 9);
        const t = mix(b, (f ? 5 : 3.2) * min(1, (N + H - i) / H) - 5, j / 9);
        return [d.panel(u, t, f, sign), X(u), 1490 + 34 * (5 + t)];
      });
      if (!f) continue;
      const levels = end < 1 ? 4 : 20;
      const lower = patch(N, levels, flip, (i, j) => {
        const u = 0.66 * i / N, t = end * j / levels;
        return [d.panel(u, t, f, sign), X(u), 1660 + 320 * j / levels];
      });
      rims.push({ rows: lower, flip, width: 1.6, dv: 13 });
    }
    pointCollar(loom, d, sign);
  }
  shirtFront(loom, d, end);
}

function openCut(d) {
  const { male } = d;
  const neck = (d.collar.width + 13) / d.reach;
  function neckUV(a) {
    return [neck * sin(a), 5 * (0.395 * cos(a) - 1)];
  }
  function panel(u, t, front, sign) {
    const p = d.panel(u, t, front, sign);
    const a = half * u, skirt = smooth(3.8, 8, t);
    const side = 7.8 + 2.3 * bell((t - 3.2) / 2.3) + 12.5 * skirt;
    const lift = 4.7 * smooth(-3.45, -4.99, t);
    p.x += sign * side * sin(a);
    p.y += lift - (51 + 14 * sin(a) ** 2) * skirt;
    const layer = 10.8 + (front ? 7 : 22) * skirt;
    p.z += (front ? 1 : -1) * layer * cos(a) * smooth(-5, -3.86, t);
    return p;
  }
  function arm(v, t, f, sign) {
    const s = 5 * (v - 1);
    const diff = panel(1, s, f, sign).sub(d.panel(1, s, f, sign));
    return d.sleeve(v, t, f, sign).addScaledVector(diff, 1 - smooth(0, 0.41, t));
  }
  function side(t) {
    // The crease runs from the nape through the break point at the
    // natural waist. Below that, the open sides part over the waistband.
    const spread = (male ? 1 : 0.965) * curve((t + 5) / 13, [1, 0.94, 0.9, 0.82, 0.69,
      0.52, 0.4, 0.35, 0.34, 0.35, 0.36, 0.39, 0.45, 0.55]);
    return mix(neck, 0.5 * spread, smooth(-5, -3.9, t));
  }
  function face(q, t, sign) {
    const u = mix(side(t), 1, q);
    const p = panel(u, t, true, sign);
    p.y += 13 * smooth(0.25, 0, q) * smooth(6.8, 8, t);
    return p;
  }
  function frame(q, t, sign, height = 0) {
    const point = face(q, t, sign);
    const dx = face(q + 0.001, t, sign).sub(point).normalize().multiplyScalar(sign);
    const down = face(q, t + 0.001, sign).sub(face(q, t - 0.001, sign));
    const normal = down.cross(dx).normalize();
    return { point: point.addScaledVector(normal, height), normal, dx };
  }
  return { ...d, rings: W, neckUV, panel, sleeve: arm, face, frame };
}

function jacket(loom, d, sign) {
  const flip = sign > 0;
  const { patch, rims } = loom;
  const courses = [
    ...range(H).map(i => 5 * (i / H - 1)),
    ...range(L).slice(1).map(i => 8 * i / L),
  ];
  const side = patch(W, H + L, flip, (i, j) => {
    const q = i / W, t = courses[j];
    return [d.face(q, t, sign), 512 + sign * (35 + 445 * q), 382 + t * (t < 0 ? 70 : 74)];
  });
  rims.push({ rows: side, flip, width: 2.7, dv: 16 });
  const edge = range(W).map(i => side.map(row => row[W - i]));
  rims.push({ rows: edge, flip, width: 3.2, du: -18 * sign });
  torso(loom, d, sign, false, !flip);
  for (const f of [true, false]) sleeve(loom, d, sign, f, f === flip);
}

// A continuous raised collar returns over both shoulder seams. At the gorge
// the two independent folded blades leave a sharp wedge of jacket visible.
export function lapel(loom, d, sign) {
  const flip = sign > 0;
  const { patch, rims } = loom;
  const widths = [0, 0.08, 0.21, 0.42, 0.65, 0.84, 1];
  const shoulder = 0.36;
  function peak(q, t) {
    const w = curve(t, [shoulder, 0.379, 0.357, 0.333, 0.296, 0.26, 0.191]);
    const v = mix(-5, -2.82, t) - 0.02 * q * t;
    const roll = mix(2.8, 8.4, bell((q - 0.29) / 0.37));
    return d.frame(q * w, v, sign, roll).point;
  }
  const back = patch(widths.length - 1, A, flip, (i, j) => {
    const q = widths[i], v = j / A;
    const a = v * half;
    const [u, t] = d.neckUV(a);
    const p = d.panel(u, t, false, sign);
    const seam = peak(q, 0).sub(d.face(0, -5, sign));
    const rise = mix(d.male ? 40 : 37, -19, q) + 4 * sin(PI * q);
    const out = new Vector3(sign * 13 * sin(a) * q, rise, -9 + 2 * q);
    p.add(out.lerp(seam, smooth(0, 1, v)));
    return [p, 1710 + 270 * q, 1435 + 115 * v];
  });
  const upper = patch(widths.length - 1, 10, flip, (i, j) => {
    const q = widths[i], t = j / 10;
    return [peak(q, t), 1710 + 270 * q, 1550 + 113 * t];
  });
  const upperEdge = back.slice(0, -1).concat(upper);
  const turn = list => list[0].map((_, i) => list.map(row => row[i]));
  rims.push({ rows: turn(upperEdge), flip: !flip, width: 2.1, du: 16 });
  rims.push({ rows: upper, flip, width: 1.8, dv: 15 });
  const levels = [0, 0.059, 0.071, ...range(20).slice(1).map(i => mix(0.071, 1, i / 20))];
  const blade = patch(widths.length - 1, levels.length - 1, flip, (i, j) => {
    const q = widths[i], h = levels[j];
    const w = h <= 0.071 ? mix(0.174, 0.407, h / 0.071)
      : curve((h - 0.071) / 0.929, [0.407, 0.34, 0.284, 0.239, 0.19, 0.143, 0.101, 0.057, 0.009]);
    const t = mix(-2.77, 2.87, h) - q * smooth(0, 0.07, h) * 0.276 * (1 - h);
    const ridge = 3.3 + 6.3 * bell((q - 0.32) / 0.38);
    const height = ridge * (1 - 0.8 * smooth(0.87, 1, h));
    const p = d.frame(w * q, t, sign, height).point;
    return [p, 1710 + 270 * q, 1710 + 296 * h];
  });
  rims.push({ rows: turn(blade), flip: !flip, width: 2.2, du: 15 });
  rims.push({ rows: blade.slice(0, 2).reverse(), flip: !flip, width: 1.7, dv: -13 });
}

function details(loom, d, sign) {
  const flip = sign > 0;
  if (sign < 0) {
    for (const t of [3.03, 4.49, 5.95]) button(loom, d.frame(0.091, t, sign, 0.75), 8.2, 4.3);
  }
  function flap(chest) {
    const rows = loom.patch(12, 4, flip, (i, j) => {
      const u = i / 12, s = j / 4;
      const q = mix(chest ? 0.292 : 0.203, chest ? 0.648 : 0.696, u);
      const t = (chest ? -0.43 + 0.31 * s - 0.18 * u : 4.94 + 0.71 * s - 0.13 * u) -
        0.08 * smooth(0.83, 1, s) * (2 * u - 1) ** 8;
      const h = mix(0.5, 3.5, smooth(0, 0.31, s)) + 0.95 * sin(PI * s);
      return [d.frame(q, t, sign, h).point, 1980 - (chest ? 96 : 270) * s, 1740 + 226 * u];
    });
    loom.rims.push({ rows, flip, width: 2.5, du: -16 });
  }
  if (sign > 0) flap(true);
  flap(false);
}

export function sewCoat(loom, shirtCut) {
  shirt(loom, shirtCut);
  const d = openCut(shirtCut);
  for (const sign of [-1, 1]) {
    jacket(loom, d, sign);
    lapel(loom, d, sign);
    details(loom, d, sign);
  }
}
