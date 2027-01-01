// Draft in the shared millimetre frame. Neither cut samples another garment.
// u runs from centre to side. v runs over the shoulder to the underarm.
// The fitted scoop has a higher scye, shorter sleeve and a closer waist.
import { Vector3 } from "three";

const { sin, cos, abs, PI, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const bell = x => exp(-x * x);
const unit = t => Math.min(1, Math.max(0, t));
const smooth = (a, b, t) => {
  t = unit((t - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const half = PI / 2;

// Cardinal interpolation through evenly spaced stations.
export function curve(t, values) {
  const k = values.length - 1, q = unit(t) * k;
  const i = Math.min(k - 1, Math.floor(q));
  const a = values[i], b = values[i + 1], f = q - i;
  const left = i ? (b - values[i - 1]) / 2 : b - a;
  const right = i < k - 1 ? (values[i + 2] - a) / 2 : b - a;
  return mix(a, b, f * f * (3 - 2 * f)) + f * (1 - f) * mix(left, -right, f);
}

export function draft(male, scoop) {
  const pit = (male ? 1138 : 1143) + (scoop ? 10 : 0);
  const hem = (male ? 846 : 859) + (scoop ? 39 : 0);
  const shoulder = male ? (scoop ? 165 : 175) : (scoop ? 129 : 136);
  const chest = (male ? 151 : 135) - (scoop ? 8 : 0);
  const side = male ? -9 : 8;
  const depth = (male ? 102 : 154) - (scoop ? 7 : 0);
  const rear = (male ? -86 : -78) + (scoop ? 6 : 0);
  const round = male ? 0.23 : 0.54;
  const cuff = (male ? 281 : 261) - (scoop ? 43 : 0);
  const neck = {
    width: (male ? 56 : 50) + (scoop ? (male ? 18 : 24) : 0),
    front: scoop ? 0.65 : 0.393,
    back: scoop ? 0.431 : 0.298,
    binding: scoop ? 10 : 14,
  };
  // Nine horizontal stations from the armhole to the turned hem. Side
  // depth moves forward at the natural waist, back again over the hip.
  const profiles = male
    ? scoop
      ? [
          [chest, 134, 123, 113, 110, 113, 119, 128, 137],
          [depth, 97, 99, 102, 101, 100, 102, 102, 101],
          [rear, -73, -67, -61, -59, -64, -71, -82, -91],
          [side, -3, 4, 11, 15, 12, 7, 5, 3],
        ]
      : [
          [chest, 144, 138, 133, 131, 132, 136, 141, 147],
          [depth, 105, 106, 107, 108, 108, 108, 107, 105],
          [rear, -82, -76, -71, -71, -76, -85, -94, -100],
          [side, -3, 5, 11, 14, 10, 6, 3, 0],
        ]
    : scoop
      ? [
          [chest, 123, 114, 105, 101, 106, 119, 133, 141],
          [depth, 149, 139, 128, 123, 122, 121, 119, 115],
          [rear, -60, -47, -39, -37, -47, -62, -82, -94],
          [side, 20, 27, 34, 37, 32, 24, 15, 8],
        ]
      : [
          [chest, 132, 128, 124, 124, 129, 142, 154, 160],
          [depth, 155, 146, 136, 131, 127, 123, 119, 116],
          [rear, -68, -57, -51, -54, -68, -90, -104, -109],
          [side, 18, 25, 31, 33, 25, 15, 7, 2],
        ];
  const splay = (u, r) => cos(half * u) * (1 + r * sin(half * u) ** 2);

  function lower(u, v, front, sign) {
    const [width, face, back, seam] = profiles.map(a => curve(v, a));
    const angle = half * u;
    const d = mix(front ? round : 0.25, front ? 0.27 : 0.35, smooth(0.04, 0.38, v));
    const z = mix(seam, front ? face : back, splay(u, d));
    // The double needle hem turns upward a little at each outseam.
    const end = hem + 6 * sin(angle) ** 4 - (front ? 0 : 6 * cos(angle) ** 2);
    let y = mix(pit, end, v);
    const wave = sin(3 * angle) * sin(5 * angle) * cos(angle);
    y += v * v * (2.1 * wave + sign * 1.3 * sin(2 * angle));
    // Bias creases grow from the side seam, then release into the flat.
    const h = y - end, a = 1 - u, ease = scoop ? 0.66 : 1;
    const press = (dist, width) => bell(dist / width) - 0.72 * bell((dist - 14) / (width * 0.69));
    const folds =
      3.9 * press(h - 58 - sign * 9 - (front ? 93 : 59) * a, 12) * bell((a - 0.21) / 0.24) +
      2.1 * press(h - 124 + 57 * a + sign * 16, 15) * bell((a - 0.15) / 0.23) +
      2.5 * bell((a - 0.22 - 0.11 * v) / 0.055) * bell((v - 0.76) / 0.29);
    const bias = ease * smooth(0, 0.14, a) * smooth(0.81, 0.4, a) * smooth(0.16, 0.4, v) * folds;
    const fold = 1.1 * bell((h - 9) / 7) - 0.5 * bell((h - 21) / 4);
    return new Vector3(
      sign * (width + bias + fold) * sin(angle), y,
      z + (front ? 1 : -1) * (bias + fold) * cos(angle),
    );
  }

  function upper(u, v, front, sign) {
    const wide = male ? 1 : 0;
    const full = smooth(0.23, 1, v);
    const width = curve(v, [
      shoulder, shoulder - (male ? 11 : 4), chest - (male ? 1 : 8),
      chest - (male ? 9 : 13), chest - 7, chest,
    ]);
    const x = width * mix(u, sin(u * half), full);
    const crest = male
      ? 1256 + 46 * bell(x / 93)
      : 1268 + 16 * bell(x / 60) +
          (scoop ? -1.5 * bell((x - 70) / 32) : 4.2 * bell((x - 50) / 27));
    const ridge = (male ? -28 : -23) - (male ? 10 : 7) * (1 - u * u);
    const y = curve(v, [
      crest,
      crest - (front ? 7 : 8),
      (male ? 1234 : 1244) + 7 * (1 - u * u),
      (male ? 1203 : 1214) + 3 * (1 - u * u),
      mix(pit, male ? 1203 : 1214, 0.45),
      pit,
    ]);
    // Use a different armhole curve for each half. The front has to
    // bridge the chest and the back has to roll over the shoulder blade.
    const arc = sin(u * half) ** 2;
    const band = scoop ? 3 : 0;
    const z = front
      ? curve(v, [
          ridge,
          mix(9, 5, arc),
          mix(male ? 42 : 48, 22 + wide * 4 - band, arc),
          mix(male ? 71 : 78, 30 + wide * 13 - band, arc ** (male ? 1.17 : 1.47)),
          mix(male ? 91 : (scoop ? 127 : 131), 40 + wide * 2 - band, arc ** (male ? 1.7 : 1.97)),
          mix(side, depth, splay(u, round)),
        ])
      : curve(v, [
          ridge,
          mix(male ? -70 : -61, -50 + band, arc),
          mix(male ? -84 : -77, -69 - 3 * wide + band, arc),
          mix(male ? -89 : -84, -76 - wide * 3 + band, arc),
          mix(male ? -89 : -84, -61 - wide * 6 + band, arc ** 1.45),
          mix(side, rear, splay(u, 0.25)),
        ]);
    const cap = front ? (male ? 5.4 : 5) * smooth(0.45, 0.92, u) * bell((v - 0.54) / 0.22) : 0;
    return new Vector3(sign * x, y, z + cap * smooth(0, 0.24, v) * smooth(1, 0.75, v));
  }

  function sleeve(v, t, front, sign) {
    const root = upper(1, v, front, sign);
    const arc = PI * v;
    const ry = (male ? 48 : 45) - (scoop ? 4 : 0);
    const rz = (male ? 49 : 45) - (scoop ? 4 : 0);
    const pitch = (male ? 1216 : 1225) - 3 * smooth(0, 1, t);
    const xEnd = cuff + (scoop ? 6 : 5) * cos(arc);
    const x = mix(abs(root.x), xEnd, t);
    const offset = (front ? 1 : -1) * sin(arc);
    // Convex sleeve head and a shallow tuck below the seam. Ease the
    // underarm onto the tube faster than the crown to clear a lowered arm.
    const cap = (scoop ? 2.8 : 4) * bell((t - 0.37) / 0.34);
    const lip = 1.1 * bell((t - 0.94) / 0.05) - 0.45 * bell((t - 0.865) / 0.03);
    const crease = 2.6 * bell((t - 0.28 - 0.43 * (v - 0.5)) / 0.078) * bell((v - 0.59) / 0.21);
    const reach = male && front ? 4.8 * bell((t - 0.25) / 0.31) * bell((v - 0.5) / 0.24) * sin(arc) : 0;
    const relief = (cap + lip + crease + reach) * smooth(0, 0.22, t);
    const eased = 1 - (1 - t) ** (2.5 + 1.2 * smooth(0.56, 0.94, v));
    const y = mix(root.y, pitch + ry * cos(arc), eased) + relief * cos(arc);
    const z = mix(root.z, -20 + rz * offset, eased) + relief * offset;
    return new Vector3(sign * x, y, z);
  }

  // Across the bridge the two lofts meet at a common station. Fair a
  // narrow strip around that join to remove any visible change of slope.
  function panel(u, t, front, sign) {
    const sample = s => s < 0 ? upper(u, 1 + s / 5, front, sign) : lower(u, s / 8, front, sign);
    const p = sample(t), amount = smooth(1.43, 0.25, abs(t)) * smooth(0.95, 0.6, u);
    if (!amount) return p;
    const q = new Vector3();
    let total = 0;
    for (let i = -6; i <= 6; i++) {
      const weight = bell(i / 3.5);
      q.addScaledVector(sample(t + i / 5), weight);
      total += weight;
    }
    return p.lerp(q.divideScalar(total), amount);
  }
  return { upper, lower, panel, sleeve, neck, shoulder, pit, hem };
}
