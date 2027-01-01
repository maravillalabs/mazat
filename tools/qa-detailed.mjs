// Run from the repository root. Reuse each fitted outfit across every cut,
// without writing any models, screenshots or caches to the asset library.
import { readFileSync } from "node:fs";
import { compose } from "../src/compose.js";
import { detailedStarter } from "../src/catalog.js";
import { readAvatar } from "../src/avatar.js";
import { selectPiece } from "../src/pieces.js";
import { fits, wardrobeCatalog } from "../src/wardrobe.js";
import { fullCuts } from "../src/detailed/settings.js";
import { instance, fit, scalpFrame } from "../src/detailed/hair/wear.js";
import { loadGuide } from "../src/detailed/hair/guide.js";
import { refine } from "../src/detailed/hair/contact.js";
import { dressMode } from "../src/detailed/hair/base/drape.js";
import { shell, sampleSuit } from "../src/detailed/hair/base/shell.js";

const flags = new Set(process.argv.slice(2));
const full = flags.delete("--full");
const extremes = flags.delete("--extremes");
if (flags.size) throw Error("Usage: npm run qa:detailed -- [--full] [--extremes]");
const load = async (path) => new Uint8Array(readFileSync("public/library/" + path));
const read = async (name) => JSON.parse(new TextDecoder().decode(await load(name)));
const library = await read("index.json");
const catalog = wardrobeCatalog(await read("pieces/index.json"));
const cuts = [...fullCuts.values()].filter((c) => !c.alt);
const cases = [[0, 0]];
if (extremes) cases.push([100, 100], [-100, -100], [100, -100], [-100, 100]);
// Keep only geometry here. The dye and outline atlases would otherwise
// pin more than a gigabyte while checking the entire wardrobe.
const guides = [];
for (const cut of cuts) {
  const { pos, normal, key, parts, recipe, meta, flow } = await loadGuide(cut.id, load);
  const source = { pos, normal, key, parts, recipe, meta, flow };
  for (const [hairLength, hairVolume] of cases)
    guides.push({
      name: cut.label + " (" + hairLength + ", " + hairVolume + ")",
      geometry: instance(source, { hairLength, hairVolume }),
    });
}

function wardrobe(body) {
  const slots = [
    "Tops",
    "InnerTop",
    "Outerwear",
    "Onepiece",
    "AccessoryNeck",
    "AccessoryShoulder",
    "AccessoryBack",
    "AccessorySide",
  ];
  const smoke = new Set([
    "Tops-Cloud",
    "Outerwear-LoadedCarrier",
    "AccessoryBack-Rucksack",
    "Outerwear-Dusk",
    "Outerwear-Ghillie",
    "Outerwear-Rain",
    "Onepiece-Cafe",
    "Onepiece-Riviera",
    "Onepiece-Court",
    "Outerwear-Loop",
  ]);
  const rows = slots.flatMap((slot) =>
    catalog.filter((row) => row.slot === slot && !row.hidden && fits(row, body) && (full || smoke.has(row.id)))
      .map((row) => ({ slot, id: row.id })),
  );
  if (!full) for (const id of smoke)
    if (!rows.some(row => row.id === id)) throw Error("Missing " + body + " QA garment " + id);
  return rows;
}

// Compare the free ends to an independent, finer depth map in canonical
// millimetres. A hood or pack intentionally encloses hair. For those layers
// check the skin attributes here and review the opening in motion separately.
function measure(frame, target, source) {
  const { position, normal, skinWeight, skinIndex } = fit(source, frame);
  refine(source.key, frame, source, source.meta, position, normal);
  const scale = 1000 / frame.scale;
  let hits = 0,
    depth = 0;
  for (let i = 0, j = 0; i < position.length; i += 3, j += 4) {
    const x = position[i] * scale;
    const y = (position[i + 1] - frame.delta[1]) * scale;
    const z = (position[i + 2] - frame.delta[2]) * scale;
    if (!Number.isFinite(x + y + z + normal[i] + normal[i + 1] + normal[i + 2]))
      throw Error("Non-finite hair vertex");
    let total = 0;
    for (let k = j; k < j + 4; k++) {
      if (skinIndex[k] >= frame.bones || skinWeight[k] < 0) throw Error("Invalid hair skin");
      total += skinWeight[k];
    }
    if (!(Math.abs(total - 1) < 0.0001)) throw Error("Unnormalized hair weights");
    if (frame.layer || y > 1390) continue;
    const cell = target.index(x, y);
    if (cell < 0) continue;
    const inside = Math.min(z - target.aft[cell], target.fore[cell] - z);
    if (inside > 3) {
      hits++;
      depth = Math.max(depth, inside);
    }
  }
  return { hits, depth };
}

let tested = 0,
  tucked = 0,
  flagged = 0,
  garments = 0;
for (const body of ["Female", "Male"]) {
  const rows = wardrobe(body);
  if (!rows.length) throw Error("No test garments");
  for (const [i, { id, slot }] of rows.entries()) {
    const female = body === "Female";
    const p = detailedStarter(female ? "Yvette-Proto" : "Rimor");
    p.detailed.preset = female ? "Hourglass" : "Muscular";
    if (female) p.detailed.values.bust = 650;
    if (slot === "InnerTop") selectPiece(p, "Tops", "", catalog);
    selectPiece(p, slot, id, catalog);
    const model = readAvatar(await compose(p, library, load));
    const frame = scalpFrame(model);
    frame.bones = model.doc.skins[frame.node.skin].joints.length;
    frame.layer = dressMode(p.wear) || frame.layer;
    const target = shell(2);
    if (!frame.layer) sampleSuit(model, frame, target.add);
    for (const { name, geometry } of guides) {
      const { hits, depth } = measure(frame, target, geometry);
      tested++;
      if (frame.layer) tucked++;
      // A lone vertex on a hard seam can straddle adjacent map samples.
      if (hits > 1) {
        console.warn(body, id, name, hits + " samples", depth.toFixed(1) + " mm");
        flagged++;
      }
    }
    if (++garments % 20 === 0) console.log(body, i + 1, "/", rows.length);
  }
}
console.log(garments, "outfits,", tested, "fits,", tucked, "enclosed,", flagged, "to review");
if (flagged) process.exitCode = 1;
