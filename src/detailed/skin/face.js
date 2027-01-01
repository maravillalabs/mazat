import { bell, clamp, smooth, pixel } from "../face/paint.js";
import { lipScale } from "../face/mouth.js";
import { brush, blend, palette } from "./atlas.js";

const { abs, min, max, round } = Math;
const faceMix = 1.17;
const half = 512,
  end = 894,
  top = 474,
  bottom = 915;

// The lower eyelid boundary in the neutral 1024-pixel face UV. All eye
// shapes share the skin layout and carry the painted edge with the morphs.
const lower = [
  [570, 553],
  [599, 558],
  [610, 561],
  [612, 570],
  [618, 579],
  [628, 586],
  [642, 591],
  [657, 594],
  [673, 596],
  [688, 595],
  [704, 591],
  [717, 584],
  [726, 575],
  [732, 564],
  [739, 552],
  [741, 541],
  [810, 552],
];
function lidEdge(x) {
  const j = lower.findIndex(([u]) => u >= x);
  const [x0, y0] = lower[j - 1],
    [x1, y1] = lower[j];
  return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
}

// Repaint the two recessed ear islands, preserving the strongest contours
// through the original relative luminance instead of a solid dark line.
const concha = brush([77, 38], [85, 77], [146, 85], 2.6, 1.7, -0.5);
const fold = brush([44, 77], [53, 45], [88, 36], 2, 1.48, 0.38);
const lobe = brush([115, 108], [146, 89], [177, 31], 2.15, 1.75, -0.1);
const fossa = brush([73, 46], [89, 90], [133, 83], 10.7, 2.7, -0.36);
const glint = brush([76, 47], [93, 85], [142, 88], 3, 2, 0.15);
const glow = brush([49, 84], [59, 103], [93, 109], 2.8, 2, -0.08);
const earRim = brush([63, 35], [76, 19], [111, 27], 3.3, 2.5, -0.1);

function ears(pic, p, skin) {
  const { data } = pic;
  for (let x = 25; x <= 194; x++)
    for (let y = 15; y <= 133; y++) {
      const a = x + 0.5,
        b = y + 0.5;
      const side = bell(a - 108, 79) * bell(b - 66, 57);
      const core = bell(a - 105, 40) * bell(b - 53, 29);
      const plane = fossa(a, b),
        contour = concha(a, b),
        curled = fold(a, b),
        edge = lobe(a, b);
      const light = glint(a, b) * 0.21 + glow(a, b) * 0.17 + earRim(a, b) * 0.13;
      for (const u of [x, 1023 - x]) {
        const i = (y * 1024 + u) * 4;
        const r = (data[i] + data[i + 1] + data[i + 2]) / max(1, skin[0] + skin[1] + skin[2]);
        const dark = smooth(0.922, 0.6, r),
          recess = smooth(0.989, 0.91, r);
        const inner = recess * (0.062 + 0.05 * core + 0.04 * plane) + 0.045 * plane;
        const trace = max(0.164 * contour, 0.08 * curled, 0.055 * edge, 0.073 * dark);
        for (let c = 0; c < 3; c++) {
          const v =
            skin[c] +
            p.warm[c] * (0.51 * side + 0.22 * core + 0.3 * plane) +
            p.light[c] * light * 1.63 -
            p.shadow[c] * (inner + trace);
          data[i + c] = clamp(round(v), 0, 255);
        }
      }
    }
}

// Cache just the last half-face's RGB offsets. Reuse them for other
// hairstyles and expressions without baking in the mouth or any markings.
let last;
function cheeks(color, male, blush, makeupScale) {
  const amount = faceMix * (male ? 0.7 : 1);
  const layer = new Int16Array((end - half) * (bottom - top) * 3);
  // Warm the outer infraorbital plane. Reserve a clean window under the iris.
  // The corners carry the sharp accents so they follow eye tilt and expressions.
  for (let x = half; x < end; x++) {
    const X = x + 0.5,
      edge = lidEdge(clamp(X, 580, 800));
    const cheekY = 626 - (X - 689) * 0.136;
    for (let y = top; y < bottom; y++) {
      const Y = y + 0.5;
      const distance = Y - edge;

      const cheek = bell(X - 699, 100) * bell(Y - cheekY, 53);
      const globe = bell(X - 706, 67) * bell(Y - cheekY, 35);
      const corner = bell(X - 732, 26) * bell(Y - 561, 29);
      const rim = bell(X - 705, 33) * bell(distance - 1.7, 4) * smooth(561, 585, Y);
      const canthus = bell(X - 610, 15) * bell(Y - 563, 14);
      const rimSoft = bell(X - 688, 56) * bell(distance - 1, 11) * smooth(562, 588, Y);
      const height = bell(X - 672, 46) * bell(Y - 656, 18);
      // The paired glints have compact support on the upper cheek.
      let glint = 0;
      if (X > 666 && X < 691 && Y > 617 && Y < 627) {
        const pearl = smooth(1.4, 0.48, Math.hypot((X - 675) / 5.6, (Y - 623 + 0.11 * (X - 675)) / 1.91));
        const speck = smooth(1.5, 0.4, Math.hypot((X - 688) / 1.77, (Y - 620) / 1.53));
        glint = (0.41 * pearl + 0.22 * speck) * blush * (male ? 0.2 : 1);
      }
      const bridge = bell(X - 512, 41) * bell(Y - 657, 30);
      const center =
        bell(X - 512, 135) * bell(Y - 720, 127) * (1 - 0.78 * bell(X - 512, 62) * bell(Y - 775, 15));
      const temple = bell(X - 788, 98) * bell(Y - 647, 131);
      const upper = bell(X - 600, 26) * bell(Y - 556, 28);
      const fade = smooth(475, 530, Y) * smooth(910, 841, Y) * smooth(893, 737, X);
      let warm =
        (cheek * 0.68 + globe * 0.3) * blush +
        (rim * 0.33 + rimSoft * 0.15 + corner * 0.29 + canthus * 0.3) * makeupScale +
        0.51 * bridge +
        0.06 * temple;
      let depth =
        (rim * 0.058 + rimSoft * 0.013 + corner * 0.046 + canthus * 0.045 + upper * 0.016) * makeupScale +
        0.033 * temple;
      let light = 0.064 * height * blush + 0.128 * center;

      // Broader transition at the jaw. Keep the central values clean.
      const a = (X - 512) / 280;
      const sweep = smooth(680, 765, Y + 120 * a * a) * smooth(382, 276, X - 512) * smooth(895, 771, Y);
      const bounce = bell(X - 513, 88) * bell(Y - 829, 45);
      const seat = bell(X - 623, 27) * bell(Y - 550, 25) * smooth(569, 557, Y);
      const nose = bell(X - 512, 20) * bell(Y - 680, 9);
      const edgeHeight = bell(X - 529, 24) * bell(Y - 636, 39);
      light += 0.079 * bounce + 0.111 * center + 0.063 * edgeHeight + glint;
      depth += 0.043 * sweep * smooth(0.38, 1.11, a) + 0.046 * seat + 0.032 * nose;
      warm += 0.15 * sweep + 0.32 * seat + 0.16 * bridge;
      const i = ((y - top) * (end - half) + x - half) * 3;
      for (let c = 0; c < 3; c++)
        layer[i + c] = round(
          (light * color.light[c] - depth * color.shadow[c] + warm * color.warm[c]) * (amount * fade),
        );
    }
  }
  return layer;
}

function dab(data, i, p, depth, warm, light, amount = 1) {
  for (let c = 0; c < 3; c++)
    data[i + c] = clamp(
      round(data[i + c] + (light * p.light[c] - depth * p.shadow[c] + warm * p.warm[c]) * amount),
      0,
      255,
    );
}

function lowerLip(data, opt, color, male) {
  // Short lower-lip plane, strongest in the centre. Avoid a second mouth line.
  const scale = lipScale(opt.mouth);
  const matte = opt.makeup?.finish === "matte" && opt.makeup.lipStrength;
  for (let x = 461; x <= 562; x++)
    for (let y = 780; y <= 820; y++) {
      const u = (x + 0.5 - 512) / 25,
        v = (y + 0.5 - 775.62) / scale;
      const edge = 1.06 - u * u;
      const d = abs(v - 14.2 + 1.15 * u * u);
      const wedge = smooth(0, 0.25, edge) * smooth(edge * 2.05 + 1.55, edge * 2.05 - 1.55, d);
      const penumbra = bell(v - 15.1 + u * u, 5.35) * bell(u, 0.93);
      const lip = matte ? 0 : bell(v - 7.55 + u * u, 1.8) * bell(u + 0.19, 0.43);
      dab(
        data,
        4 * (x + y * 1024),
        color,
        0.066 * wedge + 0.041 * penumbra,
        0.2 * penumbra,
        0.46 * lip,
        faceMix * (male ? 0.9 : 1),
      );
    }
}

export function paintFace(rig, opt) {
  if (opt.customFace) return;
  const pic = rig.changed.get(rig.prim.skin.material) || rig.get("skin");
  if (pic.width !== 1024 || pic.height !== 1024) return;
  const skin = pixel(pic, 512, 666),
    color = palette(skin);
  const male = rig.sex === "M";
  const data = pic.data;
  const makeup = opt.makeup;
  const blush = makeup && makeup.blush !== "none" ? 1 - (0.4 * (makeup.blushStrength ?? 0)) / 100 : 1;
  const makeupScale = makeup && makeup.shadow !== "none" ? 1 - (0.54 * (makeup.shadowStrength ?? 0)) / 100 : 1;
  const key = JSON.stringify([skin, male, blush, makeupScale]);
  if (last?.key !== key) last = { key, layer: cheeks(color, male, blush, makeupScale) };
  const { layer } = last;
  let offset = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = half; x < end; x++, offset += 3) {
      blend(data, 4 * (x + y * 1024), layer, offset);
      blend(data, 4 * (1023 - x + y * 1024), layer, offset);
    }
  }
  lowerLip(data, opt, color, male);
  ears(pic, color, pixel(pic, 17, 17));
  rig.assign("skin", pic);
}
