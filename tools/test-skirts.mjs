import assert from "node:assert/strict";
import { test } from "node:test";
import { Euler, MathUtils, Quaternion } from "three";
import { readAvatar } from "../src/avatar.js";
import { detailedStarter } from "../src/catalog.js";
import { compose } from "../src/compose.js";
import { detailedSettings } from "../src/detailed/settings.js";
import { stream } from "../src/fit.js";
import { load } from "./shirt-model.mjs";
import { limits, needsReview, scoreSkirt, skirtPoses, skirtRig } from "./skirt-poses.mjs";

const library = JSON.parse(new TextDecoder().decode(await load("index.json")));
const clips = await skirtPoses();
const poses = clips.filter(({ label }) =>
  ["Bind", "Breathing", "Relaxed idle", "Standing", "Walk"].includes(label));

// Exercise pure humanoid rotations without depending on the editor's clips
// or the relaxed preview. Cover one knee turning in and both knees together.
const rotation = (...angles) => new Quaternion().setFromEuler(new Euler(...angles.map(MathUtils.degToRad)));
const left = { leftUpperLeg: rotation(-17, -32, -9), leftLowerLeg: rotation(19, 0, -2) };
const right = { rightUpperLeg: rotation(-17, 32, 9), rightLowerLeg: rotation(19, 0, 2) };
poses.push(
  { label: "Left knee in", rotations: left },
  { label: "Right knee in", rotations: right },
  { label: "Both knees in", rotations: { ...left, ...right } },
);

test("Relaxed idle keeps the original timing, hips and upper body", async () => {
  const frames = await skirtPoses(true);
  const original = frames.filter((f) => f.label === "Breathing");
  const relaxed = frames.filter((f) => f.label === "Relaxed idle");
  assert.ok(original.length > 1);
  assert.equal(original.length, relaxed.length);
  const rest = new Quaternion();
  for (const [i, { rotations, frame }] of original.entries()) {
    assert.equal(relaxed[i].frame, frame);
    assert.ok(rotations.leftUpperLeg && rotations.rightUpperLeg && rotations.hips);
    for (const [name, q] of Object.entries(rotations)) {
      const actual = relaxed[i].rotations[name];
      if (/(Leg|Foot|Toes)$/.test(name)) {
        const angle = actual.clone().normalize().angleTo(rest);
        assert.ok(Math.abs(angle - 0.33 * q.clone().normalize().angleTo(rest)) < 0.0001, name);
      } else assert.deepEqual(actual, q);
    }
  }
});

function checkExport(bytes, label, dress) {
  const model = readAvatar(bytes);
  const { parts, joints, hip, knee } = skirtRig(model);
  const allowed = new Set(["hips", "leftUpperLeg", "rightUpperLeg", "leftLowerLeg", "rightLowerLeg"]
    .map((name) => joints[name]));
  let measured = 0;
  for (const q of parts) {
    const fabric = model.doc.materials[q.material].extras?.mazatFabric;
    if (dress ? !fabric?.key.startsWith(dress + ".") : !fabric?.skirt) continue;
    const p = stream(model, q.attributes.POSITION);
    const w = stream(model, q.attributes.WEIGHTS_0);
    const j = stream(model, q.attributes.JOINTS_0);
    for (const i of new Set(stream(model, q.indices))) {
      if (p[3 * i + 1] > hip.y || p[3 * i + 1] < knee.y) continue;
      for (let k = i * 4; k < i * 4 + 4; k++)
        if (w[k] > 0) assert.ok(allowed.has(j[k]), label + " uses a nonstandard skirt joint");
      measured++;
    }
  }
  assert.ok(measured > 10);
  const scores = scoreSkirt(bytes, poses, dress);
  for (const [i, score] of scores.entries()) {
    const { label: pose, frame } = poses[i];
    assert.ok(!needsReview(score), [label, pose, frame, JSON.stringify(score)].join(" "));
  }
}

test("Exported pleats, bell, fitted hem and dress hold together through inward turns, both idles and walk leads", async () => {
  for (const [id, body, preset] of [
    ["Bottoms-Circuit", "Female", "Athletic"],
    ["Bottoms-Camellia", "Female", "Hourglass"],
    ["Bottoms-Midi", "Male", "Heavyweight"],
    ["Onepiece-School", "Female", "Curvy"],
  ]) {
    const p = detailedStarter(body === "Male" ? "Rimor" : "Yvette-Proto");
    p.tints = {};
    p.detailed = detailedSettings(body, { preset });
    const dress = id.startsWith("Onepiece-") ? id : undefined;
    if (dress) {
      delete p.wear.Tops;
      delete p.wear.Bottoms;
      p.wear.Onepiece = id;
    } else p.wear.Bottoms = id;
    p.preserveFullBody = preset === "Heavyweight" || preset === "Hourglass";
    checkExport(await compose(p, library, load), id, dress);
  }
});

test("Original dresses and skirts hold together in both idles and cover both knees on a stride", async () => {
  const frames = clips.filter(({ label }) => ["Breathing", "Relaxed idle", "Walk", "Run"].includes(label));
  for (const [id, body, preset, full = false] of [
    ["Bottoms-Midi", "Female", "Athletic"],
    ["Bottoms-Pencil", "Female", "Slim"],
    ["Bottoms-Wrap", "Male", "Slim"],
    ["Onepiece-Court", "Female", "Curvy"],
    ["Onepiece-Riviera", "Female", "Hourglass"],
    ["Onepiece-Riviera", "Male", "Slim"],
    ["Onepiece-Matsuri", "Male", "Slim"],
    ["Onepiece-Lyric", "Male", "Athletic"],
    ["Onepiece-Cafe", "Male", "Slim"],
    ["Bottoms-BoxPleat", "Male", "Heavyweight", true],
    ["Bottoms-Pencil", "Female", "Curvy", true],
    ["Bottoms-Wrap", "Male", "Slim", true],
    ["Onepiece-Court", "Male", "Heavyweight", true],
  ]) {
    const p = detailedStarter(body === "Male" ? "Rimor" : "Yvette-Proto");
    p.detailed = detailedSettings(body, { preset });
    p.preserveFullBody = full;
    const dress = id.startsWith("Onepiece-") ? id : undefined;
    if (dress) {
      delete p.wear.Tops;
      delete p.wear.Bottoms;
      p.wear.Onepiece = id;
    } else {
      p.wear.Tops = "Tops-Apex";
      p.wear.Bottoms = id;
    }
    const scores = scoreSkirt(await compose(p, library, load), frames, dress);
    for (const [i, score] of scores.entries()) {
      const { label, frame } = frames[i];
      const ok = label === "Run" ? score.contact <= limits.contact : !needsReview(score);
      assert.ok(ok, [id, body, preset, full ? "full" : "standard", label, frame, JSON.stringify(score)].join(" "));
    }
  }
});

for (const skirt of ["Bottoms-Midi", "Bottoms-Midi"]) {
  test("Changing hips preserves preview and VRM parity for " + skirt, () => checkRefit(skirt));
}
test("Changing hips keeps the full-body pleat fit in sync with the VRM", () => checkRefit("Bottoms-BoxPleat", true));

async function checkRefit(skirt, full = false) {
  const p = detailedStarter("Yvette-Proto");
  p.tints = {};
  p.preserveFullBody = full;
  p.wear.Bottoms = skirt;
  let refit;
  await compose(p, library, load, null, (fn) => { refit = fn; });
  for (const hips of [32, -19, 32]) {
    p.detailed.values.hips = hips;
    const { patch } = await refit({ settings: p.detailed, ...p.values });
    const model = readAvatar(await compose(p, library, load));
    const node = model.doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const parts = model.doc.meshes[node.mesh].primitives;
    const index = parts.findIndex((q) => model.doc.materials[q.material].extras?.mazatFabric?.skirt);
    assert.ok(index >= 0);
    const live = patch.geometry[node.mesh][index];
    assert.equal(live.material, parts[index].material);
    for (const [key, attr] of Object.entries({
      position: "POSITION", normal: "NORMAL", skinWeight: "WEIGHTS_0", skinIndex: "JOINTS_0",
    })) {
      const stored = stream(model, parts[index].attributes[attr]);
      assert.equal(live.attributes[key].length, stored.length);
      assert.equal(live.attributes[key].findIndex((v, j) => v !== stored[j]), -1, key);
    }
  }
}
