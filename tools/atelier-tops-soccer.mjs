import { half, smooth, bell } from "./atelier-tops-pattern.mjs";
import { button, torso } from "./atelier-tops-sew.mjs";

const { abs, sin, cos, PI } = Math;

// A curved V over the chest and a low back collar. The dropped rear
// panel and lightly raised side seams give the split-hem silhouette.
function match(d) {
  const baseball = d.key === "Slugger";
  const width = (d.male ? 60 : 58) / d.reach;
  function neck(a, f, t) {
    const reach = width - (d.male ? 11.4 : 11.7) * t / d.reach;
    const v = f ? (baseball ? 3.81 : 3.43) - 0.54 * t : 1.97 - 0.46 * t;
    const x = reach * sin(a);
    const peak = f ? 1 - (baseball ? 0.49 : 0.27) * sin(a) : 1;
    return [x, -5 + v * cos(a) * peak];
  }
  function panel(u, t, f, sign) {
    const p = d.panel(u, t, f, sign);
    const a = u * half;
    const crest = smooth(-3.46, -4.95, t);
    const side = sin(a);
    const fall = smooth(3.5, 8, t);
    const fullness = 5.3 + 2.6 * bell((t - 3.11) / 1.22) - 11 * fall;
    const fold = 1.1 * cos(9 * a) * bell((t - 5.98) / 1.24);
    const ease = fullness + fold;
    p.x += sign * ease * side;
    p.y += 3.4 * crest + (16 + 14 * side ** 7 - (f ? 0 : 16 * cos(a) ** 2)) * fall;
    p.z += (f ? 1 : -1) * ease * cos(a) * (1 - crest);
    return p;
  }
  function binding(q, t, f, sign) {
    const a = q * half;
    const p = panel(...neck(a, f, t), f, sign);
    const turn = 2.28 * sin(0.83 * PI * t);
    p.y += turn * (0.61 + 0.39 * sin(a));
    p.z += (f ? 1 : -1) * turn * cos(a);
    return p;
  }
  function arm(v, q, f, sign) {
    const a = PI * v;
    const s = 5 * (v - 1);
    const root = d.sleeve(v, 0, f, sign);
    const x = abs(root.x);
    const end = (d.male ? 292 : 267) + 3.7 * cos(a);
    const extension = panel(1, s, f, sign).sub(root);
    const t = q * (end - x) / (d.end - x);
    const p = d.sleeve(v, t, f, sign).addScaledVector(extension, 1 - smooth(0.06, 0.9, q));
    const turn = smooth(0.78, 0.835, q);
    const ease = 3.12 * smooth(0, 0.69, q) + 1.3 * bell((q - 0.837) / 0.034) - 3.4 * turn;
    p.y += ease * cos(a);
    p.z += ease * sin(a) * (f ? 1 : -1);
    return p;
  }
  return { ...d, panel, neckUV: (a, f) => neck(a, f, 0), binding, arm };
}

export function sewSoccer(loom, block) {
  const d = match(block);
  const baseball = block.key === "Slugger";
  if (baseball) placket(loom, d);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, d, sign, f, flip);
      const neck = loom.patch(34, 6, !flip, (i, j) => {
        const q = i / 34, t = j / 6;
        return [d.binding(q, t, f, sign), 1465 + 256 * sign * (f ? q : 2 - q), baseball ? 1040 + 119 * t : 1120 + 165 * t];
      });
      loom.rims.push({ rows: neck, flip: !flip, width: 2.35, dv: 21 });
      const grid = loom.patch(16, 18, flip, (i, j) => {
        const v = 1 - i / 16, t = j / 18;
        return [d.arm(v, t, f, sign), 446 + (f ? -414 : 414) * v, 1040 + 950 * t];
      });
      loom.rims.push({ rows: grid, flip, width: 2.15, dv: 15 });
    }
  }
}

// The curved tape below the V lies over the center seam. The buttons
// follow its local slope, including the change of angle over the bust.
function placket(loom, d) {
  function at(q, t, rise) {
    const p = (u, v) => d.panel(abs(u), v, true, u < 0 ? -1 : 1);
    const point = p(q, t);
    const dx = p(q + 0.001, t).sub(p(q - 0.001, t)).normalize();
    const normal = p(q, t + 0.001).sub(p(q, t - 0.001)).cross(dx).normalize();
    return { point: point.addScaledVector(normal, rise), dx, normal };
  }
  const us = [-1, -0.93, -0.8, -0.53, 0, 0.53, 0.8, 0.93, 1];
  loom.patch(us.length - 1, 41, true, (i, j) => {
    const u = us[i], v = j / 41;
    const start = d.neckUV(0, true)[1] - 0.545 * abs(u);
    const t = start + v * (8 - start);
    const height = abs(u) === 1 ? -0.39 : abs(u) > 0.9 ? 1.29 : 2.4;
    return [at(0.071 * u, t, height).point, 1080 + 82 * u, 1360 + 640 * v];
  });
  for (const t of [-0.58, 0.94, 2.51, 4.13, 5.7, 7.24])
    button(loom, at(0, t, 2.62), 5.42, 3.28);
}
