import { detailed, detailedRender, hairSwatch } from "./detailed/settings.js";
import { fabricKey, readProjectIds } from "./asset-ids.js";
import { identifyBuild } from "./export-identity.js";
import { bald, normalizeHair } from "./hair.js";
import { enabled } from "./traits.js";
import { fitHeadpiece } from "./signature-head-fit.js";
import { markings } from "./markings.js";
import { fitShoes } from "./footwear.js";
import { neckSeam } from "./chibi.js";
import { sculpt, fitDrape } from "./sculpt.js";
import { ps2Avatar } from "./ps2.js";
import { bodyKeys, usesSculpt } from "./physiques.js";
import { matchingTemplate } from "./templates.js";
import { mobileAvatar } from "./mobile.js";
import { chibi } from "./chibi.js";
import { materialKeys, restoreOutfit } from "./wardrobe.js";
import { dyeRegions, printedFabric } from "./dyes.js";
import { shadingFor, shadeMaterial, celPreset, shaderName } from "./shading.js";
import { decode, encode, convertIndexedToRgb } from "fast-png";
import {
  canAnnotate,
  readAvatar,
  packAvatar,
  replaceTextures,
  materialRole,
} from "./avatar.js";
import { celFabric, solarFabric } from "./cel.js";
import { assemble, shape, refineFace, fitBrows, stream } from "./fit.js";
import { loadRig, preparedBase } from "./rig.js";
import { fitArmband, fitCuffs, fitSoftVest, fitWaist } from "./layers.js";
import { fitSignatureGear } from "./signature-gear-fit.js";
import { fitNeckwear } from "./atelier-jewel-fit.js";
import { fitWarmers, hasWarmer } from "./atelier-warm-fit.js";
import { fitSockToes, sockFeet } from "./atelier-sock-fit.js";
import { fitLimbGear } from "./limb-fit.js";
import { shirtContact } from "./shirt-fit.js";
import { fitSkirts } from "./skirt-fit.js";
import { pieces, dress } from "./pieces.js";
import { validate, findModel, naturalLip, skinFor, fittedBrow } from "./catalog.js";

export function fromBase64(s) {
  const binary = atob(s);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
export function imageAt(model, i) {
  const { doc, binary } = model;
  const texture = doc.materials[i].pbrMetallicRoughness?.baseColorTexture;
  if (!texture) return;
  const image = doc.images[doc.textures[texture.index].source];
  const view = doc.bufferViews[image.bufferView];
  if (!view || image.mimeType !== "image/png") return;
  const start = view.byteOffset || 0;
  return binary.subarray(start, start + view.byteLength);
}
// The VRM contains actual ink textures as a fallback in ordinary MToon
// viewers. Keep transparent pixels and the original UV layout intact.
function mangaMap(png, name) {
  const src = decode(png);
  if (src.depth !== 8) return png;
  const data = src.palette ? convertIndexedToRgb(src) : src.data;
  const channels = data.length / (src.width * src.height);
  if (channels < 3) return png;
  const skin = /_SKIN|^face$|^body$/i.test(name);
  const hair = /hair/i.test(name);
  const iris = /iris/i.test(name);
  const line = /brow|eyeline|lash|mouth/i.test(name);
  const scale = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  const lut = Uint8Array.from({ length: 256 }, (_, v) => {
    if (skin)
      return Math.round(12 + scale(v, 32, 93) * 178 + scale(v, 93, 177) * 65);
    if (iris) return Math.round(9 + 218 * scale(v, 52, 152));
    if (line) return Math.round(5 + 246 * scale(v, 155, 204));
    if (hair)
      return Math.round(7 + 35 * scale(v, 75, 140) + 208 * scale(v, 138, 164));
    return Math.round(
      9 +
        54 * scale(v, 54, 99) +
        139 * scale(v, 103, 140) +
        53 * scale(v, 144, 209),
    );
  });
  for (let i = 0; i < data.length; i += channels) {
    const value =
      lut[(data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8];
    data[i] = data[i + 1] = data[i + 2] = value;
  }
  return encode(
    { width: src.width, height: src.height, data, channels },
    { zlib: { level: 1 } },
  );
}
const dyed = new Map();
const skins = new Map();
// Studio can bake undershirts, belts and other layers directly onto the body.
// Keep the original coverage mask and the neutral fabric regions in these seven UV sets.
function dressSkin(original, tone, key, style, cloth) {
  if (skins.has(key)) return skins.get(key);
  const { width, height, data, channels } = decode(original);
  const fabric = cloth && decode(cloth).data;
  const source = decode(tone);
  const pixels = source.palette ? convertIndexedToRgb(source) : source.data;
  const stride = pixels.length / (width * height);
  if (
    channels !== 4 ||
    width !== source.width ||
    height !== source.height ||
    stride < 3
  )
    throw Error("Incompatible body texture layout.");
  for (let i = 0, j = 0; i < data.length; i += 4, j += stride) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (!data[i + 3]) continue;
    if (style === "Ella" ? r - b < 16 || r < 113 : style !== "Raya" && r < 72) {
      if (fabric) for (let k = 0; k < 3; k++) data[i + k] = fabric[i + k];
      continue;
    }
    data[i] = pixels[j];
    data[i + 1] = pixels[j + 1];
    data[i + 2] = pixels[j + 2];
  }
  const out = encode({ width, height, channels, data }, { zlib: { level: 2 } });
  if (skins.size >= 8) skins.delete(skins.keys().next().value);
  skins.set(key, out);
  return out;
}
// The numbered Body atlas puts the three neck islands above the
// collarbone strokes at y=268. Flatten before placing any fabric layers.
function neck(png, tone, tint) {
  const key = "neck/" + tone;
  if (skins.has(key)) return skins.get(key);
  const image = decode(png),
    { width, height } = image;
  if (width !== 2048 || height !== 2048) return png;
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const channels = data.length / (width * height);
  const sample = (width * 512 + 512) * channels;
  if (tint) tintSkin(data, channels, sample, tint);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      for (let k = 0; k < 3; k++) data[i + k] = data[sample + k];
    }
  }
  const result = encode(
    { width, height, channels, data },
    { zlib: { level: 1 } },
  );
  if (skins.size >= 8) skins.delete(skins.keys().next().value);
  skins.set(key, result);
  return result;
}
// The lid crease and warm skin around the lashes are on FaceEyeline.
function eyelids(png, skin, key) {
  if (dyed.has(key)) return dyed.get(key);
  const { width, height, data, channels } = decode(png);
  if (channels !== 4) return png;
  const shadow = skin.color
    .match(/\w\w/g)
    .map((v, k) => Math.round(parseInt(v, 16) * [0.8, 0.7, 0.69][k]));
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3] || data[i] < 115 || data[i] < data[i + 2]) continue;
    // Retain the dark lash ink and the original transparency of the crease.
    for (let k = 0; k < 3; k++) data[i + k] = Math.min(data[i + k], shadow[k]);
  }
  const result = encode(
    { width, height, channels, data },
    { zlib: { level: 2 } },
  );
  if (dyed.size >= 12) dyed.delete(dyed.keys().next().value);
  dyed.set(key, result);
  return result;
}
// The two edges of the mouth sit at v=775.05 and 776.56 on the numbered
// atlas. Keep the line on that seam so it follows speech and smiles.
function lipColor(data, channels, cheek, tint, natural, compact) {
  const skin = Array.from(data.subarray(cheek, cheek + 3));
  // Give explicit lipstick choices more pigment without widening the ink.
  const ink = skin.map((v, k) =>
    Math.min(v * [0.58, 0.42, 0.46][k], tint[k] * 0.65 + v * 0.15),
  );
  for (let y = 761; y < 790; y++)
    for (let x = 446; x < 578; x++) {
      const i = (y * 1024 + x) * channels;
      const u = Math.abs(x - 511.5) / 64;
      const v = y + 0.5 - 775.8;
      const taper = Math.max(0, 1 - u ** 6);
      const line =
        Math.min(1, Math.max(0, (compact ? 4.2 : 3.25) - Math.abs(v))) *
        taper *
        (1 - 0.18 * Math.exp(-16 * u * u));
      const blush =
        Math.max(0, 1 - u ** 2 - (v / (natural ? 11 : 14)) ** 2) ** 2 *
        (natural ? 0.14 : 0.62);
      for (let k = 0; k < 3; k++) {
        const base = skin[k] + (tint[k] - skin[k]) * blush;
        data[i + k] = Math.round(base + (ink[k] - base) * line);
      }
    }
}

// Rebase the shared atlas on its unshaded cheek/torso sample. Apply before
// makeup and painted clothing, retaining the source ink, shading and alpha.
function tintSkin(data, channels, sample, hex) {
  const [r, g, b] = hex.match(/\w\w/g).map((s, k) => {
    const mid = data[sample + k],
      target = parseInt(s, 16);
    return Uint8ClampedArray.from({ length: 256 }, (_, v) =>
      v <= mid
        ? (target * v) / mid
        : target + ((255 - target) * (v - mid)) / (255 - mid),
    );
  });
  for (let i = 0; i < data.length; i += channels) {
    data[i] = r[data[i]];
    data[i + 1] = g[data[i + 1]];
    data[i + 2] = b[data[i + 2]];
  }
}
// Light touch. Bake a small highlight and two tapered marks in the shared
// face UVs. Leave bridge normals alone so side lighting can't form a streak.
function noseDetail(data, channels, subtle) {
  const soft = (a, b, d) => {
    const t = Math.max(0, Math.min(1, (d - a) / (b - a)));
    return 1 - t * t * (3 - 2 * t);
  };
  for (let y = 664; y < 692; y++) {
    for (let x = 496; x < 528; x++) {
      const u = Math.abs(x + 0.5 - 512), v = y + 0.5 - 676;
      const tip = soft(0.3, 1.2, Math.hypot(u / 4, (v + 7) / 2.8));
      const base = soft(0.7, 1.16, Math.hypot(u / 14, (v - 10 + u * 0.22) / 4.2));
      // The revised heads use one short, tapered stroke at the tip.
      const mark = subtle
        ? soft(0.28, 1.15, Math.hypot((x + 0.5 - 512 + (v - 5) * 0.092) / (2.6 + 0.09 * (v - 5)), (v - 5) / 6.35))
        : soft(0.45, 1.2, Math.hypot((u - 10) / 4.5, (v - 8 + (u - 10) * 0.22) / 1.65));
      for (let k = 0; k < 3; k++) {
        const i = (y * 1024 + x) * channels + k;
        const value = (data[i] / 255) ** 2.2;
        const shade = subtle
          ? 1 - base * [0.021, 0.029, 0.038][k] - mark * [0.53, 0.64, 0.66][k]
          : 1 - base * [0.17, 0.24, 0.25][k] - mark * [0.3, 0.38, 0.4][k];
        const shine = Math.min(value * [0.38, 0.45, 0.51][k], 0.21);
        data[i] = Math.round(255 * Math.min(1, value * shade + tip * shine * (subtle ? 0.29 : 0.73)) ** (1 / 2.2));
      }
    }
  }
}
function faceColor(png, hex, key, strength, compact, tint, anime, subtle) {
  if (compact) key += "/chibi";
  if (anime) key += subtle ? "/short-tip" : "/light-touch";
  if (dyed.has(key)) return dyed.get(key);
  const { width, height, data, channels } = decode(png);
  if (width !== 1024 || height !== 1024 || channels < 3) return png;
  // On all 30 SkinColor maps the jaw is the only pigment below row 600
  // outside the central nose and lip area. Sample the cheek on this map.
  const cheek = (512 * width + 360) * channels;
  if (tint) tintSkin(data, channels, cheek, tint);
  // Ear islands at the top of the atlas keep faint interior shadows and ink.
  for (let i = 0; i < 120 * width * channels; i += channels) {
    if (data[i] < 60) continue;
    for (let k = 0; k < 3; k++)
      data[i + k] = Math.round(
        data[cheek + k] + ((data[i + k] - data[cheek + k]) * strength) / 100,
      );
  }
  for (let y = 600; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (y < 815 && x >= 410 && x < 614) continue;
      const i = (y * width + x) * channels;
      for (let k = 0; k < 3; k++) data[i + k] = data[cheek + k];
    }
  // All numbered SkinColor atlases carry a 3 x 15 black bar down the
  // bridge. Use plain skin on Chibi and a warm tapered tip on Hoyo-like.
  const depth = compact || subtle ? 0 : 0.18 + strength * 0.0017;
  for (let y = 676; y < 697; y++)
    for (let x = 503; x < 521; x++) {
      const u = (x + 0.5 - 512) / 8;
      const v = (y + 0.5 - 682) / 7;
      const mask = Math.max(
        0,
        Math.min(
          1,
          3 * (v + 0.16 * u),
          2.2 * (1.1 - v - Math.abs(u) - 0.1 * u),
        ),
      );
      const i = (y * width + x) * channels;
      for (let k = 0; k < 3; k++)
        data[i + k] = Math.round(
          data[cheek + k] * (1 - mask * depth * [0.62, 1, 0.84][k]),
        );
    }
  if (anime) noseDetail(data, channels, subtle);
  const color = hex && hex.match(/\w\w/g).map((s) => parseInt(s, 16));
  if (color)
    lipColor(
      data,
      channels,
      cheek,
      color,
      hex.toLowerCase() === naturalLip,
      compact,
    );
  const result = encode(
    { width, height, data, channels },
    { zlib: { level: 2 } },
  );
  if (dyed.size >= 12) dyed.delete(dyed.keys().next().value);
  dyed.set(key, result);
  return result;
}
// Use a representative visible texel level as the fabric midtone. A
// multiply tint alone leaves black base layers and dark denim almost black.
function midtoneLevel(data, stride) {
  const bins = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < data.length; i += stride) {
    if (stride === 4 && data[i + 3] < 64) continue;
    bins[Math.max(data[i], data[i + 1], data[i + 2])]++;
    count++;
  }
  let seen = 0;
  for (let i = 0; i < 256; i++) {
    seen += bins[i];
    if (seen >= count * 0.6) return i / 255;
  }
  return 1;
}
// Give the authored Base irises a new hue without flattening the pupil,
// bevels or lower light. A black or white swatch still needs tonal range.
function irisRamp(rgb) {
  const ramp = new Uint8ClampedArray(256 * 3);
  const ink = [13, 9, 23];
  for (let v = 0; v < 256; v++) {
    const t = Math.max(0, Math.min(1, (v - 26) / 105));
    const glow = Math.max(0, (v - 131) / 124) * 0.72;
    for (let k = 0; k < 3; k++) {
      const mid = 0.87 * rgb[k] + 0.13 * (ink[k] + 98);
      ramp[3 * v + k] = ink[k] + (mid - ink[k]) * t + (255 - mid) * glow;
    }
  }
  return ramp;
}
function dye(png, hex, key, mode) {
  if (key && dyed.has(key)) return dyed.get(key);
  const { width, height, channels, data, depth } = decode(png);
  if (depth !== 8 || channels < 3)
    throw Error("Choose an RGB or RGBA PNG for recoloring.");
  const rgb = hex.match(/\w\w/g).map((c) => parseInt(c, 16));
  const iris = mode === "iris" && irisRamp(rgb);
  const fabric = mode === "cloth";
  const level = fabric ? midtoneLevel(data, channels) : 1;
  for (let i = 0; i < data.length; i += channels) {
    if (iris) {
      if (channels === 4 && !data[i + 3]) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Blend value and luminance so saturated inlays survive recoloring.
      const v = Math.round((2 * Math.max(r, g, b) + r + 2 * g + b) / 6);
      data[i] = iris[3 * v];
      data[i + 1] = iris[3 * v + 1];
      data[i + 2] = iris[3 * v + 2];
      continue;
    }
    // The brow shape and fine hairs live in alpha. Source RGB also has
    // baked black ink, which would show through bright swatches.
    if (mode === "brow") {
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      continue;
    }
    const light = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    const chroma = light - Math.min(data[i], data[i + 1], data[i + 2]) / 255;
    if (fabric) {
      const value = Math.min(1, (light + 0.018) / (level + 0.018));
      const lift = Math.min(0.72, Math.max(0, light - level) * 0.8);
      for (let k = 0; k < 3; k++)
        data[i + k] = Math.round(rgb[k] * value + (255 - rgb[k]) * lift);
      continue;
    }
    const gleam = mode === "eyes" ? Math.max(0, light - 0.77 - chroma) * 4 : 0;
    const value =
      mode === "scalp" ? 0.84 + light * 0.16 : Math.min(1, light * 1.23);
    for (let k = 0; k < 3; k++)
      data[i + k] = Math.min(
        255,
        Math.round(rgb[k] * value * (1 - gleam) + 255 * gleam),
      );
  }
  const output = encode(
    { width, height, channels, data },
    { zlib: { level: 2 } },
  );
  if (key) {
    if (dyed.size >= 12) dyed.delete(dyed.keys().next().value);
    dyed.set(key, output);
  }
  return output;
}
export function editableParts(doc, imported = false) {
  const all = doc.materials.map((m, i) => ({
    i,
    name: m.name || "Material " + (i + 1),
    originalIndex: m.extras?.mazatIndex,
    fabric: m.extras?.mazatFabric && {
      ...m.extras.mazatFabric,
      // Imported materials are edited by index. They may refer to a
      // private or newer catalog unavailable in this installation.
      key: imported ? m.extras.mazatFabric.key : fabricKey(m.extras.mazatFabric.key),
    },
    map: m.pbrMetallicRoughness?.baseColorTexture,
  }));
  const used = new Set(
    doc.meshes.flatMap((m) => m.primitives.map((t) => t.material)),
  );
  const available = all.filter((x) => x.map && used.has(x.i));
  return {
    ps2: doc.asset.extras?.mazatBuild === "PS2",
    all: available,
    garments: available.filter((x) =>
      /_CLOTH|outfit|shirt|pants|jacket|dress|boots/i.test(x.name),
    ),
    face:
      available.some((x) => /_EyeIris_/.test(x.name)) &&
      doc.nodes.some((n) => n.name === "Face"),
    brows: available.some((x) => /_FaceBrow_/.test(x.name)),
    skin:
      available.some((x) => materialRole(x.name) === "face") &&
      available.some((x) => materialRole(x.name) === "body"),
    hair: available.some((x) => materialRole(x.name) === "hair"),
    body: doc.nodes.some((n) => n.name === "Body"),
  };
}
// The carrier atlas in tools/bake-carriers.mjs puts the large cloth panels
// and shoulder straps on separate islands from the hardware. Stock MToon
// viewers can suppress ink on that hardware with a vertex width mask.
function carrierInk(doc, chunks, length) {
  const carriers = doc.materials.filter(m =>
    /^(?:Outerwear-|InnerTop-(?:Lined)?)(?:LoadedCarrier|PlateCarrier)\.0$/.test(m.extras?.mazatFabric?.key)
  );
  if (!carriers.length) return length;
  const width = 128, data = new Uint8Array(width * width);
  for (let y = 6; y < 114; y++) {
    data.fill(255, y * width, y * width + 60);
    if (y < 93) data.fill(255, y * width + 92, y * width + 107);
  }
  const png = encode({ data, width, height: width, channels: 1, depth: 8 });
  const offset = (length + 3) & ~3;
  chunks.push(new Uint8Array(offset - length), png);
  const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: png.length }) - 1;
  const source = doc.images.push({ bufferView, mimeType: "image/png" }) - 1;
  const index = doc.textures.push({ source }) - 1;
  for (const m of carriers)
    m.extensions.VRMC_materials_mtoon.outlineWidthMultiplyTexture = { index };
  return offset + png.length;
}

function cover(p) {
  const fittedHood = ["Outerwear-Dusk", "Outerwear-Neko"].includes(p.wear?.Outerwear);
  const hood = fittedHood || [
    "Outerwear-Ghillie",
    "Outerwear-Rain",
    "Outerwear-Initial_013",
    "Outerwear-Initial_014",
  ].includes(p.wear?.Outerwear);
  const hat = hood ? "shemagh" : enabled(p.hat) ? p.hat : null;
  return { hat, hood, fittedHood };
}

export async function compose(p, lib, load, beforeSculpt, beforeDetailed) {
  p = normalizeHair(await restoreOutfit(readProjectIds(p), load));
  validate(p, lib);
  const isDetailed = p.build === detailed;
  const requestedBase = p.base;
  const template = p.base !== "import" && matchingTemplate(p);
  if (isDetailed) p = detailedRender(p, findModel(p.base).body);
  const runtime = isDetailed && (await import("./detailed/runtime.js"));
  const art = isDetailed && (await runtime.assets(load, p.detailed));
  const layer = cover(p);
  const shading =
    p.build === "PS2"
      ? shadingFor({ shading: { preset: "Anime" } })
      : shadingFor(p);
  const imported = p.base === "import";
  const rig =
    p.outfit === "none" || Object.keys(p.wear || {}).length
      ? findModel(p.base)?.body === "Male"
        ? "Rimor"
        : "Astrid"
      : p.outfit;
  const prepared = !imported && (await preparedBase(lib, load, p, rig));
  let assembled, originalFace;
  if (imported) assembled = fromBase64(p.source);
  else if (prepared) assembled = prepared.bytes;
  else {
    const [base, face] = await Promise.all([
      loadRig(lib, load, rig),
      p.base !== rig && loadRig(lib, load, p.base, "Face"),
    ]);
    originalFace = face;
    assembled = assemble(base, face);
  }
  // Old personal libraries can still build from their unmodified textures.
  const fabricMap = async (file, original) =>
    lib.fabricVersion === 2 && lib.solar?.[file]
      ? load(lib.solar[file])
      : celFabric(original ?? (await load("pieces/" + file)));
  const color = hairSwatch(lib.hair, p.hair);
  const fitted = await pieces(
    readAvatar(assembled),
    p,
    rig,
    load,
    fabricMap,
    color?.color,
  );
  const model = readAvatar(fitted.packed || assembled.slice()),
    { doc } = model;
  const contact = p.preserveFullBody ? undefined : shirtContact(fitted.garments, rig, p.build);
  const anime = celPreset(shading?.preset) && p.build !== "PS2" &&
    p.build !== "Chibi" && (!imported || doc.asset.extras?.mazatStyle === "Anime");
  const subtleNose = anime && isDetailed && p.detailed.head !== "base";
  if (doc.images?.some((img) => img.uri && !img.uri.startsWith("data:")))
    throw Error("Use a self-contained VRM with embedded images.");
  if (fitted.collar) {
    const { position, vertices, height } = fitted.collar;
    const pos = stream(model, position);
    for (const i of vertices) pos[3 * i + 1] = height;
  }
  fitShoes(
    model,
    fitted.garments?.find((r) => r.slot === "Shoes"),
    rig === "Rimor",
  );
  const fabricKeys = new Set(fitted.garments?.flatMap(materialKeys));
  for (const index of [...Object.keys(p.textures), ...Object.keys(p.tints)]) {
    if (fabricKeys.has(index)) continue;
    if (
      !/^(0|[1-9]\d*)$/.test(index) ||
      !doc.materials[index]?.pbrMetallicRoughness?.baseColorTexture
    )
      throw Error("Invalid material index: " + index);
  }
  // Use the same neutral face/body pair as the fantasy palette, keeping
  // the selected swatch for switching back. Key every intermediate map
  // by the actual override so changing skin never reuses an old neck.
  const customSkin = p.skinColor || (isDetailed && p.detailed.skinColor);
  const skinKey = customSkin || p.tone;
  const lip = imported ? "" :
    isDetailed && p.detailed.makeup && p.detailed.makeup.finish !== "base" ? naturalLip : p.lip;
  const changes = fitted.maps || new Map(),
    skin = customSkin ? { ...skinFor(lib, 8), color: customSkin, fantasy: true } : skinFor(lib, p.tone);
  for (const [i, m] of doc.materials.entries()) {
    if (!m.pbrMetallicRoughness?.baseColorTexture) {
      shadeMaterial(m, shading, anime);
      continue;
    }
    const key = m.extras?.mazatFabric?.key;
    const custom = p.textures[key] ?? p.textures[i];
    const tint = p.tints[key] ?? p.tints[i];
    const name = m.name || "",
      role = materialRole(name);
    let image = changes.get(i),
      paint,
      mode;
    if (i < 7) {
      if (prepared?.faceMaps) image = prepared.faceMaps[i];
      else if (originalFace) image = imageAt(originalFace, i);
    }
    if (skin && (role === "body" || role === "face"))
      image = await load(skin[role]);
    if (skin && role === "body")
      image = neck(image, skinKey, skin.fantasy && skin.color);
    if (skin && role === "face")
      image = faceColor(
        image,
        lip,
        "face/" +
          skinKey +
          "/" +
          lip +
          "/" +
          (shading?.skin ?? 100),
        shading?.skin ?? 100,
        p.build === "Chibi",
        skin.fantasy && skin.color,
        anime,
        subtleNose,
      );
    if (skin && !imported && !art?.eyes && /_FaceEyeline_/.test(name))
      image = eyelids(image ?? imageAt(model, i), skin, "lid/" + p.base + "/" + skinKey);
    if (!imported && /_CLOTH/.test(name) && (image || !fitted.separates)) {
      solarFabric(m);
      if (!image && !custom)
        image = await fabricMap(rig + "-" + i + ".png", imageAt(model, i));
    }
    const suit = fitted.suitMaterial === i;
    if (
      suit ||
      (role === "body" && fitted.separates && fitted.suitMaterial == null)
    ) {
      const layers = fitted.garments
        .filter((row) => row.layers.length)
        .map((row) => row.id + ".layer");
      const harnessKey = {
        "Onepiece-a5920488d270de9b": "Onepiece-a5920488d270de9b.1",
        "Bottoms-143": "Bottoms-143.1",
      }[p.wear?.Bottoms ?? p.wear?.Onepiece];
      const customHarness =
        !!harnessKey &&
        (!!p.textures[harnessKey] ||
          doc.materials.some(
            (m, index) =>
              m.extras?.mazatFabric?.key === harnessKey && !!p.textures[index],
          ));
      const detail = p.build !== "Chibi" && !!p.nipples;
      const key = JSON.stringify([
        suit,
        !!p.preserveFullBody,
        p.build,
        isDetailed && p.detailed.values.tone,
        detail,
        p.toenails,
        customHarness,
        rig,
        skinKey,
        p.wear,
        fitted.garments.map(row => [row.id, row.side]),
        layers.map((k) => p.tints[k]),
      ]);
      const overrides = layers.some((k) => p.textures[k]);
      if (overrides || !skins.has(key)) {
        if (skins.size >= 8) skins.delete(skins.keys().next().value);
        image = await dress(
          image || imageAt(model, i),
          fitted.garments,
          load,
          fabricMap,
          (k, png) => {
            const layer = p.textures[k] ? fromBase64(p.textures[k]) : png;
            return p.tints[k] ? dye(layer, p.tints[k], null, "cloth") : layer;
          },
          customHarness,
          detail,
          p.toenails,
          suit,
          p.preserveFullBody,
          suit ? undefined : contact,
          isDetailed ? runtime.paintSkin(p.detailed, art.ink) : undefined,
        );
        if (!overrides) skins.set(key, image);
      } else image = skins.get(key);
    } else if (skin && role === "body" && !imported && !fitted.separates)
      image = dressSkin(
        imageAt(model, i),
        image,
        p.outfit + "/" + skinKey,
        p.outfit,
        rig === "Ella"
          ? await fabricMap(rig + "-" + i + ".png", imageAt(model, i))
          : null,
      );
    if (role === "hair") {
      // The outfit supplies the material even when the hairstyle comes from
      // another starter. Match the 0.6 mm Studio outline on rigs that omit it.
      const toon = m.extensions?.VRMC_materials_mtoon;
      if (!imported && toon && toon.outlineWidthMode === "none") {
        toon.outlineWidthMode = "worldCoordinates";
        toon.outlineWidthFactor = 0.0006;
      }
      // Keep the actual source UVs, glints and transparency on imported hair.
      // Native hair is painted from the cut's atlas after fitting below.
      if (color && (imported || m.extras?.ornament)) {
        paint = color.color;
        mode = "cloth";
      }
    }
    shadeMaterial(m, shading, anime);
    if (/_EyeIris_/.test(name) && (!isDetailed || p.detailed.iris === "base")) {
      if (p.iris) image = await load("features/iris-" + p.iris + ".png");
      paint = p.eyeColor;
      mode = imported || custom ? "eyes" : "iris";
    }
    if (tint) {
      paint = tint;
      mode = "cloth";
    }
    if (/_FaceBrow_/.test(name)) {
      if (!custom && (!isDetailed || p.detailed.brow === "base")) {
        if (p.brow) image = await load("features/brow-" + fittedBrow(p) + ".png");
        if (!imported) fitBrows(model);
      }
      const browColor = p.browColor === "hair" ? color?.color : p.browColor;
      if (browColor && (!isDetailed || p.detailed.brow === "base" || custom)) {
        paint = browColor;
        mode = "brow";
      }
    }
    if (custom) image = fromBase64(custom);
    if (paint) image ??= imageAt(model, i);
    const garment = key && fitted.garments?.find((row) => row.zone?.key === key);
    const pattern = garment && !custom && p.patterns?.[garment.id];
    const printed = pattern && await printedFabric(image, garment, pattern, load);
    if (printed) image = printed.png;
    const unpainted = image;
    if (paint) {
      if (!image) throw Error("This material needs an embedded PNG.");
      image = dye(
        image,
        paint,
        imported || custom || printed || fitted.packed || role === "face"
          ? null
          : [p.outfit, p.base, p.iris, p.hair, p.brow, skinKey, i, mode, paint]
              .join("/"),
        mode,
      );
    }
    if (garment && image)
      image = await dyeRegions(image, garment, p, load, fromBase64, unpainted, printed);
    if (!imported && role === "face" && (p.facePaint || p.facialHair))
      image = markings(image || imageAt(model, i), p, color?.color);
    if (image) changes.set(i, image);
  }
  if (!imported) refineFace(model);
  if (isDetailed) {
    runtime.fitFace(model, p, p.detailed, art.eyes, changes, color);
    runtime.fitHead(model, p.detailed);
  }
  // Both the drape weights and the body sculpt need the same rigid ranges.
  // This is assembly data only. Exported vertices have ordinary skin weights.
  for (const row of fitted.garments ?? []) {
    row.parts.forEach((part, i) => {
      const mounts = part[rig]?.mounts;
      if (mounts) (model.mounts ??= {})[row.id + "." + i] = mounts;
    });
  }
  // Measure the original skin envelope before contact masking trims the thighs.
  if (!imported && (p.wear?.AccessoryArm || p.wear?.AccessoryLeg || p.wear?.AccessoryShoulder))
    fitLimbGear(model, changes, rig);
  if (
    (!imported && p.wear?.Tops) ||
    (fitted.garments?.some((r) => r.shell) && p.wear?.Bottoms) ||
    p.wear?.AccessoryWaist
  ) {
    fitWaist(model, changes, rig, fitted.waist, p.textures, { preserveFullBody: p.preserveFullBody, contact });
  }
  if (!imported && p.wear?.Tops && p.wear.Outerwear === "Outerwear-Police")
    fitSoftVest(model, rig);
  if (!imported && (p.wear?.AccessoryWaist || p.wear?.AccessoryCharm || p.wear?.AccessoryNeck))
    fitSignatureGear(model, changes, rig, p.wear, fitted.garments, p.sides?.AccessoryCharm);
  if (!imported && p.wear?.AccessoryNeck)
    fitNeckwear(model, changes, rig, p.wear.AccessoryNeck);
  if (p.wear?.AccessoryBand && !imported)
    fitArmband(model, changes, rig);
  const trouserSuit = ["Onepiece-Overalls", "Onepiece-Relay", "Onepiece-Flier"].includes(p.wear?.Onepiece);
  if (p.wear?.Shoes && (p.wear.Bottoms || trouserSuit) && !imported)
    fitCuffs(model, changes, rig, p.preserveFullBody && !isDetailed);
  if (!imported && (hasWarmer(p.wear?.Socks) || hasWarmer(p.pairs?.Socks)))
    fitWarmers(model, changes, rig);
  if (!imported && p.wear?.Socks) {
    model.sockFeet = sockFeet(fitted.garments, p.textures);
    if (!isDetailed) fitSockToes(model, p.wear.Shoes, rig === "Rimor");
  }
  if (shading && canAnnotate(doc.asset)) {
    const extra = (doc.asset.extras ??= {});
    // The public shader label travels even on rigs without the garment pass.
    // Keep mazatStyle for older loaders that decide which render passes to enable.
    extra.mazatShader = p.build === "PS2" ? "PS2" : shaderName(shading.preset);
    delete extra.mazatAnime;
    delete extra.mazatHybrid;
    if (anime) {
      const { outline, clothing, azimuth, elevation, intensity } = shading;
      doc.asset.extras = {
        ...doc.asset.extras, mazatStyle: "Anime",
        mazatAnime: { outline, clothing, light: { azimuth, elevation, intensity } },
      };
    } else if (isDetailed || ["Hoyo", "Manga", "AAA Anime"].includes(shading.preset))
      doc.asset.extras = { ...doc.asset.extras, mazatStyle: shading.preset };
    else if (doc.asset.extras) delete doc.asset.extras.mazatStyle;
  }
  if (shading?.preset === "Manga") {
    const active = new Set(
      doc.meshes.flatMap((mesh) =>
        mesh.primitives.map((prim) => prim.material),
      ),
    );
    for (const i of active) {
      if (i == null) continue;
      const source = changes.get(i) ?? imageAt(model, i);
      if (source) changes.set(i, mangaMap(source, doc.materials[i].name || ""));
    }
  }
  const weld = p.build === "Chibi" ? neckSeam(model) : null;
  if (usesSculpt(p.build)) {
    const shared = { ...p.values };
    for (const key of bodyKeys) delete shared[key];
    delete shared.hairLength;
    delete shared.hairVolume;
    shape(model, shared);
    fitDrape(model, true, p.preserveFullBody);
    if (p.build === "Sculpt") {
      // This legacy preview replays a fixed set of weights on every drag.
      if (!imported) fitSkirts(model);
      beforeSculpt?.(model);
    }
    sculpt(model, findModel(p.base).body, isDetailed ? { preset: "Athletic" } : p.sculpt);
    if (isDetailed) {
      beforeDetailed?.(runtime.refitter(model, p, art, fitted.garments ?? [], lib, load, layer));
      runtime.fitBody(model, p.detailed, art, fitted.garments ?? [], p.wear, p.preserveFullBody);
    }
  } else {
    const { hairLength, hairVolume, ...shared } = p.values;
    shape(model, imported ? p.values : shared);
    if (p.wear?.Bottoms || (p.build === "Chibi" && p.wear?.Tops))
      fitDrape(model, false, p.preserveFullBody);
  }
  // Seat the same authored cut on the finished body, before Chibi remaps
  // the skull, colliders and bind matrices or PS2 reduces the mesh.
  if (!imported) {
    const install = isDetailed ? runtime.installHair : (await import("./detailed/hair/bridge/install.js")).install;
    const recipe = isDetailed ? p : { ...p, detailed: {
      hairMotion: p.detailed?.hairMotion ?? "auto", saturation: 0, shine: 100, reach: 0.6, fringe: 0,
    } };
    await install(model, recipe, lib, load, layer, changes, shading, mangaMap);
  }
  if (!imported && enabled(p.headpiece)) fitHeadpiece(model, p);
  if (p.build === "Chibi") {
    chibi(model, p.values);
    weld?.();
  }
  if (!imported && !isDetailed && p.build !== "Sculpt")
    fitSkirts(model, { reduced: p.build === "Chibi" || p.build === "PS2" });
  // Chibi uses the cap as a head landmark. Drop it only after reshaping.
  if (!imported && p.locks?.AllHair === bald) {
    const body = doc.meshes[doc.nodes.find((n) => n.name === "Body").mesh];
    body.primitives = body.primitives.filter(
      (q) => !/_HairBack_/.test(doc.materials[q.material].name),
    );
  }
  doc.extensions.VRMC_vrm.meta.name = p.name.trim();
  let portrait;
  if (!imported) {
    if (template) {
      // The first gallery bake and older libraries may lack square PNGs.
      portrait = await load("templates/" + template + "-icon.png").catch(
        () => undefined,
      );
      // A dev server can serve its HTML fallback during the first gallery bake.
      if (
        portrait &&
        ![137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => portrait[i] === v)
      )
        portrait = undefined;
    }
    if (!portrait) delete doc.extensions.VRMC_vrm.meta.thumbnailImage;
  }
  const { binary } = model;
  const chunks = [binary];
  let length = anime && !imported ? carrierInk(doc, chunks, binary.length) : binary.length;
  // Imported models have arbitrary UVs and normals. They get the compatible
  // MToon palette only. Never bake Mazat's facial field into a foreign rig.
  if (shading?.preset === "AAA Anime" && !imported) {
    const { hybrid } = await import("./detailed/hybrid.js");
    length = hybrid(model, shading, changes, chunks, length, imageAt, subtleNose);
  }
  identifyBuild(doc, p, rig, requestedBase);
  const packed = packAvatar(doc, chunks, length, portrait);
  const result = changes.size ? replaceTextures(packed, changes) : packed;
  if (isDetailed) return runtime.compact(result);
  if (p.build === "PS2") return ps2Avatar(result, { ...p, hair: color?.label ?? p.hair }, imageAt);
  return p.build === "Chibi" ? mobileAvatar(result) : result;
}
