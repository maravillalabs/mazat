// Studio measurements in millimetres on the common character frame.
import { Vector3 } from "three";
import { curve, draft } from "./atelier-tee-pattern.mjs";

const { PI, sin, cos, min, max } = Math;
export const half = PI / 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const unit = t => max(0, min(1, t));
export function smooth(a, b, t) {
  t = unit((t - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const bell = x => Math.exp(-x * x);
export const range = n => Array.from({ length: n + 1 }, (_, i) => i);

// Iris joins two asymmetric armhole curves to a closed crescent neck.
// No sleeve head or shoulder seam. The centre front softly bridges the bust.
export function halter(male) {
  const { lower: foundation, pit } = draft(male, true);
  const neck = male ? 50 : 43;
  const drop = u => (male ? 16 : 3.5) * smooth(0.46, 0.93, u);
  // Follow the rib cage into the waist, releasing the tension where
  // the hem turns over the waistband.
  const sideFit = male
    ? [0, 5.1, 8.4, 8.8, 7.9, 3.4, 1.5, 4.5, 11.1]
    : [0, 2.4, 8.5, 9.2, 10.4, 14.4, 19, 18.6, 14.6];
  const frontFit = male
    ? [0, 2.8, 4.7, 5.6, 6.2, 6.2, 5.3, 7.4, 10.5]
    : [0, 1.4, 8.2, 11.3, 10.6, 14.4, 18.9, 17.7, 15.8];
  const backFit = male
    ? [0, 1.2, 3.3, 5.9, 7.1, 8.3, 8.1, 9.5, 11.3]
    : [0, 0.6, 1.6, 4.9, 7.7, 13.3, 19.3, 18.9, 16.5];
  const center = u => male ? 3.4 : 9.2 * bell(u / 0.264);
  // Take in the underarm seam, tapering the two panels together at
  // the side. The facing follows this same contour into the armhole.
  function underarm(point, u, front, sign) {
    if (male) return point;
    const turn = smooth(1139, 1151, point.y) * smooth(1246, 1204, point.y);
    const side = 4.1 * smooth(front ? 0.791 : 0.734, 1, u);
    const rise = 17.2 * smooth(front ? 0.3 : 0.82, front ? 0.923 : 1, u);
    if (front) {
      const dart = 10.4 * smooth(0.477, 0.901, u) * smooth(1, 0.911, u);
      const depth = 5.8 * smooth(0.333, 0.59, u) * smooth(0.893, 0.62, u);
      point.x -= sign * dart * turn * mix(smooth(1150, 1163, point.y), 1, smooth(0.68, 0.86, u));
      point.z -= depth * smooth(1155, 1178, point.y) * turn;
    }
    point.x -= sign * side * smooth(1089, 1143, point.y);
    point.y += rise * turn;
    return point;
  }
  function lower(u, v, front, sign) {
    const p = foundation(u, v, front, sign);
    const width = curve(v, sideFit);
    const depth = front
      ? curve(v, frontFit) + center(u) * (1 - smooth(0.07, 0.38, v))
      : curve(v, backFit);
    p.y -= drop(u) * (1 - smooth(0, 0.38, v));
    p.y += smooth(0.48, 1, v) * ((male ? 10 : 29) + (front ? 0 : 7 * cos(half * u) ** 2));
    p.x -= sign * (width * sin(half * u) + (male ? 0 : 4) * u ** 4 * (1 - smooth(0, 0.24, v)));
    p.z -= (front ? 1 : -1) * depth * cos(half * u);
    return underarm(p, u, front, sign);
  }
  const angle = f => f ? 0.98 : 0.92;
  const flare = f => f ? 0.1 : 0.38;
  const zBase = f => f ? 25 : -75;
  const yBase = f => f ? 1262 : 1273;
  const crown = male ? 1290 : 1282;
  function roll(a, t, front, sign) {
    const width = mix(neck, male ? 43 : 35, t);
    const side = mix(-36, -32, t);
    const rise = mix(yBase(front), crown, sin(a) ** 2);
    const edge = mix(zBase(front), front ? (male ? 20 : 17) : -71, t);
    const relief = 1.4 * sin(PI * t) + 0.8 * bell((t - 0.9) / 0.1);
    return new Vector3(
      sign * (width + relief) * sin(a),
      mix(rise, crown + 12, t),
      mix(side, edge + (front ? relief : -relief), cos(a) * (1 + flare(front) * sin(a) ** 2)),
    );
  }
  function upper(u, v, front, sign) {
    if (v === 0) return roll(angle(front) * u, 0, front, sign);
    if (v === 1) return lower(u, 0, front, sign);
    const widths = male
      ? [neck, 77, 98, 116, 128, 136, 141, 143, 145, 145, 143]
      : [neck, 67, 86, 101, 112, 118, 120, 122, 125, 127, 127];
    const face = male
      ? [25, 36, 44, 52, 59, 66, 73, 79, 84, 89, 95]
      : [25, 46, 55, 64, 73, 81, 95, 111, 127, 141, 147];
    const rear = male
      ? [-75, -76, -78, -80, -82, -84, -85, -85, -84, -82, -80]
      : [-75, -75, -76, -77, -78, -79, -80, -80, -78, -75, -72];
    const width = curve(v, widths);
    const a = u * curve(v, front
      ? [angle(front), 0.706, 0.627, 0.604, 0.611, 0.646, 0.72, 0.82, 0.957, 1.193, half]
      : [angle(front), 0.72, 0.69, 0.68, 0.70, 0.75, 0.82, 0.91, 1.04, 1.24, half]);
    const side = curve(v, [-36, -30, -23, -15, -10, -7, -5, -3, -1, 2, 8]) -
      (male ? 17 * smooth(0, 1, v) : 0);
    const edge = curve(v, front ? face : rear);
    const shape = front
      ? male ? mix(flare(true), 0.23, smooth(0, 0.6, v))
        : curve(v, [flare(true), 0.16, 0.18, 0.2, 0.27, 0.34, 0.47, 0.55, 0.58, 0.57, 0.54])
      : mix(flare(false), 0.25, smooth(0.65, 1, v));
    const fall = (crown - yBase(front)) * sin(angle(front) * u) ** 2 * (1 - v) ** 5;
    const y = mix(yBase(front), pit, v) + fall - 3 * sin(PI * v) * smooth(0.35, 0.9, v);
    const fit = u ** 2 * (front
      ? curve(v, [0, -10, -7, -7, -6, -4, -3, -1, -6, -6, 0])
      : curve(v, [0, 0, 0, -1, -2, -4, -4, -5, -7, male ? -12 : -6, 0]));
    const fitX = (male ? 0 : 4) * smooth(0.75, 1, v) * u ** 4;
    const settle = front ? center(u) * smooth(0.39, 0.92, v) * cos(half * u) : 0;
    return underarm(new Vector3(
      sign * (width * sin(a) - fitX), y - drop(u) * smooth(0.52, 1, v),
      mix(side, edge, cos(a) * (1 + shape * sin(a) ** 2)) + fit - settle,
    ), a / half, front, sign);
  }

  // Run a turned facing along the scye. Across the shoulder the displacement
  // follows the neck curve. It becomes vertical at the bottom of the opening.
  function binding(v, t, front, sign) {
    const a = angle(front);
    const point = u => upper(u, v, front, sign);
    const edge = point(1);
    const du = edge.clone().sub(point(0.999));
    const along = upper(1, unit(v + 0.001), front, sign)
      .sub(upper(1, unit(v - 0.001), front, sign)).normalize();
    const n = du.clone().cross(along).normalize().multiplyScalar(sign * (front ? -1 : 1));
    du.addScaledVector(along, -du.dot(along)).normalize();
    const q = edge.clone().addScaledVector(du, t * 6.5).addScaledVector(n, 1.4 * sin(t * 2.65));
    const turn = roll(a + 0.15 * t, 0, front, sign).sub(roll(a, 0, front, sign));
    q.lerp(edge.clone().add(turn), smooth(0.16, 0, v));
    q.lerp(edge.clone().add(new Vector3(sign * 1.3 * sin(t * 2.65), 6.5 * t, 0)), smooth(0.89, 1, v));
    return q;
  }
  return { angle, roll, upper, lower, binding };
}
