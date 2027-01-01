// Run from the repository root. Check by default, or use --write to update
// the named maps and their embedded copies, then run npm run ids:record
// and node tools/library-lock.mjs --update.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { irises } from "../src/catalog.js";
import { baseIris, baseLight } from "./iris-art.mjs";

const write = process.argv.includes("--write");
const root = "public/library/";
const read = file => readFileSync(root + file);
const json = data => Buffer.from(JSON.stringify(data));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const index = JSON.parse(read("index.json"));
const files = new Map(), moves = new Map(), live = new Set();
const names = new Map([...irises, "Tio"].map(id => [id, Buffer.from(baseIris(id))]));
for (const id of irises) files.set("features/iris-" + id + ".png", names.get(id));

function block(file, bytes) {
  assert.match(file, /^rigs\/[a-f0-9]{64}\.(?:bin|json)$/);
  const dest = "rigs/" + hash(bytes) + file.slice(file.lastIndexOf("."));
  if (moves.has(file)) {
    assert.equal(moves.get(file), dest, "Conflicting shared rig block: " + file);
  } else if (dest !== file) {
    assert.equal(hash(read(file)), file.slice(5, 69), "Invalid source block " + file);
    assert(!files.has(dest), "Different components would merge: " + dest);
    moves.set(file, dest);
    files.set(dest, bytes);
  }
  return dest;
}

function update(file, base) {
  const data = JSON.parse(read(file));
  const { doc, parts, faceMaps } = data;
  const iris = names.get(base === "Yvette-Proto" ? "Yvette" : base);
  assert(iris, "Missing Base iris design for " + base);
  const replacements = new Map(), maps = new Map();
  for (const [role, art] of [["_EyeIris_", iris], ["_EyeHighlight_", baseLight(base)]]) {
    const mat = doc.materials.findIndex(row => row.name.includes(role));
    const tex = doc.materials[mat].pbrMetallicRoughness.baseColorTexture.index;
    const view = doc.images[doc.textures[tex].source].bufferView;
    assert(Number.isInteger(view));
    replacements.set(view, art);
    maps.set(mat, art);
  }
  const face = parts.find(p => p.roles.includes("Face"));
  const original = read(face.file);
  // The rig stores aligned local offsets. Carry every unaffected view,
  // including all position, skinning and expression streams, through intact.
  let offset = 0, changed = 0;
  const chunks = [];
  for (const i of face.views) {
    const view = doc.bufferViews[i];
    const { byteOffset, byteLength } = view;
    const src = original.subarray(byteOffset, byteOffset + byteLength);
    assert.equal(src.length, byteLength);
    if (replacements.has(i)) changed++;
    const bytes = replacements.get(i) ?? src;
    const pad = (4 - bytes.length % 4) % 4;
    view.byteOffset = offset;
    view.byteLength = bytes.length;
    chunks.push(bytes, Buffer.alloc(pad));
    offset += bytes.length + pad;
  }
  assert.equal(changed, 2, file);
  face.size = offset;
  face.file = block(face.file, Buffer.concat(chunks));
  // Some presets also keep a consecutive, unpadded face texture cache.
  if (faceMaps) {
    const packed = read(faceMaps.file);
    let start = 0;
    const pngs = faceMaps.ranges.map(([a, b], i) => {
      const png = maps.get(i) ?? packed.subarray(a, b);
      faceMaps.ranges[i] = [start, start + png.length];
      start += png.length;
      return png;
    });
    faceMaps.file = block(faceMaps.file, Buffer.concat(pngs));
  }
  for (const part of parts) live.add(part.file);
  if (faceMaps) live.add(faceMaps.file);
  const bytes = json(data);
  if (/^rigs\/[a-f0-9]{64}\.json$/.test(file)) return block(file, bytes);
  files.set(file, bytes);
  return file;
}

for (const [base, file] of Object.entries(index.rigs)) index.rigs[base] = update(file, base);
for (const entry of Object.values(index.bases)) entry.file = update(entry.file, entry.base);
for (const file of Object.values(index.rigs)) live.add(file);
files.set("index.json", json(index));

if (write) {
  // These are the same components re-addressed by content. Preserve their
  // registered IDs. ids:record increments revisions from the previous hashes.
  const registryPath = "tools/asset-files.json";
  const registry = JSON.parse(readFileSync(registryPath));
  for (const [prior, next] of moves) {
    assert(!live.has(prior) && !registry[next] && registry[prior], prior);
    assert.equal(registry[prior][2], hash(read(prior)), "Unrecorded changes: " + prior);
    registry[next] = registry[prior];
    delete registry[prior];
  }
  for (const [path, bytes] of files) writeFileSync(root + path, bytes);
  for (const [path, bytes] of files) assert(read(path).equals(bytes), path);
  if (moves.size) {
    const rows = Object.keys(registry).sort()
      .map(key => "  " + JSON.stringify(key) + ": " + JSON.stringify(registry[key]));
    writeFileSync(registryPath, "{\n" + rows.join(",\n") + "\n}\n");
    for (const prior of moves.keys()) unlinkSync(root + prior);
  }
} else {
  assert.equal(moves.size, 0, "Embedded iris art is stale. Run node tools/bake-irises.mjs --write.");
  for (const [path, bytes] of files) assert(read(path).equals(bytes), path);
}
console.log(write ? "Baked" : "Checked", irises.length, "Base irises and all rig and template maps.");
