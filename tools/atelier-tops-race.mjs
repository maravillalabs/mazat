import { curve } from "./atelier-tee-pattern.mjs";
import { Vector3 } from "three";
import { half, bell, mix, smooth } from "./atelier-tops-pattern.mjs";
import { sleeve, torso } from "./atelier-tops-sew.mjs";

const { cos, PI, sin } = Math;

// The waist sits above a high belt. A broad upper sleeve tapers into the
// elbow, then releases into an angled bell over the wrist seal.
function race(d) {
  const { male } = d;
  // The chest yoke holds the jersey close. Below it the fitted band
  // follows the changing ribcage depth without flattening the front.
  const sideFit = [0, 1.1, 3.7, 7.2, 10.5, 12.3, 13.8, 14.1, 15.3];
  const frontFit = male
    ? [0, 1.18, 2.75, 4.9, 6.7, 8.73, 9.42, 9.61, 10.27]
    : [0, 1.55, 4.4, 8.27, 11.86, 14.1, 15.5, 16.1, 15.8];
  const backFit = [0, 0.54, 1.46, 2.91, 5.5, 8.86, 11.4, 12.1, 13.3];
  function panel(u, t, f, sign) {
    const level = t > 0 ? t * 0.456 : t;
    const p = d.panel(u, level, f, sign);
    const a = half * u, side = sin(a);
    const cap = smooth(-3.49, -4.97, t);
    const settle = smooth(-3.85, -1.1, t);
    const turn = smooth(6.48, 7.03, t);
    const fold = 0.78 * bell((t - 6.42) / 0.41) - 1.32 * turn;
    const scye = male ? 4.2 * bell((t + 0.33) / 1.59) : 0;
    const sideEase = 8.9 - 11.4 * settle - curve(t / 8, sideFit) + fold + scye;
    const chest = curve(t / 8, f ? frontFit : backFit);
    const center = f && !male ? 2.68 * bell(u / 0.263) * bell((t - 0.43) / 4.91) : 0;
    const band = (male ? 4.57 : 3.54) * smooth(5.7, 8, t);
    const depth = (f ? 10.9 : 8.9) - (f ? 9.7 : 9.1) * settle - chest - center + fold + band;
    p.x += sign * side * sideEase;
    p.y += 4.2 * cap + 4.7 * side ** 3 * smooth(2.17, 8, t);
    p.z += (f ? 1 : -1) * cos(a) * depth * (1 - cap);
    return p;
  }
  function arm(v, t, f, sign) {
    const s = 5 * (v - 1), a = PI * v;
    const adjust = panel(1, s, f, sign).sub(d.panel(1, s, f, sign));
    const p = d.sleeve(v, t, f, sign).addScaledVector(adjust, 1 - smooth(0, 0.43, t));
    const pin = smooth(0.807, 0.896, t);
    const gather = 1.9 * cos(6 * a) + 1.3 * cos(11 * a);
    const bellEnd = (25 + gather) * smooth(0.43, 0.826, t);
    const round = 3.75 * bell((t - 0.215) / 0.219) * smooth(0, 0.11, t);
    const pit = male ? 2.7 * bell((v - 0.84) / 0.165) * bell((t - 0.07) / 0.1) * smooth(0, 0.043, t) : 0;
    const step = mix(bellEnd + round + pit, 1, pin);
    p.x += sign * 7.29 * bell((t - 0.817) / 0.094) * cos(a);
    p.y += step * cos(a) - 6.2 * bell((t - 0.782) / 0.14);
    p.z += (f ? 1 : -1) * sin(a) * step;
    return p;
  }
  function stand(q, t, front, sign) {
    const a = half * q;
    const origin = panel(...d.neckUV(a, front), front, sign);
    const height = (male ? 1302 : 1299) - (front ? 13 : 0) * cos(a) ** 2;
    const z = -29 + (front ? (male ? 67 : 69) : -47) * cos(a);
    const lip = 2.24 * bell((t - 0.934) / 0.09);
    const x = (male ? 53.5 : 46.5) + lip;
    const tip = new Vector3(sign * x * sin(a), height, z + (front ? 1 : -1) * cos(a) * lip);
    return origin.lerp(tip, t);
  }
  return { ...d, panel, sleeve: arm, stand };
}

function collar(loom, d, f, sign) {
  const flip = f !== (sign > 0);
  const rows = loom.patch(34, 11, flip, (i, j) => {
    const q = i / 34, t = j / 11;
    const x = 1460 + sign * 254 * (f ? q : 2 - q);
    return [d.stand(q, t, f, sign), x, 1045 + 176 * t];
  });
  loom.rims.push({ rows, flip, width: 2.13, dv: 18 });
}

export function sewRacer(loom, block) {
  const d = race(block);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, d, sign, f, flip);
      sleeve(loom, d, sign, f, flip);
      collar(loom, d, f, sign);
    }
  }
}
