import { clearHairSprings, springHair } from "../motion.js";
import { loadGuide } from "../guide.js";
import { bindLocks } from "../bind.js";
import { seatTails } from "../headwear.js";
import { seatCover } from "../base/bridge/cover.js";
import { dressMode } from "../base/drape.js";
import { materialRole } from "../../../avatar.js";
import { facePicture, imprint } from "../base/fringe-light.js";
import { syncBounds, stream } from "../../../fit.js";
import { presets, surface, celPreset } from "../../../shading.js";
import { byId as byCut } from "../base/catalog.js";
import { instance, scalpFrame, fit, hairline, settings, strokeTexture } from "../wear.js";
import { clamp } from "../base/curves.js";
import { paintColor } from "../color.js";
import { hairSwatch } from "../../settings.js";
import { png } from "../base/ink.js";

// gLTF attributes are shared on several rigs. Allocate new bindings rather
// than rewriting the slots of any other surface or facial morph.
function attach(model, data, material, line) {
  const { doc: d, binary } = model;
  let offset = binary.length;
  const chunks = [[0, binary]];
  function attr(field, arr, type, width) {
    offset = (offset + 3) & ~3;
    const view = {
      buffer: 0,
      byteOffset: offset,
      byteLength: arr.byteLength,
      ...(type === "MAT4" ? {} : { target: field === "indices" ? 34963 : 34962 }),
    };
    const a = {
      bufferView: d.bufferViews.push(view) - 1,
      byteOffset: 0,
      count: arr.length / width,
      type,
      componentType: arr instanceof Float32Array ? 5126 : arr instanceof Uint32Array ? 5125 : 5123,
    };
    if (field === "POSITION") syncBounds(a, arr);
    chunks.push([offset, new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)]);
    offset += arr.byteLength;
    return d.accessors.push(a) - 1;
  }
  const q = {
    material,
    attributes: {
      POSITION: attr("POSITION", data.position, "VEC3", 3),
      NORMAL: attr("NORMAL", data.normal, "VEC3", 3),
      TEXCOORD_0: attr("TEXCOORD_0", data.uv, "VEC2", 2),
      JOINTS_0: attr("JOINTS_0", data.skinIndex, "VEC4", 4),
      WEIGHTS_0: attr("WEIGHTS_0", data.skinWeight, "VEC4", 4),
    },
    indices: attr("indices", data.index, "SCALAR", 1),
  };
  if (data.hairBind) data.skin.inverseBindMatrices = attr("hairBind", data.hairBind, "MAT4", 16);
  strokeTexture(d, d.materials[material], line, (bytes) => {
    const at = (offset + 3) & ~3;
    chunks.push([at, bytes]);
    offset = at + bytes.byteLength;
    return at;
  });
  const out = new Uint8Array((offset + 3) & ~3);
  for (const [i, arr] of chunks) out.set(arr, i);
  model.binary = out;
  d.buffers[0].byteLength = out.length;
  return q;
}

const paintCache = new WeakMap();
let lastScalp;
function same(x, y) {
  if (!x || x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}
function dyeLocks(guide, tint, shade, tips, reach, saturation, shine) {
  const key = [tint, shade, tips, reach, saturation, shine].join(":");
  const cached = paintCache.get(guide);
  if (cached?.key === key) return cached.bytes;
  const strength = 0.26 + 0.74 * clamp(shade / 60, 0, 1.4);
  const bytes = png(paintColor(guide.paint, tint, strength, shine / 100, tips, reach, saturation));
  paintCache.set(guide, { key, bytes });
  return bytes;
}
// The studio also accepts material-level overrides. Keep their custom RGB
// while using the same hairline crop as the built-in palette.
function scalpMap(locks, color, saturation) {
  const key = JSON.stringify([locks, color, saturation]);
  if (lastScalp?.key !== key) lastScalp = { key, bytes: png(hairline(color, locks, saturation)) };
  return lastScalp.bytes;
}
function sampler(d, m) {
  const tex = d.textures[m.pbrMetallicRoughness.baseColorTexture.index];
  tex.sampler = d.samplers.push({ ...d.samplers[tex.sampler], magFilter: 9729, minFilter: 9987 }) - 1;
}
// On the compact heads, these fringe tips cover the irises. Offsets are
// outward and up in millimeters on the unscaled guide. Ease them into
// the lower rows before fitting so the roots stay put and springs follow.
const fringeOffsets = {
  "AllHair-227": {
    "cheek wing": [14, -7], "cheek feather": [7, -4], "side bend": [9, -8], "high petal": [9, -7],
  },
  "AllHair-254": {
    "inside arc": [7, 18], "inner dagger": [3, 13], "brow hook": [10, 23], "brow slip": [0, 17],
    "upper sweep": [-3, 6], "leading sweep": [0, 4], "return": [8, -4],
  },
};
function clearEyes({ pos, parts }, id, build) {
  if (build !== "Chibi" && build !== "PS2") return;
  if (id === "AllHair-227" && build !== "Chibi") return;
  const shifts = fringeOffsets[id];
  if (!shifts) return;
  for (const part of parts) {
    const shift = shifts[part.name.replace(/ -?1$/, "")];
    if (!shift || part.length < 2) continue;
    const dx = /-1$/.test(part.name) ? -shift[0] : shift[0];
    for (let row = 0; row < part.length; row++) {
      const start = part.start + row * part.stride;
      const t = Math.max(0, (row / (part.length - 1) - 0.3) / 0.7);
      const weight = t * t * (3 - 2 * t) * 0.001;
      for (let i = start; i < start + part.stride; i += 3) {
        pos[i] += weight * dx;
        pos[i + 1] += weight * shift[1];
      }
    }
  }
}

export async function install(model, p, lib, load, { hat, hood, fittedHood }, changes, shading, manga) {
  const d = model.doc;
  if (p.locks?.AllHair === "Bald") return clearHairSprings(d);
  const locks = { AllHair: p.locks?.AllHair || p.style };
  if (p.locks?.Base === "Base-001") locks.Base = p.locks.Base;
  const row = byCut(locks.AllHair);
  const { saturation, tips, reach, shine } = p.detailed;
  const color = hairSwatch(lib.hair, p.hair);
  const node = d.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  if (!node) throw Error("Missing Detailed hair node.");
  const wig = d.meshes[node.mesh];
  const locksOnly = (q) =>
    materialRole(d.materials[q.material].name) === "hair" && !d.materials[q.material].extras?.ornament;
  const id = d.materials.findIndex(m => materialRole(m.name) === "hair" && !m.extras?.ornament);
  const scalp = d.materials.findIndex((o) => o.name.includes("_HairBack_"));
  if (id < 0 || scalp < 0) throw Error("This starter is missing a full hairstyle material.");
  const frame = scalpFrame(model);
  frame.layer = dressMode(p.wear) || frame.layer;
  const guide = await loadGuide(row.id, load);
  const mesh = instance(guide, p.values);
  clearEyes(mesh, row.id, p.build);
  const arrays = fit(mesh, frame),
    mat = d.materials[id],
    tone = p.tints[id] || color?.color || "#30272e";
  const motion = springHair(model, frame, row, mesh, arrays, p);
  const st = shading || { ...presets.Anime, preset: "Anime" };
  const q = attach(model, arrays, id, changes && st.preset !== "Manga" && p.build !== "PS2" ? guide.paint.line : null);
  wig.primitives = [q, ...wig.primitives.filter((x) => !locksOnly(x))];
  if (hat || p.comms === "headset") seatCover(model, hat, p.comms, p.optics, p.opticsRaised, hood, fittedHood);
  if (changes) {
    const accent = hairSwatch(lib.hair, tips)?.color || null;
    const sheet = dyeLocks(guide, tone, st.hair, accent, reach, saturation, shine);
    if (st.preset === "AAA Anime") model.hairReflection = guide.reflection;
    sampler(d, mat);
    if (!p.textures[id]) changes.set(id, st.preset === "Manga" ? manga(sheet, mat.name) : sheet);
    if (!p.textures[scalp]) {
      const png = locks.Base && !p.hair && !p.tints[scalp]
        ? await load("pieces/Scalp-Narrow.png")
        : scalpMap(locks, p.tints[scalp] || tone, saturation);
      sampler(d, d.materials[scalp]);
      changes.set(scalp, st.preset === "Manga" ? manga(png, d.materials[scalp].name) : png);
    }
    const m = mat.extensions?.VRMC_materials_mtoon;
    if (m && st.preset !== "Manga" && st.preset !== "AAA Anime") {
      const style = settings(tone, mesh, saturation);
      if (st.preset === "Anime") {
        const defaultSurface = surface(mat.name, { ...presets.Anime, preset: "Anime" });
        m.shadeColorFactor = style.shadeColorFactor.map((c, j) =>
          clamp(c + (m.shadeColorFactor[j] - defaultSurface.shadeColorFactor[j]) * 0.85),
        );
      }
      m.outlineColorFactor = style.outlineColorFactor;
      m.outlineWidthMode = "worldCoordinates";
      m.outlineWidthFactor = (style.outlineWidthFactor * st.outline) / 100;
    }
    (d.asset.extras ??= {}).mazatHair = {
      style: locks.AllHair,
      color: tone,
      motion,
      saturation,
      shine,
      ...(accent ? { tips, reach } : {}),
    };
    fringe(model, p, changes, shading);
  }
  // Attach writes fresh streams. The pre-cover copy remains available for
  // tails that must emerge below the brim rather than collapse into it.
  const a = q.attributes;
  const fitted = {
    layout: arrays.layout,
    sources: arrays.sources,
    position: stream(model, a.POSITION),
    normal: stream(model, a.NORMAL),
    skinIndex: stream(model, a.JOINTS_0),
    skinWeight: stream(model, a.WEIGHTS_0),
  };
  if (hat) seatTails(mesh, p, frame, arrays, fitted.position, fitted.normal);
  bindLocks(d, frame, mesh, fitted, p);
  syncBounds(d.accessors[a.POSITION], fitted.position);
}

// Run after helmets, face gear and headsets have seated the new silhouette.
// Imported art stays on its original UVs. Recompose from clean source pixels
// each time rather than adding a shadow to an existing painted shadow.
let shadow;
function fringe(model, p, changes, shading) {
  const d = model.doc,
    tag = d.asset.extras?.mazatHair;
  if (p.base === "import" || !tag || !p.detailed.fringe || (shading && !celPreset(shading.preset))) return;
  const face = facePicture(model);
  if (!face || p.textures?.[face.material] || p.textures?.face) return;
  const frame = scalpFrame(model),
    q = d.meshes[frame.node.mesh].primitives[0];
  const mesh = { pos: stream(model, q.attributes.POSITION), index: stream(model, q.indices) };
  face.bytes = changes.get(face.material) || face.bytes;
  if (!face.bytes || face.bytes[0] !== 137) return;
  const skin = stream(model, face.q.attributes.POSITION);
  const strength = p.detailed.fringe;
  const key = [tag.style, ...frame.delta, frame.scale, strength].join();
  if (
    !shadow ||
    shadow.key !== key ||
    shadow.bytes !== face.bytes ||
    !same(shadow.pos, mesh.pos) ||
    !same(shadow.skin, skin)
  ) {
    const surface = png(imprint(model, frame, mesh, face, strength / 100));
    shadow = { key, bytes: face.bytes, pos: mesh.pos.slice(), skin: skin.slice(), surface };
  }
  changes.set(face.material, shadow.surface);
  tag.fringe = p.detailed.fringe / 100;
}
