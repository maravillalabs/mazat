// node tools/atelier-bottoms.mjs [--check|--write] [Denim ...]
// Stage rows in exports/atelier-bottom, atelier-pedal, atelier-extra-bottom and atelier-field.
// --write updates only these fits, maps, zone IDs and skin masks.
// --check validates the installed pieces without launching a browser.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { encode } from "fast-png";
import { launch } from "./shirt-review/batch.mjs";
import { cut, patterns } from "./atelier-bottom-cut.mjs";
import { fabric } from "./atelier-bottom-print.mjs";

const staging = fileURLToPath(new URL("../exports/atelier-bottom/", import.meta.url));
const additions = fileURLToPath(new URL("../exports/atelier-pedal/", import.meta.url));
const extended = fileURLToPath(new URL("../exports/atelier-extra-bottom/", import.meta.url));
const field = fileURLToPath(new URL("../exports/atelier-field/", import.meta.url));
const live = fileURLToPath(new URL("../public/library/pieces/", import.meta.url));
const write = process.argv.includes("--write");
const check = process.argv.includes("--check");
if (write && check) throw Error("Choose --check or --write.");
const filter = process.argv.slice(2).filter(a => a !== "--write" && a !== "--check");
const keys = filter.length ? filter : Object.keys(patterns);
for (const k of keys) if (!Object.hasOwn(patterns, k)) throw Error("Unknown pattern " + k);

// A conservative inset on the common body atlas. The feet occupy the
// centre below the hip, the shins the narrow strips on either side.
function mask(name) {
  name = patterns[name].base ?? name;
  const [waist, cuff] = {
    Denim: [478, 981], Tailored: [457, 939], Turnup: [467, 624],
    Sport: [491, 601], Flex: [452, 970], Wide: [437, 981], Pedal: [468, 653],
    Track: [480, 973], Breeches: [463, 978], Puff: [453, 600], Field: [474, 960],
  }[name];
  const data = new Uint8Array(1024 * 1024);
  data.fill(255);
  for (let y = waist; y < Math.max(cuff, 646); y++)
    for (let x = 0; x < 1024; x++) {
      const leg = x < 246 || x >= 778;
      const rise = y < 585 || (Math.abs(x - 511.5) < 11 && y < 646);
      // The short legs rise at the outseams, especially at the vent on
      // the running cut. Leave a narrow inset around both openings.
      const fromSide = Math.abs(Math.min(x, 1023 - x) - 126);
      const edge = name === "Sport" ? Math.min(cuff, 582 + 0.64 * fromSide, 612 - 0.13 * fromSide)
        : name === "Turnup" ? cuff + 0.042 * fromSide : cuff;
      if (leg ? y >= 523 && y < edge : rise) data[y * 1024 + x] = 0;
    }
  return encode({ width: 1024, height: 1024, data, channels: 1 }, { zlib: { level: 9 } });
}

async function generate(path, group, page) {
  const selected = group.filter(k => keys.includes(k));
  if (!selected.length) return;
  fs.mkdirSync(path + "pieces/zones/", { recursive: true });
  function output(file, bytes) {
    fs.writeFileSync(path + "pieces/" + file, bytes);
    if (write) fs.writeFileSync(live + file, bytes);
  }
  const pieces = [], wardrobe = {}, tags = {}, solar = {};
  for (const name of selected) {
    const id = "Bottoms-" + name, pattern = patterns[name];
    const shape = pattern.base ?? name;
    const sharedId = "Bottoms-" + shape;
    const family = Object.values(patterns).some(p => p.base === shape) && sharedId;
    const key = id + ".0", map = id + ".png", cover = sharedId + "-cover.png";
    const part = { map };
    for (const body of ["Astrid", "Rimor"]) {
      const file = sharedId + "-0" + body + ".bin";
      const { bytes, ...info } = cut(name, body);
      if (!pattern.base) output(file, bytes);
      part[body] = { file, ...info };
    }
    const { color, zone } = await fabric(page, name, pattern);
    output(map, color);
    output("zones/" + map, zone);
    if (!pattern.base) output(cover, mask(name));
    const dyes = ["primary", "secondary", "tertiary"].map((label, i) => ({
      key: key + "." + label, color: pattern.colors[i],
    }));
    pieces.push({ id, slot: "Bottoms", label: pattern.label, ...(family && { family }), nativeCut: true, layers: [], mask: [cover],
      parts: [part], dyes, zone: { key, file: "zones/" + map } });
    wardrobe[id] = [pattern.label];
    tags[id] = pattern.tags;
    solar[map] = "pieces/" + map;
    console.log(id, part.Astrid.n, "vertices,", part.Astrid.count / 3, "triangles,", color.length, "bytes of art");
  }
  if (selected.length === group.length) {
    for (const [label, data] of Object.entries({ pieces, wardrobe, tags, solar }))
      fs.writeFileSync(path + label + ".json", JSON.stringify(data, null, 2) + "\n");
  }
}

if (check) {
  const { checkBottoms } = await import("./atelier-bottom-check.mjs");
  await checkBottoms(keys, mask);
} else {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await generate(staging, ["Denim", "Tailored", "Turnup", "Sport", "Flex", "Wide"], page);
    await generate(additions, ["Pedal", "TailoredCheck"], page);
    await generate(extended, ["Track", "Breeches", "Puff", "PuffSash"], page);
    await generate(field, ["Field", "Recon", "Patrol"], page);
  } finally {
    await browser.close();
  }
}
