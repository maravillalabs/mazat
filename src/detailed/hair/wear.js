import { seatTips } from "./shoulders.js";
import { dyeFor } from "./dye.js";
import { clamp, ease, vec } from "./shape.js";
import { number } from "./catalog.js";
import { dimensions } from "./sculpt.js";
import { laySilk } from "./rest.js";
import { rig, settle } from "./base/drape.js";
import { cap } from "./base/scalp.js";
import { bounds } from "../../fit.js";
import { png, pigment } from "./base/ink.js";
import { byId, defaultScalp } from "./base/catalog.js";
// The unposed rest mesh owns UVs and ink. Fit a fresh copy for each rig.
export function instance(guide, values) {
  const { pos, normal } = guide;
  // The crown braid is pinned for simulation but has to expand with the
  // curtain underneath it. Give both the same volume field during sizing,
  // then restore the static rig descriptors before binding.
  const sizeWeave = guide.recipe?.finish === "sidebraid" && values?.hairVolume;
  const parts = sizeWeave
    ? guide.parts.map((p) =>
        /^(cross weave|clasp)/.test(p.name)
          ? { ...p, ink: { ...p.ink, static: false, place: "back", drape: true, stretch: 0 } }
          : p,
      )
    : guide.parts;
  const mesh = dimensions({ ...guide, parts, pos: pos.slice(), normal: normal.slice() }, values);
  mesh.parts = guide.parts;
  // The fade and coils use one taper. A vertex projects back to a row
  // on the dome, even when the curl crosses several rings diagonally.
  if (mesh.parts[0]?.name === "curl dome" && (values?.hairLength || values?.hairVolume)) {
    const length = clamp(values.hairLength / 100 || 0, -1, 1);
    const vol = clamp(values.hairVolume / 100 || 0, -1, 1);
    const pt = vec();
    for (const p of mesh.parts) {
      const curl = p.ink?.curl;
      if (!curl) continue;
      for (let i = p.start; i < p.start + p.stride * p.length; i += 3) {
        const j = curl.j + pt.fromArray(pos, i).multiplyScalar(1000).sub(curl.pivot).dot(curl.axis);
        const amt = vol * ease(12, 35, j),
          x = 1 + amt * (vol > 0 ? 0.139 : 0.067),
          z = 1 + amt * (vol > 0 ? 0.126 : 0.058);
        mesh.pos[i] *= x;
        mesh.pos[i + 2] = (pos[i + 2] + 0.032) * z - 0.032;
        mesh.pos[i + 1] += 0.012 * length * ease(17, 42, j);
        pt.set(normal[i] / x, normal[i + 1], normal[i + 2] / z)
          .normalize()
          .toArray(mesh.normal, i);
      }
    }
  }
  return mesh;
}
export const croppedNape = new Set([
  0, 1, 4, 5, 6, 7, 9, 10, 17, 2, 3, 8, 16, 11, 12, 13, 14, 15, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
  31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59,
]);
export function taper(locks = {}) {
  if (locks.AllHair && croppedNape.has(number(byId(locks.AllHair)))) return true;
  return (
    /^AllHair-(high-short|afro-short|caesar|ivy|quiff|neat|79e95dc780163479|curtains)$|^Tio$/.test(locks.AllHair) ||
    locks.Back === "Back-325"
  );
}
// Open parts above the brow need a slightly higher hairline. Move the
// existing tapered roots under the fringe without erasing the temple
// layer needed between the ear pieces.
function windowSize(o) {
  if (!o?.AllHair) return 0;
  return (
    {
      12: 62,
      13: 85,
      14: 79,
      20: 49,
      24: 78,
      25: 63,
      26: 71,
      27: 81,
      28: 62,
      30: 45,
      33: 77,
      34: 36,
      35: 72,
      36: 47,
      40: 86,
      42: 68,
      32: 38,
      43: 35,
      44: 57,
      46: 39,
      47: 31,
      49: 29,
      52: 49,
      55: 36,
      59: 50,
    }[number(byId(o.AllHair))] || 0
  );
}
// Follow the upper rim of the ear on pulled-back cuts. Keep the original
// feathered contour by compressing the ends of the existing scalp paint.
// The area behind the ear stays skin when viewed from a low angle.
function earLine(locks) {
  return (
    locks?.AllHair &&
    [
      0, 1, 2, 3, 7, 8, 9, 16, 17, 21, 25, 30, 32, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 54, 55, 56, 57, 58,
      59,
    ].includes(number(byId(locks.AllHair)))
  );
}
// Include every shape choice in keyScalp. Two cuts can use the
// same dye, template and raised hairline but differ at the nape.
function scalpProfile(o) {
  const index = o?.AllHair ? number(byId(o.AllHair)) : -1;
  const wing =
    index === 14
      ? 137
      : index === 24
        ? 110
        : index === 25
          ? 87
          : index === 26
            ? 125
            : index === 20
              ? 51
              : index === 30
                ? 66
                : index === 34 || index === 55
                  ? 69
                  : index === 59
                    ? 72
                    : index === 40
                      ? 26
                      : index === 44
                        ? 87
                        : index === 46
                          ? 63
                          : 0;
  return [
    wing,
    index === 51,
    index === 25,
    index === 4 || index === 5,
    index === 9 ? 1 : [2, 3, 8].includes(index) ? 2 : 0,
  ];
}
function behindEar(pic, highTies, closeTemple) {
  const a = new Uint32Array(pic.data.buffer);
  for (let i = 0; i < 1024; i++) {
    const d = Math.abs(i - 511.5),
      t = Math.max(0, Math.min(1, (d - 295) / 46));
    // The centre of Twin Tails turns up a little sooner than the
    // two side gathers. Let the scalp finish inside those live roots.
    if (highTies && d < 297) {
      const amount = Math.round(22 * Math.exp(-(((d - 168) / 82) ** 2)));
      if (amount)
        for (let y = 662; y < 813; y++) {
          const q = y + Math.round(amount * Math.min(1, (y - 662) / 65));
          a[y * 1024 + i] = a[q * 1024 + i];
        }
    }
    if (!t) continue;
    const top = closeTemple ? 258 : 387;
    const blend = t * t * (3 - 2 * t),
      scale = 1 + blend * (closeTemple ? 1.57 : 1.37);
    for (let y = top + 1; y < 645; y++) {
      const q = Math.round(top + (y - top) * scale);
      a[y * 1024 + i] = q < 836 ? a[q * 1024 + i] : 0;
    }
  }
  return pic;
}
function recess(pic, d, wing = 0) {
  if (!d) return pic;
  const a = new Uint32Array(pic.data.buffer);
  for (let i = 256 - wing; i < 768 + wing; i++) {
    const fx = Math.min(1, Math.max(0, (254 + wing - Math.abs(i - 512)) / (92 + wing * 0.52)));
    const rise = Math.round(d * fx * fx * (3 - 2 * fx));
    if (!rise) continue;
    for (let j = 326; j >= 68; j--) {
      const v = j * 1024 + i,
        r = Math.round(rise * Math.min(1, (326 - j) / 63));
      a[v] = r > j ? 0 : a[v - 1024 * r];
    }
  }
  return pic;
}
export function hairline(color, locks, saturation = 0) {
  if (locks && !Object.values(locks).some(Boolean))
    return { width: 4, height: 4, channels: 4, data: new Uint8Array(64) };
  const pic = cap(locks?.Base || defaultScalp, color, taper(locks), dyeFor(saturation));
  const [wing, highTies, closeTemple, closeFade, tuck] = scalpProfile(locks);
  if (tuck) {
    // The two inward-curving tapers meet under the short brushed back.
    // Make the same small cut-out on both hidden sides of the nape.
    const rgba = new Uint32Array(pic.data.buffer);
    for (let i = 0; i < 1024; i++) {
      const center = tuck === 1 ? 172 : 244,
        rad = tuck === 1 ? 54 : 39,
        top = tuck === 1 ? 607 : 505;
      const rise = Math.round((tuck === 1 ? 48 : 54) * Math.exp(-(((Math.abs(i - 511.5) - center) / rad) ** 2)));
      if (!rise) continue;
      for (let j = top; j < 813; j++)
        rgba[j * 1024 + i] = rgba[(j + Math.round(rise * Math.min(1, (j - top) / 60))) * 1024 + i];
    }
  }
  if (closeFade) {
    // The coil dome carries its own close fade. Keep the undercoat
    // inside the new, sculpted hairline even at minimum volume.
    const rgba = new Uint32Array(pic.data.buffer);
    for (let i = 0; i < 1024; i++) {
      const dx = (i - 511.5) / 290,
        axis = Math.sqrt(Math.max(0, 1 - dx * dx));
      const y0 = Math.floor(459 - 295 * axis),
        y1 = Math.ceil(459 + 267 * axis);
      for (let j = 0; j < y0; j++) rgba[j * 1024 + i] = 0;
      for (let j = y1; j < 1024; j++) rgba[j * 1024 + i] = 0;
    }
    return pic;
  }
  return recess(earLine(locks) ? behindEar(pic, highTies, closeTemple) : pic, windowSize(locks), wing);
}
const linear = (x) => (x <= 10 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4);
export function settings(color, paint, saturation) {
  const { main, t, edge } = pigment(color);
  const style = {
    outlineWidthFactor: 0.00093,
    outlineColorFactor: main.map((_, j) => linear(Math.max(4, edge[j] * 0.78))),
    shadeColorFactor: [0.659 + 0.078 * t, 0.655 + 0.077 * t, 0.758 + 0.056 * t],
  };
  if (saturation)
    style.outlineColorFactor = dyeFor(saturation)(color).edge.map((x) => linear(Math.max(4, x * 0.78)));
  if (paint.parts?.[0]?.ink?.direct) style.outlineWidthFactor = 0.00119;
  return style;
}
export function scalpFrame(model) {
  const d = model.doc,
    scalp = bounds(model, /_HairBack_/),
    node = d.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  const joint = d.skins[node.skin].joints.findIndex((k) => d.nodes[k].name === "J_Bip_C_Head");
  if (joint < 0) throw Error("Missing head joint");
  const scale = scalp.max[0] / 0.0961,
    delta = [0, scalp.max[1] - scale * 1.658, scalp.min[2] + 0.139 * scale];
  const shoulders = ["R", "L"].map((side) =>
    d.skins[node.skin].joints.findIndex((k) => d.nodes[k].name === "J_Bip_" + side + "_Shoulder"),
  );
  return rig(model, { node, joint, scale, delta, scalp, shoulders });
}
// Long slider settings can take the point of a short tail past the
// short-cut support window. Give each bundle a single, monotone amount
// of compression. Each layer keeps its position relative to the others.
function seatBundle(mesh, frame) {
  const { pos, normal } = mesh,
    { step, fore, aft, index } = frame.surface();
  const mask = (p) => p.ink.region === "tail" || p.ink.tailCore;
  const groups = [[], []];
  for (const p of mesh.parts.filter(mask)) groups[+(pos[p.start] > 0)].push(p);
  const n = vec(),
    cache = new Map();
  function support(x, z) {
    const u = Math.round(x / step),
      v = Math.round(z / step),
      key = u * 1024 + v;
    if (cache.has(key)) return cache.get(key);
    let peak = 1280;
    for (let dy = 1448; dy > peak; dy -= step) {
      for (let dx = -2; dx <= 2; dx++) {
        const cell = index((u + dx) * step, dy);
        if (cell < 0 || fore[cell] < aft[cell]) continue;
        const depth = Math.max(aft[cell] - v * step, v * step - fore[cell], 0);
        peak = Math.max(peak, dy - 0.036 * (depth * depth + (dx * step) ** 2));
      }
    }
    cache.set(key, peak);
    return peak;
  }
  for (const group of groups) {
    let lo = Infinity,
      amount = 0;
    for (const p of group)
      for (let j = p.start + 1; j < p.start + p.length * p.stride; j += 3) lo = Math.min(lo, pos[j] * 1000);
    const span = 1548 - lo;
    const ramp = (y) => clamp((1548 - y) / span);
    const curve = (t) => t * t * (3 - 2 * t);
    if (lo >= 1429) continue;
    for (const p of group)
      for (let j = p.start; j < p.start + p.length * p.stride; j += 3) {
        const y = pos[j + 1] * 1000;
        if (y >= 1449) continue;
        const peak = support(pos[j] * 1000, pos[j + 2] * 1000);
        amount = Math.max(amount, (peak + 9 - y) / curve(ramp(y)));
      }
    if (amount <= 1) continue;
    amount = Math.min(span * 0.495, amount);
    for (const p of group)
      for (let j = p.start; j < p.start + p.length * p.stride; j += 3) {
        const t = ramp(pos[j + 1] * 1000);
        if (!t) continue;
        pos[j + 1] += amount * curve(t) * 0.001;
        n.fromArray(normal, j);
        n.y /= 1 - (6 * amount * t * (1 - t)) / span;
        n.normalize().toArray(normal, j);
      }
  }
}

export function fit(source, frame) {
  let mesh = { ...source, pos: source.pos.slice(), normal: source.normal.slice() };
  // A chin-length, inward turned section can span from in front of the
  // shoulder to behind it. The sign test for long falls must not split
  // this cap. Seat these hemlines vertically above the actual shoulder.
  // Keep locks that hang over the chest on the front pressure field.
  // A tassel must follow the end of its plait even when it is short.
  const frontal = (p) => p.ink?.flank || p.ink?.overCollar;
  const forward = (p) => (frontal(p) ? { ...p, ink: { ...p.ink, place: "front", static: false } } : p);
  if (frame.layer === "pack" || frame.layer === "ruck") {
    // A pack closes the back only. Use the normal shirt drape over the
    // straps instead of squeezing the forward tendrils into the pack.
    const front = mesh.parts.filter((p) => frontal(p) || p.ink?.place === "front");
    if (front.length) {
      const over = fitBase(
        { ...mesh, pos: mesh.pos.slice(), normal: mesh.normal.slice(), parts: front.map(forward) },
        { ...frame, layer: undefined },
      );
      const back = fitBase({ ...mesh, parts: mesh.parts.filter((p) => !front.includes(p)) }, frame);
      for (const p of front) {
        for (const name of ["position", "normal", "skinIndex", "skinWeight"]) {
          const k = name.startsWith("skin") ? 4 / 3 : 1;
          const start = p.start * k,
            end = (p.start + p.stride * p.length) * k;
          back[name].set(over[name].subarray(start, end), start);
        }
      }
      return back;
    }
  }
  if (!frame.layer && mesh.parts.some(frontal)) {
    mesh = { ...mesh, parts: mesh.parts.map(forward) };
  }
  if (mesh.recipe?.crop && !frame.layer) {
    const skinned = fitBase({ ...mesh, parts: mesh.parts.filter(frontal) }, frame);
    const { scale, delta } = frame;
    const { position, skinIndex, skinWeight } = skinned;
    for (let i = 0; i < position.length; i++) position[i] = (position[i] - delta[i % 3]) / scale;
    if (mesh.recipe.finish === "twintails") seatBundle(mesh, frame);
    seatTips({ ...mesh, parts: mesh.parts.filter((p) => !frontal(p)) }, frame, skinIndex, skinWeight);
    for (let i = 0; i < position.length; i++) position[i] = position[i] * scale + delta[i % 3];
    return skinned;
  }
  return fitBase(mesh, frame);
}

function fitBase(mesh, frame) {
  const { pos, uv, normal, index } = mesh,
    { scale, delta, joint } = frame;
  const n = pos.length / 3,
    skinIndex = new Uint16Array(n * 4),
    skinWeight = new Float32Array(n * 4);
  for (let j = 0; j < n; j++) {
    skinIndex[j * 4] = joint;
    skinWeight[j * 4] = 1;
  }
  if (frame.layer) settle(mesh, frame, skinIndex, skinWeight);
  else laySilk(mesh, frame, skinIndex, skinWeight);
  seatTips(mesh, frame, skinIndex, skinWeight);
  for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * scale + delta[i % 3];
  return { position: pos, normal, uv, index, skinIndex, skinWeight };
}
// MToon samples green for outline width. Grayscale gives every color
// channel the same weight, including when the VRM is reopened elsewhere.
const strokes = new WeakMap();
export function strokeTexture(d, m, line, write) {
  const toon = m.extensions?.VRMC_materials_mtoon;
  if (!line || !toon) return;
  if (!strokes.has(line)) strokes.set(line, png(line));
  const bytes = strokes.get(line);
  const index = d.bufferViews.push({ byteOffset: write(bytes), buffer: 0, byteLength: bytes.length }) - 1;
  const source = d.images.push({ name: "Mazat hair line weight", mimeType: "image/png", bufferView: index }) - 1;
  const sampler = d.samplers.push({ minFilter: 9729, magFilter: 9729, wrapS: 33071, wrapT: 33071 }) - 1;
  toon.outlineWidthMultiplyTexture = { index: d.textures.push({ source, sampler }) - 1 };
}
