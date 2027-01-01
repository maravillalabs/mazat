import { stream, syncBounds } from "../fit.js";
import { cutName } from "../wardrobe.js";
import { fitSkirts } from "../skirt-fit.js";
import { fitSockToes } from "../atelier-sock-fit.js";
import { adapt } from "./fit/fit.js";
import { sculptor } from "./sculpt.js";
import { buffers, rig } from "./rig.js";
import { paintLandmarks } from "./skin/body.js";

function attributes(model, q) {
  const a = {};
  for (const [key, id] of Object.entries(q.attributes)) a[key] = stream(model, id);
  return { ...a, t: stream(model, q.indices) };
}

// Preserve the adjustments made by the existing wardrobe on its donor body,
// including wrist and ankle tucks and per-item skinning corrections.
function corrections(src, prev) {
  const { POSITION: p, JOINTS_0: j, WEIGHTS_0: w } = src;
  const { POSITION: q, JOINTS_0: j0, WEIGHTS_0: w0 } = prev;
  if (p.length !== q.length) throw Error("Detailed clothing needs the fitted starter topology.");
  const ix = [],
    delta = [],
    ixw = [],
    weights = [],
    joints = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] - q[i],
      y = p[i + 1] - q[i + 1],
      z = p[i + 2] - q[i + 2];
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1e-7) {
      ix.push(i / 3);
      delta.push(x, y, z);
    }
    const k = 4 * (i / 3);
    for (let t = k; t < k + 4; t++)
      if (j[t] !== j0[t] || Math.abs(w[t] - w0[t]) > 1e-6) {
        ixw.push(i / 3);
        weights.push(...w.subarray(k, k + 4));
        joints.push(...j.subarray(k, k + 4));
        break;
      }
  }
  return ix.length || ixw.length ? { ix, delta, ixw, w: weights, j: joints } : null;
}

// Resolve coverage by parent triangle, never by rest-pose height. Skin,
// a body-painted suit and the scalp can share position and joint buffers
// while having different materials and independent index ranges.
function coverage(triangles, { geom, parent }, grid) {
  const source = grid.faces;
  if (source.length === triangles.length) return geom.t;
  const id = (a, b, c) => (a * 16384 + b) * 16384 + c;
  const visible = new Set();
  for (let i = 0; i < triangles.length; i += 3) visible.add(id(triangles[i], triangles[i + 1], triangles[i + 2]));
  const keep = new Uint8Array(source.length / 3);
  let found = 0;
  for (let i = 0; i < source.length; i += 3)
    if (visible.has(id(source[i], source[i + 1], source[i + 2]))) {
      keep[i / 3] = 1;
      found++;
    }
  if (found !== visible.size) throw Error("Incompatible coverage on the Detailed body.");
  const out = [];
  for (let i = 0; i < parent.length; i++)
    if (keep[parent[i]]) out.push(geom.t[3 * i], geom.t[3 * i + 1], geom.t[3 * i + 2]);
  return new geom.t.constructor(out);
}

export function fitBody(model, recipe, data, garments, wear, preserveFullBody = false) {
  const d = model.doc;
  const node = d.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const mesh = d.meshes[node.mesh];
  const body = mesh.primitives.find((q) => /_Body_\d+_SKIN/.test(d.materials[q.material].name));
  const { body: b, grid } = data,
    { sex, values } = recipe;
  const motion = recipe.motion && b.motion;
  const skin = {
    POSITION: b.geom.POSITION.slice(),
    NORMAL: b.geom.NORMAL.slice(),
    TEXCOORD_0: b.geom.TEXCOORD_0 || stream(model, body.attributes.TEXCOORD_0),
    JOINTS_0: (motion?.joints || b.geom.JOINTS_0).slice(),
    WEIGHTS_0: (motion?.weights || b.geom.WEIGHTS_0).slice(),
    grid,
  };
  const tool = sculptor(
    sex,
    { p: skin.POSITION, n: skin.NORMAL, w: skin.WEIGHTS_0, j: skin.JOINTS_0, bones: b.bones },
    b.basis,
  );
  const offsets = tool.shape(values);
  const { replace, commit } = buffers(model);
  const parts = [],
    clothes = [],
    rows = new Map();
  const change = corrections(attributes(model, body), b.prev);
  for (const q of mesh.primitives) {
    const mat = d.materials[q.material],
      info = mat.extras?.mazatFabric;
    if (q.attributes.POSITION === body.attributes.POSITION) {
      if (sex === "F" && !mat.name.includes("_HairBack_"))
        replace(q.indices, coverage(stream(model, q.indices), b, grid));
      continue;
    }
    if (!info) continue;
    const dst = attributes(model, q);
    const { key, slot, label } = info;
    const id = key.split(".")[0];
    if (!rows.has(id)) {
      const item = garments.find((r) => r.id === id);
      rows.set(id, { id, slot, group: slot, name: (item && cutName(item)) || label || mat.name });
    }
    const src = {
      ...dst,
      POSITION: dst.POSITION.slice(),
      NORMAL: dst.NORMAL.slice(),
      WEIGHTS_0: dst.WEIGHTS_0.slice(),
      JOINTS_0: dst.JOINTS_0.slice(),
    };
    parts.push({
      src,
      mat,
      slot,
      key,
      mesh: 1,
      row: rows.get(id),
      rigid: model.mounts?.[key],
      sleeve: model.sleeveMaps?.get(q.material),
      attr: q.attributes.POSITION,
    });
    clothes.push(dst);
  }
  const bones = d.extensions.VRMC_vrm.humanoid.humanBones;
  // Resolve the actual bind palette once. Hair and accessory joints may
  // differ between rigs without shifting clothing onto unrelated bones.
  const joint = (name) => {
    const index = d.skins[node.skin].joints.indexOf(bones[name]?.node);
    if (index < 0) throw Error("Missing fitted joint: " + name);
    return index;
  };
  const hoodJoints = ["head", "neck", "upperChest"].map(joint);
  const joints = {
    hips: joint("hips"),
    chest: joint("upperChest"),
    thighs: ["leftUpperLeg", "rightUpperLeg"].map(joint),
    knees: ["leftLowerLeg", "rightLowerLeg"].map(joint),
    arms: ["leftUpperArm", "rightUpperArm"].map(joint),
    elbows: ["leftLowerArm", "rightLowerArm"].map(joint),
    bust: new Set(b.bones.flatMap((n, i) => /^J_Sec_[LR]_Bust[12]$/.test(n) ? [i] : [])),
    extra: new Map(motion ? motion.extra.map((n, i) => [n, b.bones.length + i]) : []),
    count: b.bones.length,
  };
  adapt({ ...recipe, grid, joints }, { change, parts, shoes: wear?.Shoes, hoodJoints }, skin, clothes);
  parts.forEach((part, i) => syncBounds(d.accessors[part.attr], clothes[i].POSITION));
  rig(model, node, b, motion, offsets, replace);
  for (const [key, id] of Object.entries(body.attributes)) if (skin[key]) replace(id, skin[key]);
  syncBounds(d.accessors[body.attributes.POSITION], skin.POSITION);
  commit();
  fitSockToes(model, wear?.Shoes, sex === "M");
  // Use the fitted hip positions in the live refit and the saved model.
  fitSkirts(model, { preserveFullBody });
  d.asset.extras = { ...d.asset.extras, mazatBuild: "AnimeDetailed" };
}

// Signed detail, in the base body's UV layout. Apply it to the skin before
// any fabric layers or alpha coverage, including the full-body export.
export function paintSkin(recipe, ink) {
  const weights = recipe.sex === "F" ? [0.57, 1.11, 1.07] : [0.788, 1.11, 1.07];
  const amount = recipe.values.tone / 409600;
  return (data, width, height) => {
    const swatch = data.subarray(0, 3);
    const lights = [1.26, 1.04, 0.93].map((v, i) => v * Math.max(0.4 * swatch[i], 120));
    const shades = weights.map((v, i) => v * swatch[i]);
    for (let y = 0, off = 0; y < height; y++) {
      const v = Math.floor((2048 * y) / height);
      for (let x = 0; x < width; x++, off += 4) {
        const u = width === 2048 ? x : Math.floor((2048 * x) / width);
        if ((v >= 232 && v < 300 && u >= 890 && u < 1160) || (v >= 794 && v < 871 && u >= 990 && u < 1066))
          data.set(swatch, off);
        if (!ink) continue;
        const d = ink[v * 2048 + u] * amount;
        if (!d) continue;
        const scale = d > 0 ? lights : shades;
        for (let c = 0; c < 3; c++)
          data[off + c] = Math.min(255, Math.max(0, Math.round(data[off + c] + d * scale[c])));
      }
    }
    paintLandmarks(data, width, height, recipe, ink, lights, shades);
  };
}
