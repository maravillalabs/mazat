// node tools/atelier-base.mjs [--check | --write] [--unitard | --detail] [Socks-Crew ...]
// Stage independent, tintable paint layers in exports/atelier-base. The
// optional write mode updates only these drawings, never shared catalogs.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { encode } from "fast-png";
import { chart, load, measure, paint } from "./atelier-base-chart.mjs";
import { Ink } from "./atelier-base-ink.mjs";
import { collection } from "./atelier-base-cuts.mjs";

const args = process.argv.slice(2), check = args.includes("--check"), write = args.includes("--write");
assert.ok(!check || !write, "Choose --check or --write");
const { unitard, styles, stage, ids, all } = collection(args.filter(k => k !== "--check" && k !== "--write"));
const out = file => new URL("../public/library/pieces/" + file, import.meta.url);
const pieces = [], wardrobe = {}, tags = {}, solar = {};
const mesh = await measure(), surface = chart(mesh, unitard);
const validate = check && (await import("./atelier-base-check.mjs")).validate;
const library = check && JSON.parse(await load("index.json"));
const installed = check && JSON.parse(await load("pieces/index.json"));
if (!check) await mkdir(stage("pieces/"), { recursive: true });

for (const id of ids) {
  const { label, family, colors, draw, range, tags: keywords } = styles[id];
  const slot = id.split("-")[0], file = id + ".png", key = id + ".layer";
  const row = { id, slot, label, ...(family && { family }), layers: [file],
    mask: [], parts: [], dyes: [{ key, color: colors[0] }] };
  const art = paint(surface, draw, new Ink(colors), ...range);
  if (check) {
    const found = installed.find(x => x.id === id);
    assert.ok(found, "Missing " + id);
    for (const k of Object.keys(row)) assert.deepEqual(found[k], row[k], id + " " + k);
    assert.equal(library.solar[file], "pieces/" + file, id);
    await validate(row, art, mesh, surface);
    console.log(id, "matched the draft and passed opacity, seam and body coverage checks");
    continue;
  }
  const png = encode(art, { zlib: { level: 9 } });
  await writeFile(stage("pieces/" + file), png);
  if (write) await writeFile(out(file), png);
  pieces.push(row);
  wardrobe[id] = [label];
  tags[id] = keywords;
  solar[file] = "pieces/" + file;
  console.log(id, png.length, "bytes");
}
if (!check && all)
  for (const [name, data] of Object.entries({ pieces, wardrobe, tags, solar }))
    await writeFile(stage(name + ".json"), JSON.stringify(data, null, 2) + "\n");
