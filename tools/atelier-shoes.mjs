// Original footwear. Run with --stage to write a complete isolated kit
// under exports/atelier-shoes. The default is a read-only check against
// the installed library. The optional SVG baker is in signature-print.
import fs from "node:fs";
import assert from "node:assert/strict";
import { loadRig } from "../src/rig.js";
import { atlas } from "./signature-print.mjs";
import { mesh } from "./atelier-shoe-mesh.mjs";
import { sportArt, trainer } from "./atelier-shoe-sport.mjs";
import { dawn, dawnArt } from "./atelier-shoe-dawn.mjs";
import { relay, relayArt } from "./atelier-shoe-racing.mjs";
import { ridingArt, ridingBoots } from "./atelier-shoe-riding.mjs";
import { torque, torqueArt } from "./atelier-shoe-platform.mjs";
import { coast, coastArt } from "./atelier-shoe-sandals.mjs";
import { camellia, camelliaArt, penny, pennyArt } from "./atelier-shoe-dress.mjs";

const designs = [
  ["Kickflip", "Low court sneakers", ["#eae9e6", "#f1f0ea", "#9da4ae"],
    "Cool Casual Sporty Neutral", tile => sportArt(tile,false), g => trainer(g,false)],
  ["Backbeat", "Canvas high tops", ["#e9d9b9", "#fbf8f0", "#293650"],
    "Cool Streetwear Sporty Neutral", tile => sportArt(tile,true), g => trainer(g,true)],
  ["Penny", "Buckle loafers", ["#4c3139", "#956348", "#e4b562"],
    "Elegant Formal School Neutral", pennyArt, penny],
  ["Camellia", "Bow pumps", ["#7c3044", "#efa69b", "#ebc27d"],
    "Elegant Formal Cute Feminine", camelliaArt, camellia],
  ["Coast", "Cross strap sandals", ["#315f64", "#d6a26c", "#f2ce8c"],
    "Casual Neutral Minimal", coastArt, coast],
  ["Torque", "Platform ankle boots", ["#35303d", "#f2eada", "#bca9f2"],
    "Cool Streetwear Alternative Statement", torqueArt, torque],
  ["Outrider", "Cuffed travel boots", ["#98573e", "#51302c", "#eab266"],
    "Rugged Fantasy Neutral Detailed", tile => ridingArt(tile,false), g => ridingBoots(g,false)],
  ["Cavalier", "Lace-up riding boots", ["#302c38", "#972f45", "#f2c77c"],
    "Elegant Fantasy Neutral Detailed", tile => ridingArt(tile,true), g => ridingBoots(g,true)],
  ["Relay", "Solar race boots", ["#f28d15", "#1b1b1c", "#f2f2f3"],
    "Cool Sporty Neutral Detailed", relayArt, relay],
  ["Dawn", "Winged greaves", ["#392e47", "#e1ac55", "#42b8a6"],
    "Elegant Fantasy Neutral Statement", dawnArt, dawn],
];

const read = path => JSON.parse(fs.readFileSync(path));
const load = async path => new Uint8Array(fs.readFileSync("public/library/" + path));
const library = read("public/library/index.json");
const stage = process.argv.includes("--stage");
const dir = stage ? "exports/atelier-shoes/" : "public/library/";
if (stage) fs.mkdirSync(dir + "pieces/zones", { recursive:true });
const rigs = {};
for (const rig of ["Astrid","Rimor"]) rigs[rig] = (await loadRig(library,load,rig)).doc;
function emit(file, bytes) {
  const target = dir + "pieces/" + file;
  if (stage) fs.writeFileSync(target,bytes);
  else if (!fs.readFileSync(target).equals(Buffer.from(bytes))) throw Error("Changed " + file);
}
const rows = [], tags = {}, wardrobe = {}, solar = {};
for (const [name,label,palette,words,print,cut] of designs) {
  const id = "Shoes-" + name;
  const part = { map: id + ".png" }, zone = { key: id + ".0", file: "zones/" + part.map };
  const art = atlas(print,palette);
  emit(part.map,art.rgb);
  emit(zone.file,art.mask);
  for (const [rig,doc] of Object.entries(rigs)) {
    const g = mesh(rig,doc,art);
    cut(g);
    const { bytes, ...info } = g.pack();
    const file = id + "-0" + rig + ".bin";
    emit(file,bytes);
    part[rig] = { file, ...info };
  }
  const dyes = ["primary","secondary","tertiary"].map((channel,i) =>
    ({ key: zone.key + "." + channel, color: palette[i] }));
  rows.push({id,slot:"Shoes",label,last:"neutral",layers:[],mask:[],parts:[part],dyes,zone});
  tags[id] = words.split(" ");
  wardrobe[id] = [label];
  solar[part.map] = "pieces/" + part.map;
  console.log(id, part.Astrid.n, "vertices and", part.Astrid.count / 3, "triangles per pair");
}
if (stage) {
  for (const [name,data] of Object.entries({rows,tags,wardrobe,solar}))
    fs.writeFileSync(dir + name + ".json", JSON.stringify(data,null,2) + "\n");
} else {
  const installed = read(dir + "pieces/index.json");
  for (const row of rows) {
    assert.deepEqual(installed.find(r => r.id === row.id), row);
    for (const {map} of row.parts) assert.equal(library.solar[map],solar[map]);
  }
}
