import { test } from "node:test";
import { printCuts, prints, printFile, setPrint } from "../src/patterns.js";
import { Matrix4, Quaternion, Ray, Triangle, Vector3 } from "three";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decode, encode } from "fast-png";
import { markings } from "../src/markings.js";
import {
  wardrobeCatalog,
  setFabricTexture,
  normalizeOutfit,
  rackEntries,
  finishes,
} from "../src/wardrobe.js";
import { bald, hairRack, normalizeHair } from "../src/hair.js";
import { selectPiece } from "../src/pieces.js";
import { brows, project, detailedStarter, findModel, sculptStarter, validate } from "../src/catalog.js";
import { traits, singleEyewear, validateTraits, commsFor, fitFaceGear, neckWrap } from "../src/traits.js";
import { compose, editableParts, imageAt } from "../src/compose.js";
import { readAvatar } from "../src/avatar.js";
import { fitBrows, stream } from "../src/fit.js";
import { bindMatrices, resculpt, sculptSource } from "../src/sculpt.js";
import { physiques } from "../src/physiques.js";
import { loadRig } from "../src/rig.js";
import { templates, fromTemplate } from "../src/templates.js";

const load = async (name) =>
  new Uint8Array(
    await readFile(new URL("../public/library/" + name, import.meta.url)),
  );
const lib = JSON.parse(new TextDecoder().decode(await load("index.json")));
const catalog = wardrobeCatalog(
  JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))),
);

// Every current finish is discoverable without a saved selection.
function rackCut(id, body) {
  const row = catalog.find(r => r.id === id);
  assert.ok(row, id);
  const rack = rackEntries(catalog, row.slot, body);
  const discoverable = rack.some(tile => finishes(catalog, tile, body).includes(row));
  assert.ok(rackEntries(catalog, row.slot, body, id).includes(row), body + " selected " + id);
  assert.ok(!row.hidden && discoverable, body + " current " + id);
  return row;
}

function fabricStreams(model, key) {
  const q = model.doc.meshes.flatMap(m => m.primitives).find(q =>
    model.doc.materials[q.material].extras?.mazatFabric?.key === key);
  assert.ok(q, key);
  return Object.fromEntries(Object.entries(q.attributes).map(([k, i]) => [k, stream(model, i)]));
}

test("the crew tee keeps each side of its sleeve seams together under animation", async () => {
  const id = "Tops-Crew";
  for (const base of ["Yvette-Proto", "Rimor"]) {
    const p = detailedStarter(base);
    selectPiece(p, "Tops", id, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const g = fabricStreams(model, id + ".0");
    const positions = g.POSITION, seams = new Map();
    const joined = [0, 0];
    for (let k = 0; k < positions.length; k += 3) {
      const x = Math.abs(positions[k]);
      if (positions[k + 1] < 1.083 || x < 0.062 || x > 0.301) continue;
      const key = Array.from(positions.subarray(k, k + 3), v => Math.round(v * 1e5)).join();
      const j = (k / 3) * 4;
      const bind = [...g.JOINTS_0.subarray(j, j + 4), ...g.WEIGHTS_0.subarray(j, j + 4)];
      if (seams.has(key)) {
        assert.deepEqual(bind, seams.get(key), base + ": " + key);
        joined[Number(positions[k] > 0)]++;
      } else seams.set(key, bind);
    }
    assert.ok(joined.every(n => n > 5), base);
  }
});

test("hardware on trousers, shoes and overalls has a single rigid binding per mount", async () => {
  for (const [base, rig] of [["Yvette-Proto", "Astrid"], ["Rimor", "Rimor"]]) {
    const p = detailedStarter(base);
    p.detailed.preset = rig === "Astrid" ? "Hourglass" : "Muscular";
    if (rig === "Astrid") p.detailed.values.bust = 700;
    for (const id of ["Bottoms-Tailored", "Shoes-Penny", "Onepiece-Overalls"]) {
      selectPiece(p, id.split("-")[0], id, catalog);
      const model = readAvatar(await compose(p, lib, load));
      const g = fabricStreams(model, id + ".0");
      const mounts = catalog.find(r => r.id === id).parts[0][rig].mounts;
      assert.ok(mounts.length > 0);
      for (const [i, end] of mounts) {
        assert.ok(i >= 0 && end - i >= 3 && end * 3 <= g.POSITION.length);
        for (let j = i + 1; j < end; j++)
          for (const a of [g.JOINTS_0, g.WEIGHTS_0])
            assert.deepEqual(a.subarray(j * 4, j * 4 + 4), a.subarray(i * 4, i * 4 + 4), id);
      }
    }
  }
});

test("long sleeves enclose both forearms on the original rigs", async () => {
  // Current cuffs stop above the wrist. The last fully enclosed section is
  // measured from the elbow toward the hand, independently of mesh bounds.
  for (const [p, id, cuff = 0.9] of [
    [fromTemplate("pip"), "Tops-Cloud", 0.82],
    [sculptStarter("Astrid"), "Tops-Point", 0.88],
    [sculptStarter("Rimor"), "Tops-Prefect", 0.84],
    [sculptStarter("Astrid"), "Tops-Loom", 0.88],
    [{ ...sculptStarter("Yvette-Proto"), build: "PS2" }, "Tops-Point", 0.88],
    [{ ...sculptStarter("Rimor"), build: "PS2" }, "Tops-Prefect", 0.84],
    [{ ...sculptStarter("Yvette-Proto"), build: "Chibi" }, "Tops-Loom", 0.82],
  ]) {
    if (id === "Tops-Cloud") assert.equal(p.wear.Tops, id);
    else selectPiece(p, "Tops", id, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const body = doc.nodes.find(n => n.name === "Body" && n.mesh !== undefined);
    const skin = doc.skins[body.skin], binds = bindMatrices(model, skin);
    const joint = (name) => {
      const node = doc.extensions.VRMC_vrm.humanoid.humanBones[name].node;
      return new Vector3().setFromMatrixPosition(
        new Matrix4().fromArray(binds, skin.joints.indexOf(node) * 16).invert(),
      );
    };
    const arm = [], sleeve = [];
    for (const q of doc.meshes[body.mesh].primitives) {
      const m = doc.materials[q.material];
      const faces = /_Body_\d+_SKIN/.test(m.name) ? arm :
        m.extras?.mazatFabric?.slot === "Tops" ? sleeve : null;
      if (!faces) continue;
      const pos = stream(model, q.attributes.POSITION), idx = stream(model, q.indices);
      const points = Array.from({ length: pos.length / 3 }, (_, i) => new Vector3().fromArray(pos, 3 * i));
      for (let i = 0; i < idx.length; i += 3)
        faces.push(new Triangle(points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]));
    }
    // Sample both sleeves in the exported T-pose, including the transition to the hand.
    const ray = new Ray(), hit = new Vector3();
    const radius = (faces) => {
      let far = 0;
      for (const { a, b, c } of faces)
        if (ray.intersectTriangle(a, b, c, false, hit))
          far = Math.max(far, hit.distanceTo(ray.origin));
      return far;
    };
    for (const side of ["left", "right"]) {
      const elbow = joint(side + "LowerArm"), hand = joint(side + "Hand");
      for (const f of [0.3, 0.5, 0.7, 0.82, 0.84, 0.86, 0.88, 0.9, 0.95, 1]) {
        ray.origin.lerpVectors(elbow, hand, f);
        for (let k = 0; k < 16; k++) {
          const angle = k * Math.PI / 8;
          ray.direction.set(0, Math.cos(angle), Math.sin(angle));
          const bare = radius(arm), clothed = radius(sleeve);
          if (cuff < 0.9 && f >= 0.95) assert.equal(clothed, 0, id + " covered the wrist");
          if (f > cuff && !clothed) continue;
          assert.ok(bare > 0 && clothed > bare, [id, p.build, side, f, k, bare, clothed].join(" "));
        }
      }
    }
  }
});

test("a PNG stays on its own panel and is cleared when a different cut replaces it", async () => {
  const id = "Shoes-Kickflip", key = id + ".0";
  const p = detailedStarter("Yvette-Proto");
  selectPiece(p, "Shoes", id, catalog);
  p.textures[23] = "old";
  const png = Buffer.from(encode({
    width: 1, height: 1, data: Uint8Array.of(21, 131, 83, 255), channels: 4,
  })).toString("base64");
  setFabricTexture(p, key, 23, png, catalog);
  assert.ok(!p.textures[23]);
  const model = readAvatar(await compose(p, lib, load));
  const ix = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === key);
  assert.ok(ix >= 0);
  assert.deepEqual([...decode(imageAt(model, ix)).data.slice(0, 3)], [21, 131, 83]);
  selectPiece(p, "Shoes", "Shoes-Penny", catalog);
  assert.ok(!p.textures[key]);
  selectPiece(p, "Shoes", id, catalog);
  assert.ok(!p.textures[key]);
});

test("pleats and their dye masks share high resolution UV atlases", async () => {
  for (const id of ["Bottoms-Circuit", "Bottoms-BoxPleat"]) {
    const row = catalog.find(r => r.id === id);
    const atlas = decode(await load(lib.solar[row.parts[0].map]));
    const zone = decode(await load("pieces/" + row.zone.file));
    assert.ok(atlas.width >= 1024 && atlas.height >= 512, id);
    assert.deepEqual([zone.width, zone.height], [atlas.width, atlas.height]);
    for (const dye of [1, 2, 3]) assert.ok(zone.data.includes(dye), id);
  }
});

test("poncho and lace panels have normalized weights without finger joints", async () => {
  const p = sculptStarter("Yvette-Proto");
  selectPiece(p, "Outerwear", "Outerwear-Harbor", catalog);
  selectPiece(p, "Bottoms", "Bottoms-Camellia", catalog);
  const model = readAvatar(await compose(p, lib, load));
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body");
  const bones = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
  let checked = 0;
  for (const q of doc.meshes[body.mesh].primitives) {
    const info = doc.materials[q.material].extras?.mazatFabric;
    if (!info || !["Bottoms", "Outerwear"].includes(info.slot)) continue;
    const weights = stream(model, q.attributes.WEIGHTS_0);
    const joints = stream(model, q.attributes.JOINTS_0);
    for (const i of new Set(stream(model, q.indices))) {
      let sum = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) {
        sum += weights[j];
        if (weights[j] > 0)
          assert.doesNotMatch(bones[joints[j]], /Thumb|Finger|Hand/);
      }
      assert.ok(Math.abs(sum - 1) < 0.001);
    }
    checked++;
  }
  assert.equal(checked, 2);
});

test("the pullover hoodie clears strides with ordinary skinning and a close hem", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses();
  for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top: "Tops-Cloud", bottom: "Bottoms-Denim" });
    assert.deepEqual(model.rolls, []);
    for (const { slot, weights, indices, tri, pos } of model.parts) {
      let hem = 0, waist = 0;
      const bottom = Array.from(tri).reduce((y, i) => Math.min(y, pos[3 * i + 1]), Infinity);
      for (const i of new Set(tri)) {
        const y = pos[3*i+1];
        if (y < bottom + 0.022) hem = Math.max(hem, Math.abs(pos[3*i]));
        if (y >= bottom + 0.035 && y < bottom + 0.085) waist = Math.max(waist, Math.abs(pos[3*i]));
        let total = 0;
        for (let k = 4 * i; k < 4 * i + 4; k++) {
          assert.ok(indices[k] < model.binds.length / 16 && weights[k] >= 0);
          total += weights[k];
        }
        assert.ok(Math.abs(total - 1) < 0.001);
      }
      if (slot === "Tops") assert.ok(hem > 0 && hem < waist * 1.14, body + " flared hem");
    }
    const enabled = sweep(model, frames);
    for (const [i, frame] of frames.entries()) {
      if (["Bind", "Walk", "Standing", "Crossed idle", "Run", "Strafe"].includes(frame.label))
        assert.ok(enabled[i] <= 10, body + " " + frame.label);
    }
  }
});

test("the crew tee covers the underarms in export without clipping off the hands", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses(true);
  for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top: "Tops-Crew", bottom: "Bottoms-Denim", arms: true });
    const skin = model.parts.find(p => p.slot === "Skin");
    assert.ok(skin.tri.some(i => skin.pos[3*i] > 0.55));
    assert.ok(skin.tri.some(i => skin.pos[3*i] < -0.55));
    // Distinguish sleeve poke-through from the arm naturally coming
    // into contact with the chest. Use the same rest-space neighborhood
    // as the coverage baker for poses with the arms lowered.
    for (const frame of frames.filter(f => ["Bind", "Standing", "Breathing"].includes(f.label))) {
      let near = 0;
      const [contact] = sweep(model, [frame], (u, v, separation) => {
        if (separation < 0.07) near++;
      });
      if (frame.label === "Bind") assert.equal(contact, 0);
      assert.equal(near, 0, body + " " + frame.label);
    }
  }
});

test("current tees and halter clear the arms from T-pose to A-pose on both rigs", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { sweep } = await import("./shirt-poses.mjs");
  // Beyond an A-pose the lowered upper arm can touch the side of the
  // torso. Measure underarm clearance before that contact starts.
  const arm = degrees => new Quaternion().setFromAxisAngle(
    new Vector3(0, 0, 1), degrees * Math.PI / 180,
  );
  const frames = [0, 15, 30, 45].map(degrees => ({
    degrees,
    rotations: { leftUpperArm: arm(-degrees), rightUpperArm: arm(degrees) },
  }));
  for (const body of ["Female", "Male"]) for (const top of ["Tops-Crew", "Tops-Scoop", "Tops-Iris"]) {
    const model = await capture({ body, top, bottom: "Bottoms-Denim", arms: true });
    const skin = model.parts.find(p => p.slot === "Skin");
    for (const sign of [-1, 1])
      assert.ok(skin.tri.some(i => sign * skin.pos[3 * i] > 0.55), body + " " + top + " hand");
    const scores = sweep(model, frames);
    assert.equal(scores[0], 0, body + " " + top + " bind");
    frames.forEach(({ degrees }, i) =>
      assert.ok(scores[i] <= 10, [body, top, degrees + " degrees", scores[i] + " mm"].join(" ")),
    );
  }
});

test("every top has a motion mask on both rigs, including finishes", async () => {
  const { shirtContact } = await import("../src/shirt-fit.js");
  for (const row of catalog.filter(r => r.slot === "Tops"))
    for (const rig of ["Astrid", "Rimor"])
      assert.equal(typeof shirtContact([row], rig), "function", rig + " " + row.id);
});

test("soccer jerseys and current starter tops clear waistbands in exported idle and stride poses", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(({ label }) =>
    ["Bind", "Crossed idle", "Standing", "Walk", "Run", "Strafe"].includes(label),
  );
  for (const [top, bottom] of [
    ["Tops-Hoops", "Bottoms-Sport"],
    ["Tops-Striker", "Bottoms-Denim"],
    ["Tops-Iris", "Bottoms-Denim"],
    ["Tops-Cloud", "Bottoms-Track"],
  ]) for (const body of ["Female", "Male"]) {
    const model = await capture({ body, top, bottom });
    const scores = sweep(model, frames);
    frames.forEach(({ label, frame }, i) =>
      assert.ok(scores[i] <= 10, body + " " + top + " " + label + " frame " + frame),
    );
  }
});

test("the racing jersey retains torso skin between its openings", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const model = await capture({
    body: "Female", top: "Tops-Apex", bottom: "Bottoms-Denim", torso: true,
  });
  const { pos, tri, uv, png } = model.parts.find(p => p.slot === "Skin");
  const { data, width, height, channels } = decode(png);
  const bands = [[0.9, 1.02], [1.02, 1.15], [1.15, 1.3]].map(([a, b]) => ({ a, b, visible: 0, total: 0 }));
  for (let i = 0; i < tri.length; i += 3) {
    const ids = tri.subarray(i, i + 3);
    const avg = (a, stride, offset) =>
      ids.reduce((sum, k) => sum + a[k * stride + offset], 0) / 3;
    const y = avg(pos, 3, 1);
    if (y < 0.9 || y > 1.3 || Math.abs(avg(pos, 3, 0)) > 0.14) continue;
    const col = Math.floor(avg(uv, 2, 0) * width);
    const row = Math.floor(avg(uv, 2, 1) * height);
    const band = bands.find(({ a, b }) => y >= a && y <= b);
    band.total++;
    if (channels === 3 || data[4 * (row * width + col) + 3] >= 128) band.visible++;
  }
  // Test each band of the torso independently of a particular triangle count.
  for (const band of bands)
    assert.ok(band.total > 0 && band.visible >= band.total * 0.5, JSON.stringify(band));
});

test("full body keeps skin indices and alpha, even under the seamless suit", async () => {
  const skin = async (recipe) => {
    const model = readAvatar(await compose(recipe, lib, load));
    const { doc } = model;
    const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const mesh = doc.meshes[node.mesh].primitives.find((p) =>
      /_Body_\d+_SKIN/.test(doc.materials[p.material].name));
    const image = decode(imageAt(model, mesh.material));
    return {
      indices: stream(model, mesh.indices).slice(),
      transparent: image.channels === 4 && image.data.some((a, i) => i % 4 === 3 && a < 128),
    };
  };
  for (const base of ["Astrid", "Rimor"]) {
    const p = sculptStarter(base);
    p.tints = {};
    p.wear.Tops = "Tops-Apex";
    p.wear.Bottoms = "Bottoms-Denim";
    if (base === "Rimor") p.wear.InnerTop = "InnerTop-Unitard";
    const reference = await skin({ ...p, outfit: "none", wear: {} });
    const normal = await skin(p);
    assert.ok(normal.transparent || normal.indices.length < reference.indices.length);
    assert.deepEqual(await skin({ ...p, preserveFullBody: true }), {
      indices: reference.indices,
      transparent: false,
    });
    assert.deepEqual(await skin(p), normal, "switching back must restore the fitted export");
    assert.throws(() => validate({ ...p, preserveFullBody: "false" }, lib), /body export/);
  }
});

test("the long open coat keeps the exposed trouser inseam on both rigs", async () => {
  const { capture } = await import("./shirt-model.mjs");
  for (const body of ["Female", "Male"]) {
    const pants = async top => {
      const model = await capture({ body, top, bottom: "Bottoms-Denim" });
      return model.parts.find(p => p.slot === "Bottoms");
    };
    const reference = await pants("Tops-Rally");
    const coat = await pants("Tops-Trench");
    const faces = new Set();
    for (let i = 0; i < coat.tri.length; i += 3)
      faces.add(coat.tri.subarray(i, i + 3).join(","));
    const scale = body === "Male" ? 1.17 : 1;
    let checked = 0;
    for (let i = 0; i < reference.tri.length; i += 3) {
      const face = reference.tri.subarray(i, i + 3);
      if (!face.every(k => {
        const [x, y, z] = reference.pos.subarray(3 * k, 3 * k + 3);
        return Math.abs(x) < scale * 0.05 && y > scale * 0.68 && y < scale * 0.78 && z > -0.015 * scale;
      })) continue;
      assert.ok(faces.has(face.join(",")), body + " missing inseam " + face);
      checked++;
    }
    assert.ok(checked > 0, body + " inseam samples");
  }
});

test("the blazer covers the wrists and keeps its sleeves clear on both rigs", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = await poses(true);
  for (const body of ["Female", "Male"]) {
    const scale = body === "Male" ? 1.17 : 1;
    const model = await capture({ body, top: "Tops-Prefect", bottom: "Bottoms-Denim", arms: true });
    const shirt = model.parts.find(p => p.slot === "Tops");
    for (const sign of [-1, 1])
      assert.ok(shirt.tri.some(i => sign * shirt.pos[i * 3] > 0.47), body + " cuffs");
    sweep(model, frames).forEach((score, i) =>
      assert.ok(score <= 10, body + " " + frames[i].label + " contact " + score));
  }
});

test("the school blazer and blouse clear the waistband on a stride", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(f => ["Walk", "Run"].includes(f.label));
  for (const top of ["Tops-Prefect", "Tops-Point"]) {
    const model = await capture({ body: "Male", top, bottom: "Bottoms-Denim" });
    const scores = sweep(model, frames);
    for (const [i, f] of frames.entries())
      assert.ok(scores[i] <= 10, top + " " + f.label + " frame " + f.frame);
  }
});

test("shirt fronts stay on their own side when thighs cross in the breathing idle", async () => {
  const clips = JSON.parse(new TextDecoder().decode(await load("motion/index.json")));
  const clip = clips.find((c) => c.id === "kawaii-idle-01");
  const data = new Float32Array((await load("motion/" + clip.id + ".bin")).buffer);
  const stride = (clip.bones.length + Number(clip.offset)) * 4;
  for (const [base, top] of [
    ["Ella", "Tops-Trench"],
    ["Ella", "Tops-Jade"],
    ["Rimor", "Tops-Trench"],
  ]) {
    const p = sculptStarter(base);
    p.wear = { Tops: top, Bottoms: "Bottoms-Denim" };
    p.tints = {};
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const body = doc.nodes.find((n) => n.name === "Body");
    const skin = doc.skins[body.skin];
    const binds = bindMatrices(model, skin);
    // Work in pelvis space. Only the two thigh rotations can fold the
    // centre of the hem across itself, regardless of the parent's pose.
    const legs = new Map();
    for (const bone of ["leftUpperLeg", "rightUpperLeg"]) {
      const index = skin.joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[bone].node);
      const pivot = new Vector3().setFromMatrixPosition(
        new Matrix4().fromArray(binds, index * 16).invert(),
      );
      const rotation = new Quaternion().fromArray(data, 30 * stride + 4 * clip.bones.indexOf(bone));
      legs.set(index, { pivot, rotation });
    }
    const { x: radius, y: height } = legs.values().next().value.pivot;
    let checked = 0;
    for (const q of doc.meshes[body.mesh].primitives) {
      if (doc.materials[q.material].extras?.mazatFabric?.slot !== "Tops") continue;
      const pos = stream(model, q.attributes.POSITION);
      const weights = stream(model, q.attributes.WEIGHTS_0);
      const joints = stream(model, q.attributes.JOINTS_0);
      for (const i of new Set(stream(model, q.indices))) {
        const v = new Vector3().fromArray(pos, i * 3);
        if (v.y > height || v.z < radius || Math.abs(v.x) > radius * 0.7) continue;
        const posed = new Vector3();
        for (let j = i * 4; j < i * 4 + 4; j++) {
          const leg = legs.get(joints[j]);
          const u = v.clone();
          if (leg) u.sub(leg.pivot).applyQuaternion(leg.rotation).add(leg.pivot);
          posed.addScaledVector(u, weights[j]);
        }
        if (Math.abs(v.x) > 0.01)
          assert.ok(posed.x * v.x > 0, `${base} ${top}: ${v.x} crossed to ${posed.x}`);
        else
          assert.ok(posed.z > v.z * 0.8, `${base} ${top}: centre pulled inward`);
        checked++;
      }
    }
    assert.ok(checked > 5, `${base} ${top} sampled ${checked} front vertices`);
  }
});

test("the bodysuit is painted on the skin and retains its dye channel", async () => {
  const p = sculptStarter("Rimor");
  p.wear = { InnerTop: "InnerTop-Unitard" };
  const key = "InnerTop-Unitard.layer";
  p.tints = { [key]: "#ea1212" };
  const model = readAvatar(await compose(p, lib, load));
  const skin = model.doc.materials.findIndex(m => /_Body_\d+_SKIN/.test(m.name));
  const { data, channels } = decode(imageAt(model, skin));
  let tinted = 0;
  for (let i = 0; i < data.length; i += channels)
    if (data[i] > 120 && data[i + 1] * 3 < data[i]) tinted++;
  assert.ok(tinted > 10000);
  assert.ok(!model.doc.materials.some(m => m.extras?.mazatFabric?.key === key));
});

test("jumpsuits and gowns keep hands visible and do not bind the torso to the fingers", async () => {
  for (const base of ["Astrid", "Rimor"]) for (const id of ["Onepiece-Relay", "Onepiece-Lyric"]) {
    const p = sculptStarter(base);
    selectPiece(p, "Onepiece", id, catalog);
    assert.ok(!p.wear.Tops && !p.wear.Bottoms);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const body = doc.nodes.find(n => n.name === "Body");
    const parts = doc.meshes[body.mesh].primitives;
    const skin = parts.find(q => /_Body_\d+_SKIN/.test(doc.materials[q.material].name));
    const pos = stream(model, skin.attributes.POSITION);
    for (const sign of [-1, 1])
      assert.ok(stream(model, skin.indices).some(i => sign * pos[i * 3] > 0.55), base + " " + id);
    const g = fabricStreams(model, id + ".0");
    const bones = doc.skins[body.skin].joints.map(i => doc.nodes[i].name);
    for (let i = 0; i < g.POSITION.length; i += 3) {
      if (Math.abs(g.POSITION[i]) > 0.25) continue;
      for (let j = i / 3 * 4; j < i / 3 * 4 + 4; j++)
        if (g.WEIGHTS_0[j]) assert.doesNotMatch(bones[g.JOINTS_0[j]], /Thumb|Finger|Hand/);
    }
  }
});

test("weathering is deterministic, adjustable and preserves alpha", () => {
  const data = new Uint8Array(400*400*4).fill(160);
  const base = encode({width:400,height:400,channels:4,data});
  for (const facePaint of ["camo", "grime"]) {
    const apply = paintStrength => decode(markings(base,{facePaint,paintStrength})).data;
    const full = apply(100);
    assert.deepEqual(apply(0), data);
    assert.deepEqual(apply(undefined), full);
    assert.deepEqual(apply(100), full);
    assert.ok(full.every((v,i)=>i%4!==3 || v===160));
    const delta = a => a.reduce((n,v)=>n+Math.abs(v-160),0);
    assert.ok(delta(full)>delta(apply(50)) && delta(apply(50))>0);
  }
});

test("face gear resolves conflicting slots and preserves independent layers", () => {
  const p = { hat:"ach", optics:"dual", comms:"earpiece", eyewear:"shades",
    eyewearColors:{ primary:"#123456" }, covering:"half", facePaint:"camo", paintStrength:50 };
  assert.throws(() => validateTraits(p));
  fitFaceGear(p, "eyewear");
  assert.equal(p.opticsRaised, true);
  validateTraits(p);
  p.covering = "gas";
  fitFaceGear(p, "covering");
  assert.equal(p.eyewear, undefined);
  assert.equal(p.eyewearColors, undefined);
  p.opticsRaised = false;
  fitFaceGear(p, "optics");
  assert.equal(p.covering, undefined);
  assert.equal(p.comms, "earpiece");
  assert.equal(p.facePaint, "camo");
  validateTraits(p);
  assert.throws(() => validateTraits({covering:"gas", eyewear:"ballistic"}));
  assert.throws(() => validateTraits({coveringColors:{tertiary:"red"}}));
  assert.throws(() => validateTraits({paintStrength:101}));
});

test("face gear exports head and neck anchors, tinted glass and textures", async () => {
  for (const [i, covering] of Object.keys(traits.covering).entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt","Chibi","PS2"][i%3];
    p.covering = covering;
    if (covering !== "gas") p.eyewear = i%2 ? "shades" : "ballistic";
    p.coveringColors = { primary:"#942333" };
    p.facePaint = i%2 ? "grime" : "camo";
    const model = readAvatar(await compose(JSON.parse(JSON.stringify(p)),lib,load));
    const {doc} = model;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    const lens = doc.materials.find(m => m.name.endsWith(" lenses"));
    assert.equal(lens.alphaMode, "BLEND");
    assert.ok(lens.pbrMetallicRoughness.baseColorFactor[3] < 1);
    for (const key of p.eyewear ? ["covering","eyewear"] : ["covering"]) {
      const part = doc.meshes[hair.mesh].primitives.find(q =>
        doc.materials[q.material].name === "Mazat · " + traits[key][p[key]]);
      assert.ok(part, p[key]);
      const a = part.attributes;
      const bone = key === "covering" && neckWrap(p) ? "neck" : "head";
      const joint = doc.extensions.VRMC_vrm.humanoid.humanBones[bone].node;
      assert.ok(stream(model,a.POSITION).every(Number.isFinite));
      const weights = stream(model,a.WEIGHTS_0);
      const joints = stream(model,a.JOINTS_0);
      for(let j=0;j<weights.length;j+=4) {
        assert.equal(weights[j],1);
        assert.equal(doc.skins[hair.skin].joints[joints[j]],joint);
      }
    }
  }
});

test("single-eye accessories use the wearer's side and clear it when displaced", () => {
  assert.throws(() => validateTraits({ eyewear: "monocle", eyewearSide: "both" }), /side/);
  for (const eyewear of ["patch", "medical", "monocle"]) {
    const p = { eyewear, eyewearSide: "right", eyewearColors: { secondary: "#123456" } };
    validateTraits(p);
    fitFaceGear(p, "eyewear");
    assert.equal(p.eyewearSide, "right");
    const round = { ...p, eyewear: "round" };
    fitFaceGear(round, "eyewear");
    assert.equal(round.eyewearSide, undefined);
    p.covering = "gas";
    fitFaceGear(p, "covering");
    assert.deepEqual(p, { covering: "gas" });
  }
});

test("eyewear exports rigid frames, transparent lenses and mirrored single-eye pieces", async () => {
  for (const [i, eyewear] of Object.keys(traits.eyewear).entries()) {
    if (["shades", "ballistic"].includes(eyewear)) continue; // Covered with the tactical loadouts above.
    const p = i % 3 === 0 ? detailedStarter("Yvette-Proto") : sculptStarter("Rimor");
    if (i % 3) p.build = i % 3 === 1 ? "PS2" : "Chibi";
    p.eyewear = eyewear;
    p.eyewearColors = { primary: "#703f21", secondary: "#85afde", tertiary: "#fdc3a4" };
    const label = "Mazat · " + traits.eyewear[eyewear];
    const single = singleEyewear(eyewear);
    for (const side of single ? ["left", "right"] : ["left"]) {
      if (side === "right") p.eyewearSide = side;
      const model = readAvatar(await compose(p, lib, load));
      const d = model.doc;
      const hair = d.nodes.find(n => n.name === "Hair" && n.mesh != null);
      const parts = d.meshes[hair.mesh].primitives.filter(q => d.materials[q.material].name.startsWith(label));
      const lens = parts.find(q => d.materials[q.material].name.endsWith(" lenses"));
      const opaque = ["patch", "medical"].includes(eyewear);
      assert.equal(parts.length, opaque ? 1 : 2, label);
      assert.equal(Boolean(lens), !opaque, label);
      if (lens) {
        const glass = d.materials[lens.material];
        assert.equal(glass.alphaMode, "BLEND");
        const alpha = glass.pbrMetallicRoughness.baseColorFactor[3];
        assert(alpha > 0 && alpha < 1);
      }
      const head = d.extensions.VRMC_vrm.humanoid.humanBones.head.node;
      for (const q of parts) {
        const a = q.attributes;
        const xyz = stream(model, a.POSITION);
        assert(xyz.length && xyz.every(Number.isFinite), label);
        const indices = stream(model, q.indices);
        for (let k = 0; k < indices.length; k += 3) {
          const a = 3 * indices[k], b = 3 * indices[k + 1], c = 3 * indices[k + 2];
          const x = xyz[b] - xyz[a], y = xyz[b + 1] - xyz[a + 1], z = xyz[b + 2] - xyz[a + 2];
          const u = xyz[c] - xyz[a], v = xyz[c + 1] - xyz[a + 1], w = xyz[c + 2] - xyz[a + 2];
          assert(Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) > 1e-12, label);
        }
        assert(stream(model, a.NORMAL).every(Number.isFinite), label);
        assert(stream(model, a.TEXCOORD_0).every(x => x >= 0 && x <= 1), label);
        const weights = stream(model, a.WEIGHTS_0);
        const joints = stream(model, a.JOINTS_0);
        let x = 0;
        for (let j = 0; j < weights.length; j += 4) {
          assert.equal(weights[j], 1);
          assert.equal(d.skins[hair.skin].joints[joints[j]], head);
          x += xyz[3 * j / 4];
        }
        if (single) assert.equal(Math.sign(x), side === "right" ? -1 : 1, label);
      }
    }
  }
});

test("optics and comms stay rigid on the head across styles and saved loadouts", async () => {
  assert.equal(commsFor({ hat: "ach" }), "headset");
  assert.equal(commsFor({ hat: "ach", comms: "none" }), "none");
  assert.equal(commsFor({ hat: "maritime" }), "none");
  assert.throws(() => validateTraits({ optics: "dual" }));
  assert.throws(() => validateTraits({ opticsRaised: "false" }));
  assert.throws(() => validateTraits({ hat: "flight", comms: "headset" }));
  assert.throws(() => validateTraits({ hat: "ach", optics: "unknown" }));
  for (const [i, setup] of [
    { hat: "ach", optics: "dual", comms: "none" },
    { hat: "highcut", optics: "quad", opticsRaised: true },
    { hat: "maritime", optics: "mono", comms: "earpiece" },
    { hat: "covered", optics: "goggles", opticsRaised: true },
    { comms: "headset" },
    { comms: "earpiece" },
  ].entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt", "Chibi", "PS2"][i % 3];
    Object.assign(p, setup);
    validateTraits(p);
    const model = readAvatar(await compose(JSON.parse(JSON.stringify(p)), lib, load));
    const { doc } = model;
    const head = doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    for (const key of ["optics", "comms"]) {
      const label = traits[key][p[key]];
      if (!label) continue;
      const part = doc.meshes[hair.mesh].primitives.find(q =>
        doc.materials[q.material].name === "Mazat · " + label);
      assert.ok(part, label);
      const a = part.attributes;
      assert.ok(stream(model, a.POSITION).every(Number.isFinite));
      const joints = stream(model, a.JOINTS_0), weights = stream(model, a.WEIGHTS_0);
      for (let j = 0; j < joints.length; j += 4) {
        assert.equal(doc.skins[hair.skin].joints[joints[j]], head);
        assert.equal(weights[j], 1);
      }
    }
    if (p.optics === "goggles")
      assert.equal(doc.materials.find(m => m.name === "Mazat · Goggle lens").alphaMode, "BLEND");
  }
});

test("hats, short cuts and shirts survive head binding and VRM export", async () => {
  assert.throws(() => validateTraits({ hat: "missing" }));
  assert.throws(() => validateTraits({ hatColors: { primary: "red" } }));
  assert.throws(() => validateTraits({ hatColors: { unknown: "#112233" } }));
  const cuts = ["caesar", "quiff", "ivy", "curtains", "tempest", "ronin"];
  const shirts = ["Scout", "Court", "Point", "Rally"];
  for (const [i, hat] of Object.keys(traits.hat).entries()) {
    const p = sculptStarter(i % 2 ? "Yvette-Proto" : "Rimor");
    p.build = ["Sculpt", "Chibi", "PS2"][i % 3];
    p.hat = hat;
    p.hatColors = { primary: "#ba2077" };
    const id = "Tops-" + shirts[i % shirts.length];
    selectPiece(p, "Tops", id, catalog);
    selectPiece(p, "AllHair", i < cuts.length ? "AllHair-" + cuts[i] : bald, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    assert.ok(doc.materials.some(m => m.extras?.mazatFabric?.key?.startsWith(id + ".")), id);
    const head = doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
    const hair = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
    const part = doc.meshes[hair.mesh].primitives.find(q =>
      doc.materials[q.material].name.endsWith(traits.hat[hat]));
    assert.ok(part, hat);
    if (hat === "flight") {
      const visor = doc.materials.find(m => m.name === "Mazat · Flight visor");
      assert.equal(visor.alphaMode, "BLEND");
      const alpha = visor.pbrMetallicRoughness.baseColorFactor[3];
      assert.ok(alpha > 0.5 && alpha < 0.9, "pilot visor must stay dark and translucent");
    }
    if (hat === "riot") {
      const shield = doc.materials.find(m => m.name === "Mazat · Riot visor");
      assert.equal(shield.alphaMode, "BLEND");
      const opacity = shield.pbrMetallicRoughness.baseColorFactor[3];
      assert.ok(opacity > 0 && opacity < 0.5, "shield must leave the face visible");
    }
    const uv = stream(model, part.attributes.TEXCOORD_0);
    assert.ok(uv.every(x => x >= 0 && x <= 1), hat + " palette bounds");
    assert.ok(doc.materials[part.material].extensions?.VRMC_materials_mtoon, hat);
    const tex = decode(imageAt(model, part.material));
    assert.deepEqual([...tex.data.slice(0, 3)], [186, 32, 119], hat);
    const a = part.attributes;
    assert.ok(stream(model, a.POSITION).every(Number.isFinite), hat);
    const weights = stream(model, a.WEIGHTS_0);
    const joints = stream(model, a.JOINTS_0);
    assert.ok(joints.length > 0);
    for (let j = 0; j < joints.length; j += 4) {
      assert.equal(doc.skins[hair.skin].joints[joints[j]], head, hat);
      assert.equal(weights[j], 1, hat);
    }
  }
});

test("PS2 preview preserves the clear shield while styling opaque headgear", async () => {
  const { applyMazatStyle } = await import("../src/integration/loader.mjs");
  const { Mesh, MeshBasicMaterial, Scene } = await import("three");
  const scene = new Scene();
  const clear = new MeshBasicMaterial({ transparent: true, opacity: 0.25 });
  const shield = new Mesh(undefined, clear);
  const shell = new Mesh();
  const original = shell.material;
  scene.add(shield, shell);
  applyMazatStyle({ scene }, { asset: { extras: { mazatBuild: "PS2" } } });
  assert.equal(shield.material, clear);
  assert.notEqual(shell.material, original);
  assert.equal(shell.material.vertexColors, true);
});

test("ear color overrides are optional and validated by channel", () => {
  validateTraits({ ears: "deer" });
  validateTraits({
    ears: "cat",
    earColors: { primary: "#142233", tertiary: "#FBCA13" },
  });
  assert.throws(() => validateTraits({ earColors: { shade: "#aaccee" } }));
  assert.throws(() => validateTraits({ earColors: { primary: "blue" } }));
});
test("standalone male tanks clear the trouser fronts without flaring", async () => {
  const { capture } = await import("./shirt-model.mjs");
  const { poses, sweep } = await import("./shirt-poses.mjs");
  const frames = (await poses()).filter(({ label }) =>
    ["Bind", "Standing", "Crossed idle", "Walk", "Run"].includes(label),
  );
  for (const [innerTop, bottom, preserveFullBody] of [
    ["InnerTop-Rib", "Bottoms-Denim", false],
    ["InnerTop-Rib", "Bottoms-Denim", true],
    ["InnerTop-Rib", "Bottoms-Turnup", false],
  ]) {
    const model = await capture({ body: "Male", top: null, innerTop, bottom, preserveFullBody });
    const scores = sweep(model, frames);
    for (const [i, { label }] of frames.entries())
      assert.equal(scores[i], 0, bottom + " " + label + " frame " + i);
    const tank = model.parts.find((p) => p.slot === "Tops");
    let width = 0;
    for (const i of new Set(tank.tri)) {
      const y = tank.pos[3 * i + 1];
      if (y > 0.99 && y < 1.04) width = Math.max(width, Math.abs(tank.pos[3 * i]));
    }
    assert.ok(width > 0 && width < 0.18, bottom + " tank hem " + width);
  }
});

test("ribbed tanks and vest linings have high backs, covered straps and open necklines", async () => {
  for (const file of ["InnerTop-Rib.png", "InnerTop-RibCharcoal.png"]) {
    const { width, height, data, channels } = decode(await load("pieces/" + file));
    assert.equal(channels, 4, file);
    const alpha = (x, y) =>
      data[4 * (Math.floor(y * height / 400) * width + Math.floor(x * width / 400)) + 3];
    for (const [x, y] of [
      [100, 78],
      [300, 78],
      [225, 49],
      [175, 49],
      [281, 58],
      [119, 58],
    ])
      assert.ok(alpha(x, y) > 128, [file, x, y].join(","));
    assert.ok(alpha(200, 63) < 128, file);
  }
});

const bun = "AllHair-9d94523aea539770";
const usedMaterials = ({ doc }) =>
  doc.meshes.flatMap((mesh) =>
    mesh.primitives.map((q) => doc.materials[q.material].name),
  );

test("both authored buns have separate tiles and retired hime reopens as Side braid", () => {
  const coiled = "AllHair-d8ef7bb1655122d1";
  const retired = "AllHair-3ca2030c14e052a4";
  const rows = catalog.filter((r) => [bun, coiled].includes(r.id));
  assert.equal(rows.length, 2);
  assert.deepEqual(hairRack(rows).map((r) => r.id), [bun, coiled]);
  assert.ok(!catalog.some((r) => r.id === retired));
  const p = normalizeHair({ locks: { AllHair: retired, Base: "Base-001" } });
  assert.deepEqual(p.locks, { AllHair: "AllHair-229", Base: "Base-001" });
  assert.ok(catalog.some((r) => r.id === p.locks.AllHair));
});

test("automatic scalp uses the chosen color and Bald removes both hair layers", async () => {
  const p = sculptStarter("Yvette-Proto");
  p.hair = "Blue";
  selectPiece(p, "AllHair", bun);
  const cap = async () => {
    const model = readAvatar(await compose(p, lib, load));
    const i = model.doc.materials.findIndex((m) => /_HairBack_/.test(m.name));
    return imageAt(model, i);
  };
  const automatic = await cap();
  p.locks.Base = "Base-Default"; // Legacy explicit selection resolves to the fitted cap.
  assert.deepEqual(automatic, await cap());
  const { data } = decode(automatic);
  const a = data.findIndex((v, i) => i % 4 === 3 && v === 255);
  assert.ok(a > 0 && data[a - 1] > data[a - 3]);
  selectPiece(p, "AllHair", bald);
  assert.deepEqual(p.locks, { AllHair: bald });
  for (const build of ["Sculpt", "Chibi", "PS2"]) {
    const model = readAvatar(await compose({ ...p, build }, lib, load));
    assert.ok(model.doc.meshes.every((m) => m.primitives.length));
    assert.ok(!usedMaterials(model).some((n) => /_Hair(Back)?_/.test(n)));
  }
  const dog = readAvatar(await compose({ ...p, ears: "dog" }, lib, load));
  assert.ok(usedMaterials(dog).some((n) => /dog ears/.test(n)));
});

test("PS2 portrait fades across the forehead on both starters", async () => {
  for (const id of ["Rimor", "Yvette-Proto"]) {
    const p = { ...sculptStarter(id), build: "PS2" };
    const model = readAvatar(await compose(p, lib, load));
    const face = model.doc.materials.findIndex((m) => /_Face_.*SKIN/.test(m.name));
    const { data, width, height, channels } = decode(imageAt(model, face));
    const row = Math.floor((124 * height) / 400);
    const stride = width * channels;
    for (let j = row - 2; j <= row + 2; j++) {
      const k = j * stride + channels * Math.floor(width / 2);
      for (let c = 0; c < 3; c++)
        assert.ok(Math.abs(data[k + c] - data[k + c - stride]) < 16, id);
    }
  }
});

test("new starters and templates link brows to hair, imported models keep their brows", async () => {
  for (const id of ["Yvette-Proto", "Rimor"]) {
    assert.equal(project(id, true).browColor, "hair");
    assert.equal(sculptStarter(id).browColor, "hair");
  }
  for (const { id } of templates) assert.equal(fromTemplate(id).browColor, "hair", id);
  assert.equal(project("import").browColor, "");
});

test("eyebrow color preserves alpha, follows hair by default and survives VRM export", async () => {
  const p = sculptStarter("Yvette-Proto");
  delete p.browColor; // Pre-picker projects use the original texture.
  assert.throws(() => validate({ ...p, browColor: "red" }, lib), /swatch/);
  const render = async (recipe) => {
    const model = readAvatar(await compose(recipe, lib, load));
    assert.ok(editableParts(model.doc).brows);
    const index = model.doc.materials.findIndex((m) => /_FaceBrow_/.test(m.name));
    return decode(imageAt(model, index)).data;
  };
  function checkColor(data, expected) {
    const peak = [0, 0, 0];
    const low = [255, 255, 255];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 140)
        for (let j = 0; j < 3; j++) {
          peak[j] = Math.max(peak[j], data[i + j]);
          low[j] = Math.min(low[j], data[i + j]);
        }
    assert.deepEqual(low, expected, "Baked dark strokes leaked into tint");
    assert.deepEqual(peak, expected);
  }
  const original = await render(p);
  const custom = await render({ ...p, browColor: "#ef6655" });
  checkColor(custom, [239, 102, 85]);
  const alpha = (data) => data.filter((_, i) => i % 4 === 3);
  assert.deepEqual(alpha(custom), alpha(original));
  assert.deepEqual(await render({ ...p, browColor: "" }), original);
  checkColor(
    await render({ ...p, build: "Chibi", brow: 153, browColor: "#ef6655" }),
    [239, 102, 85],
  );
  const linked = { ...sculptStarter("Rimor"), build: "PS2", brow: 110 };
  for (const hair of ["Red", "Black"]) {
    const hex = lib.hair.find((h) => h.label === hair).color;
    checkColor(await render({ ...linked, hair }), hex.match(/\w\w/g).map((v) => parseInt(v, 16)));
  }
});

test("all library brow textures fit inside each rig's brow triangles", async () => {
  const masks = new Map();
  for (const style of brows) {
    const { data, width, height } = decode(await load("features/brow-" + style + ".png"));
    const visible = [];
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) visible.push(i / 4);
    masks.set(style, { visible, width, height });
  }
  for (const rig of Object.keys(lib.rigs)) {
    const model = await loadRig(lib, load, rig, "Face");
    const face = model.doc.meshes[model.doc.nodes.find((n) => n.name === "Face").mesh];
    const q = face.primitives.find((p) =>
      /_FaceBrow_/.test(model.doc.materials[p.material].name),
    );
    const original = model.binary.slice();
    const count = model.doc.accessors[q.indices].count;
    for (const [style, { visible, width, height }] of masks) {
      model.binary.set(original);
      model.doc.accessors[q.indices].count = count;
      fitBrows(model, style);
      const uv = stream(model, q.attributes.TEXCOORD_0);
      const idx = stream(model, q.indices);
      const covered = new Uint8Array(width * height);
      const point = (i) => [uv[i * 2] * width, uv[i * 2 + 1] * height];
      const edge = ([a, b], [c, d], x, y) =>
        (c - a) * (y - b) - (x - a) * (d - b);
      for (let j = 0; j < idx.length; j += 3) {
        const [a, b, c] = Array.from(idx.subarray(j, j + 3), point);
        const left = Math.min(a[0], b[0], c[0]);
        const top = Math.min(a[1], b[1], c[1]);
        for (let y = Math.floor(top) + 0.5; y < Math.max(a[1], b[1], c[1]); y++)
          for (let x = Math.floor(left) + 0.5; x < Math.max(a[0], b[0], c[0]); x++) {
            const s = edge(a, b, x, y), t = edge(b, c, x, y), u = edge(c, a, x, y);
            if (s * t >= 0 && t * u >= 0 && u * s >= 0)
              covered[Math.floor(y) * width + Math.floor(x)] = 1;
          }
      }
      assert.ok(visible.every((i) => covered[i]), rig + " crops brow " + style);
    }
  }
});

test("load-bearing gear is independent, with one vest layer and separate dyes", () => {
  for (const body of ["Male", "Female"]) {
    const p = sculptStarter(body === "Male" ? "Rimor" : "Astrid");
    const equip = (id) => {
      const slot = id.split("-")[0];
      rackCut(id, body);
      selectPiece(p, slot, id, catalog);
    };
    equip("AccessoryArm-Combat");
    equip("AccessoryShoulder-Pauldrons");
    equip("AccessorySide-Flank");
    equip("AccessoryNeck-Gorget");
    equip("AccessoryWaist-Battle");
    equip("AccessoryWaist-Duty");
    p.tints["AccessoryWaist-Duty.0.tertiary"] = "#778899";
    const loaded = "InnerTop-LinedLoadedCarrier";
    equip(loaded);
    p.tints[loaded + ".0.primary"] = "#c2af93";
    for (const id of ["Outerwear-Slick", "Outerwear-ChestRig", "Outerwear-Police"]) {
      equip(id);
      assert.equal(p.wear.InnerTop, undefined);
      assert.equal(p.tints[id + ".0.primary"], undefined);
      equip("InnerTop-LinedSoftArmor");
      assert.equal(p.wear.Outerwear, undefined);
    }
    assert.equal(p.tints["AccessoryWaist-Duty.0.tertiary"], "#778899");
    assert.equal(p.wear.AccessoryArm, "AccessoryArm-Combat");
    assert.equal(p.wear.AccessoryShoulder, "AccessoryShoulder-Pauldrons");
    assert.equal(p.wear.AccessorySide, "AccessorySide-Flank");
    assert.equal(p.wear.AccessoryNeck, "AccessoryNeck-Gorget");
  }
});

test("the police vest clears the crew tee at the waist and both sides of the badge in exported meshes", async () => {
  for (const [project, scale] of [
    [detailedStarter("Yvette-Proto"), 1],
    [{ ...sculptStarter("Yvette-Proto"), build: "PS2" }, 1],
    [{ ...sculptStarter("Yvette-Proto"), build: "Chibi" }, 0.69],
    [detailedStarter("Rimor"), 7 / 6],
  ]) {
    selectPiece(project, "Tops", "Tops-Crew", catalog);
    selectPiece(project, "Outerwear", "Outerwear-Police", catalog);
    const model = readAvatar(await compose(project, lib, load));
    const ray = new Ray(new Vector3(), new Vector3(0, 0, 1));
    const hit = new Vector3();
    function surface(key) {
      const q = model.doc.meshes.flatMap(m => m.primitives).find(q =>
        model.doc.materials[q.material].extras?.mazatFabric?.key === key);
      assert.ok(q, key);
      const pos = stream(model, q.attributes.POSITION), faces = stream(model, q.indices);
      const vertices = Array.from({ length: pos.length / 3 }, (_, i) => new Vector3().fromArray(pos, i * 3));
      return () => {
        let depth = 0;
        for (let i = 0; i < faces.length; i += 3)
          if (ray.intersectTriangle(vertices[faces[i]], vertices[faces[i+1]], vertices[faces[i+2]], false, hit))
            depth = Math.max(depth, hit.z);
        return depth;
      };
    }
    const shirt = surface("Tops-Crew.0"), panel = surface("Outerwear-Police.0");
    for (const [x, y] of [[0, 1.018], [-0.08, 1.12], [0.08, 1.12]]) {
      ray.origin.set(x * scale, y * scale, 0);
      const under = shirt(), over = panel();
      const where = project.build + " " + project.base + " at " + [x, y];
      assert.ok(under > 0 && over > 0, "missing garment at " + where);
      assert.ok(over - under > 0.001 * scale, "vest intersects tee on " + where);
    }
  }
});

test("a full medical pack tint preserves the crest and cross", async () => {
  const p = sculptStarter("Rimor");
  const id = "AccessoryBack-Medical";
  selectPiece(p, "AccessoryBack", id, catalog);
  p.tints[id + ".0"] = "#193d61";
  const model = readAvatar(await compose(p, lib, load));
  const ix = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === id + ".0");
  const actual = decode(imageAt(model, ix));
  const row = catalog.find(r => r.id === id);
  const original = decode(await load("pieces/" + row.parts[0].map));
  const mask = decode(await load("pieces/" + row.zone.file));
  let changed = 0;
  for (let i = 0; i < mask.data.length; i++) {
    const a = i * actual.channels, b = i * original.channels;
    if (actual.data[a] === original.data[b] &&
        actual.data[a+1] === original.data[b+1] &&
        actual.data[a+2] === original.data[b+2]) continue;
    assert.ok(mask.data[i], "dyed a protected region at " + i);
    changed++;
  }
  assert.ok(changed > 100000);
});

test("a bedroll travels with its pack and leaves independent accessories alone", () => {
  for (const base of ["Rimor", "Astrid"]) {
    const p = sculptStarter(base);
    const equip = (id) => selectPiece(p, id.split("-")[0], id, catalog);
    equip("AccessoryArm-Combat");
    equip("AccessoryBand-Band");
    equip("AccessoryNeck-Gorget");
    equip("AccessoryNeck-Tags");
    equip("AccessoryRoll-Mat");
    assert.equal(p.wear.AccessoryBack, "AccessoryBack-Assault");
    const dye = "AccessoryRoll-Mat.0.secondary";
    p.tints[dye] = "#2d3032";
    for (const pack of ["AccessoryBack-Medical", "AccessoryBack-Rucksack"]) {
      equip(pack);
      assert.equal(p.wear.AccessoryBack, pack);
      assert.equal(p.wear.AccessoryRoll, "AccessoryRoll-Mat");
      assert.equal(p.tints[dye], "#2d3032");
    }
    selectPiece(p, "AccessoryBack", "", catalog);
    assert.equal(p.wear.AccessoryRoll, undefined);
    assert.equal(p.tints[dye], undefined);
    assert.equal(p.wear.AccessoryNeck, "AccessoryNeck-Tags");
    assert.equal(p.wear.AccessoryArm, "AccessoryArm-Combat");
    assert.equal(p.wear.AccessoryBand, "AccessoryBand-Band");
  }
});

test("Duty belt selection survives a stale catalog or invalid cached triangle", async (t) => {
  const recipe = sculptStarter("Rimor");
  selectPiece(recipe, "AccessoryWaist", "AccessoryWaist-Duty", catalog);
  const { file, n } = catalog.find(r => r.id === recipe.wear.AccessoryWaist).parts[0].Rimor;
  const path = "pieces/" + file;
  const previous = globalThis.self;
  t.after(() => {
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  let fault;
  const messages = [], refreshed = [];
  globalThis.self = { postMessage: msg => messages.push(msg) };
  t.mock.method(globalThis, "fetch", async (url, { cache } = {}) => {
    const request = new URL(url, "http://localhost/assets/worker.js");
    assert.match(request.searchParams.get("rev"), /^[0-9a-f]{16}$/);
    const key = request.pathname.slice("/library/".length);
    const bytes = await load(key);
    if (cache === "reload") refreshed.push(key);
    if (cache !== "reload" && fault === "catalog" && key === "pieces/index.json") {
      const old = JSON.parse(new TextDecoder().decode(bytes));
      old.find(r => r.id === recipe.wear.AccessoryWaist).parts[0].Rimor.n -= 24;
      return new Response(JSON.stringify(old));
    }
    if (key === path && (fault === "persistent" || (fault === "index" && cache !== "reload")))
      new DataView(bytes.buffer, bytes.byteOffset).setUint16(n * 56, n, true);
    return new Response(bytes);
  });
  for (fault of ["catalog", "index", "persistent"]) {
    refreshed.length = messages.length = 0;
    await import("../src/worker.js?duty=" + fault);
    await self.onmessage({ data: { ticket: 1, recipe } });
    assert.deepEqual(refreshed.sort(), [path, "pieces/index.json"].sort());
    assert.equal(messages.length, 1);
    if (fault === "persistent") {
      assert.match(messages[0].error, /wardrobe mesh/);
      continue;
    }
    assert.equal(messages[0].error, undefined);
    const { doc } = readAvatar(messages[0].bytes);
    assert.ok(doc.meshes.some(m => m.primitives.some(p =>
      doc.materials[p.material].extras?.mazatFabric?.key === "AccessoryWaist-Duty.0")));
  }
});

test("loadout parts export as separate, recolorable skinned meshes", async () => {
  for (const [build, base, gear] of [
    ["Sculpt", "Rimor", ["Outerwear-Police", "AccessoryWaist-Duty"]],
    ["Sculpt", "Astrid", ["AccessoryBack-Assault", "AccessoryBand-Band", "AccessoryNeck-Tags"]],
    ["Chibi", "Astrid", ["AccessoryBack-Rucksack", "AccessoryRoll-Mat"]],
    ["PS2", "Rimor", ["AccessoryBack-Medical", "AccessoryRoll-Mat", "AccessoryBand-Band"]],
    ["PS2", "Astrid", ["Outerwear-ChestRig", "AccessoryWaist-Battle"]],
    ["Chibi", "Rimor", ["Outerwear-Slick", "AccessorySide-Flank"]],
    ["Sculpt", "Astrid", ["InnerTop-LinedSoftArmor", "AccessoryNeck-Gorget"]],
  ]) {
    const p = sculptStarter(base);
    p.build = build;
    gear.push("AccessoryShoulder-Pauldrons");
    for (const id of gear) selectPiece(p, id.split("-")[0], id, catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { doc } = model;
    const keys = new Set(doc.materials.map((m) => m.extras?.mazatFabric?.key));
    for (const id of gear) {
      assert.ok(keys.has(id + ".0"), build + " " + id);
      const row = catalog.find((r) => r.id === id);
      assert.equal(row.dyes.length, 3);
      const part = row.parts[0][base];
      const bytes = await load("pieces/" + part.file);
      const start = bytes.byteOffset + part.n * 32;
      const joints = new Uint16Array(bytes.buffer, start, part.n * 4);
      const weights = new Float32Array(bytes.buffer, start + part.n * 8, part.n * 4);
      for (const [lo, hi] of part.mounts)
        for (let i = lo; i < hi; i++) {
          assert.equal(joints[i * 4], joints[lo * 4], id);
          assert.equal(weights[i * 4], 1, id);
        }
    }
  }
});

test("carriers change layers without stacking or losing fabric edits", () => {
  for (const body of ["Male", "Female"]) {
    for (const style of ["PlateCarrier", "LoadedCarrier", "SoftArmor"]) {
      if (style !== "SoftArmor") rackCut("Outerwear-" + style, body);
      const id = "InnerTop-Lined" + style;
      rackCut(id, body);
      assert.equal(normalizeOutfit({ wear: { InnerTop: "InnerTop-" + style } }, catalog).wear.InnerTop, id);
    }
  }
  for (const [top, inner] of [
    ["Tops-Scout", "InnerTop-LinedPlateCarrier"],
    ["Tops-Badge", "InnerTop-LinedLoadedCarrier"],
  ]) {
    const p = sculptStarter("Rimor");
    selectPiece(p, "Tops", top, catalog);
    selectPiece(p, "Outerwear", "Outerwear-LoadedCarrier", catalog);
    p.tints["Outerwear-LoadedCarrier.0.primary"] = "#426651";
    selectPiece(p, "InnerTop", inner, catalog);
    assert.equal(p.wear.Outerwear, undefined);
    assert.equal(p.wear.Tops, top);
    assert.equal(p.wear.InnerTop, inner);
    assert.equal(p.tints[inner + ".0.primary"], "#426651");
    selectPiece(p, "Outerwear", "Outerwear-PlateCarrier", catalog);
    assert.equal(p.wear.InnerTop, undefined);
    assert.equal(p.tints["Outerwear-PlateCarrier.0.primary"], "#426651");
    selectPiece(p, "Outerwear", "", catalog);
    assert.equal(p.tints["Outerwear-PlateCarrier.0.primary"], undefined);
  }
});

test("tertiary carrier dye is reserved for magazine inserts and buckles", async () => {
  for (const type of ["Loaded", "Plate"]) {
    const row = catalog.find((r) => r.id === "Outerwear-" + type + "Carrier");
    const { data, width, height } = decode(await load("pieces/" + row.zone.file));
    for (const rig of ["Rimor", "Astrid"]) {
      const { file, n, mounts } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      const uv = new Float32Array(bytes.buffer, bytes.byteOffset + 24 * n, 2 * n);
      const hits = new Set();
      for (let i = 0; i < n; i++) {
        const x = Math.floor(width * uv[2 * i]);
        const y = Math.floor(height * uv[2 * i + 1]);
        if (data[y * width + x] !== 3) continue;
        hits.add(mounts.findIndex(([start, end]) => start <= i && i < end));
      }
      // Mounts 0 and 1 are the buckles, 2 the magazine bank, 3 the radio,
      // and 4 the medical kit. No shell or patch vertices should be dyed.
      assert.deepEqual([...hits], type === "Loaded" ? [0, 1, 2] : [0, 1]);
    }
  }
});

test("carrier mounts stay rigid across skinning and live physique changes", async () => {
  for (const [rig, slot, body, preset] of [
    ["Rimor", "Outerwear", "Male", "Muscular"],
    ["Astrid", "InnerTop", "Female", "Hourglass"],
  ]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Tops", slot === "InnerTop" ? "Tops-Badge" : "Tops-Crew", catalog);
    const id = slot === "InnerTop" ? "InnerTop-LinedLoadedCarrier" : "Outerwear-LoadedCarrier";
    selectPiece(p, slot, id, catalog);
    let source;
    const model = readAvatar(await compose(p, lib, load, (m) => {
      source = sculptSource(m);
    }));
    const { doc } = model;
    const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const { attributes } = doc.meshes[node.mesh].primitives.find(
      (q) => doc.materials[q.material].extras?.mazatFabric?.key === id + ".0",
    );
    const pos = stream(model, attributes.POSITION);
    const weights = stream(model, attributes.WEIGHTS_0);
    const joints = stream(model, attributes.JOINTS_0);
    const before = pos.slice();
    resculpt(model, source, body, { preset });
    const groups = source.mounts[id + ".0"];
    assert.equal(groups.length, 5);
    for (const [start, end] of groups) {
      const joint = joints[start * 4];
      assert.match(doc.nodes[doc.skins[node.skin].joints[joint]].name, /Chest$/);
      assert.ok(end > start && end <= pos.length / 3);
      for (let v = start; v < end; v++) {
        assert.equal(joints[v * 4], joint);
        assert.equal(weights[v * 4], 1);
        for (let d = 0; d < 3; d++) {
          const a = start * 3 + d, b = v * 3 + d;
          assert.ok(Math.abs((pos[a] - pos[b]) - (before[a] - before[b])) < 0.000001);
        }
      }
    }
  }
});

test("undershirt vests use the original tank lining, outer vests do not", () => {
  for (const id of ["PlateCarrier", "LoadedCarrier", "SoftArmor"]) {
    const current = catalog.find(r => r.id === "InnerTop-Lined" + id);
    assert.deepEqual(current.layers, ["InnerTop-RibCharcoal.png"], id);
  }
  for (const id of ["PlateCarrier", "LoadedCarrier", "Police"])
    assert.deepEqual(catalog.find(r => r.id === "Outerwear-" + id).layers, []);
});

test("trouser seams share bindings at their paired vertices", async () => {
  for (const rig of ["Astrid", "Rimor"]) for (const cut of ["Field", "Recon", "Patrol", "Denim"]) {
    const id = "Bottoms-" + cut;
    const { file, n } = catalog.find(r => r.id === id).parts[0][rig];
    const b = await load("pieces/" + file);
    const p = new Float32Array(b.buffer, b.byteOffset, n * 3);
    const joints = new Uint16Array(b.buffer, b.byteOffset + n * 32, n * 4);
    const weights = new Float32Array(b.buffer, b.byteOffset + n * 40, n * 4);
    const seen = new Map();
    let checked = 0;
    for (let i = 0; i < n; i++) {
      if (p[i * 3 + 1] > 0.7) continue;
      const point = p.subarray(i * 3, i * 3 + 3).join();
      const binding = [...joints.subarray(i * 4, i * 4 + 4), ...weights.subarray(i * 4, i * 4 + 4)];
      if (seen.has(point)) {
        assert.deepEqual(binding, seen.get(point), file + " seam at " + point);
        checked++;
      }
      seen.set(point, binding);
    }
    assert.ok(checked > 10, file);
  }
});

test("closed boots contain trouser cuffs on both rigs", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Bottoms", "Bottoms-Field", catalog);
    selectPiece(p, "Shoes", "Shoes-ACU", catalog);
    const model = readAvatar(await compose(p, lib, load));
    const leg = model.doc.meshes.flatMap((m) => m.primitives).find(
      (q) => model.doc.materials[q.material].extras?.mazatFabric?.slot === "Bottoms",
    );
    const pos = stream(model, leg.attributes.POSITION);
    const scale = rig === "Rimor" ? 1.17 : 1;
    const sides = new Set();
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / scale;
      if (y < 0.1 || y > 0.18) continue;
      const x = pos[i] / scale, z = pos[i + 2] / scale;
      sides.add(Math.sign(x));
      const radial = Math.hypot(
        Math.abs(x) - (rig === "Rimor" ? 0.073 : 0.076),
        (z + 0.033) / 1.18,
      );
      assert.ok(radial < 0.046, rig + " cuff radius " + radial);
    }
    assert.equal(sides.size, 2);
  }
});

test("duty boot collars and laces stay on the shin when the ankle bends", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Bottoms", "Bottoms-Patrol", catalog);
    selectPiece(p, "Shoes", "Shoes-Duty", catalog);
    const model = readAvatar(await compose(p, lib, load));
    const mesh = model.doc.meshes.findIndex(m => m.primitives.some(
      q => model.doc.materials[q.material].extras?.mazatFabric?.key === "Shoes-Duty.0"
    ));
    assert.ok(mesh >= 0);
    const shoe = model.doc.meshes[mesh].primitives.find(
      q => model.doc.materials[q.material].extras?.mazatFabric?.key === "Shoes-Duty.0"
    );
    const skin = model.doc.skins[model.doc.nodes.find(n => n.mesh === mesh).skin];
    const pos = stream(model, shoe.attributes.POSITION);
    const joints = stream(model, shoe.attributes.JOINTS_0);
    const weights = stream(model, shoe.attributes.WEIGHTS_0);
    const bones = new Set();
    const scale = rig === "Rimor" ? 1.17 : 1;
    let high = 0;
    for (let i=0; i<pos.length/3; i++) {
      const upper = pos[3*i+1] > 0.165*scale;
      if (upper) high++;
      for(let j=i*4; j<i*4+4; j++) {
        if (!weights[j]) continue;
        const bone = model.doc.nodes[skin.joints[joints[j]]].name;
        if (upper) assert.match(bone, /LowerLeg/, rig + " shaft bound to " + bone);
        bones.add(bone);
      }
    }
    assert.ok(high>100);
    for (const side of ["L","R"])
      for(const name of ["LowerLeg","Foot","ToeBase"])
        assert.ok(bones.has("J_Bip_"+side+"_"+name), rig+" missing "+name);
  }
});

test("legacy OCP trousers and shirt keep their dyes without transferring old UVs", () => {
  const old = {
    wear: { Bottoms: "Bottoms-OCP", Tops: "Tops-OCP" },
    tints: { "Bottoms-OCP.0.primary": "#abd012", "Tops-OCP.0": "#010101" },
    textures: { "Bottoms-OCP.0": "custom" },
  };
  const next = normalizeOutfit(old, catalog);
  assert.deepEqual(next.wear, { Bottoms: "Bottoms-Recon", Tops: "Tops-Recon" });
  assert.deepEqual(next.tints, { "Bottoms-Recon.0.primary": "#abd012", "Tops-Recon.0.primary": "#010101" });
  assert.deepEqual(next.textures, {});
  assert.equal(old.wear.Bottoms, "Bottoms-OCP");
  assert.ok(!catalog.some(r => r.id === "Bottoms-OCP"));
});

test("the three OCP zones tint independently on the exported shirt, trousers and pack", async () => {
  const p = sculptStarter("Rimor");
  for (const id of [
    "Tops-Recon",
    "Bottoms-Recon",
    "AccessoryBack-Assault",
    "Shoes-ACU",
    "AccessoryArm-Combat",
    "AccessoryLeg-Knee",
    "Outerwear-LoadedCarrier",
  ]) {
    const row = catalog.find((r) => r.id === id);
    selectPiece(p, row.slot, id, catalog);
    assert.equal(row.dyes.length, 3, id);
    if (["Tops-Recon", "Bottoms-Recon", "AccessoryBack-Assault"].includes(id))
      row.dyes.forEach(({ key }, i) => {
        p.tints[key] = ["#ff0000", "#00ff00", "#0000ff"][i];
      });
  }
  p.hat = "ach";
  const model = readAvatar(await compose(p, lib, load));
  for (const id of Object.values(p.wear)) {
    if (id.startsWith("Inner")) continue;
    const ix = model.doc.materials.findIndex(
      (m) => m.extras?.mazatFabric?.key === id + ".0",
    );
    assert.ok(ix >= 0, id);
    assert.ok(model.doc.materials[ix].extensions.VRMC_materials_mtoon);
    if (!["Tops-Recon", "Bottoms-Recon", "AccessoryBack-Assault"].includes(id)) continue;
    const row = catalog.find((r) => r.id === id);
    const atlas = decode(imageAt(model, ix)),
      zone = decode(await load("pieces/" + row.zone.file));
    const hits = [0, 0, 0];
    for (let i = 0; i < zone.data.length; i++) {
      const k = zone.data[i] - 1,
        j = i * atlas.channels;
      if (
        k >= 0 &&
        atlas.data[j + k] > atlas.data[j + ((k + 1) % 3)] + 50 &&
        atlas.data[j + k] > atlas.data[j + ((k + 2) % 3)] + 50
      )
        hits[k]++;
    }
    for (const count of hits)
      assert.ok(count > 1000, id + " " + hits.join("/"));
  }
});

test("uniforms fit both rigs and flight suits replace separates", async () => {
  for (const id of ["Tops-Scout", "Tops-Recon", "Tops-Badge", "Tops-Rally", "Onepiece-Flier",
    "InnerTop-Service", "Outerwear-Ghillie", "Outerwear-Rain"]) {
    const slot = id.split("-")[0];
    for (const [rig, body] of [["Rimor", "Male"], ["Astrid", "Female"]]) {
      const row = rackCut(id, body);
      if (slot === "InnerTop") {
        assert.equal(row.dyes[0].key, id + ".layer");
        continue;
      }
      assert.equal(row.dyes.length, 3, id);
      const { n, count, file } = row.parts[0][rig];
      const mesh = await load("pieces/" + file);
      assert.equal(mesh.byteLength, n * 56 + count * 2);
      const indices = new Uint16Array(mesh.buffer, mesh.byteOffset + n * 56, count);
      assert.ok(indices.every((i) => i < n), id);
      if (slot === "Tops") {
        // A bad cuff offset can create long spikes despite valid indices and weights.
        const pos = new Float32Array(mesh.buffer, mesh.byteOffset, 3 * n);
        for (let i = 0; i < count; i++) {
          const a = indices[i] * 3;
          const b = indices[i % 3 === 2 ? i - 2 : i + 1] * 3;
          const edge = Math.hypot(pos[a] - pos[b], pos[a+1] - pos[b+1], pos[a+2] - pos[b+2]);
          assert.ok(edge < 0.12, file + " stretched triangle at " + i);
        }
      }
    }
    if (slot !== "InnerTop") {
      const zones = decode(await load("pieces/" + catalog.find((r) => r.id === id).zone.file)).data;
      for (const dye of [1, 2, 3]) assert.ok(zones.includes(dye), id);
    }
  }
  for (const [top, bottom, suit, jacket] of [
    ["Tops-Recon", "Bottoms-Field", "Onepiece-Relay", "Tops-Cloud"],
    ["Tops-Badge", "Bottoms-Patrol", "Onepiece-Flier", "Tops-Rally"],
  ]) {
    const p = sculptStarter("Rimor");
    const equip = (id) => selectPiece(p, id.split("-")[0], id, catalog);
    equip("InnerTop-Service");
    equip(top);
    equip(bottom);
    equip(suit);
    assert.equal(p.wear.Onepiece, suit);
    assert.equal(p.wear.Tops, undefined);
    assert.equal(p.wear.Bottoms, undefined);
    assert.equal(p.wear.InnerTop, "InnerTop-Service");
    equip(jacket);
    assert.equal(p.wear.Onepiece, undefined);
    assert.equal(p.wear.Tops, jacket);
    assert.equal(p.wear.Bottoms, "Bottoms-Tailored");
  }
});

test("the twelve-sided buttons have circular rims on both rigs", async () => {
  for (const [cut, count] of [["Badge", 11], ["Court", 3], ["Gala", 10]]) {
    const row = catalog.find(r => r.id === "Tops-" + cut);
    for (const rig of ["Astrid", "Rimor"]) {
      const { file, n } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      const pos = new Float32Array(bytes.buffer, bytes.byteOffset, 3 * n);
      const uv = new Float32Array(bytes.buffer, bytes.byteOffset + n * 24, 2 * n);
      const vertices = [];
      for (let i = 0; i < n; i++)
        if (uv[2*i] === 1780 / 2048 && uv[2*i+1] === 1290 / 2048) vertices.push(i);
      assert.equal(vertices.length, count, file);
      for (const centre of vertices) {
        const radii = [];
        for (let i = 0; i < n; i++) {
          if (Math.abs(Math.hypot(uv[2*i]*2048 - 1780, uv[2*i+1]*2048 - 1290) - 82) > 0.001) continue;
          const d = Math.hypot(...[0,1,2].map(k => pos[3*i+k] - pos[3*centre+k]));
          if (d < 0.01) radii.push(d);
        }
        assert.ok(radii.length >= 24 && Math.min(...radii) > 0.002, file);
        assert.ok(Math.max(...radii) - Math.min(...radii) < 0.001, file);
      }
    }
  }
});

test("weather mantles cover both horizontal sleeves and follow each upper arm", async () => {
  for (const rig of ["Rimor", "Astrid"]) {
    const { doc } = JSON.parse(new TextDecoder().decode(await load(lib.rigs[rig])));
    const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
    const bones = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
    const scale = rig === "Rimor" ? 1.17 : 1;
    for (const id of ["Outerwear-Rain", "Outerwear-Ghillie"]) {
      const { file, n, count } = catalog.find((r) => r.id === id).parts[0][rig];
      const { buffer, byteOffset: offset } = await load("pieces/" + file);
      const pos = new Float32Array(buffer, offset, n * 3);
      const joints = new Uint16Array(buffer, offset + n * 32, n * 4);
      const weights = new Float32Array(buffer, offset + n * 40, n * 4);
      const indices = new Uint16Array(buffer, offset + n * 56, count);
      const vertices = Array.from({ length: n }, (_, i) =>
        new Vector3().fromArray(pos, 3 * i).divideScalar(scale),
      );
      // Shoot up from inside the sleeve. Cloth must span the arm, not
      // merely end before it, and the hit must move with the correct arm.
      const ray = new Ray(new Vector3(), new Vector3(0, 1, 0));
      const hit = new Vector3();
      for (const sign of [-1, 1]) {
        const arm = bones.indexOf(sign > 0 ? "J_Bip_L_UpperArm" : "J_Bip_R_UpperArm");
        // The shoulder blends with the chest. The elbow moves mostly with the arm.
        const follows = (i, minWeight) => {
          for (let j = i * 4; j < i * 4 + 4; j++)
            if (joints[j] === arm && weights[j] >= minWeight) return true;
          return false;
        };
        for (const x of [0.25, 0.30]) {
          for (const z of [-0.055, 0, 0.03]) {
            ray.origin.set(sign * x, 1.24, z);
            let covered = false;
            for (let i = 0; i < count; i += 3) {
              const a = indices[i], b = indices[i + 1], c = indices[i + 2];
              if (!ray.intersectTriangle(vertices[a], vertices[b], vertices[c], false, hit))
                continue;
              if (hit.y > 1.285 && [a, b, c].every((i) => follows(i, x < 0.3 ? 0.15 : 0.5))) {
                covered = true;
                break;
              }
            }
            assert.ok(covered, file + " missing arm coverage at " + ray.origin.toArray());
          }
        }
      }
    }
  }
});

test("muscular shoulders do not inflate the cloth above a combat sleeve", async () => {
  for (const id of ["Outerwear-Rain", "Outerwear-Ghillie"]) {
    const project = sculptStarter("Rimor");
    project.sculpt = { preset: "Muscular" };
    selectPiece(project, "Tops", "Tops-Scout", catalog);
    selectPiece(project, "Outerwear", id, catalog);
    const model = readAvatar(await compose(project, lib, load));
    const primitives = model.doc.meshes.flatMap((mesh) => mesh.primitives);
    function crest(key, side) {
      const part = primitives.find((p) =>
        model.doc.materials[p.material].extras?.mazatFabric?.key === key + ".0",
      );
      const positions = stream(model, part.attributes.POSITION);
      let peak = -Infinity;
      for (const i of stream(model, part.indices)) {
        const x = side * positions[i * 3];
        if (x > 0.26 && x < 0.34)
          peak = Math.max(peak, positions[i * 3 + 1]);
      }
      assert.ok(Number.isFinite(peak), key + " missing upper arm");
      return peak;
    }
    for (const side of [-1, 1]) {
      const gap = crest(id, side) - crest("Tops-Scout", side);
      assert.ok(gap > 0 && gap < 0.05, id + " shoulder clearance " + gap);
    }
  }
});

test("camouflage prints cover each cut with three independent dye zones", async () => {
  for (const id of printCuts) {
    const row = catalog.find((r) => r.id === id);
    const zone = decode(await load("pieces/" + row.zone.file));
    const signatures = new Set();
    for (const key of Object.keys(prints)) {
      const mask = decode(await load(printFile(id, key)));
      assert.equal(mask.width, zone.width);
      assert.equal(mask.height, zone.height);
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < mask.data.length; i += 17) counts[mask.data[i] & 3]++;
      assert.ok(counts.every((n) => n > 10), id + " " + key);
      signatures.add(counts.join("/"));
    }
    assert.equal(signatures.size, Object.keys(prints).length);
  }
});

test("uniforms export recolored fabric and retain prints only on equipped pieces", async () => {
  for (const [top, bottom, next] of [
    ["Tops-Recon", "Bottoms-Recon", "Tops-Scout"],
    ["Tops-Recon", "Bottoms-Recon", "Tops-Court"],
  ]) {
    const p = sculptStarter("Astrid");
    selectPiece(p, "Tops", top, catalog);
    selectPiece(p, "Bottoms", bottom, catalog);
    p.hat = "boonie";
    setPrint(p, "hat", "tiger");
    setPrint(p, top, "tiger");
    setPrint(p, bottom, "arctic");
    p.tints[top + ".0.secondary"] = "#ee2244";
    const model = readAvatar(await compose(p, lib, load));
    const ix = model.doc.materials.findIndex(
      (m) => m.extras?.mazatFabric?.key === top + ".0",
    );
    assert.ok(ix >= 0, top);
    const atlas = decode(imageAt(model, ix));
    const mask = decode(await load(printFile(top, "tiger")));
    assert.ok(atlas.channels === 3 || atlas.channels === 4, top);
    const pixel = mask.data.findIndex((code, i) =>
      code === (40 * 4 + 2) && (atlas.channels === 3 || atlas.data[4 * i + 3] === 255),
    );
    assert.ok(pixel >= 0, top);
    const j = pixel * atlas.channels;
    assert.deepEqual([...atlas.data.slice(j, j + 3)], [238, 34, 68], top);
    selectPiece(p, "Tops", next, catalog);
    assert.deepEqual(p.patterns, { hat: "tiger", [bottom]: "arctic" });
    setPrint(p, "hat", "");
    setPrint(p, bottom, "");
    assert.equal(p.patterns, undefined);
    assert.throws(() => validate({ ...p, patterns: { [top]: "../bad" } }, lib));
  }
});

test("new starters and templates only equip discoverable cuts and finishes", () => {
  const outfits = templates.map(({ id }) => fromTemplate(id));
  for (const base of ["Yvette-Proto", "Rimor"]) {
    const male = base === "Rimor";
    const basics = {
      InnerBottom: male ? "InnerBottom-Trunk" : "InnerBottom-Brief",
      InnerTop: male ? "InnerTop-Rib" : "InnerTop-Band",
      Shoes: "Shoes-Kickflip",
    };
    const blank = project(base, true);
    assert.deepEqual(blank.wear, { ...basics, Tops: "Tops-Crew", Bottoms: "Bottoms-Tailored" });
    outfits.push(blank);
    for (const starter of [sculptStarter(base), detailedStarter(base)]) {
      assert.deepEqual(starter.wear, {
        ...basics, ...(!male && { Tops: "Tops-Iris" }), Bottoms: "Bottoms-Denim",
      });
      outfits.push(starter);
    }
  }
  for (const { wear, base } of outfits)
    for (const [slot, id] of Object.entries(wear))
      assert.equal(rackCut(id, findModel(base).body).slot, slot, id);
});

test("new male starters keep a white ribbed tank underneath shirts", () => {
  for (const p of [project("Rimor", true), sculptStarter("Rimor"), detailedStarter("Rimor")]) {
    for (const top of ["Tops-Badge", "Tops-Loom", "Tops-Point", "Tops-Crew", null]) {
      selectPiece(p, "Tops", top, catalog);
      assert.equal(p.wear.InnerTop, "InnerTop-Rib");
      assert.equal(p.tints["InnerTop-Rib.layer"], "#ffffff");
      assert.equal(p.tints["InnerTop-003.layer"], undefined);
    }
  }
});

test("tops have finite geometry, usable dye zones and previews", async () => {
  for (const row of catalog.filter(r => r.slot === "Tops")) {
    const { id } = row;
    assert.equal(row.dyes.length, 3, id);
    const zones = decode(await load("pieces/" + row.zone.file));
    const map = decode(await load(lib.solar[row.parts[0].map]));
    assert.deepEqual([zones.width, zones.height], [map.width, map.height]);
    assert.ok((await load("pieces/" + id + ".webp")).length > 0);
    for (const [rig, body] of [["Rimor", "Male"], ["Astrid", "Female"]]) {
      rackCut(id, body);
      const { file, n, count } = row.parts[0][rig];
      const bytes = await load("pieces/" + file);
      assert.equal(bytes.byteLength, n * 56 + count * 2);
      const floats = new Float32Array(bytes.buffer, bytes.byteOffset, 8 * n);
      assert.ok(floats.every(Number.isFinite), file);
      const indices = new Uint16Array(
        bytes.buffer,
        bytes.byteOffset + 56 * n,
        count,
      );
      // Thin piping and printed accents can fall between vertices.
      const used = new Set();
      assert.ok(indices.every((i) => i < n));
      for (let k = 0; k < indices.length && used.size < 3; k += 3) {
        const [a, b, c] = indices.subarray(k, k + 3).map((i) => 2 * i);
        const tex = floats.subarray(6 * n);
        for (let x = 0; x <= 8; x++)
          for (let y = 0; y <= 8 - x; y++) {
            const at = (d) =>
              (tex[a + d] * x + tex[b + d] * y + tex[c + d] * (8 - x - y)) / 8;
            const u = Math.min(
              zones.width - 1,
              Math.floor(at(0) * zones.width),
            );
            const v = Math.min(
              zones.height - 1,
              Math.floor(at(1) * zones.height),
            );
            used.add(zones.data[v * zones.width + u]);
          }
      }
      for (const dye of [1, 2, 3])
        assert.ok(used.has(dye), file + " missing dye " + dye);
    }
  }
});

test("the folded off-shoulder binding follows all eight sculpt presets", async () => {
  async function clearance(base, preset) {
    const project = sculptStarter(base);
    if (preset) project.sculpt = { preset };
    else {
      delete project.build;
      delete project.sculpt;
    }
    project.preserveFullBody = true;
    selectPiece(project, "Tops", "Tops-Lilac", catalog);
    const model = readAvatar(await compose(project, lib, load));
    const parts = model.doc.meshes.flatMap((m) => m.primitives);
    const mat = (p) => model.doc.materials[p.material];
    const skin = parts.find((p) => mat(p).name.includes("_Body_00_SKIN"));
    const sweater = parts.find(
      (p) => mat(p).extras?.mazatFabric?.key === "Tops-Lilac.0",
    );
    const body = stream(model, skin.attributes.POSITION);
    const indices = stream(model, skin.indices);
    const cloth = stream(model, sweater.attributes.POSITION);
    const uv = stream(model, sweater.attributes.TEXCOORD_0);
    const faces = [];
    for (let i = 0; i < indices.length; i += 3) {
      const vertices = Array.from(indices.subarray(i, i + 3), (j) =>
        new Vector3().fromArray(body, 3 * j),
      );
      if (vertices.some((v) => v.y > 1.1 && Math.abs(v.x) < 0.35))
        faces.push(new Triangle(...vertices));
    }
    const q = new Vector3(),
      point = new Vector3();
    const gaps = [];
    for (const i of new Set(stream(model, sweater.indices))) {
      // Upper edge of the ribbed binding island, including both sleeves.
      if (![42, 1040].includes(uv[2 * i + 1] * 2048)) continue;
      point.fromArray(cloth, 3 * i);
      let gap = Infinity;
      for (const face of faces)
        gap = Math.min(
          gap,
          face.closestPointToPoint(point, q).distanceTo(point),
        );
      gaps.push(gap);
    }
    assert.ok(gaps.length > 50);
    return gaps;
  }

  for (const [base, body] of [["Astrid", "Female"], ["Rimor", "Male"]]) {
    // Lilac has a rolled double layer with intentional ease. Measure how
    // each point moves relative to the skin, including at the arm seams.
    const rest = await clearance(base);
    assert.ok(Math.max(...rest) < 0.035, base + " binding at rest");
    for (const preset of Object.keys(physiques[body])) {
      const fit = await clearance(base, preset);
      assert.equal(fit.length, rest.length);
      const increase = Math.max(...fit.map((gap, i) => gap - rest[i]));
      assert.ok(increase < 0.012, base + " " + preset + " excess clearance " + increase);
    }
  }
});

test("hoods can fit a bald character without a hair mesh", async () => {
  for (const id of ["Outerwear-Ghillie", "Outerwear-Rain"]) {
    const p = sculptStarter("Rimor");
    p.locks = { AllHair: bald };
    selectPiece(p, "Outerwear", id, catalog);
    const { doc } = readAvatar(await compose(p, lib, load));
    assert.ok(doc.materials.some(m => m.extras?.mazatFabric?.key === id + ".0"));
  }
});

test("patrol cap keeps the embroidered mark when changing camouflage", async () => {
  const p = sculptStarter("Rimor");
  p.hat = "patrol";
  async function atlas() {
    const model = readAvatar(await compose(p, lib, load));
    const i = model.doc.materials.findIndex(m => m.name === "Mazat · Patrol cap");
    const texture = decode(imageAt(model, i));
    assert.equal(texture.width, 512);
    return texture.data;
  }
  const base = await atlas();
  setPrint(p, "hat", "arctic");
  const winter = await atlas();
  const split = base.length / 2;
  assert.notDeepEqual(base.subarray(split), winter.subarray(split));
  // The patch's colours may change. Its light logo must survive both palettes.
  for (const data of [base, winter]) {
    let light = 0, dark = 0;
    const channels = data.length / (512 * 512);
    for (let y = 128; y < 256; y++)
      for (let x = 192; x < 320; x++) {
        const r = data[channels * (512 * y + x)];
        if (r > 150) light++;
        if (r < 90) dark++;
      }
    assert.ok(light > 1000 && dark > 1000);
  }
});

test("straight jeans export independent fabric, belt and buckle colors", async () => {
  const id = "Bottoms-Denim";
  const row = catalog.find(r => r.id === id);
  const zone = decode(await load("pieces/" + row.zone.file));
  for (const rig of ["Astrid", "Rimor"]) {
    const p = sculptStarter(rig);
    selectPiece(p, "Bottoms", id, catalog);
    assert.equal(p.tints[id + ".0"], undefined, "keep the authored belt and buckle on selection");
    for (const [i, channel] of ["primary", "secondary", "tertiary"].entries())
      p.tints[id + ".0." + channel] = ["#ed1515", "#15ed15", "#1515ed"][i];
    const model = readAvatar(await compose(p, lib, load));
    const ix = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === id + ".0");
    const atlas = decode(imageAt(model, ix));
    assert.equal(atlas.width, 2048);
    const hits = [0, 0, 0];
    for (let i = 0; i < zone.data.length; i++) {
      const k = zone.data[i] - 1, j = i * atlas.channels;
      if (k >= 0 && k < 3 && atlas.data[j + k] > 160 && atlas.data[j + (k + 1) % 3] < 70) hits[k]++;
    }
    for (const count of hits) assert.ok(count > 100, rig + " " + hits);
  }
});

test("an armband follows the visible sleeve and shrinks on the bare arm", async () => {
  const p = sculptStarter("Rimor");
  selectPiece(p, "Tops", null, catalog);
  selectPiece(p, "InnerTop", null, catalog);
  selectPiece(p, "AccessoryBand", "AccessoryBand-Band", catalog);
  async function circumference() {
    const { doc } = readAvatar(await compose(p, lib, load));
    const band = doc.meshes.flatMap(m => m.primitives).find(prim =>
      doc.materials[prim.material].extras?.mazatFabric?.key === "AccessoryBand-Band.0");
    const { min, max } = doc.accessors[band.attributes.POSITION];
    return Math.PI * (max[1] - min[1] + max[2] - min[2]) / 2;
  }
  const bare = await circumference();
  selectPiece(p, "Tops", "Tops-Recon", catalog);
  const dressed = await circumference();
  assert.ok(dressed > bare + 0.01, "sleeve " + dressed + " bare " + bare);
});
