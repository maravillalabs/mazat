import { stream, syncBounds } from "../../fit.js";
import { image, png } from "../hair/base/ink.js";
import { applyMakeup } from "./makeup.js";
import { paintFace } from "../skin/face.js";
import { mouths, applyMouth } from "./mouth.js";
import { irises, applyIris } from "./iris.js";
import { brows, applyBrow } from "./brows.js";
import { heads } from "./head.js";
import { browStrip } from "./brow-strip.js";
export const menus = { head: heads, mouth: mouths, iris: irises, brow: brows };
const roles = {
  inner: "_FaceMouth_",
  iris: "_EyeIris_",
  highlight: "_EyeHighlight_",
  skin: "_Face_00_SKIN",
  white: "_EyeWhite_",
  brow: "_FaceBrow_",
  lash: "_FaceEyeline_",
};
export function surface(model, sex, eye, changes) {
  const { doc: d, binary } = model;
  const face = d.meshes.find((m) => m.extras?.targetNames?.includes("Fcl_EYE_Close"));
  if (!face) throw Error("Use a Mazat Anime face");
  const prim = Object.fromEntries(
    Object.entries(roles).map(([key, tag]) => [
      key,
      face.primitives.find((p) => d.materials[p.material].name.includes(tag)),
    ]),
  );
  const p = prim.skin;
  if (!p || !Object.values(prim).every((q) => q?.attributes.POSITION === p.attributes.POSITION))
    throw Error("Unknown face layout");
  const access = (k) => stream(model, k),
    base = (k) => access(p.attributes[k]);
  const pos = base("POSITION"),
    uv = base("TEXCOORD_0");
  const indices = (part) => access(prim[part].indices);
  const ids = (part) => [...new Set(indices(part))];
  const get = (part) => {
    const id = prim[part].material;
    if (changes.has(id)) return image(changes.get(id));
    const mat = d.materials[id];
    const bind = mat.pbrMetallicRoughness.baseColorTexture;
    const im = d.images[d.textures[bind.index].source],
      v = d.bufferViews[im.bufferView],
      i = v.byteOffset || 0;
    return image(binary.subarray(i, i + v.byteLength));
  };
  const names = face.extras.targetNames;
  const targets = Object.fromEntries(names.map((k, i) => [k, access(p.targets[i].POSITION)]));
  const changed = new Map();
  function assign(part, pic) {
    changed.set(prim[part].material, pic);
  }
  function sync() {
    for (const a of [p.attributes.POSITION, ...p.targets.map((z) => z.POSITION)])
      syncBounds(d.accessors[a], access(a));
  }
  return { sex, eye, model, pos, uv, targets, names, indices, ids, get, assign, sync, changed, prim, face };
}
export function apply(rig, opt) {
  for (const [k, fn] of [
    ["mouth", applyMouth],
    ["iris", applyIris],
    ["brow", applyBrow],
  ]) {
    const name = opt[k];
    if (!name || name === "base") continue;
    const design = menus[k].find((x) => x.id === name);
    if (!design) throw Error("Unknown " + k + " variant " + name);
    fn(rig, design, opt);
  }
  if ([opt.brow, opt.mouth].some((v) => v && v !== "base")) rig.sync();
}

import { rgb } from "./paint.js";
import { naturalLip } from "../../catalog.js";

// Eye outlines, lids and the expression targets are a single design. The
// differences are stored relative to the same neutral face as the starter.
// A skin shade, marking or edited brow never needs to replace that face.
// Slider drags often rebuild the same face dozens of times. Retain one
// immutable result for the canonical rig. Overrides and legacy brows use
// their input geometry directly, so never reuse a baked result for them.
let last;
export function fitFace(model, p, recipe, eyes, changes, color) {
  const { sex, eye, iris, brow, mouth } = recipe;
  const rig = surface(model, sex, eye[0].toUpperCase() + eye.slice(1), changes);
  const custom = (key) => p.textures[rig.prim[key].material];
  const lipstick = p.lip && p.lip !== naturalLip ? rgb(p.lip) : null;
  const opt = {
    brow: custom("brow") ? "base" : brow,
    iris: custom("iris") ? "base" : iris,
    mouth,
    shaped: !!recipe.head && recipe.head !== "base",
    makeup: recipe.makeup,
    customFace: !!custom("skin"),
    customLash: !!custom("lash"),
    irisColor: p.eyeColor,
    lipstick,
    lipColor: recipe.makeup && recipe.makeup.finish !== "base" ? null : lipstick,
    browColor: p.browColor === "hair" ? color?.color : p.browColor,
  };
  const ink = brows.some(b => b.id === opt.brow && b.drop != null);
  const skin = changes.get(rig.prim.skin.material);
  const key =
    skin &&
    p.browColor &&
    brow !== "base" &&
    !Object.keys(p.textures).length &&
    // A saved position buffer is only reusable with the same brow layout.
    JSON.stringify([sex, eye, opt, rig.names, rig.prim.brow.extras?.mazatBrowRibbon]);
  if (key && last?.key === key && last.skin === skin) {
    if (ink) browStrip(rig);
    rig.pos.set(last.pos);
    for (const name of rig.names) rig.targets[name].set(last.targets[name]);
    rig.sync();
    for (const [i, bytes] of last.maps) changes.set(i, bytes);
    return;
  }
  const maps = new Map();
  const replace = (i, bytes) => {
    maps.set(i, bytes);
    changes.set(i, bytes);
  };
  if (eyes) {
    for (const [key, delta] of Object.entries(eyes.shapes)) {
      const target = key === "base" ? rig.pos : rig.targets[key];
      if (!target || target.length !== delta.length) throw Error("Unexpected Detailed face layout.");
      for (let i = 0; i < delta.length; i++) target[i] += delta[i];
    }
    rig.sync();
    if (!custom("lash")) replace(rig.prim.lash.material, eyes.lash);
    if (eyes.accents && !custom("skin")) {
      const pic = rig.get("skin");
      const { index, colors, width } = eyes.accents;
      if (pic.width === width && pic.height === width) {
        for (let j = 0; j < index.length; j++)
          for (let c = 0; c < 3; c++) {
            const i = 4 * index[j] + c;
            pic.data[i] = Math.max(0, Math.min(255, pic.data[i] + colors[3 * j + c]));
          }
        replace(rig.prim.skin.material, png(pic));
      }
    }
  }
  // The eye expression deltas address the original vertex layout.
  if (ink) browStrip(rig);
  apply(rig, opt);
  paintFace(rig, opt);
  applyMakeup(rig, opt);
  for (const [i, pic] of rig.changed) if (!p.textures[i]) replace(i, png(pic));
  if (key)
    last = {
      key,
      skin,
      pos: rig.pos.slice(),
      maps,
      targets: Object.fromEntries(rig.names.map((n) => [n, rig.targets[n].slice()])),
    };
}
