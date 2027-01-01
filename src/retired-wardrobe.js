import archive from "./wardrobe-archive.json" with { type: "json" };
import { canSeparate, traitSlot, wearEntries } from "./sides.js";
import { printCuts } from "./patterns.js";

// The only information retained for a retired cut is [replacement, old
// panel count]. Some project files address materials by absolute number.
const retired = new Map(Object.entries(archive));
const bundles = {
  Ella: ["Tops-Rally", "Bottoms-Turnup", "Shoes-Outrider"],
  Rimor: ["Onepiece-Pathfinder", "Shoes-Cavalier"],
  Astrid: ["Tops-Prefect", "Bottoms-BoxPleat", "Socks-High", "Shoes-Penny"],
  "Yvette-Proto": ["Tops-Apex", "Bottoms-Circuit", "Shoes-Torque"],
  Raya: ["Tops-Cloud", "Bottoms-Turnup", "Shoes-Outrider"],
  Samira: ["Onepiece-Pathfinder", "Shoes-Cavalier"],
  Tio: ["Tops-Lagoon", "Bottoms-Tailored", "Shoes-Kickflip"],
};
const setIds = new Set(["InnerTop-580d85ee055628fe", "InnerTop-a5b8f6b24880d410", "InnerTop-597cc342a0097c15"]);
const slotOf = id => id.split("-")[0];

export function wardrobeCatalog(raw) {
  // Also exclude stale entries if a browser still has an old index cached.
  return raw.filter(row => !retired.has(row.id));
}

function bundle(p) {
  return Object.hasOwn(bundles, p.outfit) && !Object.keys(p.wear ?? {}).length && bundles[p.outfit];
}

const materialFields = ["tints", "textures", "patterns", "textureLayouts"];
const retiredPaint = p => materialFields.some(field =>
  Object.keys(p[field] ?? {}).some(key => retired.has(key.split(".", 1)[0])),
);

export async function restoreOutfit(p, load, changes) {
  if (p.base === "import") return p;
  const needed = wearEntries(p).some(([, id]) => retired.has(id));
  if (!needed && !bundle(p) && !retiredPaint(p)) return p;
  const rows = needed && wardrobeCatalog(
    JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))),
  );
  return normalizeOutfit(p, rows, changes);
}

// Resolve after decoding saved asset IDs, before validating or fitting clothes.
// The input can be an autosave. Never change it in place.
export function normalizeOutfit(p, catalog, changes) {
  if (p.base === "import") return p;
  const bundled = bundle(p);
  const previous = wearEntries(p);
  const changing = previous.some(([, id]) => retired.has(id));
  if (!bundled && !changing && !retiredPaint(p)) return p;
  const wear = {}, pairs = { ...p.pairs }, sides = { ...p.sides };
  const rows = new Map((catalog || []).map(row => [row.id, row]));
  const chosen = new Map();
  if (bundled) {
    // Old starter outfits used a different rig and material numbering.
    for (const id of bundled) wear[slotOf(id)] = id;
    changes?.push({ from: p.outfit, to: bundled });
  } else {
    for (const [slot, id] of Object.entries(p.wear ?? {})) {
      const rule = retired.get(id);
      if (!rule) { wear[slot] = id; continue; }
      let next = rule[0];
      if (setIds.has(id) && !p.wear.Tops && !p.wear.Bottoms && !p.wear.Onepiece) next = "Onepiece-School";
      if (next) {
        const target = slotOf(next);
        if (slot === target || !p.wear[target]) wear[target] = next;
      }
      chosen.set(id, next);
    }
    // Older dress selectors sometimes occupied just the top or bottom
    // slot. Removing the dress in favour of a lone separate leaves a gap.
    if (wear.Onepiece && (wear.Tops || wear.Bottoms)) {
      if (wear.Tops && wear.Bottoms && !retired.has(p.wear.Tops) && !retired.has(p.wear.Bottoms)) {
        delete wear.Onepiece;
      } else {
        delete wear.Tops;
        delete wear.Bottoms;
        delete wear.AccessoryWaist;
      }
    }
    // A one-sided stocking can now be a joined garment. Two different
    // originals can also resolve to the same matching pair.
    for (const [slot, id] of Object.entries(pairs)) {
      if (traitSlot(slot)) continue;
      if (retired.has(id)) {
        pairs[slot] = retired.get(id)[0];
        chosen.set(id, pairs[slot]);
      }
      if (!canSeparate(slot, wear[slot]) || !canSeparate(slot, pairs[slot]) || pairs[slot] === wear[slot]) {
        if (pairs[slot] === wear[slot]) sides[slot] = "both";
        delete pairs[slot];
      }
    }
    for (const slot of Object.keys(sides))
      if (!traitSlot(slot) && !canSeparate(slot, wear[slot])) delete sides[slot];
  }
  const next = { ...p };
  if (changing || bundled) {
    next.wear = wear;
    if (!Object.keys(wear).length) next.outfit = "none";
    if (p.pairs) next.pairs = pairs;
    if (p.sides) next.sides = sides;
  }
  const current = wearEntries(next).map(([,id]) => id);
  for (const [id, to] of chosen) {
    if (!current.includes(to)) chosen.set(id, null);
    changes?.push({ from: id, to: chosen.get(id) });
  }

  const start = ["Rimor", "Tio"].includes(p.base) ? 16 : 23;
  const count = id => rows.get(id)?.parts?.length ?? 0;
  function material(index) {
    if (bundled) return index < 8 ? index : null;
    if (!changing || index < start) return index;
    let offset = start;
    for (const [, id] of previous) {
      const length = retired.get(id)?.[1] ?? count(id);
      if (index < offset + length) {
        const newOrder = current.indexOf(id);
        if (newOrder < 0) return null;
        return current.slice(0, newOrder).reduce((n, key) => n + count(key), start) + index - offset;
      }
      offset += length;
    }
    return null;
  }
  for (const field of materialFields) {
    if (!p[field]) continue;
    next[field] = Object.fromEntries(Object.entries(p[field]).flatMap(([key, value]) => {
      if (/^\d+$/.test(key)) {
        const i = material(Number(key));
        return i == null ? [] : [[i, value]];
      }
      const [id, part, channel] = key.split(".");
      if (current.includes(id) || (!retired.has(id) && !previous.some(([,old]) => id === old)))
        return [[key, value]];
      const target = chosen.get(id);
      if (!target) return [];
      if (field === "patterns" && printCuts.includes(target)) return [[target, value]];
      // Carry compatible dyes. Pigment painted onto an old UV layout cannot
      // be transferred safely to a replacement mesh.
      if (field === "tints" && (part === "0" || part === "layer")) {
        const dyes = rows.get(target)?.dyes ?? [];
        const dye = channel ? dyes.find(d => d.key.endsWith("." + channel)) : dyes[0];
        if (dye) return [[dye.key, value]];
      }
      return [];
    }));
  }
  return next;
}
