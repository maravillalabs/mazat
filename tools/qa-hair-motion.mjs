// Exercise every cut with the same VRM solver as the
// editor. No display, texture decode, captured data or saved characters.
import { readFileSync } from "node:fs";
import { Bone, Euler, Group, Matrix4 } from "three";
import { springRig } from "../src/integration/vrm/springs.mjs";
import { compose } from "../src/compose.js";
import { detailedStarter, project, sculptStarter } from "../src/catalog.js";
import { selectCut } from "../src/hair.js";
import { bindMatrices } from "../src/sculpt.js";
import { stream } from "../src/fit.js";
import { readAvatar } from "../src/avatar.js";
import { fullCuts, hairMotionFor } from "../src/detailed/settings.js";
import { instance, fit, scalpFrame } from "../src/detailed/hair/wear.js";
import { loadGuide } from "../src/detailed/hair/guide.js";
import { bindLocks } from "../src/detailed/hair/bind.js";
import { springHair } from "../src/detailed/hair/motion.js";

const flags = new Set(process.argv.slice(2));
const full = flags.delete("--full"), verbose = flags.delete("--verbose");
const compact = flags.delete("--compact");
if (flags.size) throw Error("Usage: npm run qa:hair -- [--compact] [--full] [--verbose]");
const load = async (path) => new Uint8Array(readFileSync("public/library/" + path));
const lib = JSON.parse(new TextDecoder().decode(await load("index.json")));
const cuts = [...fullCuts.values()];

// Transform just the armature. The loader resolves actual VRMC_springBone
// joints, centers, collider groups and all local offsets in the document.
function rig(doc) {
  const world = new Group();
  const bones = doc.nodes.map((node) => {
    const b = new Bone();
    b.name = node.name;
    if (node.translation) b.position.fromArray(node.translation);
    if (node.rotation) b.quaternion.fromArray(node.rotation);
    if (node.scale) b.scale.fromArray(node.scale);
    return b;
  });
  doc.nodes.forEach((node, i) => node.children?.forEach((id) => bones[i].add(bones[id])));
  for (const i of doc.scenes[doc.scene ?? 0].nodes) world.add(bones[i]);
  world.updateMatrixWorld(true);
  const vrm = springRig(doc, bones);
  const humanoid = (id) => bones[doc.extensions.VRMC_vrm.humanoid.humanBones[id].node];
  const head = humanoid("head"), hips = humanoid("hips"), chest = humanoid("chest");
  const a = head.quaternion.clone(), b = chest.quaternion.clone(), c = hips.position.clone();
  return {
    bones,
    tick(t, dt) {
      // Look over the shoulder and back with a step and a small nod.
      const u = t > 1 ? 0 : Math.sin(Math.PI * t) ** 2;
      head.quaternion.setFromEuler(new Euler(-0.23 * u, 0.78 * u, 0.19 * u)).premultiply(a);
      chest.quaternion.setFromEuler(new Euler(0.09 * u, 0.3 * u, -0.08 * u)).premultiply(b);
      hips.position.copy(c);
      hips.position.x += 0.08 * u;
      hips.position.y += 0.026 * Math.sin(4 * Math.PI * t) * u;
      world.updateMatrixWorld();
      vrm.update(dt);
    },
  };
}

async function measure(doc, { skin, hairBind, skinIndex, skinWeight, position }, previous, fps) {
  const { bones, tick } = rig(doc);
  const entries = skin.joints.map((i) => bones[i]);
  const inverse = entries.map((_, j) => new Matrix4().fromArray(hairBind, j * 16));
  const mapping = skin.joints.map((node) => {
    let b = bones[node];
    while (b.name.startsWith("Mazat_Hair_")) b = b.parent;
    // A compact export can omit an unweighted parent from the skin.
    // Use its actual rest transform as a reference for this test only.
    if (!previous && !entries.includes(b)) {
      entries.push(b);
      inverse.push(b.matrixWorld.clone().invert());
    }
    return entries.indexOf(b);
  });
  const drivers = new Map();
  const moving = [];
  for (let j = 0; j < skinIndex.length; j += 4) {
    let dynamic = false;
    const delta = new Map();
    let total = 0;
    for (let k = j; k < j + 4; k++) {
      const slot = skinIndex[k], w = skinWeight[k], p = mapping[slot];
      if (!(p >= 0 && w >= 0)) throw Error("Invalid joint or weight");
      if (slot !== p && w) {
        dynamic = true;
        drivers.set(slot, p);
      }
      total += w;
      if (previous) {
        const old = previous.index[k];
        delta.set(old, (delta.get(old) || 0) - previous.weight[k]);
        delta.set(p, (delta.get(p) || 0) + w);
      }
    }
    if (Math.abs(total - 1) > 0.0001 || [...delta.values()].some((x) => Math.abs(x) > 1e-6))
      throw Error("Spring changed the no-physics drape");
    if (dynamic) moving.push(j);
  }
  if (!moving.length) throw Error("No moving vertices");
  const diff = entries.map(() => new Float64Array(16)), a = new Matrix4(), b = new Matrix4();
  const active = Array.from(drivers);
  function deviation() {
    // Cancel each joint's normal animation. What remains is the visible
    // travel due solely to inertia, in millimetres.
    for (const [j, parent] of active) {
      a.multiplyMatrices(entries[j].matrixWorld, inverse[j]);
      b.multiplyMatrices(entries[parent].matrixWorld, inverse[parent]);
      for (let k = 0; k < 16; k++) diff[j][k] = a.elements[k] - b.elements[k];
    }
    let max = 0;
    for (const j of moving) {
      const i = (j / 4) * 3, x = position[i], y = position[i+1], z = position[i+2];
      let dx = 0, dy = 0, dz = 0;
      for (let k = j; k < j + 4; k++) {
        const w = skinWeight[k], m = diff[skinIndex[k]];
        dx += w * (m[0]*x + m[4]*y + m[8]*z + m[12]);
        dy += w * (m[1]*x + m[5]*y + m[9]*z + m[13]);
        dz += w * (m[2]*x + m[6]*y + m[10]*z + m[14]);
      }
      max = Math.max(max, dx*dx + dy*dy + dz*dz);
    }
    return 1000 * Math.sqrt(max);
  }
  let peak = 0;
  tick(0, 1 / fps);
  const rest = deviation();
  for (let i = 1; i <= 2 * fps; i++) {
    tick(i / fps, 1 / fps);
    if (i < fps * 1.25 && i % Math.max(1, fps / 15) === 0) peak = Math.max(peak, deviation());
  }
  const added = previous ? skin.joints.length - previous.count : mapping.filter((p, i) => i !== p).length;
  return { rest, peak, settled: deviation(), driven: drivers.size, added };
}

const cases = [["auto", 0, 0, 60]];
if (full) cases.push(
  ["auto", 0, 0, 30], ["auto", 0, 0, 120],
  ["natural", 0, 0, 60],
  ["natural", 0, 0, 30], ["natural", 0, 0, 120],
  ["subtle", 0, 0, 60], ["expressive", 0, 0, 60], ["dynamic", 0, 0, 60],
  ["auto", -100, -100, 30], ["auto", 100, 100, 60],
  ["subtle", -100, -100, 30], ["expressive", 100, 100, 60],
);
let count = 0, high = 0, settled = 0, flagged = 0, maxDrift = 0;
function stable(r) {
  return r.rest < 0.01 && r.peak > 0.01 && r.peak < 90 && r.settled < 1;
}
function record(r, ok, ...label) {
  if (verbose || !ok)
    console.log(...label, r.driven + "/" + r.added, ...[r.rest, r.peak, r.settled].map((v) => v.toFixed(3)));
  count++;
  if (!ok) flagged++;
  high = Math.max(high, r.peak);
  settled = Math.max(settled, r.settled);
}
// The compact builds retarget and reduce the mesh after fitting. Reload the
// final file so offsets, pruned joints and weights come from that export.
async function checkCompact(build, id, row) {
  const p = build === "Chibi" ? project(id, true) : sculptStarter(id);
  p.build = build;
  selectCut(p, row.id);
  const model = readAvatar(await compose(p, lib, load));
  const { doc } = model, node = doc.nodes.find((n) => n.name === "Hair");
  const skin = doc.skins[node.skin];
  const hair = doc.meshes[node.mesh].primitives.find((q) => q.extras?.mazatDesign?.role === "hair");
  const a = hair.attributes;
  const arrays = {
    skin, hairBind: bindMatrices(model, skin), position: stream(model, a.POSITION),
    skinIndex: stream(model, a.JOINTS_0), skinWeight: stream(model, a.WEIGHTS_0),
  };
  const peaks = [];
  for (const fps of full ? [30, 60, 120] : [60]) {
    const r = await measure(doc, arrays, null, fps);
    peaks.push(r.peak);
    const drift = Math.max(...peaks) - Math.min(...peaks);
    maxDrift = Math.max(maxDrift, drift);
    record(r, stable(r) && drift < 3, build, id, row.id, row.label, fps);
  }
}
for (const id of ["Yvette-Proto", "Rimor"]) {
  if (compact) {
    for (const build of ["Chibi", "PS2"])
      for (const row of cuts) await checkCompact(build, id, row);
    continue;
  }
  const p = detailedStarter(id);
  p.detailed.hairMotion = "off";
  const model = readAvatar(await compose(p, lib, load));
  const frame = scalpFrame(model);
  for (const row of cuts) {
    const guide = await loadGuide(row.id, load);
    const peaks = {}, neutral = new Map();
    function fitted(mesh, hairMotion) {
      const doc = structuredClone(model.doc);
      const arrays = fit(mesh, frame);
      const recipe = { ...p, detailed: { ...p.detailed, hairMotion } };
      springHair({ ...model, doc }, frame, row, mesh, arrays, recipe);
      bindLocks(doc, frame, mesh, arrays, recipe);
      return { doc, arrays };
    }
    for (const [motion, hairLength, hairVolume, fps] of cases) {
      const mesh = instance(guide, { hairLength, hairVolume });
      const key = [hairLength, hairVolume].join();
      if (!neutral.has(key)) {
        const { doc, arrays } = fitted(mesh, "off");
        if (doc.nodes.length !== model.doc.nodes.length || arrays.hairBind)
          throw Error("Disabled hair motion added joints " + row.id);
        neutral.set(key, {
          count: doc.skins[frame.node.skin].joints.length,
          index: arrays.skinIndex, weight: arrays.skinWeight,
        });
      }
      const previous = neutral.get(key);
      const { doc, arrays } = fitted(mesh, motion);
      const r = await measure(doc, arrays, previous, fps);
      let ok = stable(r);
      if (!hairLength && !hairVolume) {
        // Only compare identical cuts. Length and volume affect travel too.
        if (fps === 60) {
          peaks[motion] = [r.peak];
          ok &&= r.driven === r.added;
          if (motion === hairMotionFor(row.id)) ok &&= Math.abs(r.peak - peaks.auto[0]) < 1e-6;
          if (motion === "subtle") ok &&= r.peak < peaks.natural[0];
          if (motion === "expressive") ok &&= r.peak > peaks.natural[0];
          if (motion === "dynamic") ok &&= r.peak > peaks.expressive[0];
        } else {
          peaks[motion].push(r.peak);
          const drift = Math.max(...peaks[motion]) - Math.min(...peaks[motion]);
          maxDrift = Math.max(maxDrift, drift);
          ok &&= drift < 3;
        }
      }
      record(r, ok, id, row.id, row.label, motion, fps, hairLength, hairVolume);
    }
  }
}
if (full) console.log("Largest change in peak travel across 30, 60 and 120 fps", maxDrift.toFixed(2), "mm.");
console.log(count, "fits. Peak", high.toFixed(2), "mm. After settling", settled.toFixed(3), "mm.", flagged, "to review.");
if (flagged) process.exitCode = 1;
