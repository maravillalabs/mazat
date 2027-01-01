import { bell, smooth } from "../face/paint.js";
import { blend, palette, brush } from "./atlas.js";

const { abs, min, max, round } = Math;

// Each stamp returns shadow, warmth, light, the amount of existing signed
// anatomy to replace, and optional opacity. Coordinates follow a 2048 atlas.
// Mark areas of tension with off-centre wedges. The knee cap, elbow tip
// and clavicle each get a quiet plane between the stressed edges.
function frontKnee(male) {
  const outside = male
    ? brush([327, 1400], [330, 1435], [353, 1453], 3.85, 1.5, -0.27)
    : brush([324, 1399], [334, 1439], [351, 1460], 3.5, 1.4, -0.32);
  const inside = male
    ? brush([411, 1417], [404, 1441], [385, 1453], 3.35, 1.38, -0.18)
    : brush([416, 1419], [410, 1445], [394, 1458], 3.1, 1.45, -0.14);
  const cap = brush([350, 1450], [366, 1463], [384, 1457], 1.8, 1.7, 0.12);
  const plane = brush([331, 1423], [344, 1460], [375, 1457], 7.6, 4, -0.3);
  const rim = brush([339, 1418], [341, 1407], [363, 1404], 2.85, 3, 0.07);
  const t = male ? -4 : 1;
  return (x, y) => {
    const u = x - 370,
      v = y - 1430 - t;
    const blush = bell(u, 54) * bell(v, 52);
    const warm = bell(u + 8, 40) * bell(v + 3, 25);
    const wash = bell(u - 1, 29) * bell(v - 24, 9.8);
    const outer = outside(x, y),
      inner = inside(x, y),
      bottom = cap(x, y - t);
    const depth =
      (male ? 0.145 : 0.132) * outer +
      (male ? 0.124 : 0.121) * inner +
      (male ? 0.047 : 0.015) * bottom +
      (male ? 0.038 : 0.023) * plane(x, y - t) +
      0.016 * wash +
      0.009 * blush;
    const light = 0.08 * bell(u - 2, 29) * bell(v + 6, 14) + 0.11 * rim(x, y - t);
    const clean = smooth(male ? 1385 : 1370, male ? 1416 : 1404, y) * smooth(1494, 1467, y);
    return [depth, (male ? 0.48 : 0.61) * blush + 0.23 * warm, light, clean * (male ? 0.92 : 1)];
  };
}
function backKnee(male) {
  const inside = male
    ? brush([96, 1416], [99, 1457], [83, 1477], 3.44, 1.9, 0.25)
    : brush([107, 1428], [104, 1467], [88, 1491], 3.02, 1.58, 0.05);
  const outside = male
    ? brush([167, 1410], [152, 1440], [155, 1478], 3.1, 1.45, -0.24)
    : brush([160, 1432], [165, 1465], [184, 1482], 3.3, 1.51, -0.32);
  const crease = male
    ? brush([94, 1468], [104, 1456], [130, 1458], 1.65, 1.68, -0.38)
    : brush([100, 1471], [107, 1458], [128, 1457], 1.66, 1.64, -0.38);
  return (x, y) => {
    const u = x - (male ? 124 : 132),
      v = y - (male ? 1451 : 1459);
    const wash = bell(u, 45) * bell(v, 25);
    const d =
      0.109 * inside(x, y) +
      0.119 * outside(x, y) +
      0.041 * crease(x, y) +
      0.026 * wash +
      0.012 * bell(u + 4, 29) * bell(v - 2, 10);
    return [
      d,
      0.29 * wash,
      0.06 * bell(u - 2, 23) * bell(v - 15, 6),
      smooth(1386, 1418, y) * smooth(1522, 1493, y),
    ];
  };
}
function innerArm(male) {
  const line = male
    ? brush([315, 549], [335, 564], [361, 564], 2.7, 1.55, 0.29)
    : brush([324, 544], [337, 564], [360, 569], 2.44, 1.3, 0.15);
  const second = male
    ? brush([379, 567], [409, 577], [432, 556], 2.71, 1.46, -0.15)
    : brush([393, 568], [410, 563], [426, 547], 2.21, 1.37, -0.08);
  const soft = brush([321, 550], [358, 579], [390, 569], 5.4, 3.6, 0.21);
  return (x, y) => {
    const u = x - 374,
      v = y - 565;
    const wash = bell(u, 60) * bell(v, 21);
    const d =
      (male ? 0.13 : 0.097) * line(x, y) +
      (male ? 0.113 : 0.089) * second(x, y) +
      0.028 * wash +
      0.026 * soft(x, y);
    return [
      d,
      0.49 * wash,
      0.095 * bell(u + 2, 28) * bell(v + 9, 6),
      smooth(518, 542, y) * smooth(611, 578, y) * (male ? 0.88 : 1),
    ];
  };
}
function outerArm(male) {
  const line = male
    ? brush([92, 574], [109, 560], [142, 552], 3.32, 1.27, -0.15)
    : brush([95, 581], [112, 563], [108, 537], 3.6, 1.57, 0.16);
  const second = male
    ? brush([119, 585], [131, 572], [159, 572], 2.63, 1.75, -0.12)
    : brush([171, 573], [163, 561], [167, 545], 2.44, 1.32, -0.27);
  const plane = male
    ? brush([101, 570], [116, 554], [137, 552], 8, 3.98, 0.11)
    : brush([95, 580], [116, 566], [112, 547], 7.4, 3, -0.02);
  return (x, y) => {
    const u = x - (male ? 126 : 136),
      v = y - 563;
    const wash = bell(u, 45) * bell(v, 38);
    const d = 0.119 * line(x, y) + 0.084 * second(x, y) + 0.031 * plane(x, y) + 0.014 * wash;
    return [
      d,
      0.77 * wash,
      0.109 * bell(u - 1, 19) * bell(v + 4, 10),
      smooth(509, 540, y) * smooth(610, 580, y) * (male ? 0.87 : 1),
    ];
  };
}
function collar(male) {
  const clavicle = male
    ? brush([882, 301], [952, 318], [1008, 321], 3.35, 1.72, 0.12)
    : brush([872, 298], [933, 320], [1005, 334], 2.52, 1.54, -0.05);
  const medial = male
    ? brush([957, 315], [999, 318], [1010, 325], 2.15, 1.34, 0.36)
    : brush([972, 326], [1005, 332], [1014, 343], 2.44, 1.28, 0.07);
  const plane = male
    ? brush([898, 305], [948, 324], [993, 322], 6.8, 4, 0.16)
    : brush([885, 303], [951, 325], [1002, 339], 5.9, 3.4, 0.03);
  const light = male
    ? brush([910, 300], [953, 308], [993, 313], 3.5, 2.7, -0.23)
    : brush([904, 302], [950, 312], [988, 323], 3.8, 2.7, -0.16);
  const clavY = male ? (x) => 316 + (x - 954) * 0.116 : (x) => 320 + (x - 939) * 0.265;
  return (x, y) => {
    const t = y - clavY(x);
    const mid = bell(x - 951, 71);
    const baseShade = bell(t, 16) * mid;
    const notch = bell(x - 1024, 10) * bell(y - (male ? 320 : 326), 9);
    const d =
      max(0.1 * clavicle(x, y), 0.091 * medial(x, y)) + 0.037 * plane(x, y) + 0.026 * baseShade + 0.023 * notch;
    const l = 0.129 * light(x, y) + 0.049 * mid * bell(t + 5, 4);
    return [
      d,
      0.31 * baseShade + 0.26 * notch,
      l,
      smooth(24, 11, abs(t)) * smooth(842, 891, x) * smooth(1027, 1003, x) * (male ? 0.86 : 0.988),
    ];
  };
}
function hand() {
  // Measurements in the shared dorsal hand UV island, avoiding palm and nail seams.
  const points = [
    [682, 217, 0.89],
    [691, 187, 1],
    [707, 167, 0.68],
    [725, 138, 0.47],
  ];
  return (x, y) => {
    let pigment = 0,
      depth = 0,
      light = 0;
    for (const [u, v, w] of points) {
      const a = x - u,
        b = y - v - 0.37 * a;
      pigment += w * bell(a - 3, 19) * bell(b, 16);
      depth += w * bell(a - 8, 16) * bell(b - 8, 4.1);
      light += w * (bell(a - 4, 9) * bell(b + 1, 5.4) + 0.43 * bell(a - 16, 30) * bell(b + 1, 7));
    }
    const clean = smooth(656, 674, x + 0.39 * (y - 217));
    return [0.03 * depth, 0.51 * pigment, 0.109 * light, 0, clean];
  };
}

// Paint both sides from one half of the atlas. The source ink can be
// asymmetric, so remove the underlying shade separately for each texel.
function stamps(male, strength, swatch, ink, lights, shades) {
  const color = palette(swatch);
  function patch(left, top, right, bottom, calculate) {
    const layer = new Int16Array((right - left) * (bottom - top) * 6);
    let offset = 0;
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const edge = smooth(0, 14, min(x - left, right - x, y - top, bottom - y));
        const [shade, warm, light, mute, opacity = 1] = calculate(x + 0.5, y + 0.5);
        const intensity = strength * edge * opacity;
        for (const col of [x, 2047 - x]) {
          const orig = ink[y * 2048 + col] / 4096;
          for (let c = 0; c < 3; c++) {
            const remove = orig * (orig > 0 ? lights[c] : shades[c]) * mute;
            const change = light * color.light[c] - shade * color.shadow[c] + warm * color.warm[c];
            layer[offset++] = round(change * intensity - remove * strength * edge);
          }
        }
      }
    return { left, top, right, bottom, layer };
  }
  return [
    patch(271, 1345, 468, 1514, frontKnee(male)),
    patch(49, 1370, 224, 1536, backKnee(male)),
    patch(273, 491, 464, 632, innerArm(male)),
    patch(47, 485, 225, 641, outerArm(male)),
    patch(837, 263, 1024, 372, collar(male)),
    patch(630, 104, 785, 262, hand()),
  ];
}

// Keep the last set of patches per loaded anatomy map. Additional colors
// and coverage come from the current texture, never from a previous outfit.
const latest = new WeakMap();
export function paintLandmarks(data, width, height, recipe, ink, lights, shades) {
  if (!ink || !recipe.values.tone || width !== 2048 || height !== 2048) return;
  const swatch = data.subarray(0, 3);
  const key = [recipe.sex, recipe.values.tone, ...swatch].join("/");
  let entry = latest.get(ink);
  if (entry?.key !== key) {
    entry = { key, patches: stamps(recipe.sex === "M", recipe.values.tone / 100, swatch, ink, lights, shades) };
    latest.set(ink, entry);
  }
  for (const { left, top, right, bottom, layer } of entry.patches) {
    let i = 0;
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++, i += 6) {
        blend(data, (y * 2048 + x) * 4, layer, i);
        blend(data, (y * 2048 + 2047 - x) * 4, layer, i + 3);
      }
  }
}
