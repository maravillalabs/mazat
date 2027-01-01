// Bake the approved Hair Studio guides into the runtime library. Run
// node tools/bake-hair.mjs . [--check|--hashes] [style IDs...] from the editor root.
// A separate studio checkout is optional. The editor only loads the bakes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { assetId, guideFile } from "../src/asset-ids.js";

const requested = process.argv.slice(2);
const source = requested[0]?.startsWith("--") ? "." : (requested.shift() ?? ".");
const mode = requested[0]?.startsWith("--") ? requested.shift() : "write";
assert.ok(["write", "--check", "--hashes"].includes(mode), "Unknown bake mode " + mode);
process.env.MAZAT_HAIR_STUDY = "05";
const fromStudio = (path) => import(pathToFileURL(resolve(source, path)));
const { prepare } = await fromStudio("tools/hair-lab/collection/build.mjs");
const { catalog } = await fromStudio("tools/hair-lab/collection/list.mjs");
const { paintMap } = await fromStudio("src/detailed/hair/color.js");
const { compact } = await fromStudio("tools/hair-lab/finish/paint.mjs");
const { ease } = await fromStudio("tools/hair-lab/salon/comb.mjs");

// Same matte reflectance as the approved cuts. Bake once, with the exact
// same UV atlas used by the dye and outline channels.
function reflection(guide) {
  const uv = new Float32Array(guide.uv.length);
  const parts = guide.parts.map((part) => ({
    ...part,
    releasePaint: null,
    sweep(x, y, z, t, w, u, v, under) {
      const amount = part.ink.island ? 0.013 : 0.016 + 0.358 * ease(1584, 1644, y);
      return [255 * (under ? amount * 0.84 : amount), 0, 0];
    },
  }));
  const map = paintMap({ ...guide, parts, uv });
  assert.deepEqual(uv, guide.uv, "Reflection UV mismatch");
  return compact(map);
}

// Retain the rig, size and contact parameters. The thousands of brush
// instructions and original guide curves are authoring inputs only.
function partData(part, meta) {
  const { start, stride, length, name, m, n, back, closed } = part;
  const {
    role,
    place,
    region,
    direct,
    static: fixed,
    flank,
    overCollar,
    longRope,
    tailCore,
    pivot,
    curl,
    hairline,
    fitted,
    drape,
    stretch,
    start: root,
  } = part.ink;
  return {
    start,
    stride,
    length,
    name,
    m,
    n,
    back,
    closed,
    independent: meta.independent?.(part),
    ink: {
      role,
      place,
      region,
      direct,
      static: fixed,
      flank,
      overCollar,
      longRope,
      tailCore,
      pivot,
      curl,
      hairline,
      fitted,
      drape,
      stretch,
      start: root,
    },
  };
}

// Lossless vertical prediction for smooth, vertically unwrapped channels.
function predict(channel, width) {
  const result = channel.slice();
  for (let i = width; i < channel.length; i++) result[i] -= channel[i - width];
  return result;
}
// Use the same aligned, typed-array manifest as the other Anime assets.
// Keep the palette inputs, not a pre-coloured PNG. One guide works with
// any skin, dye, tip gradient, shader or spring setting.
function pack(object) {
  const chunks = [];
  let offset = 0;
  const json = Buffer.from(
    JSON.stringify(object, (key, value) => {
      if (!ArrayBuffer.isView(value)) return value;
      const padding = (4 - (offset % 4)) % 4;
      chunks.push(Buffer.alloc(padding), Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      const result = { $t: value.constructor.name, p: offset + padding, l: value.length };
      offset += padding + value.byteLength;
      return result;
    }),
  );
  const header = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4);
  header.writeUInt32LE(json.length);
  json.copy(header, 4);
  return gzipSync(Buffer.concat([header, ...chunks]), { level: 7 });
}
function bake({ base: id, key }) {
  const {
    guide,
    plan: { meta },
  } = prepare(key);
  const map = paintMap(guide);
  const mask = reflection(guide);
  const { pos, normal, uv, index, flow, recipe } = guide;
  const { long, shortTail, tucked, chain, coils } = meta;
  const { width, height, tone, depth, gradient, line } = map;
  assert.equal(flow, "silk");
  assert.equal(width, height);
  assert.equal(line.channels, 1);
  assert.ok(index instanceof Uint16Array);
  assert.ok([pos, normal, uv].every((arr) => arr instanceof Float32Array && arr.every(Number.isFinite)));
  return pack({
    format: 1,
    id: assetId("hair", id),
    key,
    flow,
    pos,
    normal,
    uv,
    index: predict(index, 1),
    recipe: { finish: recipe.finish, crop: recipe.crop },
    meta: { long, shortTail, tucked, chain, coils },
    parts: guide.parts.map((p) => partData(p, meta)),
    reflection: new Uint8Array(mask),
    paint: {
      comb: true,
      reflection: map.reflection,
      width,
      height,
      tone: predict(tone, width),
      depth: predict(depth, width),
      gradient: predict(gradient, width),
      line: { ...line, data: predict(line.data, width) },
    },
  });
}
const cuts = JSON.parse(readFileSync("src/detailed/hair/cuts.json", "utf8")).filter((c) => !c.alt);
const styles = Object.values(catalog).filter((c) => !c.alt);
assert.deepEqual(styles.map((s) => s.base).sort(), cuts.map((c) => c.id).sort());
for (const id of requested)
  assert.ok(
    styles.some((c) => c.base === id),
    "Unknown haircut " + id,
  );
for (const style of styles) {
  if (requested.length && !requested.includes(style.base)) continue;
  const bytes = bake(style);
  const file = "public/library/" + guideFile(style.base);
  if (mode === "--hashes") {
    // Reproducibility check for environments with no library installed.
    console.log(createHash("sha256").update(bytes).digest("hex") + "  " + file);
    continue;
  }
  if (mode === "--check") assert.ok(readFileSync(file).equals(bytes), "Changed hairstyle: " + style.base);
  else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  console.log(style.key, style.base, bytes.length);
}
