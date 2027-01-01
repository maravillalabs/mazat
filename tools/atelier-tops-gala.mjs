import { half, smooth, mix, bell } from "./atelier-tops-pattern.mjs";
import { sleeve, torso, button } from "./atelier-tops-sew.mjs";
import { shirt } from "./atelier-tops-coat.mjs";

const { abs, sin, cos, PI } = Math;

// A short, pointed waistcoat. Two separate halves of a shawl facing
// narrow down to the first button, then run into the overlapping edge.
function waistcoat(d) {
  const reach = (d.male ? 79 : 72) / d.reach;
  function neckUV(a, front) {
    const q = a / half;
    return front
      ? [q * reach, mix(-0.15, -5, q)]
      : [reach * sin(a), 2.14 * cos(a) - 5];
  }
  function panel(u, t, front, sign) {
    const p = d.panel(u, t, front, sign);
    // A fused front damps the small diagonal folds of the shirt block.
    const blend = smooth(0.4, 1.4, t) * smooth(7.6, 6.3, t);
    if (blend) {
      const mean = d.panel(u, t - 0.52, front, sign).lerp(d.panel(u, t + 0.52, front, sign), 0.5);
      p.lerp(mean, 0.59 * blend);
    }
    const a = half * u;
    const cap = smooth(-1.42, -4.86, t);
    const rise = smooth(-3.7, -4.92, t);
    const ease = 9.8 - 5.6 * smooth(0.8, 4.25, t) - 9.3 * smooth(5.2, 8, t);
    const corner = 1 - Math.min(1, abs(3 * u - 1));
    const tips = front ? (28 - 46 * corner - 8 * smooth(0.29, 0, u)) : (20 - 9 * cos(a));
    p.x += sign * (ease * sin(a) - 33 * cap * smooth(0.52, 1, u));
    p.y += tips * smooth(4.9, 8, t) + 6.4 * rise;
    p.z += (front ? 1 : -1) * ease * cos(a) * (1 - rise);
    return p;
  }
  function facing(q, t, front, sign) {
    const [x, y] = neckUV(q * half, front);
    const width = front ? (0.045 + 0.137 * bell((q - 0.51) / 0.36)) * q / (q + 0.13) : 0.082;
    const offset = front ? mix(width, 0.082, smooth(0.8, 1, q)) : width * sin(q * half);
    const lift = front ? 0.62 * (1 - q) : 0.49 * cos(q * half);
    const p = panel(x + t * offset, y + t * lift, front, sign);
    const h = 0.37 + 4.4 * sin(PI * (0.15 + 0.74 * t)) +
      1.4 * bell((q - 0.73) / 0.26) * (1 - t);
    const top = smooth(0.58, 1, q);
    p.y += h * (0.21 + 0.66 * top);
    p.x += sign * h * top * 0.23;
    p.z += (front ? 1 : -1) * h * (1 - top);
    return p;
  }
  function arm(v, t, front, sign) {
    const y = 5 * (v - 1);
    const root = panel(1, y, front, sign);
    const shift = root.sub(d.panel(1, y, front, sign));
    const p = d.sleeve(v, t, front, sign).addScaledVector(shift, 1 - smooth(0, 0.38, t));
    const turn = -3.55 * smooth(0, 0.039, t) * (1 - smooth(0.057, 0.15, t));
    p.y += turn * cos(PI * v);
    p.z += turn * sin(PI * v) * (front ? 1 : -1);
    return p;
  }
  function frame(u, t, sign, h = 0) {
    const point = panel(u, t, true, sign);
    const dx = panel(u + 0.001, t, true, sign).sub(point).multiplyScalar(sign).normalize();
    const dy = panel(u, t + 0.001, true, sign).sub(panel(u, t - 0.001, true, sign));
    const normal = dy.cross(dx).normalize();
    return { point: point.addScaledVector(normal, h), normal, dx };
  }
  return { ...d, panel, frame, facing, neckUV, sleeve: arm };
}

export function sewWaistcoat(loom, d) {
  const w = waistcoat(d);
  shirt(loom, { ...d, leaf(q, t, sign) {
    const p = d.leaf(q, t, sign), a = q * PI;
    const lift = 11.45 * smooth(0, 0.57, t);
    p.y += lift * (0.24 + 0.97 * sin(a));
    p.z += lift * cos(a) * (0.52 + 0.48 * smooth(0, 0.24, q));
    return p;
  } }, 0.52);

  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, w, sign, f, flip);
      sleeve(loom, w, sign, f, flip);
      const edge = loom.patch(34, 8, flip, (i, j) => {
        const q = i / 34, t = j / 8;
        return [w.facing(q, t, f, sign), 1710 + 270 * t, 1450 + 307 * q];
      });
      loom.rims.push({ rows: edge, flip, width: 2.5, du: 21 });
      loom.rims.push({ rows: edge.slice().reverse(), flip: !flip, width: 3.3, du: -21 });
    }
    const flap = loom.patch(12, 4, sign > 0, (i, j) => {
      const q = i / 12, v = j / 4;
      const { point } = w.frame(0.238 + 0.304 * q, 4.72 - 0.3 * q + 0.34 * v, sign, 3.5 - v);
      return [point, 1710 + 270 * q, 1830 + 126 * v];
    });
    loom.rims.push({ rows: flap, flip: sign > 0, width: 2.7, dv: 18 });
    loom.rims.push({ rows: flap.slice().reverse(), flip: sign < 0, width: 3.2, dv: -18 });
  }
  for (const t of [0.72, 2.15, 3.58, 5.01, 6.44]) button(loom, w.frame(0, t, 1, 0.5), 6.1, 3.6);
}
