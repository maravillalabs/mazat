// Read-only checks for the installed patterns. No browser or renderer needed.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decode } from "fast-png";
import { Vector3 } from "three";
import { hangTrousers } from "../src/atelier-bottom-fit.js";
import { assets } from "../src/detailed/assets.js";
import { dyeRegions, printedFabric } from "../src/dyes.js";
import { printFile, prints } from "../src/patterns.js";
import { loadRig } from "../src/rig.js";
import { atlas, cut, patterns } from "./atelier-bottom-cut.mjs";

const load = file => readFile(new URL("../public/library/" + file, import.meta.url));
const part = file => load("pieces/" + file);

async function plates(row, source, mask) {
  const forms = new Set();
  for (const style of Object.keys(prints)) {
    const path = printFile(row.id, style), plate = decode(await load(path));
    assert.deepEqual([plate.width, plate.height, plate.channels], [2048, 2048, 1], path);
    const hits = [0, 0, 0, 0];
    for (let i = 0; i < plate.data.length; i++) {
      const code = plate.data[i];
      if (code && (!(code & 3) || !(code >> 2))) throw Error(path + " invalid ink " + code);
      hits[code & 3]++;
    }
    for (const n of hits) assert.ok(n > 1000, path + " missing ink or hardware");
    forms.add(hits.join("/"));
    const baked = await printedFabric(source, row, style, load);
    assert.equal(baked.file, path);
    assert.deepEqual(baked.dyes.map(d => d.color), prints[style].slice(1));
    for (let i = 0; i < plate.data.length; i++) {
      const dye = (plate.data[i] & 3) || mask[i];
      if (baked.mask.data[i] !== dye) throw Error(path + " lost a dye channel at " + i);
    }
  }
  assert.equal(forms.size, Object.keys(prints).length, "Duplicate camouflage");
}

async function dyes(row) {
  const source = await part(row.parts[0].map);
  const art = decode(source), zone = decode(await part(row.zone.file));
  for (const image of [art, zone]) assert.ok(image.width === 2048 && image.height === 2048, row.id);
  assert.ok(art.channels === 3 && zone.channels === 1, row.id);
  assert.ok(zone.data.every(x => x >= 1 && x <= 3), row.id);
  assert.equal(row.dyes.length, 3);
  if (row.id === "Bottoms-Recon") await plates(row, source, zone.data);
  for (const [i, { key }] of row.dyes.entries()) {
    const edit = { tints: { [key]: "#39f8cc" }, textures: {} };
    const { data } = decode(await dyeRegions(source, row, edit, load));
    let changes = 0;
    for (let k = 0, j = 0; k < zone.data.length; k++, j += 3) {
      if (data[j] === art.data[j] && data[j + 1] === art.data[j + 1] && data[j + 2] === art.data[j + 2])
        continue;
      if (zone.data[k] !== i + 1) throw Error(key + " crossed into another dye region at pixel " + k);
      changes++;
    }
    assert.ok(changes > 1000, key + " is missing its accent");
  }
  return zone.data;
}

function fitting(id, rig, p, uv, seams) {
  const { sex, skin } = rig;
  const body = skin.POSITION.slice();
  const reverse = (data, size) => data.map((_, i) =>
    data[data.length - size * (1 + Math.floor(i / size)) + i % size]);
  for (const shoes of ["Shoes-007", "Shoes-121", "Shoes-Initial_070"]) {
    function fit(v, t, cut = id) {
      const out = v.slice();
      hangTrousers(sex, cut, { POSITION: out, TEXCOORD_0: t }, { shoes }, skin);
      return out;
    }
    // The folded hem uses different spacing from the straight grain.
    // Neither the order of the vertices nor the V scale controls its fit.
    const fitted = fit(p, uv);
    assert.ok(fitted.every(Number.isFinite), id);
    assert.deepEqual(fit(p, uv, "Bottoms-003"), p);
    assert.deepEqual(fit(p, uv.map((x, i) => i % 2 ? x ** 0.73 : x)), fitted);
    assert.deepEqual(reverse(fit(reverse(p, 3), reverse(uv, 2)), 3), fitted);
    for (const [a, b] of seams)
      for (let j = 0; j < 3; j++)
        assert.ok(Math.abs(fitted[3 * a + j] - fitted[3 * b + j]) < 1e-6, id + " seam on " + shoes);
  }
  assert.deepEqual(skin.POSITION, body);
}

async function mesh(name, row, rig, zone) {
  const { file, ...meta } = row.parts[0][rig.name];
  const { bytes, ...expected } = cut(name, rig.name);
  assert.deepEqual(meta, expected, file);
  assert.ok(bytes.equals(await part(file)), file + " differs from the draft");
  const { n, count, mounts = [] } = meta;
  assert.equal(bytes.length, 56 * n + 2 * count, file);
  const at = (type, offset, size) => new type(bytes.buffer, bytes.byteOffset + offset * n, size);
  const p = at(Float32Array, 0, n * 3), normals = at(Float32Array, 12, n * 3);
  const uv = at(Float32Array, 24, n * 2), joints = at(Uint16Array, 32, n * 4);
  const weights = at(Float32Array, 40, n * 4), faces = at(Uint16Array, 56, count);
  const bind = (a, i) => a.subarray(i * 4, i * 4 + 4);
  function sameBinding(a, b) {
    assert.deepEqual(bind(joints, a), bind(joints, b), file);
    assert.deepEqual(bind(weights, a), bind(weights, b), file);
  }
  assert.ok(joints.every(x => x < rig.joints) && weights.every(x => x >= 0 && x <= 1), file);
  assert.ok(uv.every(x => x >= 0 && x < 1) && p.every(Number.isFinite), file);
  assert.ok(faces.every(x => x < n) && new Set(faces).size === n, file);
  for (const [a, end] of mounts) {
    assert.ok(a >= 0 && a < end && end <= n, file);
    for (let i = a + 1; i < end; i++) sameBinding(a, i);
  }

  // Weld the pattern at matching positions for the topology check only.
  // Belt loops and rigid hardware occupy separate islands below the hem.
  const points = new Map(), seams = [], ids = [], regions = new Set();
  const hem = atlas.top + patterns[name].top - patterns[name].hem;
  const level = i => uv[2 * i + 1] * 1024;
  const point = i => new Vector3().fromArray(p, i * 3);
  const normal = i => new Vector3().fromArray(normals, i * 3);
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(normal(i).length() - 1) < 1e-6, file);
    assert.ok(Math.abs(bind(weights, i).reduce((a, b) => a + b) - 1) < 1e-6, file);
    regions.add(zone[Math.floor(2 * level(i)) * 2048 + Math.floor(uv[2 * i] * 2048)]);
    if (level(i) > hem + 3) continue;
    const key = point(i).toArray().map(x => Math.round(x * 1e7)).join();
    if (points.has(key)) {
      const previous = points.get(key);
      assert.ok(normal(i).distanceTo(normal(previous)) < 1e-6, file);
      sameBinding(i, previous);
      seams.push([i, previous]);
    } else points.set(key, i);
    ids[i] = points.get(key);
  }
  assert.equal(regions.size, 3, file);
  const edges = new Map();
  for (let i = 0; i < faces.length; i += 3) {
    const tri = Array.from(faces.subarray(i, i + 3));
    const [a, b, c] = tri.map(point);
    assert.ok(b.sub(a).cross(c.sub(a)).length() > 1e-12, file + " collapsed face " + i);
    if (ids[tri[0]] == null) continue;
    for (let j = 0; j < 3; j++) {
      const from = ids[tri[j]], to = ids[tri[(j + 1) % 3]];
      const key = Math.min(from, to) * n + Math.max(from, to);
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push(from - to);
    }
  }
  for (const [key, sides] of edges) {
    if (sides.length === 1) {
      const y = level(Math.floor(key / n));
      assert.ok(y < atlas.top || y > hem, file + " open interior seam at " + y);
    } else assert.ok(sides.length === 2 && sides[0] === -sides[1], file + " misjoined edge");
  }
  fitting(row.id, rig, p, uv, seams);
}

export async function checkBottoms(keys, mask) {
  const rows = JSON.parse(await part("index.json"));
  const lib = JSON.parse(await load("index.json"));
  const rigs = [];
  for (const [name, sex] of [["Astrid", "F"], ["Rimor", "M"]]) {
    const { doc } = await loadRig(lib, load, name);
    const node = doc.nodes.find(x => x.name === "Body" && x.skin != null);
    const { body, grid } = await assets(load, { sex, eye: "base", values: {} });
    const skin = { POSITION: body.geom.POSITION.slice(), grid };
    rigs.push({ name, sex, skin, joints: doc.skins[node.skin].joints.length });
  }
  for (const name of keys) {
    const id = "Bottoms-" + name;
    const row = rows.find(item => item.id === id);
    assert.ok(row?.nativeCut && row.parts.length === 1, id);
    assert.deepEqual(row.dyes.map(d => d.color), patterns[name].colors, id);
    assert.ok((await part(row.mask[0])).equals(mask(name)), id + " coverage changed");
    const zone = await dyes(row);
    for (const rig of rigs) await mesh(name, row, rig, zone);
    console.log(id, "passed both fits, seams, mounts, coverage and three independent dyes");
  }
}
