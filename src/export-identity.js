import { assetId, assetRecord, fabricKey, selectionIds } from "./asset-ids.js";
import { materialRole } from "./avatar.js";
import { fittedBrow } from "./catalog.js";
import { designs } from "./detailed/settings.js";
import { bodyKeys } from "./physiques.js";
import { physiqueFor, proportions } from "./shape-profiles.js";

function tag(node, info, label) {
  if (!info) return;
  (node.extras ??= {}).mazatDesign = label ? { ...info, label } : info;
}

// Names used by shader kits contain material role tokens. Never change
// humanoid joint names, skin indices, expression keys or targetNames.
export function nameLibraryParts(doc, sex) {
  for (const node of doc.nodes) {
    if (node.mesh == null || !["Body", "Face", "Hair"].includes(node.name)) continue;
    const mesh = doc.meshes[node.mesh], part = node.name.toLowerCase();
    mesh.name = "Mazat · " + node.name;
    tag(mesh, assetRecord("mesh", sex + "-" + part, part));
  }
  for (const [i, m] of doc.materials.entries()) {
    if (m.name && /^[NFM]\d+_\d+_/.test(m.name)) {
      const role = m.name.replace(/^[NFM]\d+_(\d+_)+/, "").replace(/\s*\(Instance\).*$/, "");
      m.name = "Mazat_" + role + "_" + i;
    }
  }
  for (const group of ["images", "textures"])
    for (const [i, item] of (doc[group] || []).entries())
      if (/^(?:[NFM]\d+_\d+|_\d+|Shader_None)/.test(item.name || ""))
        item.name = "Mazat_" + (group === "images" ? "Image" : "Map") + "_" + i;
}

function faceDesign(p, detail, name) {
  if (/_FaceBrow_/.test(name)) {
    if (detail?.brow && detail.brow !== "base")
      return assetRecord("detail", "brow." + detail.brow, "brow");
    return assetRecord("feature", "brow-" + fittedBrow(p), "brow", "art");
  }
  if (/_EyeIris_/.test(name)) {
    if (detail?.iris && detail.iris !== "base")
      return assetRecord("detail", "iris." + detail.iris, "iris");
    return assetRecord("feature", "iris-" + p.iris, "iris", "art");
  }
  if (detail && /_FaceMouth_/.test(name))
    return assetRecord("detail", "mouth." + detail.mouth, "mouth");
  if (detail && /_FaceEyeline_/.test(name))
    return assetRecord("detail", "eye." + detail.eye, "eye", detail.sex);
}

// Version the shape rules independently from the app, paint and preview
// images. Bump the relevant number when the deformation itself changes.
const shapeVersion = { head: 1, body: 1 };
const faceKeys = ["eyeSize", "spacing", "tilt", "browHeight", "browAngle", "jaw", "chin", "nose", "mouth"];

// FNV-1a 128 over canonical settings, only for matching variants. This also
// works in offline/LAN editors without a secure browser context.
function variantId(role, settings) {
  const version = shapeVersion[role];
  const bytes = new TextEncoder().encode(JSON.stringify([role, version, ...settings]));
  let hash = 0x6c62272e07bb014262b821756295c58dn;
  for (const byte of bytes)
    hash = BigInt.asUintN(128, (hash ^ BigInt(byte)) * 0x1000000000000000000013bn);
  return "mz-" + role + "-v" + version + "-" + hash.toString(16).padStart(32, "0");
}

function sliders(p, keys) {
  return keys.flatMap(k => p.values?.[k] ? [[k, p.values[k]]] : []);
}

function describe(label, { assetId, revision }, customized, variantId) {
  return { label, assetId, revision, customized, variantId };
}

// Compose passes the resolved rig and defaults, never a stale assetIds
// snapshot. A preset is the starting point. Its actual dimensions, including
// overrides, determine the variant even when another preset reaches it.
function bodyShape(p, sex) {
  const physique = physiqueFor(p, sex === "F" ? "Female" : "Male");
  const dimensions = physique
    ? proportions({ ...physique.defaults, ...physique.values })
    : sliders(p, bodyKeys);
  const adjusted = physique
    ? Object.entries(physique.values ?? {}).some(([k, v]) => k !== "tone" && v !== (physique.defaults[k] ?? 0))
    : dimensions.length > 0;
  return describe(physique?.preset ?? "Base",
    physique ? assetRecord("physique", physique.key) : assetRecord("mesh", sex + "-body"),
    adjusted, variantId("body", [p.build ?? "Legacy", sex, dimensions]));
}

function shapes(p, sex, detail) {
  const build = p.build ?? "Legacy";
  const face = sliders(p, faceKeys);
  const head = detail && designs.head.find(item => item.id === detail.head);
  return {
    build,
    head: describe(head?.name ?? "Base",
      head ? assetRecord("detail", "head." + head.id) : assetRecord("mesh", sex + "-face"),
      face.length > 0, variantId("head", [build, sex, p.base, head?.id, detail?.eye, detail?.mouth, face])),
    body: bodyShape(p, sex),
  };
}

function labelShape(record, shape) {
  if (!record) return;
  record.label = "Mazat · " + shape.label + (shape.customized ? " · Custom" : "");
  record.variantId = shape.variantId;
}

// Classic can resculpt the existing export in place, without another compose.
// Leave its other resolved IDs and all imported / pre-schema files alone.
export function refreshSculptIdentity(doc, body, settings) {
  const info = doc.asset?.extras?.mazat;
  if (info?.shape?.build !== "Sculpt") return;
  const next = bodyShape({ build: "Sculpt", sculpt: settings }, body === "Female" ? "F" : "M");
  info.shape.body = next;
  info.selection.physique = next.assetId;
  const node = doc.nodes.find(n => n.name === "Body" && n.mesh != null);
  if (node) labelShape(doc.meshes[node.mesh].extras?.mazatDesign, next);
}

// Only label library builds. Imports keep their meshes, credits and
// permissions. The active generator is assigned when packing any VRM.
export function identifyBuild(doc, p, rig, requestedBase = p.base) {
  if (p.base === "import") return;
  const anime = p.build === "AnimeDetailed";
  const detail = anime ? p.detailed : null;
  const sex = rig === "Rimor" || rig === "Tio" ? "M" : "F";
  nameLibraryParts(doc, sex);
  const extra = doc.asset.extras ??= {};
  const selection = selectionIds(p);
  const hair = extra.mazatHair;
  const cut = hair && assetRecord("hair", hair.style, "hair", "guide");
  const body = anime && assetRecord("sculpt", sex + "-body", "anatomy", "surface");
  if (body) selection.anatomy = body.assetId;
  if (cut) hair.style = cut.assetId;
  const shape = shapes(p, sex, detail);
  extra.mazat = { schema: 1, selection, shape };
  if (p.locks?.AllHair === "Bald") extra.mazat.bald = true;
  if (requestedBase !== p.base) extra.mazat.requestedBase = assetId("rig", requestedBase);

  for (const node of doc.nodes) {
    if (node.mesh == null) continue;
    const mesh = doc.meshes[node.mesh];
    if (node.name === "Face") labelShape(mesh.extras?.mazatDesign, shape.head);
    if (node.name === "Body") labelShape(mesh.extras?.mazatDesign, shape.body);
    for (const primitive of mesh.primitives) {
      const m = doc.materials[primitive.material];
      if (!m) continue;
      const name = m.name || "";
      const role = materialRole(name);
      if (role === "hair" && cut && !m.extras?.ornament) {
        tag(primitive, cut);
      } else if (role === "body" && body) {
        tag(primitive, { ...body });
        labelShape(primitive.extras.mazatDesign, shape.body);
      } else if (role === "face" && detail) {
        tag(primitive, assetRecord("detail", "head." + detail.head, "head"));
        labelShape(primitive.extras?.mazatDesign, shape.head);
      } else if (/_HairBack_/.test(name)) {
        tag(primitive, assetRecord("mesh", sex + "-scalp", "scalp"));
      } else if (node.name === "Face" && !p.textures?.[primitive.material]) {
        tag(primitive, faceDesign(p, detail, name));
      }
    }
  }
  for (const m of doc.materials) {
    const fabric = m.extras?.mazatFabric;
    if (!fabric?.key) continue;
    const [id, part] = fabric.key.split(".");
    const layout = fabric.originalLayout ? "original" : "";
    tag(m, assetRecord("wear", id, "garment", layout + (sex === "M" ? "R" : "A") + part), fabric.label);
    fabric.key = fabricKey(fabric.key, true);
  }
}
