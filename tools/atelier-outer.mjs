// Run this from a clean checkout. --stage builds private previews, --write
// publishes the pieces locally, no flag verifies output against the library.
import fs from "node:fs";

import { loadRig } from "../src/rig.js";
import { launch } from "./shirt-review/batch.mjs";
import { rasterize } from "./atelier-print.mjs";
import { outerCut } from "./atelier-outer-cut.mjs";
import { styles, outerArt } from "./atelier-outer-art.mjs";

const stage = process.argv.includes("--stage"), write = stage || process.argv.includes("--write");
const filters = process.argv.slice(2).filter(k => !k.startsWith("--"));
const root = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-outer/", import.meta.url);
const target = stage ? work : root;
const load = path => fs.readFileSync(new URL(path, root));
const lib = JSON.parse(load("index.json")), rigs = {};
for (const model of ["Astrid","Rimor"]) rigs[model] = await loadRig(lib,load,model);
if (write) {
  fs.mkdirSync(new URL("pieces/zones/",target),{ recursive:true });
  fs.mkdirSync(work,{recursive:true});
}
function save(file, bytes) {
  const p = new URL("pieces/"+file,target);
  if (write) fs.writeFileSync(p,bytes);
  else if (!Buffer.from(bytes).equals(fs.readFileSync(p))) throw Error("Outdated "+file);
}
const catalog = {rows:[], wardrobe:{}, tags:{}, solar:{}};
const browser = await launch();
try {
  const page = await browser.newPage();
  for (const [key, [label,colors,tags]] of Object.entries(styles)) {
    if (filters.length && !filters.includes(key)) continue;
    const id = "Outerwear-" + key, fabric = id + ".0";
    // Reuse the studio's woven border print with the new continuous drape.
    const woven = key === "Harbor";
    const map = id + ".png";
    const file = "zones/" + map;
    const part = { map };
    for (const [model, rig] of Object.entries(rigs)) {
      const {bytes, ...info} = outerCut(rig, model === "Rimor", key);
      const file = id + "-0" + model + ".bin";
      save(file, bytes);
      part[model] = {file, ...info};
    }
    if (woven) {
      load("pieces/" + map);
      load("pieces/" + file);
    } else {
      const {color,zone} = await rasterize(page, ink => outerArt(key, ink));
      save(map, color);
      save(file, zone);
    }
    const dyes = ["primary","secondary","tertiary"].map((name, i) => ({key:fabric + "." + name, color:colors[i]}));
    const hood = key === "Dusk" || key === "Neko";
    catalog.rows.push({id, slot:"Outerwear", label, ...(hood && {family:"Outerwear-Dusk"}),
      parts:[part], layers:[], mask:[], dyes, zone:{key:fabric,file}});
    catalog.wardrobe[id] = [label];
    catalog.tags[id] = tags;
    catalog.solar[map] = "pieces/" + map;
    console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "faces");
  }
} finally { await browser.close(); }
if (write) for (const [k,rows] of Object.entries(catalog)) {
  fs.writeFileSync(new URL(k + ".json",work), JSON.stringify(rows,null,2)+"\n");
}
