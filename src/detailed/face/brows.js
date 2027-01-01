// Independent brow silhouettes. Authored as closed, tapered pen curves
// on the native two-strip atlas. Left and right use matching widths.
// The final 70 px of each island narrows, so tails turn down within it.
import { image, put, rgb, smooth } from "./paint.js";
import { foreheadDepth } from "../../brow-surface.js";
import { inkBrows } from "./ink-brows.js";
export const brows = [
  {
    id: "willow",
    name: "Willow",
    paths: [
      [
        [13, 3],
        [54, -26, 158, -22, 224, -5],
        [273, 6, 293, 13, 349, 34],
        [227, 6, 159, -5, 91, 1],
        [59, 3, 30, 12, 13, 3],
      ],
    ],
  },
  {
    id: "dawn",
    name: "Soft arch",
    paths: [
      [
        [4, 21],
        [45, -18, 111, -34, 175, -31],
        [242, -28, 303, 5, 346, 33],
        [233, -9, 164, -9, 92, 7],
        [59, 13, 31, 23, 4, 21],
      ],
    ],
  },
  {
    id: "level",
    name: "Straight",
    paths: [
      [
        [24, -14],
        [54, -12, 177, -10, 225, -4],
        [244, 0, 284, 13, 323, 28],
        [227, 17, 148, 15, 16, 17],
        [19, 3],
      ],
    ],
  },
  {
    id: "glide",
    name: "Silk",
    paths: [
      [
        [0, 19],
        [69, -11, 154, -37, 209, -34],
        [248, -30, 285, -14, 318, 2],
        [233, -17, 214, -18, 181, -12],
        [126, -4, 39, 19, 0, 19],
      ],
    ],
  },
  {
    id: "saber",
    name: "Saber",
    paths: [
      [
        [0, 45],
        [25, 21, 124, -15, 200, -27],
        [220, -31, 247, -21, 252, -18],
        [283, -4, 314, 12, 336, 24],
        [283, 12, 236, 1, 213, 2],
        [164, 10, 91, 39, 0, 45],
      ],
    ],
  },
  {
    id: "edge",
    name: "Hard angle",
    paths: [
      [
        [3, 22],
        [23, -6],
        [170, -40],
        [210, -48],
        [228, -41],
        [340, 41],
        [211, -4],
        [45, 32],
        [1, 32],
      ],
    ],
  },
  {
    id: "block",
    name: "Bold",
    paths: [
      [
        [1, -12],
        [41, -24, 136, -30, 193, -27],
        [214, -26, 236, -18, 251, -11],
        [276, 0, 313, 27, 323, 35],
        [232, 15, 201, 16, 148, 23],
        [104, 29, 45, 34, 15, 30],
        [23, 25],
        [0, 24],
        [8, 17],
      ],
    ],
  },
  {
    id: "slash",
    name: "Razor cut",
    paths: [
      [
        [2, 36],
        [39, 1, 151, -26, 214, -29],
        [224, -29, 235, -24, 249, -17],
        [221, 10],
        [151, 16, 35, 45, 2, 36],
      ],
      [
        [268, -10],
        [281, -4, 317, 15, 347, 35],
        [289, 20, 260, 13, 237, 10],
      ],
    ],
  },
  {
    id: "drift",
    name: "Falling",
    paths: [
      [
        [3, -28],
        [15, -38, 59, -34, 104, -20],
        [180, 5, 233, 23, 326, 39],
        [262, 43, 189, 37, 118, 12],
        [77, 0, 43, 0, 2, -15],
      ],
    ],
  },
  {
    id: "feather",
    name: "Feather",
    paths: [
      [
        [0, 26],
        [46, -4, 107, -24, 171, -31],
        [208, -35, 262, -17, 309, 5],
        [244, -8, 225, -7, 191, 1],
        [241, 0, 277, 13, 296, 23],
        [217, 10, 189, 19, 143, 22],
        [93, 26, 30, 35, 0, 26],
      ],
    ],
  },
  {
    id: "pip",
    name: "Petite",
    paths: [
      [
        [18, 15],
        [19, -11, 62, -31, 104, -28],
        [132, -27, 153, -21, 186, -7],
        [124, -6, 81, 19, 43, 23],
        [29, 26, 19, 23, 18, 15],
      ],
    ],
  },
  {
    id: "leaf",
    name: "Brush",
    paths: [
      [
        [2, 32],
        [26, -14, 70, -41, 115, -41],
        [152, -44, 193, -29, 238, -29],
        [171, -6, 167, 16, 96, 26],
        [67, 31, 34, 34, 2, 32],
      ],
    ],
  },
  ...inkBrows,
];
function contour(path) {
  const v = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [x, y] = v.at(-1),
      p = path[i];
    if (p.length === 2) v.push(p);
    else
      for (let j = 1; j <= 48; j++) {
        const t = j / 48,
          s = 1 - t;
        v.push(
          [0, 1].map(
            (k) => s * s * s * (k ? y : x) + 3 * t * s * s * p[k] + 3 * t * t * s * p[k + 2] + t * t * t * p[k + 4],
          ),
        );
      }
  }
  if (v.at(-1)[0] !== v[0][0] || v.at(-1)[1] !== v[0][1]) v.push(v[0]);
  return v;
}
// Nonzero coverage from scan lines in texel space. Color goes under
// transparent edges too to avoid a dark fringe on light dyed brows.
export function paintBrow(d, male, color) {
  const pic = image(1024, 256);
  const ink = typeof color === "string" ? rgb(color) : color;
  const paths = d.paths.map(contour);
  const aa = 6,
    W = 380;
  // Factor out some of the male rig's baked 14 mm rise. The female
  // rig is nearly horizontal. Keep the outer tip in the top UV wedge.
  const lines = paths.map((path) =>
    path.map(([x, y]) => {
      const r = d.drop == null ? Math.min(1, x / 315) : x / 315;
      const pitch = male ? (r - 0.43) * 46 : 0;
      const end = male ? 0 : smooth(249, 296, x);
      const relax = { glide: 19, saber: 4, feather: 9 }[d.id] || 0;
      return [x + 570, 128 + (male ? y * 0.83 : y) + pitch + end * relax];
    }),
  );
  for (let y = 0; y < 256; y++) {
    const cover = new Float32Array(W);
    if (y > 62 && y < 198)
      for (let k = 0; k < aa; k++) {
        const row = y + (k + 0.5) / aa;
        for (const path of lines) {
          const crossings = [];
          for (let i = 1; i < path.length; i++) {
            const [x1, y1] = path[i - 1],
              [x2, y2] = path[i];
            if (y1 <= row !== y2 <= row) crossings.push(x1 + ((x2 - x1) * (row - y1)) / (y2 - y1) - 560);
          }
          crossings.sort((a, b) => a - b);
          for (let i = 0; i < crossings.length; i += 2) {
            const lo = crossings[i],
              hi = crossings[i + 1];
            for (let x = Math.floor(lo); x < hi; x++) cover[x] += Math.min(x + 1, hi) - Math.max(lo, x);
          }
        }
      }
    for (let x = 0; x < W; x++) {
      const col = ink.map((n, i) => Math.min(255, n + (i === 0 ? 8 : 5) * (1 - smooth(6, 131, x))));
      put(pic, 560 + x, y, col, cover[x] / aa);
      put(pic, 463 - x, y, col, cover[x] / aa);
    }
  }
  return pic;
}
export function applyBrow(rig, d, opt) {
  fitBrow(rig, d);
  const src = rig.get("brow");
  let p = 3;
  for (let i = 3; i < src.data.length; i += 4) if (src.data[i] > src.data[p]) p = i;
  const color = opt.browColor || [src.data[p - 3], src.data[p - 2], src.data[p - 1]];
  rig.assign("brow", paintBrow(d, rig.sex === "M", color));
}

// Follow the forehead through the existing expression shapes. Its curvature
// changes substantially near the orbital ridge. A static depth offset would
// either bury the tail on a frown or leave a visible gap in side views.
function fitBrow(rig, d) {
  const male = rig.sex === "M",
    ids = rig.ids("brow"),
    idx = rig.indices("skin"),
    p = rig.pos;
  const base = p.slice();
  const poses = Object.entries(rig.targets).filter(([name]) =>
    /^Fcl_(BRW|ALL)_(Angry|Joy|Sorrow|Surprised|Fun)$/.test(name),
  );
  const desc = d.drop ?? {
    willow: 5.6,
    dawn: 5.2,
    level: 7.4,
    glide: 7.5,
    saber: 9.5,
    edge: 8.2,
    block: 6.9,
    slash: 8.1,
    drift: 6.1,
    feather: 7.2,
    pip: 6.8,
    leaf: 7.8,
  }[d.id];
  function adjust(n, delta) {
    const verts = delta ? base.map((v, i) => v + delta[i]) : base;
    const minY = male ? 1.61 : 1.39;
    const surfaceZ = foreheadDepth(verts, idx, minY - 0.03, minY + 0.111, 0.005);
    for (const id of ids) {
      const j = id * 3,
        x = verts[j],
        y = verts[j + 1];
      const u = Math.min(1, Math.abs(x) / 0.062);
      const crouch = smooth(0.0, -0.011, y - base[j + 1]);
      const amount = (male ? desc * 0.61 : desc) * (1 - 0.85 * crouch);
      const pitch = male && d.id === "drift" ? 5.9 * (u - 0.63) : male && d.id === "level" ? 3 * (u - 0.64) : 0;
      // The wider male Soft and Almond apertures lift the rim above the
      // inner bottom corner of the brow strip during isolated brow joy.
      // Ease the whole arch up as a unit, keeping its contour intact.
      const key = rig.eye;
      const lift = male && n === "Fcl_BRW_Joy" ? ({ Soft: 1.4, Almond: 0.72 }[key] ?? 0) : 0;
      const h = y - (amount + pitch - lift) * 0.001;
      const z = surfaceZ(x, h);
      if (z < 0) throw Error("Off forehead " + rig.sex + " " + n + " " + id);
      const noseBridge = male ? { saber: 0.42, slash: 0.18, edge: 0.09, leaf: 0.08 }[d.id] || 0 : 0;
      const clearance = (1.16 + 0.74 * u * u + 0.55 * crouch + noseBridge * (1 - smooth(0.43, 0.95, u))) * 0.001;
      if (!delta) {
        p[j + 1] = h;
        p[j + 2] = z + clearance;
      } else {
        delta[j + 1] = h - p[j + 1];
        delta[j + 2] = z + clearance - p[j + 2];
      }
    }
  }
  adjust("base", null);
  for (const [name, delta] of poses) adjust(name, delta);
  // Closing the eyelid also displaces the orbital ridge. Provide room for
  // the independent blink on top of an already-lowered expressive brow.
  // The wink must only touch the matching side, including in VRM export.
  for (const id of ids) {
    const j = 3 * id;
    const depth = male ? 0.0007 : 0.00051;
    const eye = rig.eye;
    const sinking = d.id === "drift" && (eye === "Round" || (male && eye === "Feline"));
    const pad = depth * (1 - 0.69 * smooth(0.032, 0.062, Math.abs(p[j]))) + (sinking ? 0.00022 : 0);
    const wink = p[j] > 0 ? "Fcl_EYE_Close_L" : "Fcl_EYE_Close_R";
    rig.targets.Fcl_EYE_Close[j + 2] += pad;
    rig.targets[wink][j + 2] += pad;
  }
}
