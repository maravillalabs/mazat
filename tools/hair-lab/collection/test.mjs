// These tests use recipe geometry and in-memory exports. No renders,
// gallery data or downloaded references are needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { guideFile } from "../../../src/asset-ids.js";
import { catalog as editor } from "../../../src/detailed/hair/catalog.js";
import { all, batches, catalog, selection } from "./list.mjs";

process.env.MAZAT_HAIR_STUDY = "05";
const { design, prepare, compile } = await import("./build.mjs");
const { character, library, exportCut, metrics } = await import("../export.mjs");
const { readAvatar } = await import("../../../src/avatar.js");
const { validate } = await import("../../../src/catalog.js");
const { instance } = await import("../mount.mjs");
const { rigAudit } = await import("./audit.mjs");
const { encode, decodeGroup, unpack, labelSize } = await import("./frames.mjs");
const { stream } = await import("../../../src/fit.js");
const { mesh } = await import("../finish/export.mjs");
const { scalpFrame } = await import("../../../src/detailed/hair/wear.js");

function geometry(h) {
  return createHash("sha256")
    .update(new Float64Array(h.pos))
    .update(new Float64Array(h.nor))
    .update(new Uint32Array(h.faces))
    .digest("hex");
}
test("Each editor hair ID has one recipe", () => {
  assert.deepEqual(all.map((k) => catalog[k].base).sort(), editor.map((r) => r.id).sort());
  assert.equal(batches.length, 15);
  assert.equal(new Set(batches.flatMap((b) => b.keys)).size, 60);
  assert.deepEqual(
    batches.flatMap((b) => selection(["b" + b.batch])),
    all,
  );
  assert.throws(() => selection(["unknown"]));
  for (const k of all) {
    const info = catalog[k];
    const source = editor.find((r) => r.id === info.base);
    assert.equal(source.parent, catalog[info.parent].base);
    for (const male of [false, true]) {
      const p = character(k, "honey", male);
      if (!male) assert.equal(p.tints["InnerTop-Rib.layer"], undefined);
      const restored = validate(JSON.parse(JSON.stringify(p)), library());
      assert.equal(restored.locks.AllHair, info.base);
    }
  }
});

test("The offline baker reproduces a lock cut and both curl shells without library access", () => {
  const cwd = new URL("../../../", import.meta.url);
  const ids = ["AllHair-curtains", "AllHair-high-short", "AllHair-afro-short"];
  const output = execFileSync(process.execPath, [
    "--permission",
    ...["src", "tools", "node_modules", "package.json"].map((dir) => "--allow-fs-read=./" + dir),
    "tools/bake-hair.mjs", "--hashes", ...ids,
  ], { cwd, encoding: "utf8" });
  const expected = ids.map((id) => {
    const path = "public/library/" + guideFile(id);
    return createHash("sha256").update(readFileSync(new URL(path, cwd))).digest("hex") + "  " + path;
  });
  assert.deepEqual(output.trim().split(/\r?\n/).sort(), expected.sort());
});

const shapes = new Map();
for (const k of all) {
  test(k + " fits the full haircut deterministically, including the forehead", () => {
    const { h, rows, reports, recipe } = design(k);
    const check = geometry(h);
    assert.ok(!shapes.has(check), k + " duplicates " + shapes.get(check));
    shapes.set(check, k);
    const repeat = design(k);
    assert.equal(check, geometry(repeat.h));
    assert.deepEqual(rows, repeat.rows);
    assert.equal(recipe.variant, "mixed");
    assert.equal(recipe.locks, h.strokes.size);
    const report = new Map(reports.map((r) => [r.name, r]));
    const direct = rows.filter((r) => r.directed);
    assert.equal(report.size, h.strokes.size);
    assert.equal(rows.length, h.strokes.size);
    assert.equal(recipe.directed, direct.length);
    assert.ok(direct.length * 2 < rows.length);
    assert.ok(direct.some((r) => r.zone === "fringe"));
    assert.ok(h.pos.every(Number.isFinite) && h.nor.every(Number.isFinite));
    assert.ok(h.faces.every((index) => Number.isInteger(index) && index >= 0 && index * 3 < h.pos.length));
    let last = 0;
    for (const { name, start, end, directed } of rows) {
      assert.ok(start >= last && start < end && end <= h.faces.length && start % 3 === 0 && end % 3 === 0, name);
      last = end;
      const r = report.get(name);
      assert.ok(h.strokes.has(name) && r, name);
      assert.equal(directed, r.kind !== "fit", name);
      assert.ok(r.blend > 0 && r.displacement > 0, name);
      assert.ok(r.score.peak <= 32.01 && r.score.variation < r.original.variation, name);
      assert.ok(r.faces.thin > 0 && r.faces.area > 0 && r.faces.outward > 0 && r.faces.reverse > 0, name);
    }
  });
}

test("An extreme slider edit leaves the curl roots in the same local frame as the fade", () => {
  for (const key of ["hightop", "afro"]) {
    const { guide } = prepare(key);
    const original = guide.pos.slice();
    const curls = guide.parts.filter((p) => p.ink.curl);
    assert.ok(curls.length > 55);
    for (const hairLength of [-100, 100])
      for (const hairVolume of [-100, 100]) {
        const m = instance(guide, { hairLength, hairVolume });
        const cap = m.parts[0],
          end = cap.start + cap.length * cap.stride;
        assert.equal(cap.name, "curl dome");
        for (const p of curls) {
          const { pivot } = p.ink.curl;
          let closest = Infinity,
            at;
          for (let i = cap.start; i < end; i += 3) {
            const d =
              (pivot.x - 1000 * original[i]) ** 2 +
              (pivot.y - 1000 * original[i + 1]) ** 2 +
              (pivot.z - 1000 * original[i + 2]) ** 2;
            if (d < closest) {
              closest = d;
              at = i;
            }
          }
          for (const row of [0, p.n]) {
            const i = p.start + row * p.stride;
            const drift = Math.hypot(
              ...[0, 1, 2].map((a) => m.pos[i + a] - original[i + a] - (m.pos[at + a] - original[at + a])),
            );
            assert.ok(drift < 0.014, key + " " + p.name + " separated by " + drift * 1000 + " mm");
          }
        }
      }
    assert.deepEqual(guide.pos, original);
  }
});

test("Side Braid resizes with its underlayer and stays pinned for motion", () => {
  const { guide } = prepare("sidebraid");
  const original = guide.pos.slice();
  const weave = guide.parts.filter((p) => /^(cross weave|clasp)/.test(p.name));
  assert.ok(weave.length >= 7);
  const large = instance(guide, { hairVolume: 100, hairLength: 100 });
  const small = instance(guide, { hairVolume: -100, hairLength: -100 });
  const long = instance(guide, { hairLength: 100 });
  assert.equal(large.parts, guide.parts);
  assert.equal(small.parts, guide.parts);
  for (const part of weave) {
    assert.ok(part.ink.static);
    let peak = 0;
    for (let i = part.start; i < part.start + part.stride * part.length; i += 3) {
      const radius = (m) => Math.hypot(m.pos[i], m.pos[i + 2] + 0.029);
      const delta = radius(large) - radius(small);
      assert.ok(delta >= -1e-6);
      peak = Math.max(peak, delta);
      assert.equal(long.pos[i + 1], original[i + 1]);
    }
    assert.ok(peak > 0.001, part.name + " failed to resize");
  }
  assert.deepEqual(guide.pos, original);
});

test("Every pin label and frame round-trips, including the last angle", () => {
  for (const n of [6, 7]) {
    const frames = Array.from({ length: n }, (_, i) => Buffer.alloc(i * 29 + 4, i + 61));
    assert.deepEqual(decodeGroup(encode(frames)), frames);
    const damaged = encode(frames).subarray(0, -1);
    assert.throws(() => decodeGroup(damaged));
  }
  const length = labelSize[0] * labelSize[1];
  const runs = Buffer.alloc(3 * Math.ceil(length / 65535));
  for (let k = 0; k < runs.length; k += 3) {
    runs[k] = 29;
    runs.writeUInt16LE(Math.min(65535, length - (k / 3) * 65535), k + 1);
  }
  assert.ok(unpack(runs).every((v) => v === 29));
  assert.throws(() => unpack(runs.subarray(0, -3)));
});
function hairSprings(bytes) {
  return readAvatar(bytes).doc.extensions.VRMC_springBone.springs.filter((s) => s.name?.startsWith("Mazat_Hair_"));
}
test("The pilot is isolated, the profile survives export and motion can be disabled", async () => {
  const k = "curtain",
    draft = prepare(k);
  const p = () => character(k);
  const orig = await exportCut(p());
  // These guides now ship. A fresh build should match the release and a
  // real edit should affect the experiment alone.
  const fresh = await compile(draft, p());
  assert.equal(rigAudit(fresh).fingerprint, rigAudit(orig).fingerprint);
  draft.guide.pos = draft.guide.pos.map((v, i) => i % 3 === 0 ? v * 1.02 : v);
  const trial = await compile(draft, p());
  const after = await exportCut(p());
  assert.equal(rigAudit(orig).fingerprint, rigAudit(after).fingerprint);
  assert.notEqual(rigAudit(trial).fingerprint, rigAudit(orig).fingerprint);
  assert.equal(metrics(trial).chains, metrics(orig).chains);
  assert.equal(rigAudit(trial).info.profile, catalog[k].base);
  assert.deepEqual(rigAudit(trial).idle, []);
  const still = p();
  still.detailed.hairMotion = "off";
  const raw = await compile(draft, still);
  assert.equal(hairSprings(raw).length, 0);
  assert.equal(rigAudit(raw).info.profile, catalog[k].base);
});

test("Explicit spring settings retain the editor's stiffness and drag", async () => {
  for (const [k, setting] of [
    ["afro", "subtle"],
    ["side", "expressive"],
    ["layers", "natural"],
  ]) {
    const p = character(k);
    p.detailed.hairMotion = setting;
    const curves = (bytes) =>
      hairSprings(bytes).map((s) => [s.name, s.joints.map((j) => [j.stiffness, j.dragForce])]);
    const expected = curves(await exportCut(structuredClone(p)));
    const raw = await compile(prepare(k), p);
    assert.deepEqual(curves(raw), expected);
    assert.deepEqual(rigAudit(raw).idle, []);
  }
});

test("Fitted headwear holds the crown and leaves the exposed tail animated", async () => {
  const p = character("sides");
  p.hat = "cap";
  const raw = await compile(prepare("sides"), p);
  metrics(raw);
  const rig = readAvatar(raw),
    frame = scalpFrame(rig);
  const a = mesh(rig.doc).attributes,
    pos = stream(rig, a.POSITION);
  const j = stream(rig, a.JOINTS_0),
    w = stream(rig, a.WEIGHTS_0);
  let covered = 0,
    free = 0;
  for (let i = 0; i < pos.length; i += 3) {
    const y = (pos[i + 1] - frame.delta[1]) / frame.scale;
    if (y > 1.532) {
      covered++;
      assert.equal(j[(i * 4) / 3], frame.joint);
      assert.equal(w[(i * 4) / 3], 1);
    } else if (y < 1.4 && w[(i * 4) / 3 + 1] > 0.001) free++;
  }
  assert.ok(covered > 100 && free > 100);
});
test("Each gathered section follows its fastening, including high and paired ties", async () => {
  const { fastening } = await import("./sweep.mjs");
  const singles = ["twinbraids", "braidcrop", "sides", "bun", "warrior"];
  for (const k of [...singles, "double", "twintails", "shorttails"]) {
    const { h, crown } = design(k);
    const { width, depth } = fastening(h, k === "shorttails");
    assert.equal(width === 0, singles.includes(k), k);
    const target = ([x, z]) => Math.hypot(Math.abs(x) - width, z + depth);
    const rear = crown.map(([, , path]) => path).filter((path) => path.at(-1)[1] < -30);
    assert.ok(rear.length >= 4, k);
    for (const path of rear) {
      const end = path.at(-1);
      // End every stroke in or immediately beside the gathered bundle.
      assert.ok(target(end) < 31 && target(end) < target(path[0]), k);
      if (!width)
        assert.ok(
          path.every(([, z]) => z >= -depth),
          k + " through tie",
        );
      else {
        assert.ok(Math.abs(end[0]) > width * 0.9, k);
        assert.ok(
          path.slice(1).every(([x]) => x * end[0] > 0),
          k + " crosses part",
        );
      }
    }
  }
});

test("Curved Bob keeps a continuous fringe without the two centre points", () => {
  const { h, rows } = design("curve");
  const edge = [];
  for (const side of [-1, 1]) {
    const accent = "center point " + side;
    assert.ok(h.omitted.has(accent));
    assert.ok(!h.strokes.has(accent) && !rows.some((r) => r.name === accent));
    let coverage = 0;
    for (let j = 0; j < 2; j++) {
      const p = h.data["edge " + side + " " + j].el;
      const xs = [];
      for (let i = p.start + p.n * p.stride; i < p.start + (p.n + 1) * p.stride; i += 3) {
        xs.push(h.pos[i] * side);
        edge.push(h.pos[i + 1]);
      }
      assert.ok(Math.min(...xs) <= coverage + 0.5);
      coverage = Math.max(...xs);
    }
    assert.ok(coverage > 36);
  }
  assert.ok(Math.max(...edge) - Math.min(...edge) < 3, "projecting fringe tip");
  assert.ok(h.pos.every(Number.isFinite));
});
