import { sidedHeadpieces } from "./signature-head-data.js";

// In the shared bind pose +X is the wearer's left. A missing side preserves
// the original asset, including pieces originally drawn for just one limb.
export const nativeSides = {
  "AccessoryArm-106": "left",
  "AccessoryArm-108": "left",
  "AccessoryArm-111": "right",
  "AccessoryArm-112": "left",
  "AccessoryArm-113": "right",
  "AccessoryArm-116": "left",
  "AccessoryBand-Band": "left",
  "AccessoryCharm-Star": "right",
  "AccessoryCharm-Token": "right",
  "AccessoryCharm-Fox": "right",
  "AccessoryLeg-Pleated": "right",
};
// These new designs have both meshes available but normally go on one side.
const single = {
  "AccessoryArm-Rivet": "right",
  "AccessoryArm-Corolla": "left",
  "AccessoryArm-Marquise": "left",
  "AccessoryArm-Orbit": "left",
  "AccessoryLeg-Drop": "right",
  "AccessoryLeg-Relay": "right",
  "AccessoryLeg-Aster": "left",
  crossedPins: "left",
  orbitClip: "left",
  sunwing: "left",
};
export const defaultSide = id => single[id] ?? nativeSides[id] ?? "both";
export const needsSideFit = (p, slot, id) =>
  p.sides?.[slot] || p.pairs?.[slot] || Object.hasOwn(single, id);
const limbSlots = new Set([
  "AccessoryArm", "AccessoryBand", "AccessoryShoulder", "AccessoryLeg", "AccessorySide", "AccessoryCharm",
]);
// The waistband joins these on the torso. Splitting it would cut through
// a continuous garment. Separate stockings and socks can be worn singly.
const joined = new Set([
  "Socks-001", "Socks-002", "Socks-003", "Socks-104", "Socks-108", "Socks-be1d2665ee26c5a0",
  "Socks-Tights", "Socks-Suspender",
]);
export const traitSlot = slot => slot === "headpiece" || slot === "earrings";
export function canSeparate(slot, id) {
  if (typeof id !== "string" || !id || id === "none") return false;
  if (slot === "headpiece") return sidedHeadpieces.includes(id);
  if (slot === "earrings") return true;
  return (limbSlots.has(slot) || (slot === "Socks" && !joined.has(id))) && id.startsWith(slot + "-");
}

export const opposite = side => side === "left" ? "right" : "left";
export const equipped = (p, slot) => traitSlot(slot) ? p[slot] : p.wear?.[slot];
export const wornSide = (p, slot) => p.sides?.[slot] ??
  (p.pairs?.[slot] ? "left" : defaultSide(equipped(p, slot)));

export function traitSides(p, slot) {
  const id = p[slot];
  if (!id || id === "none") return [];
  const side = wornSide(p, slot);
  const items = [{ id, side, colors: p[slot + "Colors"] ?? {}, fit: p[slot + "Fit"] ?? {} }];
  const other = p.pairs?.[slot];
  if (other) items.push({ id: other, side: opposite(side), colors: p[slot + "PairColors"] ?? {}, fit: p[slot + "PairFit"] ?? {} });
  return items;
}

// Secondary pieces follow the main wardrobe. Never renumber a primary
// panel when adding a second sleeve to an old project with numeric tints.
export function wearEntries(p) {
  const rows = Object.entries(p.wear ?? {});
  for (const [slot, id] of Object.entries(p.pairs ?? {}))
    if (!traitSlot(slot)) rows.push([slot, id]);
  return rows;
}
export const wearKey = p => JSON.stringify(p.pairs || p.sides ? [p.wear, p.pairs, p.sides] : p.wear);

export function validateSides(p, traits) {
  for (const [field, id] of [["headpieceFit", p.headpiece], ["headpiecePairFit", p.pairs?.headpiece]]) {
    const fit = p[field];
    if (fit === undefined) continue;
    if (!canSeparate("headpiece", id) || !fit || typeof fit !== "object" || Array.isArray(fit) ||
        Object.keys(fit).some(k => k !== "scale" && k !== "position") ||
        (fit.position !== undefined && !["low", "standard", "high"].includes(fit.position)) ||
        (fit.scale !== undefined && (!Number.isInteger(fit.scale) || fit.scale < 80 || fit.scale > 120)))
      throw Error("Invalid " + field);
  }
  for (const key of ["sides", "pairs"]) {
    const map = p[key];
    if (map === undefined) continue;
    if (!map || typeof map !== "object" || Array.isArray(map)) throw Error("Invalid " + key);
    for (const [slot, value] of Object.entries(map)) {
      const id = equipped(p, slot);
      if (!canSeparate(slot, id)) throw Error("Cannot choose sides for " + slot);
      if (key === "sides") {
        if (!["left", "right", "both"].includes(value)) throw Error("Invalid side for " + slot);
      } else if (id === value || !canSeparate(slot, value) || p.sides?.[slot] === "both" ||
          (traitSlot(slot) && !Object.hasOwn(traits[slot], value)))
        throw Error("Invalid opposite item for " + slot);
    }
  }
}

export function setSideOption(p, key, slot, value) {
  if (value) (p[key] ??= {})[slot] = value;
  else if (p[key]) {
    delete p[key][slot];
    if (!Object.keys(p[key]).length) delete p[key];
  }
  if (key === "pairs" && traitSlot(slot)) {
    delete p[slot + "PairColors"];
    delete p[slot + "PairFit"];
  }
}

// Used by both the trait picker and the garment rack. Garment callers
// also reconcile material keys when a second item is removed.
export function setWornSide(p, slot, value) {
  if (value === "both") setSideOption(p, "pairs", slot);
  const original = defaultSide(equipped(p, slot));
  setSideOption(p, "sides", slot, value === original && !p.pairs?.[slot] ? null : value);
}
export function clearSides(p, slot) {
  if (traitSlot(slot)) delete p[slot + "Fit"];
  setSideOption(p, "sides", slot);
  setSideOption(p, "pairs", slot);
}
