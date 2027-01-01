// Bake AAA Anime into the same VRM that goes to the viewport and the exporter.
// Only Mazat rigs have the face layout and head-space coordinates used here.
import { reflect } from "./reflect.js";
import { decode, encode } from "fast-png";
import { stream } from "../fit.js";
import { shadeMaterial } from "../shading.js";

const clamp = (x) => Math.max(0, Math.min(1, x));
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const gaussian = (x) => Math.exp(-x * x);
const srgb = (x) =>
  x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
const byte = (x) => Math.round(255 * clamp(x));
const pi = Math.PI;
const bind = (index) => ({ index, texCoord: 0 });

const staticMaps = new Map();
function cached(key, n, channels, f) {
  if (!staticMaps.has(key)) staticMaps.set(key, generated(n, channels, f));
  return staticMaps.get(key);
}

function generated(n, channels, f) {
  const data = new Uint8Array(n * n * channels);
  let k = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = f((i + 0.5) / n, (j + 0.5) / n);
      if (channels === 1) data[k++] = byte(v);
      else for (let a of v) data[k++] = byte(srgb(a));
    }
  return encode({ width: n, height: n, channels, depth: 8, data });
}

// Hue and saturation stay in the base maps, so unlit and MToon clients
// agree on the complexion. Keep alpha, beauty marks and existing UVs.
const warmed = new WeakMap();
function warmSkin(source) {
  if (warmed.has(source)) return warmed.get(source);
  const { data, channels, width, height } = decode(source);
  if (channels < 3 || !(data instanceof Uint8Array)) return source;
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    // A small, warm lift with a shoulder at the brightest tones.
    const amount = smooth(6, 32, r - b) * smooth(12, 50, r);
    data[i] = Math.min(
      255,
      Math.round(r + amount * Math.min(r * 0.043, (255 - r) * 0.94)),
    );
    data[i + 1] = Math.min(255, Math.round(g * (1 + 0.016 * amount)));
    data[i + 2] = Math.min(255, Math.round(b * (1 - 0.002 * amount)));
  }
  const result = encode({ width, height, data, channels, depth: 8 });
  warmed.set(source, result);
  return result;
}

// Lighting field authored for Mazat's face UVs. At each point, estimate
// the azimuth where that cheek should enter shadow from either direction.
// The bisector gives the local light normal. The common part of the two
// offsets is encoded in a small shift mask. Everything moves with the rig.
function field(x, y, subtle) {
  const a = Math.abs(x);
  const width =
    1.38 +
    0.12 * gaussian((y - 0.603) / 0.084) +
    0.255 * gaussian((y - 0.77) / 0.115);
  const shape =
    0.044 * gaussian((a - 0.112) / 0.08) * gaussian((y - 0.524) / 0.052) -
    0.03 * gaussian((a - 0.092) / 0.077) * gaussian((y - 0.62) / 0.054) +
    0.014 * gaussian((a - 0.066) / 0.082) * gaussian((y - 0.72) / 0.05);
  const side = subtle
    ? 0.093 * gaussian((a - 0.004) / 0.0058) * gaussian((y - 0.657) / 0.01)
    : 0.158 * gaussian((a - 0.009) / 0.0105) * gaussian((y - 0.654) / 0.016);
  const turn =
    pi *
    (x * width +
      Math.sign(x) * smooth(0, 0.065, a) * shape +
      Math.sign(x) * smooth(0, 0.007, a) * side);
  const tip = subtle
    ? 0.042 * gaussian(a / 0.008) * gaussian((y - 0.666) / 0.0045)
    : 0.13 * gaussian(a / 0.014) * gaussian((y - 0.668) / 0.007);
  const tilt =
    0.055 * gaussian((y - 0.32) / 0.17) -
    0.028 * gaussian((y - 0.71) / 0.125) - tip;
  return [
    Math.sin(turn) * Math.cos(tilt),
    Math.sin(tilt),
    Math.cos(turn) * Math.cos(tilt),
  ];
}
function shift(u, v, subtle) {
  const x = Math.abs(u - 0.5);
  const oval = (x0, y0, w, h) =>
    gaussian((x - x0) / w) * gaussian((v - y0) / h);
  const socket = 0.14 * oval(0.105, 0.512, 0.075, 0.03);
  const bridge = subtle
    ? 0.56 * oval(0.0036 - (v - 0.657) * 0.18, 0.657, 0.0028, 0.0065)
    : 0.68 * oval(0.007 - (v - 0.655) * 0.43, 0.655, 0.006, 0.01);
  const tip = subtle
    ? 0.56 * 0.32 * oval(0.002, 0.663, 0.005, 0.0028)
    : 0.67 * oval(0.004, 0.667, 0.012, 0.005);
  const lower = 0.23 * oval(0, 0.787, 0.031, 0.006);
  return clamp(socket + bridge + tip + lower) ** 0.81;
}
function noseTaper(u, v) {
  // Keep the cheek and chin outlines at their original width.
  return 1 - 0.43 * (1 - smooth(0.009, 0.039, Math.abs(u - 0.5))) *
    (1 - smooth(0.012, 0.048, Math.abs(v - 0.657)));
}
function faceNormals(model, add, prim, subtle) {
  const { doc } = model,
    A = prim.attributes;
  const uv = stream(model, A.TEXCOORD_0);
  const nn = stream(model, A.NORMAL).slice();
  const indices = stream(model, prim.indices);
  for (const i of new Set(indices)) {
    const x = uv[i * 2] - 0.5,
      v = uv[i * 2 + 1],
      j = i * 3;
    const wgt =
      (1 - smooth(0.202, 0.288, Math.abs(x))) *
      smooth(0.09, 0.26, v) *
      (1 - smooth(0.802, 0.89, v));
    if (!wgt) continue;
    const N = field(x, v, subtle);
    for (let a = 0; a < 3; a++) nn[j + a] += wgt * (N[a] - nn[j + a]);
    const inv = 1 / Math.hypot(nn[j], nn[j + 1], nn[j + 2]);
    for (let a = 0; a < 3; a++) nn[j + a] *= inv;
  }
  // The source accessor is shared by eyes, lips and brows. Only the face
  // primitive references this duplicate. Keep all morph & skin data intact.
  const bufferView = add(new Uint8Array(nn.buffer), { target: 34962 });
  A.NORMAL =
    doc.accessors.push({
      name: "Hybrid • cheek light field",
      bufferView,
      componentType: 5126,
      count: nn.length / 3,
      type: "VEC3",
    }) - 1;
}
// A soft, cool crest at the top and outer sides of the hair. The hue
// darkens toward the ears. Keep the central reflected light very narrow.
function crest(u, v) {
  const x = 2 * u - 1,
    y = 1 - 2 * v,
    r = Math.hypot(x, y);
  const edge = smooth(0.908, 1.012, r) ** 1.27;
  const up = smooth(-0.02, 0.94, y);
  const weight = (0.16 + 0.84 * up) * edge;
  const gloss =
    gaussian((y - 0.32 + 0.048 * x * x) / 0.235) *
    smooth(0.83, 0.33, Math.abs(x - 0.23)) *
    smooth(0.91, 0.7, r) *
    (0.14 + 0.86 * smooth(-0.46, 0.29, x));
  return [
    0.527 * weight + 0.058 * gloss,
    0.736 * weight + 0.051 * gloss,
    0.997 * weight + 0.082 * gloss,
  ];
}
function fabric(u, v) {
  const x = 2 * u - 1,
    y = 1 - 2 * v,
    r = Math.hypot(x, y);
  const rim = smooth(0.917, 1.012, r) ** 1.3 * smooth(-0.19, 0.74, y);
  return [0.104 * rim, 0.218 * rim, 0.363 * rim];
}
const mt = (m) => m.extensions?.VRMC_materials_mtoon;
export function hybrid(model, shading, changes, chunks, length, imageAt, subtleNose = false) {
  const { doc } = model;
  const extra = (doc.asset.extras ??= {});
  function add(data, more = {}) {
    const pad = -length & 3;
    if (pad) chunks.push(new Uint8Array(pad));
    length += pad;
    const id =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: length,
        byteLength: data.byteLength,
        ...more,
      }) - 1;
    chunks.push(data);
    length += data.byteLength;
    return id;
  }
  let sampler;
  function texture(label, png) {
    sampler ??=
      (doc.samplers ??= []).push({
        magFilter: 9729,
        minFilter: 9987,
        wrapS: 33071,
        wrapT: 33071,
      }) - 1;
    const name = "AAA Anime • " + label;
    const bufferView = add(png);
    const source =
      doc.images.push({ name, bufferView, mimeType: "image/png" }) - 1;
    return doc.textures.push({ source, sampler, name }) - 1;
  }
  const active = doc.meshes.flatMap((mesh) => mesh.primitives);
  const mats = [
    ...new Set(active.map((prim) => doc.materials[prim.material])),
  ].filter((m) => m && mt(m));
  const skin = mats.filter((m) => /_(Face|Body)_\d+_SKIN/.test(m.name));
  for (const m of skin) {
    const i = doc.materials.indexOf(m);
    const png = changes.get(i) ?? imageAt(model, i);
    if (png?.[0] === 137) changes.set(i, warmSkin(png));
  }
  let veil;
  for (const m of skin) {
    const t = mt(m),
      face = m.name.includes("_Face_");
    if (!face) {
      // Preserve the outline completely. Add only a faint, cool edge
      // where a shoulder or arm turns away from the viewer.
      veil ??= texture(
        "skin edge",
        cached("skin", 192, 3, (u, v) =>
          fabric(u, v).map((k, i) => k * [0.66, 0.44, 0.38][i]),
        ),
      );
      t.matcapTexture = bind(veil);
      t.matcapFactor = [1, 1, 1];
      t.rimLightingMixFactor = 0.9;
    }
    if (face) {
      const prim = active.find((p) => doc.materials[p.material] === m);
      faceNormals(model, add, prim, subtleNose);
      if (subtleNose)
        t.outlineWidthMultiplyTexture = bind(texture("nose taper", cached("taper", 256, 1, noseTaper)));
      const accents = cached(subtleNose ? "face-short" : "face", 512, 1, (u, v) => shift(u, v, subtleNose));
      t.shadingShiftTexture = {
        ...bind(texture("facial accents", accents)),
        scale: -0.092,
      };
    }
  }
  let gloss, edge;
  for (const m of mats) {
    const t = mt(m);
    if (/_Hair_.*_HAIR/i.test(m.name)) {
      gloss ??= texture("hair light", cached("hair", 256, 3, crest));
      t.matcapTexture = bind(gloss);
      // Only the complete hairstyles have individually unwrapped locks.
      if (extra.mazatHair) {
        const map = model.hairReflection ?? reflect(
          model,
          active.filter((p) => doc.materials[p.material] === m),
        );
        t.rimMultiplyTexture = bind(texture("lock reflectance", map));
      }
      t.matcapFactor = [1, 1, 1];
      t.parametricRimColorFactor = [0.051, 0.046, 0.074];
      t.parametricRimFresnelPowerFactor = 1;
      t.parametricRimLiftFactor = 1;
      t.rimLightingMixFactor = 0.74;
      // Tint the existing outline. Keep the cut's width mask so mesh
      // overlaps don't draw extra lines across the painted strands.
      const c = extra.mazatHair?.color || "#34313f";
      const light = smooth(
        87,
        240,
        (parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16)) * 0.5,
      );
      t.outlineColorFactor = [
        0.016 + 0.057 * light,
        0.01 + 0.021 * light,
        0.024 + 0.009 * light,
      ];
      t.outlineLightingMixFactor = 0;
      t.outlineWidthMode = "worldCoordinates";
      shadeMaterial(m, shading);
      if (m.normalTexture) m.normalTexture.scale = 0.14;
    }
    if (m.extras?.mazatFabric?.slot) {
      edge ??= texture("textile edge", cached("fabric", 192, 3, fabric));
      t.matcapTexture = bind(edge);
      t.matcapFactor = [1, 1, 1];
      t.rimLightingMixFactor = 0.77;
    }
  }
  // Keep the original Anime style tag so production kit readers retain
  // garment grouping, perimeter outlines and the directional shadow pass.
  extra.mazatHybrid = { version: 1, name: "AAA Anime", source: "Anime" };
  return length;
}
