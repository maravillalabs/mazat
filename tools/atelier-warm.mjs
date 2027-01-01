// node tools/atelier-warm.mjs [--check | --write]
// Stage both knit finishes together. Their underlying layer is the complete
// crew sock, including the independent nail and toe patches.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { decode } from "fast-png";
import { launch } from "./shirt-review/batch.mjs";
import { dyeRegions } from "../src/dyes.js";
import { warmer } from "./atelier-warm-cut.mjs";
import { finishes, fabric } from "./atelier-warm-print.mjs";

const stage = file => new URL("../exports/atelier-warm/" + file, import.meta.url);
const library = file => new URL("../public/library/" + file, import.meta.url);
const load = file => readFile(library(file));
const check = process.argv.includes("--check"), write = process.argv.includes("--write");
const pieces = [], wardrobe = {}, tags = {}, solar = {};
const family = "Socks-Warmer", fit = {};
assert.ok(!check || !write);
if (!check) await mkdir(stage("pieces/zones/"), { recursive: true });

async function publish(file, bytes) {
  if (check) {
    assert.ok(bytes.equals(await load("pieces/" + file)), file);
    return;
  }
  await writeFile(stage("pieces/" + file), bytes);
  if (write) await writeFile(library("pieces/" + file), bytes);
}

for (const body of ["Astrid", "Rimor"]) {
  const file = family + "-0" + body + ".bin";
  const { bytes, n, count } = warmer(body);
  assert.equal(bytes.length, n * 56 + count * 2);
  const f = offset => new Float32Array(bytes.buffer, bytes.byteOffset + n * offset);
  const pos = f(0), normal = f(12), uv = f(24), weights = f(40);
  const faces = new Uint16Array(bytes.buffer, bytes.byteOffset + n * 56, count);
  const seam = new Map();
  assert.equal(new Set(faces).size, n);
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(Math.hypot(...normal.subarray(i * 3, i * 3 + 3)) - 1) < 1e-5);
    assert.ok(Math.abs(weights.subarray(4 * i, 4 * i + 4).reduce((a, b) => a + b, 0) - 1) < 1e-6);
    const x = pos[i * 3];
    assert.ok(Math.abs(x) > 0.006);
    if (uv[2 * i] < 0.02) seam.set(Math.sign(x) * uv[2 * i + 1], i);
    if (uv[2 * i] > 0.98) {
      const left = seam.get(Math.sign(x) * uv[2 * i + 1]);
      for (const [attribute, stride] of [[pos, 3], [normal, 3], [weights, 4]])
        assert.deepEqual(attribute.subarray(i * stride, (i + 1) * stride),
          attribute.subarray(left * stride, (left + 1) * stride));
    }
  }
  fit[body] = { file, n, count };
  await publish(file, bytes);
}
const catalog = check && JSON.parse(await load("pieces/index.json"));
const browser = check ? null : await launch();
try {
  const page = await browser?.newPage();
  for (const [name, style] of Object.entries(finishes)) {
    const id = "Socks-" + name, map = id + ".png", key = id + ".0", file = "zones/" + map;
    const dyes = ["primary", "secondary"].map((channel, i) =>
      ({ key: key + "." + channel, color: style.colors[i] }));
    const row = {
      id, label: style.label, family, slot: "Socks", layers: ["Socks-Crew.png"], mask: [],
      parts: [{ map, ...fit }], dyes: [...dyes, { key: id + ".layer", color: "#eae6df" }],
      zone: { key, file },
    };
    if (check) {
      const current = catalog.find(x => x.id === id);
      for (const field of Object.keys(row)) assert.deepEqual(current[field], row[field], id + " " + field);
      const png = await load("pieces/" + map), art = decode(png);
      const region = decode(await load("pieces/" + file));
      assert.equal(region.data.length, art.width * art.height);
      assert.ok(region.data.every(i => i === 1 || i === 2));
      for (const [i, dye] of dyes.entries()) {
        const p = { tints: { [dye.key]: "#41b096" }, textures: {} };
        const edit = decode(await dyeRegions(png, row, p, load));
        let changed = 0;
        for (let k = 0; k < art.data.length; k++) if (art.data[k] !== edit.data[k]) {
          if (region.data[Math.floor(k / art.channels)] !== i + 1) throw Error(dye.key);
          changed++;
        }
        assert.ok(changed > 1000);
      }
    } else {
      const { color, zone } = await fabric(page, name);
      await publish(map, color);
      await publish(file, zone);
      pieces.push(row);
      wardrobe[id] = [style.label];
      tags[id] = style.tags;
      solar[map] = "pieces/" + map;
    }
    console.log(id, check ? "verified both fits, dye masks and seam continuity" : "staged");
  }
} finally {
  await browser?.close();
}
if (!check)
  for (const [name, data] of Object.entries({ pieces, wardrobe, tags, solar }))
    await writeFile(stage(name + ".json"), JSON.stringify(data, null, 2) + "\n");
