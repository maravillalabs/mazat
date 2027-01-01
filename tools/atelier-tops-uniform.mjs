import { Vector3 } from "three";
import { smooth, mix, bell } from "./atelier-tops-pattern.mjs";
import { button, torso, pointCollar, shirtFront } from "./atelier-tops-sew.mjs";

const { abs, sin, cos, PI } = Math;

// The turned cuffs are cut across the sleeve at a slight angle to the
// grain. Endx is the wrist-side station in the common fitting frame.
export function shortArm(loom, d, f, sign, endx, wide = false) {
  const flip = f === (sign > 0);
  const rows = loom.patch(16, 18, flip, (i, j) => {
    const v = 1 - i / 16, u = j / 18;
    const a = PI * v;
    const root = d.sleeve(v, 0, f, sign);
    const offset = d.panel(1, 5 * (v - 1), f, sign).sub(root);
    const start = abs(root.x);
    const t = u * (endx + 3.53 * cos(a) - start) / (d.end - start);
    const p = d.sleeve(v, t, f, sign).addScaledVector(offset, 1 - smooth(0, 0.64, u));
    const roll = 1.93 * bell((u - 0.857) / 0.043) + 1.18 * bell((u - 0.985) / 0.036);
    const ease = (wide ? 5.84 : 1.61) * smooth(0, 0.78, u);
    const r = mix(ease, wide ? 8.03 : 0.54, smooth(0.792, 0.839, u)) + roll;
    p.y += r * cos(a);
    p.z += r * sin(a) * (f ? 1 : -1);
    return [p, 446 + (f ? -414 : 414) * v, 1040 + 950 * u];
  });
  loom.rims.push({ rows, flip, width: 2.14, dv: 15 });
}

function pocket(loom, d, sign) {
  const flip = sign > 0;
  const center = d.male ? 72 : 67, width = d.male ? 34 : 32;
  const root = d.male ? -1.04 : -1.01;
  function at(u, t, h) {
    return d.front((center + u * width) * sign, root + t + 0.032 * u, h);
  }
  const body = loom.patch(16, 12, flip, (i, j) => {
    const u = i / 8 - 1, t = j / 12;
    const end = 1.84 - 0.198 * smooth(0.72, 1, abs(u));
    const ridge = smooth(0.38, 0.24, abs(u)) * 1.42;
    const height = 2.17 + (ridge + 1.04) * sin(PI * 0.91 * t);
    return [at(u, t * end, height).point, 1174 + 218 * u, 1501 + 438 * t];
  });
  const flap = loom.patch(16, 6, flip, (i, j) => {
    const u = i / 8 - 1, t = j / 6;
    const end = 0.715 - 0.196 * abs(u);
    const h = 1.59 + 4.55 * smooth(0, 0.664, t) + 1.24 * sin(PI * t);
    return [at(u * 1.023, mix(-0.069, end, t), h).point, 1857 + 143 * u, 1461 + 175 * t];
  });
  for (const rows of [body, flap]) {
    const edges = rows[0].map((_, i) => rows.map(row => row[i]));
    loom.rims.push({ rows: edges, flip: !flip, width: 1.73, du: 15 });
    loom.rims.push({ rows: edges.slice().reverse(), flip, width: 1.73, du: -15 });
    loom.rims.push({ rows, flip, width: 1.81, dv: 18 });
  }
  button(loom, at(0, 0.391, 7.04), 5.08, 2.71);
  const bar = loom.patch(12, 4, flip, (i, j) => {
    const u = i / 6 - 1, t = j / 4;
    return [at(u * 0.655, -0.495 + 0.214 * t, 2.32).point, (sign > 0 ? 1928 : 1785) + 57 * u, 1718 + 69 * t];
  });
  loom.rims.push({ rows: bar, flip, width: 2.23, dv: 17 });
  loom.rims.push({ rows: bar.slice().reverse(), flip: !flip, width: 2.23, dv: -17 });
}

function epaulette(loom, d, sign) {
  const flip = sign > 0;
  function at(q, t) {
    const u = mix(0.526, 0.944, q + (1 - q) * 0.142 * abs(t));
    const p = d.panel(u, -5 + 0.806 * abs(t), t >= 0, sign);
    p.y += 2.87 + 1.89 * sin(PI * q);
    return p;
  }
  const rows = loom.patch(9, 8, flip, (i, j) => {
    const u = i / 9, t = j / 4 - 1;
    return [at(u, t), 1714 + 286 * u, 1920 + 76 * t];
  });
  loom.rims.push({ rows, flip, width: 2, dv: 13 });
  loom.rims.push({ rows: rows.slice().reverse(), flip: !flip, width: 2, dv: -13 });
  const point = at(0.263, 0);
  const dx = at(0.28, 0).sub(point).multiplyScalar(sign).normalize();
  const normal = new Vector3(-dx.y, dx.x, 0).normalize();
  button(loom, { point, dx, normal }, 5.13, 2.45);
}

export function sewUniform(loom, d) {
  const service = d.key === "Badge";
  const end = (d.male ? 291 : 259) - (service ? 0 : 11.5);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      torso(loom, d, sign, f, f === (sign > 0));
      shortArm(loom, d, f, sign, end);
    }
    pointCollar(loom, service ? d : { ...d, leaf(q, t, side) {
      const p = d.leaf(q, t, side);
      const turn = smooth(0.28, 0, q) * smooth(0, 1, t);
      p.y += 11.33 * turn;
      p.x -= side * 3.86 * turn;
      p.z -= 5.45 * turn;
      return p;
    } }, sign);
    if (service) {
      pocket(loom, d, sign);
      epaulette(loom, d, sign);
    }
  }
  shirtFront(loom, d, service ? 8 : 0.705);
}
