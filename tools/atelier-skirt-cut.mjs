// A continuous circumference for each cut. The same seam coordinates drive
// the printed panels, tucks, darts and bindings on the two pattern blocks.
// Frame and atlas coordinates are in mm and 1024ths respectively.
import { BufferGeometry, BufferAttribute, Vector3 } from "three";
import { trimSkirt } from "./atelier-skirt-trim.mjs";

export const styles = {
  BoxPleat: {
    label: "Box pleat skirt", top: 959, depth: 291, band: 34,
    colors: ["#414960", "#e7ded0", "#c89554"],
    tags: ["Playful", "School", "Feminine", "Detailed"],
  },
  Midi: {
    label: "Plaid A-line skirt", top: 979, depth: 542, band: 42, fall: "midi", tabs: true,
    colors: ["#dbc9ad", "#694941", "#bb7a49"],
    tags: ["Elegant", "Casual", "Feminine", "Detailed"],
  },
  Camellia: {
    label: "Camellia lace skirt", top: 970, depth: 329, band: 39, fall: "gathered",
    colors: ["#a6415d", "#ffeedf", "#eda76e"],
    tags: ["Elegant", "Fantasy", "Feminine", "Detailed"],
  },
  Wrap: {
    label: "Wrap skirt", top: 970, depth: 312, band: 36,
    colors: ["#994254", "#40283d", "#ecc890"],
    tags: ["Elegant", "Casual", "Feminine", "Detailed"],
  },
  Pencil: {
    label: "Tailored pencil skirt", top: 982, depth: 369, band: 42,
    colors: ["#9d8279", "#453446", "#d7aa72"],
    tags: ["Elegant", "Formal", "Feminine", "Minimal"],
  },
};
// Tennis shares the school pleats exactly. The racing version starts
// on the high waist and opens two amber insets above the hem.
styles.Circuit = {
  ...styles.BoxPleat, draft: "BoxPleat", label: "Racing pleated skirt",
  top: 1000, depth: 304, flare: 24, fall: "racing", race: true, tabs: true,
  colors: ["#242426", "#f49d1c", "#27272b"],
  tags: ["Sporty", "Cool", "Feminine", "Detailed"],
};
styles.Club = {
  ...styles.BoxPleat, draft: "BoxPleat", label: "Tennis skirt",
  colors: ["#f7f4ee", "#252f4f", "#3ba99e"],
  tags: ["Sporty", "Playful", "Feminine", "Detailed"],
};

const sections = {
  // y, half span, centre back, centre front, by template
  Astrid: [
    [990, 104, -38, 116], [970, 110, -47, 115], [950, 121, -62, 114],
    [930, 133, -78, 113], [910, 141, -90, 111], [890, 148, -98, 108],
    [870, 154, -103, 104], [845, 161, -104, 101], [810, 168, -101, 98],
    [780, 171, -99, 97], [720, 172, -97, 95], [660, 169, -95, 92],
    [580, 163, -93, 86], [490, 159, -90, 82],
  ],
  Rimor: [
    [990, 108, -57, 99], [970, 112, -62, 100], [950, 116, -67, 101],
    [930, 121, -74, 101], [910, 124, -80, 99], [890, 128, -84, 97],
    [870, 132, -87, 94], [845, 137, -89, 91], [810, 141, -88, 88],
    [780, 144, -87, 85], [720, 146, -86, 83], [660, 145, -85, 80],
    [580, 143, -83, 76], [490, 141, -84, 72],
  ],
};
const clamp = x => Math.max(0, Math.min(1, x));
function smooth(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
function measure(block, y) {
  let i = 1;
  while (i < block.length - 1 && block[i][0] > y) ++i;
  const a = block[i - 1], b = block[i], t = clamp((y - a[0]) / (b[0] - a[0]));
  const lerp = k => a[k] + (b[k] - a[k]) * t;
  return [lerp(1), lerp(2), lerp(3)];
}

// The wrap travels across the front as the panel falls. Compress the
// neighbouring columns just enough to reserve a narrow rolled edge here.
export function overlap(drop, style) {
  const t = clamp((drop - style.band) / (style.depth - style.band));
  return 625 - t * (55 + 54 * t);
}
function columns(name, race) {
  const cols = [];
  if (name === "BoxPleat") {
    // Half of a fold (distance from face centre, set-back). Most of the
    // front of each box is deliberately flat. Both returns sit behind it.
    const half = [[0, 0.9], [12, 0.7], [21, 0.36], [23, -0.6], [26, -9.9], [28.2, -11.6]];
    for (let base = 32; base < 992; base += 60) {
      for (const [x, y] of half) cols.push([base + x, y]);
      cols.push([base + 30, -11.9]);
      for (const [x, y] of half.slice(1).reverse()) cols.push([base + 60 - x, y]);
    }
  } else {
    const pitch = name === "Camellia" ? 5 : 10;
    for (let x = 32; x < 992; x += pitch) cols.push([x, 0]);
    if (name === "Wrap") cols.splice(59, 1, [619, 0], [622, 1], [624, 1.6], [625, 1], [627, -2], [629, -1.6]);
    if (name === "Pencil") {
      cols.splice(1, 0, [36, 0], [39, 0]);
      cols.push([985, 0], [988, 0]);
    }
  }
  if (race) {
    // One point on each side of the step where each godet stops short.
    for (const centre of [422, 602]) for (const side of [-1, 1]) {
      cols.push([centre + 19*side, 0.72], [centre + 22.7*side, 0.77]);
    }
    cols.sort((a,b) => a[0] - b[0]);
  }
  return [...cols, [992, cols[0][1]]];
}

export function surface(name, body, style, x, d, edge, inset) {
  const { top, band, depth } = style;
  const pleat = name === "BoxPleat", wrap = name === "Wrap";
  const male = body === "Rimor";
  const t = clamp((d - band) / (depth - band)), l = clamp(d / depth);
  if (wrap) {
    const shift = overlap(d, style) - 625;
    x += shift * (x < 625 ? smooth((x - 215) / 395) : smooth((992 - x) / 350));
  }
  let angle = (x - 512) * Math.PI / 480;
  // Bias the two kick pleats toward centre front as the skirt opens.
  if (style.race) angle -= 0.094 * Math.sin(2*angle) * (0.7 + 0.3*t);
  const s = Math.sin(angle), c = Math.cos(angle);
  const arc = wrap ? (14 * s - 9 * c + 4 * Math.sin(2 * angle)) : 0;
  const insetEdge = style.race ? Math.abs(Math.abs(x - 512) - 90) : 0;
  if (style.race) edge *= 0.67 + 0.33 * smooth((20-insetEdge)/9);
  const lip = pleat ? 1.15 * edge * smooth(t) * 0.31 : 0;
  const kick = style.race ? 14 * smooth((d-depth+44)/44) * smooth((22.5-insetEdge)/3.5) : 0;
  const vent = name === "Pencil" ? 45 * smooth((d - 262) / 107) * smooth((Math.abs(x - 512) - 467) / 10) : 0;
  const petal = name === "Camellia";
  // A shallow scalloped overskirt rolls back into its petticoat. The
  // shorter, tighter gathers open independently below the turned edge.
  const under = petal ? smooth((d - (depth - 52)) / 7.2) : 0;
  const scallop = petal ? (6.3 * Math.cos(12 * angle) - 5.1 * Math.cos(2 * angle)) *
    smooth((t - 0.35) * 2) * (1 - 0.88 * under) + 1.92 * Math.cos(32 * angle) * under : 0;
  const train = (style.train ?? 0) * l ** 2 * (1 - c) * 0.5;
  const wave = (style.wave ?? 0) * smooth(t) * Math.cos(angle * (style.gores ?? 10));
  const y = top - d - scallop + c * (-3 * (1 - l) + 4 * l) - arc * l * l + lip + vent - train + wave * 0.48 + kick;
  let [w, back, front] = measure(sections[body], y);

  // Fold depth and hem sweep grow separately. Keep the sharp returns
  // clear of the hips when the waistband has to scale up.
  const flare = style.flare ?? (pleat ? 55 : wrap ? 31 : petal ? 94 : name === "Midi" ? 71 : 0);
  const radius = flare * Math.pow(t, name === "Midi" ? 1.18 : 1.49) * (male ? 0.88 : 1);
  const field = pleat ? smooth((d - band) / 122) * (0.61 + 0.39 * t) : wrap ? smooth(t * 18) : 0;
  const fullness = petal ? smooth(t * 1.42) * (3.1 * Math.cos(12 * angle) - 0.6 * Math.cos(24 * angle)) +
    under * (4.9 * Math.cos(32 * angle) - 1.2 * Math.cos(64 * angle) - 12 - 18 * (t - 0.81))
    : name === "Midi" ? smooth((t - 0.21) * 1.21) * (3 * Math.cos(8 * angle) - Math.cos(16 * angle)) : 0;
  const turn = inset + field * edge + fullness + wave + (style.ease ?? 0) * (1 - smooth(t * 2.0));
  const dart = name === "Midi" ? 9 * smooth((t - 0.19) / 0.29) * smooth((1 - t) / 0.49) : 0;
  if (style.race) w -= 6 * smooth((49-d)/49);
  w += radius + turn - dart;
  // The fitter adds walking room at the front of a slim skirt.
  const sweep = flare ? radius * 0.94 : -14 * smooth((d - 120) / 160);
  front += turn + sweep;
  back -= turn + radius * 0.81;
  // Give the narrow racing pleats room over each raised thigh. Ease out
  // the extra fabric towards the hem to keep the side profile straight.
  if (style.race) {
    const room = smooth((d - 31) / 106);
    const thigh = smooth((c - 0.36) / 0.36) * smooth((1 - c) / 0.15);
    w += 6 * room;
    front += room * (39 + (13 + 10 * smooth((290 - d) / 115)) * thigh);
    back -= room * 12;
  }
  const full = smooth((925 - y) / 120);
  const half = (front - back) / 2;
  const px = s * w * (1 + (0.055 + 0.025 * full) * c * c);
  const pz = (front + back) / 2 + half * c * (1 + (0.195 + 0.143 * full) * s * s);
  return [px, y, pz, x];
}

export const scaleY = ({ depth }) => Math.min(2, 975 / depth);
export const v = (d, style) => 22 + d * scaleY(style);
export function cut(name, body, style = styles[name]) {
  name = style.draft ?? name;
  const { depth, band } = style;
  const cols = columns(name, style.race), rows = [
    [2.3, -2], [0.45, -0.8], [0, 1.9], [1.2, 3], [4, 3.25], [band * 0.5, 3.4],
    [band - 4.1, 3.2], [band - 1.3, 3.2], [band, 2], [band + 0.8, 0], [band + 4, -0.45],
  ];
  for (let i = band + 12; i < depth - 15; i += i < 164 ? 12 : 21) rows.push([i, 0]);
  if (name === "Camellia") {
    while (rows.at(-1)[0] > depth - 65) rows.pop();
    for (const [y, bias] of [[-60, 0.2], [-54, 0.6], [-52, 0.75], [-51.3, -0.5],
      [-47, -1], [-45, -1.35], [-43.5, -0.55], [-39, 0], [-29, 0], [-20, 0]])
      rows.push([depth + y, bias]);
  }
  rows.push([depth - 12, 0], [depth - 3.4, 0.62], [depth - 0.6, 0.61], [depth, -0.6],
    [depth - 0.5, -1.65], [depth - 4, -1.7]);
  const n = rows.length * cols.length;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const j = new Uint16Array(n * 4), w = new Float32Array(n * 4), faces = [];
  const male = body === "Rimor", unit = male ? 0.001166 : 0.001;
  const stride = cols.length;
  for (const [r, [drop, turn]] of rows.entries()) {
    for (const [col, [x, fold]] of cols.entries()) {
      const i = r * stride + col;
      const [px, y, pz, u] = surface(name, body, style, x, drop, fold, turn);
      pos.set([px * unit, y * unit, pz * unit], 3 * i);
      uv.set([u / 1024, v(drop, style) / 1024], 2 * i);
      const spine = smooth((y - 884) / 137) * 0.48;
      j.set([1, male ? 2 : 26, 0, 0], 4 * i);
      w.set([1 - spine, spine, 0, 0], 4 * i);
      if (r && col) faces.push(i - 1 - stride, i - 1, i, i, i - stride, i - 1 - stride);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const normal = geo.getAttribute("normal").array;
  // Average the normals at the UV split. The two ends must deform in sync.
  for (let i = 0; i < n; i += stride) {
    const k = 3 * i, last = k + 3 * (stride - 1);
    const avg = new Vector3().fromArray(normal, k).add(new Vector3().fromArray(normal, last)).normalize();
    avg.toArray(normal, k);
    avg.toArray(normal, last);
  }
  const arrays = [pos, normal, uv, j, w, new Uint16Array(faces)];
  if (!arrays.every(a => a.every(Number.isFinite)) || n >= 65536) throw Error("Invalid skirt " + name);
  if (style.tabs) return trimSkirt(style.race, male, rows, cols, arrays);
  return { bytes: Buffer.concat(arrays.map(a => Buffer.from(a.buffer))), n, count: faces.length };
}
