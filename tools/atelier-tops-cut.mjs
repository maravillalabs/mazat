import { Vector3 } from "three";
import { draft, curve } from "./atelier-tee-pattern.mjs";
import { half, bell, mix, smooth, unit } from "./atelier-tops-pattern.mjs";

const { abs, sin, cos, PI } = Math;

// Blend body measurements from the regular and close-fitting blocks, then
// shape the fronts and hem independently. This is a set of drafting points,
// not a mesh deformation. The sleeves, collar, openings and placket are cut
// on the new curves before any UVs or vertices are generated.
const cuts = {
  Lilac: { taper: 0.24, tail: 2, side: 1, wrist: 53, ease: 5.3 },
  Hoops: { taper: 0.32, tail: 4, side: 1, wrist: 42, ease: 0.8 },
  Slugger: { taper: 0.32, tail: 12, side: -1, wrist: 46, ease: 0.92 },
  Lagoon: { taper: 0.13, tail: 6, side: 3, wrist: 44, ease: 3.2 },
  Badge: { taper: 0.62, tail: 3, side: 2, wrist: 42, ease: 0.5 },
  Court: { taper: 0.74, tail: -7, side: 4, wrist: 42, ease: 0.1 },
  Scout: { taper: 0.41, tail: 2, side: 0, wrist: 46, ease: 2.09 },
  Striker: { taper: 0.46, tail: 2, side: 0, wrist: 46, ease: 0.1 },
  Apex: { taper: 0.49, tail: 0, side: 0, wrist: 42, ease: 3.15 },
  Trench: { taper: 0.41, tail: 0, side: 0, wrist: 53, ease: 7.9 },
  Jade: { taper: 0.48, tail: 6, side: 5, wrist: 57, ease: 2.6 },
  Gala: { taper: 0.85, tail: 0, side: 0, wrist: 52, ease: 0.5 },
  Rose: { taper: 0.94, tail: 0, side: -4, wrist: 40, ease: 0 },
  Tide: { taper: 0.94, tail: -4, side: -4, wrist: 43, ease: 0 },
  Cloud: { taper: 0.015, tail: -4, side: -3, wrist: 49, ease: 6.4 },
  Rally: { taper: 0.58, tail: -7, side: -4, wrist: 44, ease: 3.1 },
  Scholar: { taper: 0.52, tail: -4, side: -3, wrist: 43, ease: -2 },
  Loom: { taper: 0.18, tail: -4, side: -4, wrist: 51, ease: 3.2 },
  Prefect: { taper: 0.52, tail: 6, side: 7, wrist: 46, ease: 4 },
  Point: { taper: 0.53, tail: 16, side: 14, wrist: 44, ease: 0 },
};

export function pattern(male, key) {
  const cut = cuts[key];
  const base = draft(male, false), narrow = draft(male, true);
  const { taper } = cut;
  const reach = mix(base.shoulder, narrow.shoulder, taper);
  const collar = { width: male ? 54 : 48, front: 0.39, back: 0.3 };
  function panel(u, t, front, sign) {
    const wide = base.panel(u, t, front, sign);
    const slim = narrow.panel(u, t, front, sign);
    const a = u * half, p = wide.lerp(slim, taper);
    if (!male) p.y += 4.4 * bell((abs(p.x) - 51) / 27) * smooth(-3.15, -4.75, t);
    const fall = smooth(3, 8, t);
    p.y += fall * (cut.side * sin(a) ** 3 - cut.tail * cos(a) ** 2);
    const dart = bell((u - 0.4) / 0.15) * bell((t - 4.2) / 1.8) * smooth(1, 0.9, u);
    p.z -= (front ? 2.9 : -1.8) * dart;
    return p;
  }
  function neckUV(a, front) {
    return [
      sin(a) * collar.width / reach,
      5 * ((front ? collar.front : collar.back) * cos(a) - 1),
    ];
  }
  function stand(a, t, front, sign) {
    const origin = panel(...neckUV(a, front), front, sign);
    if (!t) return origin;
    const width = male ? 51 : 43;
    const y = front
      ? mix(male ? 1269 : 1276, male ? 1303 : 1297, sin(a) ** 2)
      : mix(male ? 1301 : 1297, male ? 1303 : 1297, sin(a) ** 2);
    const z = -30 + (front ? (male ? 63 : 67) : -43) * cos(a);
    const tip = new Vector3(sign * width * sin(a), y, z);
    return origin.lerp(tip, t);
  }

  // The front edge is separate from the neckband. Its point falls on the
  // shirt, with a little room for a knot between the two blades.
  function leaf(q, t, sign) {
    const a = mix(0.16, PI, q);
    const p = stand(a <= half ? a : PI - a, 1, a <= half, sign);
    const rim = male
      ? [
          [45, 63, 76, 83, 83, 79, 74, 62, 44, 23, 0],
          [1199, 1220, 1243, 1263, 1275, 1279, 1274, 1265, 1261, 1258, 1256],
          [81, 63, 43, 21, -8, -37, -63, -82, -90, -92, -93],
        ]
      : [
          [42, 57, 69, 75, 74, 71, 65, 55, 37, 19, 0],
          [1204, 1226, 1246, 1266, 1276, 1279, 1271, 1260, 1254, 1250, 1248],
          [98, 69, 46, 20, -9, -32, -62, -79, -86, -89, -90],
        ];
    const [x, y, z] = rim.map(points => curve(q, points));
    const roll = 3.8 * sin(PI * t) + 1.65 * bell((t - 0.23) / 0.17) * smooth(0, 0.15, t);
    p.lerp(new Vector3(sign * x, y, z), t);
    p.x += sign * sin(a) * roll;
    p.y += 1.75 * sin(PI * t);
    p.z += cos(a) * roll;
    return p;
  }

  // The wrist is circular in its own frame. Ease at the elbow and the two
  // shallow gathers just above the cuff give a full-length poplin sleeve.
  const end = (male ? 528 : 490) - (key === "Prefect" ? 5 : 0);
  function sleeve(v, t, front, sign) {
    const root = panel(1, 5 * (v - 1), front, sign);
    const a = PI * v;
    const x = mix(abs(root.x), end, t);
    const dist = end - x, band = cut.wrist;
    const y = (male ? 1223 : 1233) - 9 * (1 - smooth(0, 0.48, t));
    const z = -20 - 7 * smooth(0.25, 0.67, t) + 2 * smooth(0.75, 1, t);
    const cy = cos(a), cz = (front ? 1 : -1) * sin(a);
    const upper = mix(male ? 53 : 48, male ? 42 : 39, smooth(0, 0.54, t));
    const lower = mix(male ? 43 : 40, male ? 38 : 35, smooth(0.68, 0.87, t));
    const fore = mix(upper, lower, smooth(0.5, 0.67, t)) + cut.ease;
    const wrist = (male ? 33.5 : 31) + cut.ease;
    const cuff = 1.7 * bell((dist - band + 3) / 3.4) + 1.25 * bell((dist - 3) / 4);
    const elbow = bell((t - 0.46 + 0.08 * cy) / 0.042) - 0.67 * bell((t - 0.53 + 0.07 * cy) / 0.041);
    const gather = (2.2 + 2.4 * cos(a * 6 - 0.3 * cz)) * bell((dist - band - 22) / 17);
    const crease = 2.7 * elbow * smooth(-0.14, 1, cz) + gather;
    const ease = mix(wrist + cuff, fore + crease, smooth(band, band + 12, dist));
    const ry = ease + (male ? 0 : -1);
    const rz = ease + 1.3;
    const flare = 2.5 * bell((t - 0.11) / 0.085);
    const roll = 1 - (1 - unit(t / 0.48)) ** (2.4 + smooth(0.6, 1, v));
    return new Vector3(
      sign * x,
      mix(root.y, y + (ry + flare) * cy, roll),
      mix(root.z, z + (rz + flare) * cz, roll),
    );
  }

  // Sample any front detail in panel space and use the local differential
  // as its mounting frame. This keeps small fasteners tangent to the shape.
  function front(x, t, d = 0) {
    const sign = x < 0 ? -1 : 1;
    let u = abs(x) / 180;
    if (x) {
      for (let i = 0; i < 5; i++) {
        const p = panel(u, t, true, sign);
        const q = panel(u + 0.001, t, true, sign);
        u = unit(u + (x - p.x) * 0.001 / (q.x - p.x));
      }
    }
    const point = panel(u, t, true, sign);
    const dx = panel(u + 0.001, t, true, sign).sub(point).multiplyScalar(sign).normalize();
    const down = panel(u, t + 0.001, true, sign).sub(panel(u, t - 0.001, true, sign));
    const normal = down.cross(dx).normalize();
    return { point: point.addScaledVector(normal, d), normal, dx };
  }
  return { key, male, reach, panel, stand, leaf, front, sleeve, neckUV, end, cut, collar };
}
