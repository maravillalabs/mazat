import { detailedStarter } from "../../src/catalog.js";
import { selectPiece } from "../../src/pieces.js";
import { cutName, finishes, rackEntries, wardrobeCatalog } from "../../src/wardrobe.js";
import { load } from "../shirt-model.mjs";

const json = async file => JSON.parse(new TextDecoder().decode(await load(file)));
const catalog = wardrobeCatalog(await json("pieces/index.json"));
export const library = await json("index.json");
const groups = { InnerTop: "Undershirts", Tops: "Tops", Outerwear: "Outerwear", AccessorySide: "Outerwear" };

export function lineup() {
  const items = [];
  for (const [slot, category] of Object.entries(groups)) {
    const cuts = new Map();
    for (const body of ["Female", "Male"]) {
      for (const tile of rackEntries(catalog, slot, body)) {
        for (const row of finishes(catalog, tile, body)) {
          const { id } = row;
          if (!cuts.has(id)) cuts.set(id, []);
          cuts.get(id).push({ body, category, slot, label: cutName(row), id, key: body + "/" + id });
        }
      }
    }
    for (const group of cuts.values()) items.push(...group);
  }
  return items;
}

export function outfit({ body, slot, id }) {
  const p = detailedStarter(body === "Male" ? "Rimor" : "Yvette-Proto");
  // Use the actual picker so switches also remove obsolete dyes. Outerwear
  // gets the same plain T-shirt on both rigs to expose layering problems.
  selectPiece(p, "Tops", groups[slot] === "Outerwear" ? "Tops-Crew" : "", catalog);
  selectPiece(p, slot, id, catalog);
  return p;
}
