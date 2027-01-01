// Two original blocks. Measurements in millimetres in the waist frame of
// each body. No garment, topology, UV or skinning data is read from stock.
import { Vector3 } from "three";
import { details } from "./atelier-bottom-trim.mjs";

const fitted = {
  Astrid: {
    scale: 0.001,
    hips: 1, spine: 26, chest: 27, leg: [113, 148], shin: [138, 173], foot: [146, 181],
    knee: 505,
    // Level / half breadth / front and rear depths / side seam.
    waist: [
      [1010, 91, 114, -32, 37],
      [980, 104, 112, -44, 31],
      [952, 117, 111, -57, 25],
      [930, 128, 111, -73, 19],
      [910, 138, 108, -88, 12],
      [886, 145, 100, -98, 5],
      [862, 152, 94, -100, 1],
      [837, 158, 90, -98, -1],
      [814, 163, 87, -92, -3],
      [790, 164, 88, -85, -3],
      [761, 163, 87, -84, -4],
      [722, 159, 84, -84, -4],
    ],
    // Level / inseam / outseam / front / rear / centre.
    legBlock: [
      [787, 0, 165, 88, -84, -4],
      [755, 2, 164, 88, -86, -4],
      [720, 6, 160, 84, -85, -4],
      [680, 12, 153, 78, -80, -5],
      [635, 18, 142, 70, -75, -5],
      [585, 22, 131, 60, -68, -6],
      [555, 26, 125, 54, -64, -8],
      [523, 31, 121, 48, -65, -11],
      [499, 34, 120, 40, -67, -17],
      [477, 38, 119, 31, -71, -21],
      [449, 39, 122, 23, -81, -30],
      [411, 36, 127, 18, -95, -37],
      [371, 34, 129, 13, -100, -42],
      [335, 35, 127, 10, -98, -45],
      [291, 40, 121, 6, -91, -44],
      [251, 44, 115, 4, -83, -42],
      [200, 48, 109, 3, -76, -38],
      [155, 49, 106, 4, -72, -34],
      [128, 46, 106, 10, -70, -32],
      [96, 42, 111, 26, -73, -31],
    ],
  },
  Rimor: {
    scale: 0.00117,
    hips: 1, spine: 2, chest: 3, leg: [186, 204], shin: [187, 205], foot: [202, 220],
    knee: 511,
    waist: [
      [1010, 101, 97, -54, 17],
      [980, 107, 95, -59, 16],
      [952, 111, 96, -64, 14],
      [930, 116, 98, -71, 10],
      [910, 122, 95, -78, 7],
      [886, 126, 91, -84, 3],
      [862, 131, 86, -85, 0],
      [837, 135, 81, -83, -2],
      [814, 136, 78, -80, -3],
      [790, 138, 78, -75, -3],
      [761, 138, 77, -76, -4],
      [722, 138, 74, -75, -4],
    ],
    legBlock: [
      [797, 3, 138, 78, -75, -4],
      [756, 7, 138, 77, -76, -4],
      [720, 12, 137, 74, -75, -4],
      [680, 16, 134, 68, -71, -5],
      [635, 19, 128, 60, -67, -5],
      [585, 24, 123, 52, -60, -6],
      [555, 27, 122, 48, -58, -8],
      [523, 29, 122, 45, -63, -13],
      [499, 30, 123, 36, -68, -18],
      [477, 33, 125, 31, -74, -22],
      [449, 32, 129, 24, -85, -29],
      [411, 27, 133, 21, -96, -36],
      [371, 28, 132, 17, -100, -42],
      [335, 33, 127, 13, -98, -45],
      [291, 39, 119, 9, -91, -44],
      [251, 43, 114, 7, -82, -41],
      [200, 45, 108, 6, -74, -36],
      [155, 45, 104, 7, -71, -33],
      [128, 40, 107, 18, -73, -31],
      [96, 38, 110, 37, -78, -30],
    ],
  },
};

// The woven block has a broad flat front and a deeper dropped saddle. A
// shorter gusset and curved yoke support the two stretch garments.
export const patterns = {
  Denim: {
    label: "Straight jeans", tags: ["Cool", "Casual", "Streetwear", "Neutral", "Detailed"],
    colors: ["#354e75", "#6f3b2d", "#dfac66"],
    top: 956, band: 40, saddle: 752, hem: 110, roll: 16,
    // Level / inset from the inner edge / extra outseam / front / back.
    ease: [
      [1000, 0, 2, 1, 2], [925, 0, 3, 1, 1], [845, 0, 2, 2, 3],
      [770, 1, 3, 2, 2], [680, 2, 4, 2, 3], [602, 3, 6, 4, 5],
      [515, 9, 12, 8, 11], [467, 12, 11, 10, 7], [385, 7, 6, 9, 3],
      [317, 13, 10, 13, 5], [238, 20, 19, 20, 13], [186, 24, 24, 22, 17],
      [151, 24, 26, 20, 17], [126, 23, 26, 20, 19],
    ],
  },
  Tailored: {
    label: "Pleated trousers", tags: ["Elegant", "Formal", "Neutral", "Minimal"],
    colors: ["#525268", "#333448", "#d4c7ad"],
    top: 974, band: 34, saddle: 743, hem: 180, roll: 9,
    ease: [
      [993, 0, 1, 1, 2], [920, 0, 2, 2, 1], [846, 0, 4, 5, 4],
      [750, 2, 8, 7, 6], [675, 5, 12, 9, 9], [572, 9, 16, 13, 13],
      [518, 10, 16, 12, 13], [460, 11, 11, 13, 9], [368, 5, 4, 9, 1],
      [303, 7, 7, 9, 4], [240, 11, 11, 11, 10], [180, 14, 13, 11, 11],
    ],
  },
  Turnup: {
    label: "Cuffed shorts", tags: ["Playful", "Casual", "Workwear", "Neutral", "Detailed"],
    colors: ["#859681", "#c5c6a3", "#a25939"],
    top: 965, band: 36, saddle: 747, hem: 610, roll: 37,
    ease: [
      [989, 0, 2, 2, 1], [915, 0, 2, 2, 2], [846, 0, 6, 4, 6],
      [770, 0, 9, 8, 7], [713, 3, 11, 10, 10], [656, 6, 15, 14, 13], [605, 9, 22, 18, 17],
    ],
  },
  Sport: {
    label: "Running shorts", tags: ["Cool", "Sporty", "Neutral", "Detailed"],
    colors: ["#b82b46", "#262841", "#fff4e3"], stretch: true,
    top: 942, band: 37, saddle: 757, hem: 659, roll: 8,
    ease: [
      [964, 0, 2, 2, 2], [906, 0, 3, 3, 4], [864, 0, 9, 8, 8],
      [820, 0, 11, 9, 10], [769, 0, 15, 14, 13], [722, 3, 23, 19, 18], [649, 5, 30, 24, 22],
    ],
  },
  Flex: {
    label: "Panel leggings", tags: ["Cool", "Sporty", "Futuristic", "Neutral", "Minimal"],
    colors: ["#393348", "#775788", "#dbb0f0"], stretch: true,
    top: 982, band: 62, saddle: 775, hem: 152, roll: 11,
    ease: [[1000, 0, 0, 0, 0], [100, 0, 0, 0, 0]],
  },
  Track: {
    label: "Track joggers", tags: ["Cool", "Sporty", "Streetwear", "Neutral", "Detailed"],
    colors: ["#283959", "#d5e4e9", "#ef8355"], stretch: true,
    top: 951, band: 46, saddle: 740, hem: 148, roll: 42,
    ease: [
      [997, 0, 1, 1, 1], [915, 0, 3, 3, 3], [898, 0, 7, 6, 7],
      [848, 0, 9, 9, 8], [762, 2, 13, 13, 10], [689, 6, 17, 13, 12],
      [590, 9, 18, 14, 12], [514, 13, 21, 14, 17], [430, 11, 13, 17, 12],
      [363, 8, 8, 12, 6], [314, 10, 13, 12, 10], [247, 16, 15, 17, 16],
      [216, 18, 21, 15, 20], [203, 17, 17, 14, 15], [192, 8, 8, 9, 9],
      [189, 5, 5, 5, 5], [146, 4, 4, 5, 5],
    ],
  },
  Breeches: {
    label: "Strapped breeches", tags: ["Edgy", "Fantasy", "Alternative", "Neutral", "Detailed"],
    colors: ["#474059", "#242030", "#c8b593"],
    top: 963, band: 48, saddle: 756, hem: 137, roll: 39,
    ease: [
      [989, 0, 1, 1, 1], [918, 0, 1, 1, 2], [862, 0, 4, 3, 3],
      [795, 1, 7, 6, 4], [727, 3, 14, 8, 6], [683, 4, 14, 8, 6],
      [647, 4, 13, 7, 5], [563, 3, 6, 6, 3], [521, 2, 4, 3, 2],
      [453, 3, 3, 5, 2], [389, 2, 2, 4, 1], [299, 2, 3, 5, 2],
      [205, 4, 5, 6, 5], [137, 3, 4, 4, 4],
    ],
  },
  Puff: {
    label: "Puff shorts", tags: ["Cute", "Playful", "Fantasy", "Feminine", "Detailed"],
    colors: ["#bc7a85", "#f5e3c8", "#75354b"],
    top: 978, band: 53, saddle: 748, hem: 647, roll: 27,
    ease: [
      [995, 0, 1, 1, 2], [925, 0, 2, 2, 2], [908, 0, 5, 5, 5],
      [864, 0, 16, 12, 13], [801, 0, 26, 19, 20], [745, 3, 34, 25, 28],
      [720, 6, 35, 25, 28], [700, 7, 31, 23, 24], [688, 6, 21, 18, 19],
      [679, 5, 13, 12, 10], [673, 3, 7, 5, 4], [644, 2, 6, 4, 4],
    ],
  },
  Wide: {
    label: "High-waist wide pants", tags: ["Elegant", "Formal", "Traditional", "Neutral", "Statement"],
    colors: ["#e9dfc9", "#314653", "#c78849"],
    top: 997, band: 54, saddle: 730, hem: 108, roll: 24,
    ease: [
      [1010, 0, 2, 1, 1], [940, 0, 2, 1, 2], [863, 0, 6, 5, 6],
      [803, 0, 12, 9, 10], [735, 1, 18, 11, 12], [665, 9, 30, 17, 18],
      [577, 14, 45, 24, 27], [502, 23, 54, 36, 27], [443, 26, 54, 42, 21],
      [371, 21, 49, 43, 12], [307, 25, 53, 48, 16], [216, 33, 65, 50, 24],
      [146, 38, 72, 57, 33], [115, 35, 74, 59, 38],
    ],
  },
};

// The cycling cut uses the same close fit through the hip as the long
// stretch leg. Its narrow turnover finishes clear of the moving knee.
patterns.Pedal = {
  ...patterns.Flex, label: "Cycling shorts",
  colors: ["#202e49", "#38737b", "#c8ebc9"],
  tags: ["Cool", "Sporty", "Casual", "Neutral", "Minimal"],
  top: 967, band: 51, hem: 567, roll: 24,
  ease: [
    [990, 0, 0, 0, 0], [882, 0, 2.1, 2.6, 0], [824, 0, 3.2, 3.2, 0],
    [787, 0, 2.8, 2.4, 0], [731, 0, 1.9, 1.6, 0], [682, 0, 0, 0, 0],
  ],
};
patterns.TailoredCheck = {
  ...patterns.Tailored, label: "Windowpane trousers", base: "Tailored",
  colors: ["#c3b5a7", "#65616a", "#b67b42"],
  tags: ["Elegant", "Formal", "School", "Neutral", "Detailed"],
};
patterns.PuffSash = {
  ...patterns.Puff, label: "Sash shorts", base: "Puff",
  colors: ["#293857", "#49899c", "#edc789"],
  tags: ["Elegant", "Fantasy", "Traditional", "Neutral", "Statement"],
};
// A reinforced woven leg, gathered over a flat ankle tab. The patch
// pockets use the same surface and skin bindings as the leg underneath.
patterns.Field = {
  label: "Field cargo trousers", colors: ["#70765e", "#505947", "#303738"],
  tags: ["Rugged", "Tactical", "Workwear", "Neutral", "Detailed"],
  top: 959, band: 44, saddle: 748, hem: 161, roll: 31,
  ease: [
    [988, 0, 1, 1, 1], [916, 0, 2, 1, 2], [852, 0, 5, 5, 4],
    [800, 1, 7, 6, 6], [741, 2, 9, 9, 7], [669, 4, 12, 9, 8],
    [598, 6, 13, 8, 8], [550, 6, 12, 7, 8], [514, 7, 11, 7, 7],
    [476, 8, 9, 10, 6], [427, 7, 9, 16, 4], [366, 5, 6, 15, 3],
    [310, 9, 11, 16, 7], [257, 13, 17, 16, 13], [221, 18, 20, 17, 16],
    [210, 17, 19, 16, 16], [198, 11, 12, 11, 10], [192, 5, 5, 5, 6],
    [160, 4, 4, 5, 5],
  ],
};
patterns.Recon = {
  ...patterns.Field, label: "Bloused camouflage trousers", base: "Field",
  colors: ["#bba875", "#72774d", "#694c35"],
  tags: ["Rugged", "Tactical", "Serious", "Detailed"],
};
patterns.Patrol = {
  ...patterns.Tailored, label: "Patrol trousers", base: "Tailored",
  colors: ["#35435c", "#20283a", "#8b9eb3"],
  tags: ["Tactical", "Workwear", "Neutral", "Serious"],
};

const clamp = (t) => Math.max(0, Math.min(1, t));
const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const bell = (x, w) => Math.exp(-(x * x) / (w * w));
function section(table, y) {
  let i = 1;
  while (i < table.length - 1 && y < table[i][0]) i++;
  const a = table[i - 1], b = table[i];
  const t = clamp((y - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((x, k) => mix(x, b[k + 1], t));
}
function bezier(a, b, c, d, t) {
  const u = 1 - t;
  return u * (u * u * a + 3 * t * (u * b + t * c)) + t * t * t * d;
}
const bellows = [0, 0.042, 0.093, 0.148, 0.205, 0.26, 0.313, 0.365, 0.402, 0.441, 0.46, 0.483, 0.52, 0.565, 0.617, 0.677, 0.739, 0.799, 0.86, 0.918, 0.965, 1];
export const atlas = { front: 256, rear: 768, half: 238, top: 32 };

const pad = (n) => Array.from({ length: n }, () => 0);

// Draft each front and back between an inner edge, a crease line and the
// outseam. The mirrored inside edges meet along the rise until the saddle
// tips down and closes between the legs. Beyond it they become the two
// independent inseams. The crotch, hip and legs are one continuous shell.
function draft(name, pat, rig) {
  const denim = name === "Denim", formal = name === "Tailored", wide = name === "Wide";
  const { top, saddle, hem, band, roll, stretch } = pat;

  return function point(side, face, s, drop, relief = 0) {
    const front = face > 0;
    const level = top - drop;
    const curve = (1 - s) ** 2;
    const rise = stretch
      ? (front ? -9 : 6) * curve + (name === "Flex" ? 3 * Math.sin(s * Math.PI) : 0)
      : face * -4 * curve + 3 * s * (1 - s);
    const lift = name === "Sport"
      ? 26 * s ** 6 + 8 * Math.cos(2 * Math.PI * s) + face * 3 * Math.sin(s * Math.PI)
      : name === "Turnup" ? 10 * s + 2 * Math.cos(2 * Math.PI * s)
        : wide ? face * 6 * Math.sin(s * Math.PI)
          : denim ? face * 3 * Math.sin(s * Math.PI) : 0;
    const y = level + smooth(saddle + 32, top - band - 15, level) * rise +
      smooth(Math.min(saddle - 1, hem + 125), hem + roll + 5, level) * lift;
    const [sideW, peakF, peakB, seamW] = section(rig.waist, y);
    const [inseam, sideL, legF, legB, seamL] = section(rig.legBlock, y);
    const [inside, extra, f, b] = section(pat.ease, y);
    const leg = smooth(807, 763, level);
    const left = Math.max(1.5, inseam - inside) * smooth(saddle, saddle - 29, level);
    const right = mix(sideW, sideL, leg) + extra;
    const span = right - left;
    const center = mix(seamW, seamL, leg);
    const yoke = smooth(815, 934, level);
    const peak = front ? mix(peakF, legF, leg) + f : mix(peakB, legB, leg) - b;
    const depth = face * (peak - center);
    // Round upper edge, flatter at the seat. Use a shallow channel where
    // the two back panels join rather than moulding them into the body.
    const apexU = 0.46;
    const apex = left + span * mix(front ? 0.51 : 0.465, 0.455, yoke);
    const spread = smooth(835, 788, level);
    const flatten = front ? 0.12 * yoke : 0.107 * smooth(864, 959, level);
    const outer = depth * (1 - flatten);
    const under = Math.sqrt(clamp((level - saddle) / (front ? 3.15 : 63)));
    const join = under * (1.5 - 0.5 * under * under);
    const centreDepth = depth * join * (1 - (front ? 0.032 : 0.117) * spread -
      (front ? 0 : 0.052 * bell(level - 849, 39)));
    const inward = 1 - join;
    const slope = (apex - left) * (1 - inward) * 0.33;
    const angle = -0.63 * flatten * depth;
    let x, z;
    if (s < apexU) {
      const t = s / apexU;
      const edge = mix(0.333, front ? 0.666 : 0.563, inward);
      x = bezier(left, left + slope, apex - edge * (apex - left), apex, t);
      z = bezier(centreDepth, centreDepth + (outer - centreDepth) * inward * (front ? 0.735 : 0.56), outer - angle, outer, t);
      // A flat front narrows into the seam, then eases back out on each
      // leg. A round section here would cast a horizontal shadow bar.
      if (front) {
        const ease = smooth(saddle - 54, saddle - 2, level) * smooth(saddle + 39, saddle + 16, level);
        z += (outer - z) * ease * (1 - (1 - t) ** 9);
        x -= (x - left) * 0.65 * bell(level - saddle - 3, 14) * bell(s, 0.179);
      }
    } else {
      const t = (s - apexU) / (1 - apexU);
      const handle = mix(0.57, 0.49, yoke);
      x = bezier(apex, apex + handle * (right - apex), right, right, t);
      z = bezier(outer, outer + angle, outer * mix(0.58, 0.528, yoke), 0, t);
    }
    const over = smooth(0, 0.18, s) * smooth(1, 0.78, s);
    // Allow for the front hip points on Astrid, including the legacy
    // bodies that do not receive the detailed contact pass at export.
    if (front && rig === fitted.Astrid) {
      const hip = over * bell(y - 916, 43) * bell(s - 0.762, 0.165);
      x += 5.8 * hip;
      z += 5.6 * hip;
    }
    const rest = smooth(top - band, 799, level);
    const crease = (t, w) => Math.exp(-Math.abs((s - t) / w));
    if (formal || wide) {
      const fold = smooth(top - band, 800, level) * (front ? 1 : smooth(802, 660, level));
      z += fold * over * ((wide ? 7 : 4.8) * crease(0.46, 0.062) - 1.2 * bell(s - 0.4, 0.055));
      if (wide)
        z += fold * over * smooth(769, 417, level) *
          (4 * bell(s - 0.72, 0.06) - 4.6 * bell(s - 0.64, 0.065) + 3 * bell(s - 0.22, 0.082));
    } else if (denim) {
      const knee = level - rig.knee;
      const fold = bell(knee - side * (s - 0.58) * 56 - (front ? -8 : 3), 12) * 2.4 -
        bell(knee + (s - 0.48) * 86 - 15, 17) * 1.8;
      const ankle = bell(level - hem - 37 + (s - 0.6) * 40, 11) * 2.5 -
        bell(level - hem - 59 - (s - 0.46) * 27, 15) * 1.25;
      z += over * (fold + ankle);
    } else if (name === "Field") {
      // A dart above and below the reinforcing patch leaves the patella
      // clear. The ripstop pools above the flat cuff in alternating folds.
      const d = level - rig.knee, edge = level - hem - roll, t = s - 0.46;
      const patch = front ? smooth(66, 46, Math.abs(d + t * 11)) * smooth(0.34, 0.26, Math.abs(t)) : 0;
      const crease = bell(d + t * 71 - 76, 11) - 0.81 * bell(d - 58 - t * 42, 8);
      const kick = bell(edge - 21 + side * t * 51, 13) - 0.76 * bell(edge - 48 - t * 34, 14);
      const pleat = Math.sin(10 * Math.PI * (s + 0.039 * Math.sin((edge - 7) / 31)));
      z += over * (2.2 * patch + 2.6 * crease + smooth(1, 14, edge) *
        (2.88 * kick + 2.71 * pleat * bell(edge - 27, 43)));
    } else if (name === "Puff" || name === "Track") {
      // Loose poplin gathers into a narrow binding. Stretch knit pools
      // higher, with a second fold just above the ankle rib.
      const ankle = name === "Track";
      const high = drop - band, low = level - hem - roll;
      const free = smooth(0, 13, high) * smooth(0, 9, low);
      const tuck = (ankle ? 2.4 : 4.9) * bell(high - 33, 52) +
        (ankle ? 3.5 : 6.8) * bell(low - 24, ankle ? 39 : 57);
      const bias = (ankle ? 0.02 : 0.046) * Math.sin((high + face * 22) / 71);
      const ridge = 0.62 * Math.sin(10 * Math.PI * (s + bias)) +
        0.38 * Math.sin(16 * Math.PI * (s - bias * 0.7));
      z += free * over * tuck * ridge;
      x += free * smooth(0.55, 0.96, s) * (1 - s) * tuck * ridge;
      if (ankle) {
        const knit = low - side * (s - 0.47) * 64;
        z += free * over * (3.6 * bell(knit - 29, 13) - 3 * bell(knit - 47, 13) +
          2.5 * bell(knit - 299, 14) - 1.85 * bell(knit - 315, 11));
      }
    } else if (name !== "Flex" && name !== "Pedal") {
      z += over * rest * (1.9 * bell(s - 0.29, 0.074) - 1.4 * bell(s - 0.36, 0.06));
    }
    // A narrow rolled waist and finished lip. All offsets are normal to
    // the same draft so hardware never requires additional skeleton nodes.
    const belt = denim || name === "Breeches" || name === "Field"
      ? 3 * smooth(4, 6, drop) * smooth(band - 4, band - 6, drop) : 0;
    const turn = name === "Turnup" ? 5.6 : name === "Sport" ? 1.65 : 1.05;
    const edge = Math.max(0, level - hem);
    const thickness = relief + belt + 1.5 * smooth(band + 1.2, band - 0.8, drop) +
      turn * smooth(roll + 1.4, roll - 0.6, edge);
    const a = s * Math.PI / 2 - (1 - s) * Math.PI / 2 * inward;
    x += thickness * Math.sin(a) * smooth(0, 10, left + s * 140);
    z += thickness * Math.cos(a);
    const tension = 4.2 * bell(s, 0.089) * bell(level - saddle - 3, 32);
    return new Vector3(side * x, y + tension, center + face * z);
  };
}

function weights(rig, point, style) {
  const { x, y, z } = point;
  const ax = Math.abs(x), side = x > 0 ? 0 : 1;
  const back = smooth(0, -45, z);
  const binds = [];
  function mixJoint(j, w) {
    if (w > 0.00005) binds.push([j, w]);
  }
  if (y < 621) {
    // The inside of a bent knee compresses earlier than the kneecap.
    const lower = smooth(rig.knee + 52 + 11 * back, rig.knee - 51 + 38 * back, y);
    const foot = smooth(192, 86, y) * (0.28 + 0.25 * smooth(-40, 0, z));
    mixJoint(rig.leg[side], 1 - lower);
    mixJoint(rig.shin[side], lower - foot);
    mixJoint(rig.foot[side], foot);
  } else {
    const front = smooth(14, 96, z);
    // Carry the close cycling panel along with the rising thigh before
    // the hip flexes. The cloth between the thighs stays on the pelvis.
    const cycling = style === patterns.Pedal;
    const outside = cycling ? smooth(31, 104, ax) : smooth(32, 145, ax);
    const chest = 0.3 * smooth(920, 987, y);
    const spine = smooth(861 + 25 * outside + 25 * back, 965, y) * (0.42 + 0.26 * front - 0.12 * outside);
    const hip = 864 + outside * (cycling ? 53 : 65) - back * 10;
    const follow = smooth(hip, 743 + outside * (cycling ? 51 : 22), y);
    const breadth = smooth(style.saddle + 29, style.saddle - 23, y);
    const bridge = smooth(0, 58 - 50 * breadth, ax);
    const stride = smooth(style.saddle + 54, style.saddle - 34, y);
    const flex = Math.min(1 - chest - spine, follow * mix(0.065 + stride * 0.93, 1, bridge));
    const share = 0.5 + 0.5 * smooth(0, 42 - 39 * breadth, ax);
    mixJoint(rig.hips, 1 - chest - spine - flex);
    mixJoint(rig.spine, spine);
    mixJoint(rig.chest, chest);
    mixJoint(rig.leg[side], flex * share);
    mixJoint(rig.leg[1 - side], flex * (1 - share));
  }
  binds.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const j = pad(4), w = pad(4);
  const sum = binds.slice(0, 4).reduce((s, a) => s + a[1], 0);
  for (let k = 0; k < Math.min(4, binds.length); k++) {
    j[k] = binds[k][0];
    w[k] = binds[k][1] / sum;
  }
  return { j, w };
}

// Cross-grain samples. Dense around the saddle and the bending side of the
// knee. Short lengths terminate at the actual fold, with no alpha cutout.
function stations(name, pattern) {
  const { top, hem, band, roll, saddle } = pattern;
  const y = [0, 2, band - 1, band + 1.4, band + 6, top - hem - roll - 1.6,
    top - hem - roll + 0.7, top - hem - 1.5, top - hem];
  if (name === "Denim" || name === "Breeches" || name === "Field") y.push(4, 6, band - 6, band - 4);
  if (name === "Field") y.push(391, 404, 504, 517, 725, 738, 749, 759);
  if (name === "Puff") y.push(71, 89, 266, 274, 285, 295);
  if (name === "Track") y.push(63, 78, 727, 735, 747, 757);
  if (name === "Breeches") y.push(273, 289, 302, 315, 329);
  for (const offset of [-30, -18, -9, 0, 1.7, 4.5, 10, 18, 29, 43, 59]) {
    const d = top - saddle - offset;
    if (d < top - hem - roll - 2) y.push(d);
  }
  for (const level of [900, 883, 866, 849, 832, 815, 796, 776, 753, 727, 705, 680,
    654, 628, 600, 573, 553, 536, 519, 505, 492, 477, 460, 443, 420, 390, 360,
    327, 294, 262, 233, 209, 191, 174, 162, 148]) {
    const d = top - level;
    if (d < 0 || d > top - hem || y.some(v => Math.abs(v - d) < 7)) continue;
    y.push(d);
  }
  const drops = y.sort((a, b) => a - b).map(d => [d, 0, d]);
  // Turn just the cut edge inward. No duplicate faces or full inner shells.
  const end = top - hem;
  drops.unshift([0.5, -2, -1.8]);
  drops.push([end - 0.6, name === "Turnup" ? -5.5 : -2, end + 2.3]);
  return drops;
}

function sewing(pattern, rig) {
  const vertices = [], faces = [], normals = new Map(), mounts = [];
  function pin(draw) {
    const start = vertices.length;
    draw();
    const avg = new Vector3();
    for (let i = start; i < vertices.length; i++) avg.add(vertices[i].point);
    avg.divideScalar(vertices.length - start);
    for (let i = start; i < vertices.length; i++) vertices[i].jointAt = avg;
    mounts.push([start, vertices.length]);
  }
  function vertex(point, u, v, group = "body") {
    const key = group + point.toArray().map(x => Math.round(x * 10000)).join("/");
    if (!normals.has(key)) normals.set(key, new Vector3());
    vertices.push({ point, u, v, normal: normals.get(key) });
    return vertices.length - 1;
  }
  const ab = new Vector3(), ac = new Vector3();
  function triangle(a, b, c, flip) {
    if (flip) [b, c] = [c, b];
    const x = vertices[a], y = vertices[b], z = vertices[c];
    ab.subVectors(y.point, x.point);
    ac.subVectors(z.point, x.point);
    const area = ab.cross(ac);
    if (area.lengthSq() < 1e-12) throw Error("Collapsed pattern triangle " + a + "/" + b + "/" + c);
    for (const p of [x, y, z]) p.normal.add(area);
    faces.push(a, b, c);
  }
  function gridPanel(columns, rows, sample, flip = false) {
    let last;
    for (const r of rows) {
      const line = columns.map(c => sample(c, r));
      if (last)
        for (let i = 1; i < line.length; i++) {
          triangle(last[i - 1], line[i - 1], last[i], flip);
          triangle(last[i], line[i - 1], line[i], flip);
        }
      last = line;
    }
  }
  function pack() {
    const n = vertices.length;
    const pos = new Float32Array(n * 3), normal = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2), joints = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
    if (n > 65535) throw Error("The fitted stream uses 16-bit indices.");
    for (const [i, { point, jointAt, normal: dir, u, v }] of vertices.entries()) {
      if (dir.lengthSq() < 1e-10) throw Error("Unlit vertex " + i);
      pos.set(point.toArray().map(x => x * rig.scale), 3 * i);
      // Keep the illustrated fly as one plane over the top of the seam.
      // A literal downward-facing saddle normal draws a round black blot
      // across this transition with a thresholded toon light.
      const nrm = dir.clone().normalize();
      const blend = smooth(-1, 31, point.z) * smooth(67, 31, Math.abs(point.x)) *
        smooth(pattern.saddle + 65, pattern.saddle + 20, point.y) *
        smooth(pattern.saddle - 22, pattern.saddle + 1, point.y);
      nrm.x *= 1 - 0.52 * blend;
      nrm.y *= 1 - 0.92 * blend;
      nrm.z += (1 - nrm.z) * 0.75 * blend;
      nrm.normalize().toArray(normal, 3 * i);
      uv.set([u / 1024, v / 1024], 2 * i);
      const { j, w } = weights(rig, jointAt || point, pattern);
      joints.set(j, 4 * i);
      weight.set(w, 4 * i);
    }
    const arrays = [pos, normal, uv, joints, weight, new Uint16Array(faces)];
    for (const data of arrays) if (!data.every(Number.isFinite)) throw Error("Non-finite cloth stream");
    const bytes = Buffer.concat(arrays.map(a => Buffer.from(a.buffer)));
    return { bytes, n, count: faces.length, ...(mounts.length && { mounts }) };
  }
  return { vertex, triangle, gridPanel, pack, pin };
}

// Reuse the waist station and its bind on a sewn-in bib or a coverall.
export function trouserWaist(name, body) {
  const pat = patterns[name], rig = fitted[body];
  return {
    at: draft(name, pat, rig),
    bind: point => weights(rig, point, pat),
  };
}

export function cut(name, body, { hardware = true } = {}) {
  name = patterns[name].base ?? name;
  const rig = fitted[body], pattern = patterns[name];
  const cloth = draft(name, pattern, rig);
  const mesh = sewing(pattern, rig), rows = stations(name, pattern);
  for (const side of [1, -1]) for (const face of [1, -1]) {
    const center = face > 0 ? atlas.front : atlas.rear;
    mesh.gridPanel(bellows, rows, (s, [drop, amount, v]) =>
      mesh.vertex(cloth(side, face, s, drop, amount), center + side * s * atlas.half, atlas.top + v),
      side !== face);
  }
  if (hardware) details(name, pattern, cloth, mesh);
  return mesh.pack();
}
