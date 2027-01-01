import { Vector3 } from "three";
import { half, mix, smooth, range, bell } from "./atelier-tops-pattern.mjs";
import { torso, button } from "./atelier-tops-sew.mjs";
import { shortArm } from "./atelier-tops-uniform.mjs";

const { sin, cos, PI } = Math;
const W = 18, H = 16, L = 25, A = W + H;

// The loose front edge is a continuous seam from the notch of the
// collar to the hem. It flares again just above the waistband.
export function camp(d) {
  const neck = (d.collar.width + 13.8) / d.reach;
  const amount = d.male ? 1 : 0.974;
  function neckUV(a) {
    return [neck * sin(a), 2.17 * cos(a) - 5];
  }
  function panel(u, t, f, sign) {
    const p = d.panel(u, t, f, sign);
    const a = u * half, cap = smooth(-3.56, -4.94, t);
    const fall = smooth(2.89, 8, t);
    const linen = 1.7 * cos(9 * a) * bell((t - 6.06) / 1.48);
    const ease = 8.74 + 4.9 * fall + 4 * bell((t - 4.16) / 2.1) + linen;
    p.x += sign * sin(a) * ease;
    p.z += (f ? 1 : -1) * cos(a) * (ease + (f ? 3.66 : 0)) * (1 - cap);
    p.y += cap * 5.2 - 7.4 * fall;
    return p;
  }
  function face(q, t, sign) {
    const side = amount * (0.276 + 0.102 * smooth(4.59, 8, t));
    const s = mix(neck, side, smooth(-5, -0.025, t));
    const p = panel(mix(s, 1, q), t, true, sign);
    const edge = smooth(0.23, 0, q);
    p.x += sign * 3.5 * edge * sin(PI * 0.56 * (t + 5)) * smooth(0, 2.48, t);
    p.y += edge * 6 * smooth(6.92, 8, t);
    return p;
  }
  function frame(q, t, sign, rise) {
    const point = face(q, t, sign);
    const dx = face(q + 0.001, t, sign).sub(point).multiplyScalar(sign).normalize();
    const dy = face(q, t + 0.001, sign).sub(face(q, t - 0.001, sign));
    const normal = dy.cross(dx).normalize();
    return { point: point.addScaledVector(normal, rise), dx, normal };
  }
  return { ...d, neckUV, panel, face, frame, rings: W };
}

function open(loom, d, sign) {
  const flip = sign > 0;
  const courses = [
    ...range(H).map(i => 5 * (i / H - 1)),
    ...range(L).slice(1).map(i => 8 * i / L),
  ];
  const face = loom.patch(W, H + L, flip, (i, j) => {
    const q = i / W, t = courses[j];
    return [d.face(q, t, sign), 512 + sign * (35 + 445 * q), 382 + t * (t < 0 ? 70 : 74)];
  });
  const edge = face[0].map((_, i) => face.map(row => row[W - i]));
  loom.rims.push({ rows: edge, flip, width: 2.32, du: -16 * sign });
  loom.rims.push({ rows: face, flip, width: 2.2, dv: 16 });
  torso(loom, d, sign, false, !flip);
  for (const f of [true, false]) shortArm(loom, d, f, sign, d.male ? 297 : 273, true);
  if (sign > 0)
    for (const t of [-0.81, 1.22, 3.17, 5.24, 7.21])
      button(loom, d.frame(0.078, t, sign, 0.82), 5.28, 2.93);
}

function resortCollar(loom, d, sign) {
  const flip = sign > 0, m = 9;
  function peak(q, v) {
    const span = 0.396 + 0.121 * smooth(0.49, 1, v);
    const t = mix(-5, -1.65, v) - 0.66 * v * q;
    const h = 1.54 + 7.44 * bell((q - 0.27) / 0.44);
    return d.frame(q * span, t, sign, h).point;
  }
  const back = loom.patch(m, A, flip, (i, j) => {
    const q = i / m, v = j / A;
    const a = v * half;
    const p = d.panel(...d.neckUV(a), false, sign);
    const join = peak(q, 0).sub(d.face(0, -5, sign));
    const y = mix(36.2, -9.53, q) + 5.74 * sin(PI * q);
    const out = new Vector3(sign * 14.3 * sin(a) * q, y, -8.55 + 3.5 * q);
    p.add(out.lerp(join, smooth(0, 1, v)));
    return [p, 969 + 284 * q, 1051 + 406 * v];
  });
  const leaf = loom.patch(m, 14, flip, (i, j) => {
    const q = i / m, v = j / 14;
    return [peak(q, v), 969 + 284 * q, 1457 + 343 * v];
  });
  const all = back.slice(0, -1).concat(leaf);
  const side = all[0].map((_, i) => all.map(row => row[i]));
  loom.rims.push({ rows: leaf, flip, width: 2.13, dv: 17 });
  loom.rims.push({ rows: side, flip: !flip, width: 2.18, du: 15 });
  loom.rims.push({ rows: side.slice().reverse(), flip, width: 2.13, du: -15 });
}

export function sewIsland(loom, block) {
  const d = camp(block);
  for (const sign of [-1, 1]) {
    open(loom, d, sign);
    resortCollar(loom, d, sign);
  }
}
