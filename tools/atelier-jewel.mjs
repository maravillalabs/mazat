// Generate the original nine with --stage, or Asteria alone with --choker
// --stage. Add --write to the latter to install only its four asset files.
// With no flags check all installed designs. See signature-print.mjs for
// the optional SVG rasterizer. Only the two body rigs are sampled.
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { accessoryBake } from "./accessory-bake.mjs";
import { limbRig } from "./limb-mesh.mjs";
import { atlas } from "./signature-print.mjs";
import { mesh } from "./atelier-jewel-mesh.mjs";
import { print } from "./atelier-jewel-print.mjs";
import { pennant, accord, signet, vesper, nocturne, asteria } from "./atelier-jewel-neck.mjs";
import { corolla, marquise, rivet, taffeta } from "./atelier-jewel-wrist.mjs";

const designs = [
  ["AccessoryNeck-Pennant", "School ribbon bow", pennant, ["#b72d4a", "#f7dfc2", "#e8ac55"],
    "Cute Elegant School Feminine Detailed"],
  ["AccessoryNeck-Accord", "String bow tie", accord, ["#394163", "#53d8cc", "#f5c978"],
    "Cute Elegant School Formal Neutral"],
  ["AccessoryNeck-Signet", "Striped necktie", signet, ["#293453", "#50c3c5", "#edbe71"],
    "Handsome Serious School Formal Neutral"],
  ["AccessoryNeck-Vesper", "Brooch cravat", vesper, ["#eee6d9", "#1d978f", "#e8b258"],
    "Elegant Formal Fantasy Neutral Detailed"],
  ["AccessoryNeck-Nocturne", "Crystal drop necklace", nocturne, ["#fae5dc", "#6588e9", "#efb974"],
    "Elegant Formal Fantasy Feminine Detailed"],
  ["AccessoryArm-Corolla", "Pearl chain bracelet", corolla, ["#f6e2db", "#ef6284", "#dfa563"],
    "Cute Elegant Casual Formal Feminine"],
  ["AccessoryArm-Marquise", "Marquise ring", marquise, ["#b7c8e3", "#32b8cd", "#f1bf73"],
    "Elegant Formal Neutral Detailed"],
  ["AccessoryArm-Rivet", "Studded wrist cuff", rivet, ["#403446", "#e05d41", "#bdcad9"],
    "Edgy Rugged Streetwear Alternative Neutral"],
  ["AccessoryArm-Taffeta", "Ruffled wrist bows", taffeta, ["#f1e2d9", "#ab3a54", "#eab460"],
    "Cute Elegant Formal Fantasy Feminine"],
];
const load = async (path) => new Uint8Array(fs.readFileSync("public/library/" + path));
const lib = JSON.parse(new TextDecoder().decode(await load("index.json")));
const choker = ["AccessoryNeck-Asteria", "Velvet star choker", asteria, ["#302544", "#df3661", "#efbf70"],
  "Elegant Edgy Formal Streetwear Statement"];
const write = process.argv.includes("--write"), stage = process.argv.includes("--stage");
const single = process.argv.includes("--choker") || write;
if (write && !stage) throw Error("Use --stage --write to install the choker.");
const batch = single ? [choker] : stage ? designs : [...designs, choker];
const { emit, finish } = accessoryBake(single ? "atelier-choker" : "atelier-jewel", lib);
const rigs = {};
for (const rig of ["Astrid", "Rimor"]) {
  const body = await loadRig(lib, load, rig);
  rigs[rig] = { doc: body.doc, arm: limbRig(body, rig === "Rimor").arm };
}
const rows = [], tags = {};
for (const [id, label, design, colors, words] of batch) {
  const slot = id.split("-")[0];
  const part = { map: id + ".png" };
  const zone = { key: id + ".0", file: "zones/" + part.map };
  const paint = atlas((tile) => print(tile, design.name), colors);
  emit(part.map, paint.rgb);
  emit(zone.file, paint.mask);
  for (const [rig, { doc, arm }] of Object.entries(rigs)) {
    const g = mesh(rig, doc, paint, slot === "AccessoryArm" && arm, design === marquise);
    design(g);
    const { bytes, ...info } = g.pack();
    const file = id + "-0" + rig + ".bin";
    emit(file, bytes);
    part[rig] = { file, ...info };
  }
  const dyes = ["primary", "secondary", "tertiary"].map((name, i) =>
    ({ key: zone.key + "." + name, color: colors[i] }));
  rows.push({ id, slot, label, layers: [], mask: [], parts: [part], dyes, zone });
  tags[id] = words.split(" ");
  console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "triangles");
}
finish(rows, tags);
if (write) {
  const [{ parts: [part], zone }] = rows;
  for (const file of [part.Astrid.file, part.Rimor.file, part.map, zone.file])
    fs.copyFileSync("exports/atelier-choker/" + file, "public/library/pieces/" + file, fs.constants.COPYFILE_EXCL);
}
