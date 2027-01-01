export { normalizeOutfit, restoreOutfit, wardrobeCatalog } from "./retired-wardrobe.js";
import names from "./wardrobe.json" with { type: "json" };
import { wearEntries } from "./sides.js";

const cuts = {
  "InnerTop-Rib": "Both",
  "InnerTop-Unitard": "Both",
  "InnerTop-Service": "Both",
  "InnerTop-LinedSoftArmor": "Both",
  "InnerTop-LinedPlateCarrier": "Both",
  "InnerTop-LinedLoadedCarrier": "Both",
};
export function fitFor(row) {
  return cuts[row.id] ?? (row.slot === "InnerTop" ? "Female" : "Both");
}
export function fits(row, body) {
  return !body || fitFor(row) === "Both" || fitFor(row) === body;
}
// Preserve aliases in recipes and MCP results. In a base-layer rack show
// each painted texture once, prioritizing any saved selection.
export function rackEntries(catalog, slot, body, selected) {
  const items = catalog.filter(
    (x) =>
      x.slot === slot && (x.id === selected || (!x.hidden && fits(x, body))),
  );
  if (
    !items.some((x) => x.family) &&
    slot !== "InnerTop" &&
    slot !== "InnerBottom"
  )
    return items;
  const seen = new Map();
  for (const x of items) {
    const key =
      x.family ??
      (slot === "InnerTop" || slot === "InnerBottom"
        ? JSON.stringify([x.layers, x.parts.map((p) => [p.map, p.Astrid.n])])
        : x.id);
    if (!seen.has(key) || x.id === selected) seen.set(key, x);
  }
  const rows = [...seen.values()];
  if (slot === "Tops" || slot === "Bottoms")
    rows.sort((a, b) => rank(a) - rank(b));
  return rows;
}
function rank(row) {
  const name = cutName(row);
  const groups =
    row.slot === "Bottoms"
      ? [
          /jean/i,
          /trouser|pant|slack|chino|capri|breech/i,
          /short|cutoff|bloomer/i,
          /skirt/i,
          /legging/i,
        ]
      : [
          /tee|t-shirt|raglan/i,
          /halter|ribbed tank|crop top|corset|set top/i,
          /blouse/i,
          /jersey/i,
          /shirt/i,
          /sweater|knit|vest|pullover|cardigan|mock neck|thermal/i,
          /hoodie/i,
          /blazer/i,
          /jacket|bomber|bolero|racing/i,
          /coat|mantle/i,
          /tunic/i,
        ];
  const i = groups.findIndex((re) => re.test(name));
  return i < 0 ? groups.length : i;
}
export const channelNames = ["Primary", "Secondary", "Tertiary"];
export function dyeOptions(row) {
  return (row.dyes ?? []).map((d, i) => ({
    ...d,
    label: channelNames[i] ?? surfaces(row).find((m) => m.key === d.key)?.label,
  }));
}
export function cutName(row) {
  return garmentName(row);
}
export function finishes(catalog, row, body) {
  if (!row?.family) return row ? [row] : [];
  const distinct = new Map();
  for (const x of catalog) {
    if (
      x.family !== row.family ||
      !fits(x, body)
    )
      continue;
    const key = JSON.stringify([x.parts.map((p) => p.map), x.layers]);
    if (!distinct.has(key) || row.id === x.id) distinct.set(key, x);
  }
  return [...distinct.values()];
}
export function materialKeys(row) {
  return [
    ...surfaces(row).map((m) => m.key),
    ...(row.dyes ?? []).map((d) => d.key),
  ];
}
export function garmentName(row) {
  return names[row.id]?.[0] ?? row.label;
}
// A custom PNG is painted on a particular UV layout. Existing saves
// predate the layout marker and can also use numeric material indices.
export function usesOriginalCut(p, row, first) {
  return row?.previousLayout && p.textureLayouts?.[row.id] !== 2 &&
    row.parts.some((_, i) => p.textures[row.id + "." + i] ||
      (Number.isInteger(first) && p.textures[first + i]));
}

const originalPanels = {
  "Tops-128": ["Ribbon", "Shirt", "Bow", "Tie"],
  "Tops-135": ["Tie", "Bow", "Bib", "Shirt", "Ribbon"],
};

// Use the same panels and dye palette in the editor and the exported mesh.
export function garmentLayout(p, row, first) {
  return usesOriginalCut(p, row, first)
    ? { ...row, ...row.previousLayout, originalLayout: true }
    : row;
}

export function setFabricTexture(p, key, index, png, catalog) {
  // Continue painting the current cut until all its old artwork is removed.
  const [id, n, region] = String(key).split(".");
  const row = catalog?.find((r) => r.id === id);
  if (!region && row?.previousLayout && /^\d+$/.test(n) && !usesOriginalCut(p, row, index - n))
    (p.textureLayouts ??= {})[id] = 2;
  if (index) {
    delete p.textures[index];
    delete p.tints[index];
  }
  p.textures[key] = png;
  delete p.tints[key];
}

// Piece IDs and keys remain stable when the order of wear changes.
export function surfaces(row) {
  const label = garmentName(row);
  const panels = row.originalLayout ? originalPanels[row.id] : undefined;
  return row.parts
    .map((_, i) => {
      const part =
        panels?.[i] ?? names[row.id]?.[i + 1] ??
        (row.parts.length > 1 ? "Panel " + (i + 1) : "");
      return {
        key: row.id + "." + i,
        label: part ? label + " · " + part : label,
        slot: row.slot,
      };
    })
    .concat(
      row.layers.length
        ? [
            {
              key: row.id + ".layer",
              label: label + (row.parts.length ? " · Base layer" : ""),
              slot: row.slot,
              layer: true,
            },
          ]
        : [],
    );
}
export function activeMaterials(p, catalog) {
  return wearEntries(p).flatMap(([, id]) => {
    const row = catalog.find((r) => r.id === id);
    return row?.parts ? surfaces(row) : [];
  });
}
export function materialTitle(m) {
  if (m.fabric) return m.fabric.label;
  return (
    m.name
      .replace(/^N\d+_(?:\d+_)+/, "")
      .split(" (")[0]
      .replace(/ _CLOTH$/, "")
      .replaceAll("_", " ")
  );
}
export const fabrics = {
  Ink: "#13141b",
  Charcoal: "#262837",
  Graphite: "#444656",
  Slate: "#746c78",
  Stone: "#a49fa8",
  Silver: "#caced6",
  Ivory: "#f5f4ec",
  Espresso: "#38232a",
  Cocoa: "#6f443a",
  Chestnut: "#9f5c40",
  Caramel: "#bd8556",
  Sand: "#e2c196",
  Cream: "#fff1d3",
  White: "#ffffff",
  Wine: "#541935",
  Garnet: "#8f2034",
  Scarlet: "#bd2635",
  Poppy: "#dd515d",
  Coral: "#fa766a",
  Salmon: "#ffa899",
  Blush: "#ffdbd2",
  Aubergine: "#482343",
  Berry: "#9a3662",
  Fuchsia: "#d64491",
  Rose: "#cb80aa",
  Orchid: "#e6a0d1",
  Peony: "#ffc1d9",
  Petal: "#ffe1f0",
  Plum: "#362551",
  Grape: "#613c83",
  Violet: "#7854a9",
  Iris: "#8564df",
  Lilac: "#b69bea",
  Lavender: "#d5c1f3",
  Mist: "#ebe4ff",
  Midnight: "#152641",
  Navy: "#203f74",
  Denim: "#3f6092",
  Cobalt: "#3c6ce2",
  Azure: "#669ff2",
  Sky: "#9fcdfa",
  Ice: "#d5ebff",
  Lagoon: "#103d47",
  Teal: "#17656d",
  Ocean: "#238b9c",
  Lake: "#61a7bc",
  Aqua: "#59d3d6",
  Seafoam: "#a3ebdf",
  Frost: "#dafaf1",
  Pine: "#133c34",
  Forest: "#24593f",
  Jade: "#3a8069",
  Emerald: "#33af7e",
  Sage: "#90b49b",
  Mint: "#a4e8bb",
  Pistachio: "#dcf6bd",
  Olive: "#55632f",
  Moss: "#789049",
  Citron: "#ccdc58",
  Lemon: "#ffe775",
  Honey: "#f1ba45",
  Amber: "#d78443",
  Tangerine: "#f56b29",
};

// Current cuts use the colors baked into their authored materials.
export function defaultTints(row) {
  return { ...row?.defaultTints };
}
export function tintAll(p, row, materials, value) {
  for (const key of materialKeys(row)) delete p.tints[key];
  for (const m of materials) {
    if (m.index) delete p.tints[m.index];
    if (value) p.tints[m.key] = value;
  }
}
