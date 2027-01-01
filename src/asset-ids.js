// IDs live for the lifetime of a design. The same spelling can identify
// a rig, a retired modular selection and a complete hair guide.
import { physiqueFor } from "./shape-profiles.js";
import { normalizeHair } from "./hair.js";
import registry from "./asset-ids.json" with { type: "json" };
import { currentBrow, findModel, fittedBrow } from "./catalog.js";
import { canonicalCut, detailedDefaults } from "./detailed/settings.js";

const reverse = new Map();
for (const [kind, table] of Object.entries(registry))
  for (const [key, [id]] of Object.entries(table)) reverse.set(id, { kind, key });

function entry(kind, key) {
  const table = Object.hasOwn(registry, kind) && registry[kind];
  return table && Object.hasOwn(table, key) ? table[key] : undefined;
}
export function assetId(kind, key) {
  return entry(kind, key)?.[0];
}
export function assetRecord(kind, key, role, fileRole) {
  const data = entry(kind, key);
  if (!data) return;
  const [assetId, revision, parts] = data;
  const componentId = parts?.[fileRole];
  return { assetId, revision, role, ...(componentId && { componentId }) };
}
export function assetKey(kind, id) {
  if (typeof id !== "string" || !id.startsWith("mz-")) return id;
  const found = reverse.get(id);
  if (!found || found.kind !== kind) throw Error("Unknown Mazat " + kind + " ID: " + id);
  return found.key;
}
export function guideFile(key, extension = "bin") {
  const id = assetId("hair", assetKey("hair", key));
  if (!id) throw Error("Unknown hair guide: " + key);
  return "detailed/hair/" + id + "." + extension;
}
const opaque = /-[a-f0-9]{16}$/;
const encode = (kind, key) => opaque.test(key) ? assetId(kind, key) || key : key;
export function fabricKey(key, saving = false) {
  if (typeof key !== "string") return key;
  const end = key.indexOf(".");
  const id = end < 0 ? key : key.slice(0, end);
  return (saving ? encode : assetKey)("wear", id) + key.slice(id.length);
}
function mapValues(obj, fn, keys = false) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const entries = Object.entries(obj).map(([k,v]) => keys ? [fn(k),v] : [k,fn(v,k)]);
  const next = Object.fromEntries(entries);
  if (entries.length !== Object.keys(next).length) throw Error("Duplicate material key in project.");
  return next;
}
const isTrait = key => key === "earrings" || key === "headpiece";
const traits = new Set(Object.keys(registry.trait).map(key => key.split(".")[0]));
const lockKind = slot => slot === "Base" ? "cap" : slot === "AllHair" ? "hair" : "modular";
function option(kind, key, id) {
  const full = assetKey(kind, id);
  if (id === full) return id;
  if (!full.startsWith(key + ".")) throw Error("Mismatched " + key + " option.");
  return full.slice(key.length + 1);
}

// Keep short human-readable selectors in the editable recipe. Pack-derived
// keys serialize as UUIDs, including nested texture/dye keys. The manifest
// records the selection at save time. Hand-edited selectors always take priority.
function transform(input, saving, fallbackBase) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const { assetIds, ...p } = input;
  const select = saving ? encode : assetKey;
  if (p.base === "import") {
    // An imported VRM owns its embedded art. Only a user-selected library
    // override is a Mazat mask.
    if (p.brow) p.brow = currentBrow(p.brow);
    return p;
  }
  for (const field of ["style","base","outfit"])
    if (typeof p[field] === "string") {
      if (field === "style" && p[field].startsWith("mz-hair-")) {
        const cut = assetKey("hair", p[field]);
        if (cut.startsWith("AllHair-")) throw Error("Use locks.AllHair for this haircut.");
        p[field] = cut;
      } else p[field] = select("rig", p[field]);
    }
  if (p.locks) p.locks = mapValues(p.locks, (value, slot) => {
    const kind = lockKind(slot);
    // Pre-guide saves used a modular UUID even for a complete cut.
    if (!saving && slot === "AllHair" && typeof value === "string" && value.startsWith("mz-modular-")) {
      const key = assetKey("modular", value);
      if (!key.startsWith("AllHair-") || !entry("hair", canonicalCut(key))) throw Error("Unknown complete hairstyle.");
      return key;
    }
    // Seven complete cuts were historically selected by setting style to a rig.
    if (slot === "AllHair" && typeof value === "string" && value.startsWith("mz-hair-")) {
      const key = assetKey("hair",value);
      if (!key.startsWith("AllHair-")) p.style = key;
      return key;
    }
    return select(kind, saving && kind === "hair" ? canonicalCut(value) : value);
  });
  if (typeof input.locks?.AllHair === "string" && input.locks.AllHair.startsWith("mz-hair-") &&
      p.style === p.locks.AllHair) delete p.locks.AllHair;
  if (p.wear) p.wear = mapValues(p.wear, value => select("wear", value));
  if (p.pairs) p.pairs = mapValues(p.pairs, (value,k) =>
    isTrait(k) ? option("trait",k,value) : select("wear",value));
  for (const k of ["tints","textures","patterns","textureLayouts"])
    if (p[k]) p[k] = mapValues(p[k], key => fabricKey(key,saving), true);
  if (!saving) {
    for (const k of traits)
      if (Object.hasOwn(p, k)) p[k] = option("trait", k, p[k]);
    for (const k of ["brow", "iris"]) {
      const id = p[k];
      if (typeof id !== "string" || !id.startsWith("mz-")) continue;
      const key = assetKey("feature", id);
      if (!key.startsWith(k + "-")) throw Error("Mismatched " + k + " feature.");
      const value = key.slice(k.length + 1);
      p[k] = k === "brow" ? Number(value) : value;
    }
    if (p.brow) p.brow = currentBrow(p.brow);
    for (const [section, family] of [["sculpt", "Sculpt"], ["detailed", "AnimeDetailed"]]) {
      const value = p[section]?.preset;
      if (typeof value !== "string" || !value.startsWith("mz-")) continue;
      const body = findModel(p.base ?? fallbackBase)?.body ?? p.body;
      const preset = option("physique", family + "." + body, value);
      p[section] = { ...p[section], preset };
    }
    if (p.detailed && typeof p.detailed === "object" && !Array.isArray(p.detailed)) {
      p.detailed = mapValues(p.detailed, (v,k) => k === "makeup"
        ? mapValues(v, (choice,property) => option("makeup",property,choice))
        : option("detail",k,v));
    }
  }
  return p;
}
export const readProjectIds = (p, fallbackBase) => transform(p, false, fallbackBase);

export function selectionIds(p) {
  const selected = {};
  if (p.base === "import") return selected;
  const add = (path,kind,key) => {
    const id = assetId(kind,key);
    if (id) selected[path] = id;
  };
  const anime = p.build === "AnimeDetailed";
  // Older projects omit newer controls. Match the renderer's defaults
  // in the snapshot without changing the editable fields in the file.
  const body = findModel(p.base)?.body;
  const physique = physiqueFor(p, body);
  if (physique) add("physique", "physique", physique.key);
  const detail = anime && body ? { ...detailedDefaults(body), ...p.detailed } : p.detailed;
  add("base","rig",p.base);
  if (p.outfit !== "none" && !Object.keys(p.wear || {}).length) add("outfit","rig",p.outfit);
  add("hair","hair",canonicalCut(p.locks?.AllHair || p.style));
  if (p.locks?.Base === "Base-001") add("locks.Base", "cap", p.locks.Base);
  if (anime) {
    for (const [k,id] of Object.entries(detail || {}))
      if (typeof id === "string") add("detailed."+k,"detail",k+"."+id);
    for (const [k,id] of Object.entries(p.detailed?.makeup || {})) add("makeup."+k,"makeup",k+"."+id);
  } else if (p.detailed?.hairMotion) {
    add("detailed.hairMotion", "detail", "hairMotion." + p.detailed.hairMotion);
  }
  for (const [k,id] of Object.entries(p.wear || {})) add("wear."+k,"wear",id);
  for (const [k,id] of Object.entries(p.pairs || {}))
    if (isTrait(k)) add("pairs."+k,"trait",k+"."+id);
    else add("pairs."+k,"wear",id);
  for (const [k,id] of Object.entries(p))
    if (typeof id === "string" && id.length < 120) add(k,"trait",k+"."+id);
  if ((!anime || detail?.brow === "base") && p.base)
    add("brow", "feature", "brow-" + fittedBrow(p));
  if (!anime || detail?.iris === "base") add("iris","feature","iris-"+p.iris);
  return selected;
}
export function storedProject(project) {
  const p = normalizeHair(readProjectIds(project));
  if (p.base === "import") return p;
  return { ...transform(p,true), assetIds: selectionIds(p) };
}
