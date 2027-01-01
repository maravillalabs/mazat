// Regenerate just these two fits, swatches and panels. With --stage write
// review files beneath exports only. --write installs the named mesh and
// texture files. Without flags compare them byte-for-byte with the library.
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { teeMesh } from "./atelier-tee-mesh.mjs";
import { teeArt } from "./atelier-tee-art.mjs";

const stage = process.argv.includes("--stage");
const write = stage || process.argv.includes("--write");
const base = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-tee/", import.meta.url);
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
for (const scoop of [false, true]) {
  const id = scoop ? "Tops-Scoop" : "Tops-Crew";
  const label = scoop ? "Scoop neck tee" : "Crew neck tee";
  const colors = scoop
    ? ["#7b95bb", "#7891b7", "#667fa4"]
    : ["#ebe9e3", "#e8e6e0", "#d3d2ce"];
  const map = id + ".png", zone = "zones/" + map, mask = id + "-coverage.png";
  const part = { map };
  for (const [name, { doc }] of Object.entries(rigs)) {
    const { bytes, n, count } = teeMesh(doc, name === "Rimor", scoop);
    const file = id + "-0" + name + ".bin";
    emit(file, bytes);
    part[name] = { file, n, count };
  }
  const art = teeArt(colors, scoop);
  emit(map, art.map);
  emit(zone, art.zone);
  emit(mask, art.mask);
  solar[map] = "pieces/" + map;
  const row = {
    id, slot: "Tops", label,
    sleeveEase: scoop ? 0.22 : 0.48,
    skipOutline: true,
    parts: [part], mask: [mask], layers: [],
    zone: { key: id + ".0", file: zone },
    dyes: colors.map((color, i) => ({
      key: id + ".0." + ["primary", "secondary", "tertiary"][i], color,
    })),
  };
  rows.push(row);
  wardrobe[id] = [label];
  tags[id] = scoop
    ? ["Elegant", "Casual", "Neutral", "Minimal"]
    : ["Casual", "Neutral", "Minimal"];
  console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "triangles");
}
if (write) {
  fs.mkdirSync(work, { recursive: true });
  for (const [name, obj] of Object.entries({ rows, solar, wardrobe, tags }))
    fs.writeFileSync(new URL(name + ".json", work), JSON.stringify(obj, null, 2) + "\n");
}
