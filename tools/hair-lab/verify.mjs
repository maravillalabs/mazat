// Load Mazat before the lab's Node hook is registered. That gives us the
// editor's untouched compose pipeline for a byte-level control export.
import { compose } from "../../src/compose.js";
import { readAvatar } from "../../src/avatar.js";
import { stream } from "../../src/fit.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { salonStudy, longCuts, catalog, controls, cuts, looks, stem } from "./cases.mjs";
import { groom } from "./groom.mjs";
import { arrangement } from "./guides.mjs";
const { load, library, character, out, metrics } = await import("./export.mjs");
const file = (id, suffix = ".vrm") => readFileSync(resolve(out, "vrm", id + suffix));
const motion = (id) => JSON.parse(file(id, ".motion.json"));
for (const key of controls) {
  for (const tone of Object.keys(looks)) {
    const direct = await compose(character(key, tone), library(), load);
    const control = file(stem(key, false, tone));
    assert.equal(Buffer.compare(control, direct), 0, "Changed control " + key + " in " + tone);
  }
  console.log(catalog[key].title, "matches direct Mazat exports in", Object.keys(looks).length, "colors");
}
function testAnchor(guide, bytes) {
  // The start of the free tail and the elastic must share the same bone.
  // Otherwise an export can look fine at rest and come apart on a turn.
  const m = readAvatar(bytes),
    d = m.doc;
  const node = d.nodes.find((n) => n.name === "Hair" && n.skin != null);
  const a = d.meshes[node.mesh].primitives[0].attributes;
  const joint = stream(m, a.JOINTS_0),
    weight = stream(m, a.WEIGHTS_0);
  const skin = d.skins[node.skin];
  const bones = skin.joints.map((j) => d.nodes[j].name);
  const head = bones.indexOf("J_Bip_C_Head");
  let locked = 0,
    loose = 0;
  for (const { start, stride, length, name, ink } of guide.parts) {
    if (name !== "hairband" && ink.place !== "back") continue;
    for (let i = start; i < start + stride * length; i += 3) {
      const anchor = name === "hairband" || guide.pos[i + 1] * 1000 > guide.recipe.pin - 9;
      let share = 0;
      for (let j = (i / 3) * 4; j < (i / 3) * 4 + 4; j++) {
        if (joint[j] === head) share += weight[j];
        if (/^Mazat_Hair_Fall/.test(bones[joint[j]]) && weight[j] > 0.01) loose++;
      }
      if (anchor) {
        assert.ok(share > 0.9999, "Tie moved on " + name);
        if (name !== "hairband") locked++;
      }
    }
  }
  assert.ok(locked > 12 && loose > 100, "Incomplete tie or free fall");
}
// The braid and its roll, the fringe fastening, and the fitted caps
// must remain attached to the head while the free ends can move.
function testBinding(guide, m, geo) {
  const { doc: d } = m;
  const node = d.nodes.find((n) => n.name === "Hair" && n.skin != null);
  const bones = d.skins[node.skin].joints.map((j) => d.nodes[j].name);
  const head = bones.indexOf("J_Bip_C_Head");
  assert.ok(head >= 0);
  const { WEIGHTS_0: w, JOINTS_0: j } = geo;
  assert.equal(j.length, (guide.pos.length / 3) * 4);
  let fixed = 0,
    free = 0;
  for (const { start, stride, length, ink, name } of guide.parts) {
    for (let i = start; i < start + stride * length; i += 3) {
      let sum = 0,
        share = 0;
      for (let a = (i / 3) * 4; a < (i / 3) * 4 + 4; a++) {
        assert.ok(w[a] >= 0 && w[a] <= 1 && j[a] < bones.length);
        sum += w[a];
        if (j[a] === head) share += w[a];
      }
      assert.ok(Math.abs(1 - sum) < 1e-4, "Unnormalized skinning on " + name);
      if (ink.static) {
        assert.ok(share > 0.9999, "Unexpected spring on " + name);
        fixed++;
      } else if (share < 0.95) free++;
    }
  }
  assert.ok(fixed > 100 && free > 100, "Missing static anchor or loose ends");
}
// Each surface has a grid followed by zero, one or two cap fans. A fan
// can have an odd number of triangles, so restart quad alignment for
// every surface. Caps have no selectable diagonal and must match exactly.
function sameTopology(base, h, name) {
  assert.equal(h.faces.length, base.faces.length);
  assert.equal(h.parts.length, base.parts.length);
  let q = 0;
  for (const [index, part] of base.parts.entries()) {
    const compare = h.parts[index];
    for (const k of ["name", "start", "stride", "m", "n", "back"])
      assert.equal(compare[k], part[k], "Changed " + k + " on " + part.name);
    const end = part.start / 3 + (part.length * part.stride) / 3;
    const gridEnd = q + part.n * (part.m + part.back) * 6;
    for (; q < gridEnd; q += 6) {
      if (h.faces.slice(q, q + 6).every((v, j) => v === base.faces[q + j])) continue;
      const limit = new Set(base.faces.slice(q, q + 6));
      assert.equal(limit.size, 4, "Expected a quad on " + part.name);
      assert.deepEqual(
        new Set(h.faces.slice(q, q + 6)),
        limit,
        "Quad changed on " + name + " / " + part.name,
      );
    }
    while (q < base.faces.length && base.faces[q] < end) {
      assert.equal(h.faces[q], base.faces[q], "Cap changed on " + part.name);
      q++;
    }
    assert.equal(q % 3, 0, "Broken cap on " + part.name);
  }
  assert.equal(q, h.faces.length, "Unclaimed triangles on " + name);
}

if (salonStudy) {
  const { draft, ranges } = await import("./salon/index.mjs");
  assert.throws(() => draft("other"), /Unknown/);
  for (const name of cuts) {
    const limits = Object.entries(ranges[name]);
    assert.throws(() => draft(name, { invalid: 1 }), /Invalid/);
    for (const [key, [lo, hi]] of limits)
      for (const val of [NaN, Infinity, lo - 0.01, hi + 0.01, "0.2"])
        assert.throws(() => draft(name, { [key]: val }), /Invalid/);
    const base = draft(name).h;
    for (let i = 0; i < 2 ** limits.length; i++) {
      const params = Object.fromEntries(limits.map(([key, v], j) => [key, v[(i >> j) & 1]]));
      const { h } = draft(name, params);
      assert.ok(h.pos.every(Number.isFinite) && h.nor.every(Number.isFinite));
      assert.equal(h.pos.length, base.pos.length);
      sameTopology(base, h, name);
    }
  }
  console.log("All control limits and corner combinations verified");
}
for (const key of cuts) {
  const id = stem(key, true);
  const guide = groom(key);
  let hair;
  for (const t of Object.keys(looks)) {
    const bytes = file(stem(key, true, t));
    const v = metrics(bytes);
    assert.equal(v.id, "HairLab-" + key);
    assert.ok(v.triangles < 30000 && v.triangles > 0);
    assert.ok(v.lineBytes > 0);
    const m = readAvatar(bytes),
      d = m.doc;
    const q = d.meshes[d.nodes.find((n) => n.name === "Hair" && n.mesh != null).mesh].primitives[0];
    const geo = Object.fromEntries(Object.entries(q.attributes).map(([k, index]) => [k, stream(m, index)]));
    assert.ok(geo.NORMAL.every(Number.isFinite));
    if (!hair) hair = geo;
    for (const [name, buf] of Object.entries(geo))
      assert.ok(
        Buffer.compare(
          Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength),
          Buffer.from(hair[name].buffer, hair[name].byteOffset, hair[name].byteLength),
        ) === 0,
        key + " differs by hair color on " + name,
      );
    if (key === "pony" || key === "braid") testAnchor(guide, bytes);
    if (salonStudy) testBinding(guide, m, geo);
  }
  console.log(catalog[key].title, "checked across", Object.keys(looks).length, "colors and VRM");
}
assert.throws(() => arrangement("pony", { pin: 4000 }), /Invalid/);
assert.throws(() => arrangement("bun", { pin: NaN }), /Invalid/);
assert.throws(() => arrangement("waves", { turns: 1.55 }), /Invalid/);
if (process.argv.includes("--models-only")) process.exit(0);
for (const lab of [false, true])
  for (const key of lab ? cuts : controls) {
    const id = stem(key, lab),
      mp4 = resolve(out, "gallery", "motion", id + ".mp4");
    assert.ok(motion(id).peakSampleMm > 0);
    if (lab && longCuts.has(key)) assert.ok(motion(id).lowerSampleMm > 0);
    const info = JSON.parse(
      execFileSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "stream=codec_name,nb_frames,width,height,r_frame_rate",
          "-of",
          "json",
          mp4,
        ],
        { windowsHide: true },
      ),
    );
    assert.equal(info.streams.length, 1);
    const clip = info.streams[0];
    assert.equal(clip.codec_name, "h264");
    assert.equal(clip.r_frame_rate, "30/1");
    assert.equal(Number(clip.nb_frames), motion(id).frames);
    assert.equal(clip.width, 720);
    assert.equal(clip.height, 810);
  }
console.log("All eight silent motion loops verified");
