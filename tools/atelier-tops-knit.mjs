import { Vector3 } from "three";
import { half, mix, smooth, bell } from "./atelier-tops-pattern.mjs";
import { sleeve, torso } from "./atelier-tops-sew.mjs";
import { shirt } from "./atelier-tops-coat.mjs";

const { abs, sin, cos, PI } = Math;
const arc = 34;
const rows = [0, 0.08, 0.25, 0.5, 0.76, 0.93, 1];

const cap = t => 30 * smooth(-1.45, -4.72, t);

function sweater(d, vest) {
  const width = (d.male ? 79 : 70) + (vest ? 5 : 0);
  const point = vest ? -0.14 : -1.38;
  function neckUV(a, front, t = 0) {
    const q = a / half;
    const ratio = (width - 15 * t) / d.reach;
    return front
      ? [q * ratio, mix(point - 0.53 * t, -5, q)]
      : [sin(a) * ratio, (2.15 - t * 0.43) * cos(a) - 5];
  }
  function panel(u, t, front, sign) {
    const p = d.panel(u, t, front, sign);
    const rise = smooth(-3.4, -4.93, t);
    const rib = smooth(6.52, 6.88, t);
    const fold = 4.6 * bell((t - 6.31) / 0.35) - 2.2 * bell((t - 6.8) / 0.15);
    const nap = 2.8 * cos(half * u * 12) * bell((t - 6.27) / 0.79);
    const side = (vest ? 8.6 : 4) + fold + nap - (vest ? 6.2 : 5.1) * rib - 10.5 * smooth(6.83, 8, t);
    p.y += 10 * smooth(4.8, 8, t);
    if (vest) p.x -= sign * cap(t) * smooth(0.52, 1, u);
    p.x += sign * side * sin(half * u);
    p.y += (vest ? 6.8 : 3.8) * rise;
    p.z += (front ? 1 : -1) * side * cos(half * u) * (1 - rise);
    return p;
  }
  function binding(q, t, f, sign) {
    const a = q * half;
    const p = panel(...neckUV(a, f, t), f, sign);
    const h = 2.1 * sin(PI * 0.91 * t) + 0.81 * smooth(0, 0.13, t);
    const rise = smooth(0.16, 1, q);
    p.x += sign * h * sin(a) * 0.31;
    p.y += h * (0.64 + 0.36 * rise);
    p.z += (f ? 1 : -1) * h * (1 - rise);
    return p;
  }
  function arm(v, t, f, sign) {
    const s = 5 * (v - 1);
    const delta = panel(1, s, f, sign).sub(d.panel(1, s, f, sign));
    return d.sleeve(v, t, f, sign).addScaledVector(delta, 1 - smooth(0, 0.44, t));
  }
  return { ...d, panel, binding, neckUV, sleeve: arm };
}

function shortSleeve(loom, d, knit, f, sign, flip) {
  const { patch, rims } = loom;
  const N = 16;
  const grid = patch(N, 12, flip, (i, j) => {
    const v = 1 - i / N, u = j / 12;
    const end = (d.male ? 278 : 248) + 5.3 * cos(PI * v);
    const x = abs(d.sleeve(v, 0, f, sign).x);
    const t = u * (end - x) / (d.end - x);
    const p = d.sleeve(v, t, f, sign);
    p.x -= sign * cap(5 * (v - 1)) * (1 - smooth(0, 0.75, u));
    const turn = 1.4 * bell((u - 0.94) / 0.05) - (d.male ? 4.3 : 0) * (1 - smooth(0.07, 0.36, u));
    p.y += turn * cos(PI * v);
    p.z += (f ? 1 : -1) * turn * sin(PI * v);
    return [p, 446 + (f ? -414 : 414) * v, 1040 + 950 * u];
  });
  rims.push({ rows: grid, flip, width: 1.75, dv: 16 });
  const tape = patch(N, rows.length - 1, flip, (i, j) => {
    const v = 1 - i / N, t = rows[j], a = PI * v;
    const root = knit.panel(1, 5 * (v - 1), f, sign);
    const end = d.sleeve(v, mix(0.064, 0.038, smooth(0.67, 1, v)), f, sign);
    end.x -= sign * cap(5 * (v - 1)) * 0.95;
    const relief = 2.45 * sin(t * 2.25) + 1.1 * t;
    const radial = new Vector3(0, cos(a), sin(a) * (f ? 1 : -1));
    return [root.lerp(end, t).addScaledVector(radial, relief), 1710 + 270 * t, 1450 + 525 * v];
  });
  rims.push({ rows: tape, flip, width: 2.3, du: 21 });
}

export function sewKnit(loom, d) {
  const vest = d.key === "Scholar";
  const knit = sweater(d, vest);
  if (vest) {
    // Roll the shirt collar up over the vest binding from the stand.
    const leaf = (q, t, sign) => {
      const p = d.leaf(q, t, sign), a = q * PI;
      const lift = 10.6 * smooth(0, 0.57, t);
      p.y += lift * (0.24 + 0.97 * sin(a));
      p.z += lift * cos(a) * (0.55 + 0.45 * smooth(0, 0.24, q));
      return p;
    };
    shirt(loom, { ...d, leaf }, 0.67);
  }
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, knit, sign, f, flip);
      if (vest) shortSleeve(loom, d, knit, f, sign, flip);
      else sleeve(loom, knit, sign, f, flip);
      const neck = loom.patch(arc, rows.length - 1, !flip, (i, j) => {
        const u = i / arc, t = rows[j];
        return [knit.binding(u, t, f, sign), 1710 + 270 * t, 1450 + 525 * u];
      });
      loom.rims.push({ rows: neck, flip: !flip, width: 2.7, du: 19 });
    }
  }
}
