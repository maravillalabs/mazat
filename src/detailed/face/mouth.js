import { clamp, bell, smooth, mix, tint, pixel, put, clone } from "./paint.js";
const { abs, pow, min, max, tanh } = Math;
// Width in mm on the two rest rigs. Bend is measured from the center
// to the corner (+Y points up). "Break" lets the line breathe at the cupid.
export const mouths = [
  {
    id: "smile",
    name: "Soft smile",
    width: [24.8, 34.8],
    bend: 2.4,
    depth: 0.26,
    ink: 0.78,
    lip: 0.27,
    corner: 0.7,
    break: 0.12,
  },
  {
    id: "quiet",
    name: "Quiet",
    width: [19.8, 31.5],
    bend: -0.5,
    depth: 0.35,
    ink: 0.68,
    lip: 0.4,
    corner: 0.16,
    break: 0.24,
  },
  {
    id: "slant",
    name: "Half smile",
    width: [26, 38],
    bend: 1.44,
    tilt: 2.04,
    depth: 0.12,
    ink: 0.82,
    lip: 0.24,
    corner: 0.8,
    break: 0.3,
  },
  {
    id: "bow",
    name: "Cupid’s bow",
    width: [23, 30.5],
    bend: 0.12,
    bow: 0.77,
    depth: 0.8,
    ink: 0.84,
    lip: 0.78,
    corner: 0.25,
    gloss: 0.6,
  },
  {
    id: "point",
    name: "Cat curl",
    width: [22.1, 31.5],
    bend: 1.34,
    curl: 1.78,
    depth: 0.24,
    ink: 0.87,
    lip: 0.23,
    corner: 0.76,
    break: 0.12,
  },
  {
    id: "press",
    name: "Pressed",
    width: [25.4, 38.2],
    bend: -0.29,
    depth: -0.15,
    ink: 0.82,
    lip: 0.12,
    corner: 0.3,
    break: 0.95,
    cut: 0.23,
  },
  {
    id: "sulk",
    name: "Pout",
    width: [18.4, 26.8],
    bend: -1.69,
    bow: 0.46,
    depth: 1.45,
    ink: 0.78,
    lip: 0.63,
    corner: 0.18,
    gloss: 0.35,
  },
  {
    id: "stern",
    name: "Downturn",
    width: [24.7, 39.2],
    bend: -2.61,
    depth: 0,
    ink: 0.87,
    lip: 0.21,
    corner: 0.6,
    break: 0.14,
  },
  {
    id: "petal",
    name: "Full lips",
    width: [26.3, 35.8],
    bend: 0.38,
    bow: 0.74,
    depth: 1.26,
    ink: 0.88,
    lip: 1,
    corner: 0.16,
    gloss: 1,
  },
  {
    id: "grin",
    name: "Crooked grin",
    width: [24.4, 33.6],
    bend: 2.31,
    tilt: -1.03,
    depth: 0.13,
    ink: 0.77,
    lip: 0.24,
    corner: 0.72,
    open: { I: [0.65, 0.75], E: [0.16, 0.16] },
  },
  {
    id: "fang",
    name: "Fang",
    width: [24.8, 35.5],
    bend: 1.04,
    tilt: 0.75,
    depth: 0.45,
    ink: 0.7,
    lip: 0.29,
    corner: 0.58,
    open: { A: [0.18, 0.158], Joy: [0.15, 0.13] },
    fang: 0.85,
  },
];
// The skin highlight follows the same height as the painted lip.
export function lipScale(mouth) {
  return mouth === "petal" ? 1.32 : mouth === "sulk" ? 1.15 : 1;
}

function cover(rig, d, lipColor, makeup) {
  const skin = rig.get("skin"),
    pic = clone(skin);
  if (skin.width !== 1024 || skin.height !== 1024) throw Error("Unexpected face atlas");
  const male = rig.sex === "M";
  const vermilion = d.lip * (male ? 0.82 : 1);
  const warm = lipColor || (male ? [161, 66, 49] : [211, 74, 72]);
  const mark = lipColor ? lipColor.map((c) => c * 0.58) : male ? [74, 32, 31] : [95, 44, 50];
  const L = lipScale(d.id);
  for (let x = 410; x < 614; x++) {
    const u = (x + 0.5 - 512) / 60,
      r = abs(u);
    const orig1 = pixel(skin, x, 747),
      orig2 = pixel(skin, x, 804);
    const w = clamp(1 - r * r),
      pink = pow(w, 0.58);
    const peak = bell(r - 0.31, 0.21);
    const span = 1 - smooth(0.87, 1.02, r);
    const start = smooth(0.75, 1, r);
    const line = d.ink * (0.92 + 0.19 * peak - 0.24 * start);
    const gap = 1 - (d.break || 0) * (1 - smooth((d.cut || 0.08) * 0.4, d.cut || 0.08, r));
    const upper = L * (4.65 + vermilion * 6.6 + peak * (0.9 + 1.86 * (d.bow || 0)) - 1.4 * bell(r, 0.14)) * pink;
    const lower = L * (6.4 + vermilion * 7) * pow(w, 0.82);
    for (let y = 735; y < 818; y++) {
      const v = y + 0.5 - 775.62;
      const feather = (1 - smooth(21, 36, abs(v))) * (1 - smooth(1.03, 1.5, r));
      const base = mix(pixel(skin, x, y), mix(orig1, orig2, (y - 747) / 57), feather);
      const dark = mix(base, mark, 0.85);
      if (w > 0 || r < 1.25) {
        tint(base, warm, vermilion * 0.21 * bell(v, L * 12) * bell(r, 0.73));
        const cover = (1 - smooth(0.36, 0.99, r)) * 0.26 + 0.74;
        const fill = smooth(upper + 1.9, max(0.25, upper - 2.3), -v) * (1 - smooth(-2, 2, v));
        const bottom = smooth(lower + 2.1, lower - 3.4, v) * smooth(-1, 1, v);
        tint(base, warm, vermilion * span * cover * (0.61 * fill + 0.39 * bottom));
        tint(base, mark, 0.1 * span * bell(v - 13 * L, 3) * bell(r, 0.37) * (0.4 + vermilion));
        tint(base, warm, 0.14 * bell(r - 0.9, 0.14) * bell(v, 3.1));
        if (d.gloss && !(makeup?.finish === "matte" && makeup.lipStrength)) {
          const g = smooth(0.24, 0.11, abs(u + 0.16)) * bell(v - 7.2 * L, 1.35);
          const h = smooth(0.063, 0.015, abs(u - 0.15)) * bell(v - 7.25 * L, 1.3);
          tint(base, [255, 235, 217], d.gloss * (0.74 * g + 0.62 * h));
        }
        const offset = 0.3 * bell(r, 0.13) + 0.6 * smooth(0.62, 1, r);
        const thick = (1.46 + 1.2 * d.ink - 0.57 * r + 1.13 * d.corner * bell(r - 0.87, 0.113)) * (1 - 0.5 * start);
        const pen = smooth(thick + 1.18, thick - 0.57, abs(v - offset));
        tint(base, dark, pen * span * line * gap);
        tint(base, mark, d.corner * 0.63 * bell(r - 0.918, 0.059) * bell(v - 0.36, 1.89));
      }
      put(pic, x, y, base);
    }
  }
  rig.assign("skin", pic);
}
// Local rest-space transform shared by the outside lip, oral cavity
// and teeth. Evaluate on each morph, including the individual visemes.
// The seam is common to both sides and does not split on a closed mouth.
export function applyMouth(rig, d, opt) {
  const male = rig.sex === "M",
    which = male ? 1 : 0;
  const v = rig.pos,
    old = v.slice(),
    uv = rig.uv,
    targets = rig.targets;
  const rows = [...new Set([...rig.ids("skin"), ...rig.ids("inner")])];
  const center = male ? 1560.7 : 1342.03;
  const span = male ? 18.25 : 9.42;
  const m = male ? 1.21 : 1;
  const ratio = d.width[which] / (span * 2);
  const extra = new Float32Array(v.length);
  for (const [k, pair] of Object.entries(d.open || {})) {
    const src = targets["Fcl_MTH_" + k],
      a = pair[which];
    for (let j = 0; j < v.length; j++) extra[j] += a * src[j];
  }
  const arcade = new Set(),
    fangs = new Map();
  const wideSmile = d.fang && !male ? targets.Fcl_MTH_Joy.slice() : null;
  // The female AA morph parks the dentition behind the tongue. A small
  // rest opening needs separate settings for the upper and lower arch.
  if (d.open)
    for (const id of rig.ids("inner")) {
      if (uv[2 * id] > 0.38 || uv[2 * id + 1] > 0.5) continue;
      const j = id * 3;
      arcade.add(id);
      const x = old[j] * 1000;
      const upper = uv[2 * id + 1] < 0.25;
      const edge = upper ? 59.92 : 194.35;
      const row = abs(uv[2 * id + 1] * 512 - edge);
      const forward = smooth(32, 52, old[j + 2] * 1000);
      const tx = male ? 9.69 : 6.83;
      const tooth = d.fang
        ? max(0, 1 - abs(x - tx) / (x < tx ? 3.06 * m : 3.23 * m)) * (1 - smooth(0, 14, row))
        : 0;
      if (d.fang && upper) fangs.set(id, tooth);
      const height = upper
        ? (d.id === "grin" ? -3.4 : d.id === "part" ? 3.14 : 1.15) - tooth * 4.3
        : -(d.fang ? 7.31 : 4.4);
      const lift = upper ? 0.18 : -0.13;
      const desired = height + row * lift;
      const bend = old[j + 1] * 1000 - center;
      extra[j] = 0;
      extra[j + 1] = (desired - bend) * forward * 0.001;
      // Pull the lower arcade inward with the narrowing chin and fit
      // the last upper teeth to the cheek instead of showing a dark gap.
      const back = upper
        ? -0.46 + 0.76 * tooth - min(5, max(0, row - 15) * 0.145)
        : -3.5 - 0.18 * row - max(0, -height - 4) * 0.65;
      extra[j + 2] = forward * back * 0.001;
      if (upper && d.id === "grin") extra[j] = x * 0.001 * 0.065 * forward;
    }
  for (const id of rows) {
    const j = id * 3;
    const ox = old[j] * 1000,
      oy = old[j + 1] * 1000,
      oz = old[j + 2] * 1000;
    const t = ox / span,
      r = abs(t),
      y = oy - center;
    if (r >= 2.8 || abs(y) > 24 * m || oz < 23) continue;
    const reach = arcade.has(id)
      ? 1
      : (1 - smooth(1.02, 2.64, r)) * (1 - smooth(3.4, 18 * m, abs(y))) * smooth(25, 56, oz);
    if (reach <= 0) continue;
    const q = min(1.055, r),
      u = min(1, r);
    const cheek = (male ? 0.39 : -0.28) * u * u;
    const edge = d.bend * (0.37 * q * q + 0.63 * pow(q, d.bend < 0 ? 1.64 : 2.16)) + cheek;
    const dip = -(d.curl || 0) * bell(r - 0.48, 0.3) + (d.curl || 0) * 0.18 * bell(r, 0.16);
    const bow = (d.bow || 0) * (bell(r - 0.35, 0.3) - 0.33 * bell(r, 0.25));
    const tilt = (d.tilt || 0) * tanh(t * 0.92) * (0.52 + 0.78 * q * q);
    const curve = m * (edge + tilt + dip + bow);
    const sx = 1 + (ratio - 1) * reach;
    const soft = bell(y, 6.9 * m);
    const dy = reach * (curve * (0.66 + 0.34 * soft) + (d.open?.Joy ? -0.5 : 0));
    const dz = reach * (d.depth * soft * bell(r, 0.84) - 0.117 * (sx - 1) * abs(ox) * q);
    const effect = [ox * (sx - 1), dy, dz];
    for (let c = 0; c < 3; c++) v[j + c] = old[j + c] + effect[c] * 0.001 + extra[j + c] * reach;
    for (const [name, target] of Object.entries(targets)) {
      if (!/^Fcl_(ALL|MTH)_/.test(name)) continue;
      const neutral = name.endsWith("_Neutral");
      const talk = /_(A|I|U|E|O|Surprised|Joy)$/.test(name);
      const same = name.endsWith("_Close");
      const factor = neutral ? 0.03 : talk ? 0.9 : same ? 0.23 : 0.63;
      for (let c = 0; c < 3; c++) {
        const off = j + c;
        const openWeight = neutral ? 0 : arcade.has(id) || same ? 1 : talk ? 0.96 : 0.87;
        target[off] =
          target[off] * (c === 0 ? 1 + 0.53 * (sx - 1) : 1) -
          extra[off] * reach * openWeight -
          effect[c] * 0.001 * factor * (c === 0 ? 0.55 : c === 2 ? 0.54 : 1);
        // The last fraction of the U viseme closes the middle two
        // triangles of Cat curl on the new female profiles. Ease only
        // the inward travel, leaving the neutral lip seal intact.
        if (c === 0 && opt.shaped && !male && d.id === "point" && name === "Fcl_MTH_U")
          target[off] *= 1 - .015 * reach;
        // Anchor the canine to the upper jaw even in speech. In the F rig
        // the native A viseme pulls the top teeth outside the oral cavity.
        if (fangs.has(id) && !same && !neutral) {
          const emote = name.slice(name.lastIndexOf("_") + 1);
          const visible =
            {
              Joy: 1,
              Surprised: 0.92,
              Fun: 0.72,
              Sorrow: 0.55,
              Angry: 0.32,
              A: 0.95,
              E: 0.65,
              I: 0.6,
              O: 0.84,
              U: 0.32,
            }[emote] || 0;
          if (wideSmile && emote === "A") {
            target[off] =
              wideSmile[off] -
              extra[off] * reach -
              effect[c] * 0.001 * factor * (c === 0 ? 0.55 : c === 2 ? 0.54 : 1);
            if (c === 0) target[off] *= 0.8;
            if (c === 1) target[off] -= 0.0013;
          }
          if (c === 1) target[off] -= 0.0041 * m * fangs.get(id) * visible;
        }
      }
    }
  }
  cover(rig, d, opt.lipColor, opt.makeup);
}
