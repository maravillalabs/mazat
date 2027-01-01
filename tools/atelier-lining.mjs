// node tools/atelier-lining.mjs [--check]
// Preserve the fitted armor, its attachments and its three dye channels.
// Stage the charcoal rib drawing and current catalog rows under exports.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { selectPiece } from "../src/pieces.js";
import { fitFor, wardrobeCatalog } from "../src/wardrobe.js";
import { load } from "./atelier-base-chart.mjs";
import { drawLining, linedArmor, linedStyles, liningFile as file } from "./atelier-armor.mjs";

const stage = file => new URL("../exports/atelier-lining/" + file, import.meta.url);
const check = process.argv.includes("--check");
const catalog = wardrobeCatalog(JSON.parse(await load("pieces/index.json")));
const { art, mesh, surface, png } = await drawLining();
const solar = { [file]: "pieces/" + file };
const pieces = [], wardrobe = {}, mapping = {}, tags = {};

for (const [name, [label, terms]] of Object.entries(linedStyles)) {
  // Soft armor is worn only under a shirt. The carrier baker verifies its
  // dedicated shell independently, along with both outer carrier meshes.
  const source = name === "SoftArmor" ? "InnerTop-LinedSoftArmor" : "Outerwear-" + name;
  const shell = catalog.find(row => row.id === source);
  assert.ok(shell, "Missing armor shell " + source);
  const row = linedArmor(name, shell), { id } = row;
  assert.equal(row.parts.length, 1);
  assert.equal(row.dyes.length, 3);
  pieces.push(row);
  wardrobe[id] = [label];
  tags[id] = ["Serious", "Tactical", ...terms];
  // Retired selectors are used only as input keys for project conversion.
  mapping["InnerTop-" + name] = id;
}

if (check) {
  const { validate } = await import("./atelier-base-check.mjs");
  await validate(pieces[0], art, mesh, surface);
  assert.equal(JSON.parse(await load("index.json")).solar[file], solar[file]);
  for (const row of pieces) {
    const actual = catalog.find(x => x.id === row.id);
    assert.ok(actual && fitFor(actual) === "Both", row.id);
    for (const k of Object.keys(row)) assert.deepEqual(actual[k], row[k], row.id + " " + k);
    // Exercise both directions. A shell cannot coexist with a second
    // plate carrier, but the shared hardware dyes should survive a swap.
    const p = { outfit: "none", wear: {}, tints: {}, textures: {} };
    const put = (slot, id) => selectPiece(p, slot, id, catalog);
    const outer = "Outerwear-PlateCarrier";
    put("Outerwear", outer);
    p.tints[outer + ".0.primary"] = "#12d287";
    put("InnerTop", row.id);
    assert.equal(p.wear.Outerwear, undefined);
    if (row.id.endsWith("Carrier")) assert.equal(p.tints[row.dyes[0].key], "#12d287");
    put("Outerwear", outer);
    assert.equal(p.wear.InnerTop, undefined);
    if (row.id.endsWith("Carrier")) assert.equal(p.tints[outer + ".0.primary"], "#12d287");
    console.log(row.id, "verified charcoal lining, original shell and armor swaps");
  }
} else {
  await mkdir(stage("pieces/"), { recursive: true });
  await writeFile(stage(solar[file]), png);
  for (const [name, data] of Object.entries({ pieces, wardrobe, mapping, tags, solar }))
    await writeFile(stage(name + ".json"), JSON.stringify(data, null, 2) + "\n");
  console.log(file, "staged for", pieces.length, "existing shells");
}
