// --stage writes review assets under exports/atelier-glove. --write writes
// only these pieces to the library. Verify existing files with no flags.
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { handGuide, gloveMask } from "./atelier-glove-pattern.mjs";
import { gloveMesh } from "./atelier-glove-geometry.mjs";
import { gloveArt } from "./atelier-glove-art.mjs";

const stage = process.argv.includes("--stage");
const write = stage || process.argv.includes("--write");
const base = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-glove/", import.meta.url);
const target = stage ? work : base;
const load = name => fs.readFileSync(new URL(name, base));
const library = JSON.parse(load("index.json"));
const forms = {};
for (const name of ["Astrid", "Rimor"]) {
  const model = await loadRig(library, load, name);
  forms[name] = [1, -1].map(sign => handGuide(model, name === "Rimor", sign));
}
if (write) fs.mkdirSync(new URL("pieces/zones/", target), { recursive: true });
function emit(file, bytes) {
  const path = new URL("pieces/" + file, target);
  if (write) fs.writeFileSync(path, bytes);
  else if (!fs.readFileSync(path).equals(bytes)) throw Error("Changed " + file);
}

const rows = [], solar = {}, wardrobe = {}, tags = {};
for (const opera of [false, true]) {
  const id = opera ? "AccessoryArm-Opera" : "AccessoryArm-Sprint";
  const label = opera ? "Opera gloves" : "Fingerless sport gloves";
  const colors = opera
    ? ["#493752", "#8e5779", "#edc68c"]
    : ["#363a4a", "#ee513b", "#f5eadb"];
  const map = id + ".png", zone = "zones/" + map, mask = id + "-coverage.png";
  const part = { map };
  for (const [name, pair] of Object.entries(forms)) {
    const { bytes, n, count } = gloveMesh(pair, opera);
    const file = id + "-0" + name + ".bin";
    emit(file, bytes);
    part[name] = { file, n, count };
  }
  const art = gloveArt(colors, opera);
  emit(map, art.map);
  emit(zone, art.zone);
  emit(mask, gloveMask(Object.values(forms), opera));
  solar[map] = "pieces/" + map;
  rows.push({
    id, slot: "AccessoryArm", label, skipOutline: true,
    parts: [part], mask: [mask], layers: [],
    zone: { key: id + ".0", file: zone },
    dyes: colors.map((color, i) => ({
      key: id + ".0." + ["primary", "secondary", "tertiary"][i], color,
    })),
  });
  wardrobe[id] = [label];
  tags[id] = opera
    ? ["Elegant", "Formal", "Feminine", "Detailed"]
    : ["Cool", "Sporty", "Streetwear", "Neutral", "Detailed"];
  console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "triangles");
}
if (write) {
  fs.mkdirSync(work, { recursive: true });
  for (const [name, obj] of Object.entries({ rows, solar, wardrobe, tags }))
    fs.writeFileSync(new URL(name + ".json", work), JSON.stringify(obj, null, 2) + "\n");
}
