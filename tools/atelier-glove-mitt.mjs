// --stage produces the review copy only. --write installs Mochi's five
// files in the library. With no flags compare them byte for byte.
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { handGuide, handMask } from "./atelier-glove-pattern.mjs";
import { pairedMesh } from "./atelier-glove-geometry.mjs";
import { sewMitt } from "./atelier-glove-mitt-shape.mjs";
import { mittArt } from "./atelier-glove-mitt-art.mjs";

const stage = process.argv.includes("--stage");
const write = stage || process.argv.includes("--write");
const base = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-mitt/", import.meta.url);
const target = stage ? work : base;
const load = name => fs.readFileSync(new URL(name, base));
const library = JSON.parse(load("index.json"));
if (write) fs.mkdirSync(new URL("pieces/zones/", target), { recursive: true });
function emit(file, bytes) {
  const path = new URL("pieces/" + file, target);
  if (write) fs.writeFileSync(path, bytes);
  else if (!fs.readFileSync(path).equals(bytes)) throw Error("Changed " + file);
}

const id = "AccessoryArm-Mochi";
const label = "Cat paw mittens";
const colors = ["#f4e5d6", "#f08c9d", "#91604d"];
const map = id + ".png", zone = "zones/" + map, mask = id + "-coverage.png";
const part = { map }, forms = [];
for (const name of ["Astrid", "Rimor"]) {
  const model = await loadRig(library, load, name);
  const pair = [1, -1].map(sign => handGuide(model, name === "Rimor", sign));
  const { bytes, n, count } = pairedMesh(pair, sewMitt);
  const file = id + "-0" + name + ".bin";
  emit(file, bytes);
  part[name] = { file, n, count };
  forms.push(pair);
  console.log(id, name, n, "vertices", count / 3, "triangles");
}
const art = mittArt(colors);
emit(map, art.map);
emit(zone, art.zone);
emit(mask, handMask(forms, x => x > -43, 1));
if (write) {
  const rows = [{
    id, slot: "AccessoryArm", label, skipOutline: true,
    parts: [part], mask: [mask], layers: [],
    zone: { key: id + ".0", file: zone },
    dyes: colors.map((color, i) => ({
      key: id + ".0." + ["primary", "secondary", "tertiary"][i], color,
    })),
  }];
  const solar = { [map]: "pieces/" + map };
  const wardrobe = { [id]: [label] };
  const tags = { [id]: ["Cute", "Cozy", "Casual", "Neutral"] };
  for (const [name, obj] of Object.entries({ rows, solar, wardrobe, tags }))
    fs.writeFileSync(new URL(name + ".json", work), JSON.stringify(obj, null, 2) + "\n");
}
