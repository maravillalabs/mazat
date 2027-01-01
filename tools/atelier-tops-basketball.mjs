import { Vector3 } from "three";
import { half, smooth, unit, bell } from "./atelier-tops-pattern.mjs";
import { torso } from "./atelier-tops-sew.mjs";

const { sin, cos, PI } = Math;

// A deep, rounded V between two broad shoulder tapes. The inset scye is
// shifted down and towards the center of the chest to free the upper arm.
function tank(d) {
  const cap = d.male ? 0.61 : 0.675;
  const width = d.male ? 72 : 65;
  function neckUV(a, front, t = 0) {
    const q = sin(a), v = front ? 4.02 - 0.43 * t : 2.41 - 0.51 * t;
    const dip = front ? 1 - 0.15 * q ** 2 : 1;
    return [q * (width - t * 12) / (cap * d.reach), -5 + v * cos(a) * dip];
  }
  function panel(u, t, f, sign) {
    const fit = 1 - (1 - cap) * smooth(-0.16, -2.15, t);
    const p = d.panel(u * fit, t, t === -5 || f, sign);
    const a = u * half, side = sin(a), crest = smooth(-3.94, -5, t);
    const torso = smooth(-1.82, 0, t);
    const fall = smooth(4.7, 8, t);
    const drape = 7.8 + 4.8 * bell((t - 3.14) / 1.81) - 12.6 * fall;
    const ease = drape + 2.1 * cos(a * 9) * bell((t - 5.66) / 0.97);
    const drop = (d.male ? 23 : 21) * side ** 4 * bell(t / 1.73);
    p.y += (1.41 + (d.male ? -5.16 : 1.65) * u ** 2) * crest - drop + (7.1 + side ** 7 * 11 - (f ? 0 : 12 * cos(a) ** 2)) * fall;
    p.x += sign * (ease * side * (0.39 + 0.61 * torso) - 6.84 * side ** 5 * bell((t - 0.32) / 1.45));
    p.z += (f ? 1 : -1) * ease * cos(a) * (1 - crest);
    if (!d.male) {
      const binding = smooth(0.5, 0.92, u) * bell((t + 1.25) / 1.03);
      p.x += sign * 5.65 * binding;
      if (f) p.z += 11.94 * binding * smooth(0, -0.76, t);
    }
    return p;
  }
  function rib(q, t, f, sign) {
    const a = half * q;
    const p = panel(...neckUV(a, f, t), f, sign);
    const relief = 2.14 * sin(0.89 * PI * t) + 0.62 * smooth(0, 0.21, t);
    p.y += relief * (0.41 + 0.59 * sin(a));
    p.z += (f ? 1 : -1) * relief * cos(a);
    return p;
  }
  function facing(v, t, f, sign) {
    const at = (u, q) => panel(u, 5 * (unit(q) - 1), f, sign);
    const p = at(1, v);
    const du = p.clone().sub(at(0.999, v));
    const dv = at(1, v + 0.001).sub(at(1, v - 0.001)).normalize();
    const n = du.clone().cross(dv).normalize().multiplyScalar(sign * (f ? -1 : 1));
    du.addScaledVector(dv, -du.dot(dv)).normalize();
    const relief = 2.32 * sin(0.86 * PI * t) + 0.38 * smooth(0, 0.22, t);
    const q = p.clone().addScaledVector(du, t * 11.7).addScaledVector(n, relief);
    const top = new Vector3(sign * 10.45 * t, 0.61 * relief - (d.male ? 4.88 : 3.29) * t, 0);
    const pit = new Vector3(sign * relief, 11.7 * t, 0);
    q.lerp(p.clone().add(top), smooth(0.28, 0, v));
    q.lerp(p.clone().add(pit), smooth(0.86, 1, v));
    return q;
  }
  return { ...d, panel, neckUV, rib, facing, rings: 13 };
}

export function sewHoops(loom, block) {
  const d = tank(block);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, d, sign, f, flip);
      for (const neck of [true, false]) {
        const n = neck ? 34 : 16, rise = neck ? 1140 : 1510;
        const strip = loom.patch(n, 7, !flip, (i, j) => {
          const v = i / n, t = j / 7;
          const point = (neck ? d.rib : d.facing)(v, t, f, sign);
          const x = 1024 + 480 * sign * (f ? v : 2 - v);
          return [point, x, rise + 180 * t];
        });
        loom.rims.push({ rows: strip, flip: !flip, width: 2.39, dv: 18 });
      }
    }
  }
}
