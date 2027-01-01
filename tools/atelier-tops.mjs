// Regenerate the atelier top blocks from their measurements.
// --stage writes review data under exports. --write installs binary assets.
// Without flags compare each generated asset byte-for-byte with the library.
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { garment } from "./atelier-tops-mesh.mjs";
import { reconStyle } from "./atelier-tops-duty.mjs";
import { textile } from "./atelier-tops-art.mjs";

const stage = process.argv.includes("--stage");
const write = stage || process.argv.includes("--write");
const base = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-tops/", import.meta.url);
const target = stage ? work : base;
const load = file => fs.readFileSync(new URL(file, base));
const library = JSON.parse(load("index.json"));
const rigs = {};
for (const name of ["Astrid", "Rimor"]) rigs[name] = await loadRig(library, load, name);
if (write) fs.mkdirSync(new URL("pieces/zones/", target), { recursive: true });
function emit(file, bytes) {
  const path = new URL("pieces/" + file, target);
  if (write) fs.writeFileSync(path, bytes);
  else if (!fs.readFileSync(path).equals(bytes)) throw Error("Changed " + file);
}

const rows = [], solar = {}, wardrobe = {}, tags = {};
const shared = { Recon: "Scout", Pine: "Point" };
const cuts = {
  Lilac: ["Off-shoulder sweater", ["#b4a0d4", "#7f6b98", "#f5e7e4"], 0.55, ["Cozy", "Feminine", "Elegant", "Casual"]],
  Hoops: ["Basketball jersey", ["#763150", "#eeb352", "#f4e6d3"], 0, ["Sporty", "Cool", "Neutral", "Streetwear"]],
  Slugger: ["Baseball jersey", ["#eee7d5", "#283954", "#c54344"], 0.38, ["Sporty", "Cool", "Neutral", "Casual"]],
  Lagoon: ["Hawaiian shirt", ["#144d58", "#fa946e", "#80bb8c"], 0.55, ["Casual", "Playful", "Neutral", "Detailed"]],
  Badge: ["Service shirt", ["#40516d", "#233149", "#d9b374"], 0.34, ["Tactical", "Workwear", "Neutral", "Serious"]],
  Court: ["Polo shirt", ["#354a75", "#f0e6d3", "#d6994d"], 0.26, ["Sporty", "Casual", "Neutral"]],
  Scout: ["Combat shirt", reconStyle.swatches, 0.43, ["Tactical", "Rugged", "Neutral", "Detailed"]],
  Recon: ["Camouflage shirt", ["#bba875", "#72774d", "#694c35"], 0.43, ["Tactical", "Rugged", "Serious", "Detailed"]],
  Striker: ["Soccer jersey", ["#196e65", "#16394a", "#f8d994"], 0.33, ["Sporty", "Cool", "Neutral", "Casual"]],
  Apex: ["Racing jersey", ["#f7a320", "#282530", "#c4bed0"], 0.7, ["Sporty", "Cool", "Futuristic", "Neutral"]],
  Trench: ["Trench coat", ["#caab83", "#373342", "#bc9149"], 0.71, ["Elegant", "Formal", "Neutral", "Statement"]],
  Jade: ["Mandarin wrap tunic", ["#245356", "#192a36", "#e1ba77"], 0.65, ["Elegant", "Traditional", "Neutral", "Detailed"]],
  Gala: ["Tailored waistcoat", ["#3e394a", "#eae7e0", "#d9ab69"], 0.29, ["Elegant", "Formal", "Neutral", "Detailed"]],
  Rose: ["Puff sleeve blouse", ["#f3e8d9", "#cc918e", "#834154"], 0.49, ["Cute", "Feminine", "Fantasy", "Detailed"]],
  Tide: ["Sailor blouse", ["#eff0ee", "#293e62", "#b44554"], 0.45, ["School", "Cute", "Neutral", "Playful"]],
  Cloud: ["Pullover hoodie", ["#e8e2d7", "#2f4765", "#cc703e"], 0.75, ["Casual", "Streetwear", "Cozy", "Neutral"]],
  Rally: ["Zip jacket", ["#294451", "#d9e8e4", "#eab43d"], 0.51, ["Sporty", "Streetwear", "Cool", "Neutral"]],
  Scholar: ["Knit vest", ["#cbb094", "#e9edf1", "#534764"], 0.37, ["School", "Nerdy", "Cozy", "Neutral"]],
  Loom: ["V-neck sweater", ["#496e64", "#3b5c56", "#d5c49f"], 0.53, ["Casual", "School", "Cozy", "Neutral"]],
  Prefect: ["School blazer", ["#253959", "#e9eef3", "#dfb878"], 0.58, ["School", "Elegant", "Formal", "Neutral"]],
  Point: ["Button-up shirt", ["#e7ebef", "#d9e0e7", "#465773"], 0.32, ["School", "Elegant", "Neutral", "Formal"]],
  Pine: ["Flannel shirt", ["#a73d38", "#302537", "#e2bd83"], 0.32, ["Casual", "Rugged", "Cozy", "Neutral"]],
  Iris: ["Halter top", ["#914659", "#753547", "#cb8694"], 0, ["Elegant", "Casual", "Feminine", "Minimal"]],
};
const selected = process.argv.slice(2).filter(k => !k.startsWith("--"));
for (const key of selected) if (!Object.hasOwn(cuts, key)) throw Error("Unknown pattern " + key);
for (const [key, [label, colors, sleeveEase, styles]] of Object.entries(cuts)) {
  const id = "Tops-" + key;
  if (selected.length && !selected.includes(key)) {
    if (write && fs.existsSync(new URL("rows.json", work))) {
      const prev = JSON.parse(fs.readFileSync(new URL("rows.json", work))).find(row => row.id === id);
      if (prev) {
        rows.push(prev);
        const map = prev.parts[0].map;
        solar[map] = "pieces/" + map;
        wardrobe[id] = [prev.label];
        tags[id] = styles;
      }
    }
    continue;
  }
  const shape = shared[key] || key;
  const shell = "Tops-" + shape;
  const family = Object.values(shared).includes(shape) ? shell : undefined;
  const map = id + ".png", zone = "zones/" + map, mask = shell + "-coverage.png";
  const part = { map };
  for (const [name, { doc }] of Object.entries(rigs)) {
    const { bytes, n, count } = garment(doc, name === "Rimor", shape);
    const file = shell + "-0" + name + ".bin";
    if (!shared[key] || !write) emit(file, bytes);
    part[name] = { file, n, count };
  }
  const art = textile(key, colors);
  emit(map, art.map);
  emit(zone, art.zone);
  if (!shared[key] || !write) emit(mask, art.mask);
  solar[map] = "pieces/" + map;
  const row = {
    id, slot: "Tops", label, family,
    sleeveEase,
    skipOutline: true,
    parts: [part], mask: [mask], layers: [],
    zone: { key: id + ".0", file: zone },
    dyes: colors.map((color, i) => ({
      key: id + ".0." + ["primary", "secondary", "tertiary"][i], color,
    })),
  };
  rows.push(row);
  wardrobe[id] = [label];
  tags[id] = styles;
  console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "triangles");
}
if (write) {
  fs.mkdirSync(work, { recursive: true });
  for (const [name, obj] of Object.entries({ rows, solar, wardrobe, tags }))
    fs.writeFileSync(new URL(name + ".json", work), JSON.stringify(obj, null, 2) + "\n");
}
