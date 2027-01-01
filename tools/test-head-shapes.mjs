import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "fast-png";
import { Triangle, Vector3 } from "three";
import { readAvatar } from "../src/avatar.js";
import { detailedStarter } from "../src/catalog.js";
import { compose, imageAt } from "../src/compose.js";
import { stream } from "../src/fit.js";
import { designs, detailedSettings } from "../src/detailed/settings.js";
import { fitHead, heads } from "../src/detailed/face/head.js";

const load = async path => new Uint8Array(readFileSync("public/library/" + path));
const library = JSON.parse(readFileSync("public/library/index.json"));
const face = m => m.doc.meshes.find(mesh => mesh.extras?.targetNames?.includes("Fcl_MTH_U"));
const toModel = async p => readAvatar(await compose(p, library, load));

test("existing Anime projects default to the original head", () => {
  assert.deepEqual(designs.head, heads.map(({id,name}) => ({id,name})));
  for (const body of ["Male", "Female"]) {
    assert.equal(detailedSettings(body, {}).head, "base");
    assert.throws(() => detailedSettings(body, { head: "missing" }), /head/);
  }
  // Neither default path needs to touch any of the mesh buffers.
  fitHead(null, {});
  fitHead(null, { head:"base" });
});

test("the shorter nose survives VRM export and switching back to Base restores its maps", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.locks = { AllHair: "Bald" };
  async function maps(head) {
    p.detailed.head = head;
    const model = await toModel(p);
    const { doc, binary } = model;
    const skin = face(model).primitives.find(pr => doc.materials[pr.material].name.includes("_Face_00_SKIN"));
    const toon = doc.materials[skin.material].extensions.VRMC_materials_mtoon;
    const png = t => {
      const image = doc.images[doc.textures[t.index].source];
      const view = doc.bufferViews[image.bufferView];
      const start = view.byteOffset ?? 0;
      return binary.subarray(start, start + view.byteLength);
    };
    return {
      color: imageAt(model, skin.material),
      light: png(toon.shadingShiftTexture),
      width: toon.outlineWidthMultiplyTexture && png(toon.outlineWidthMultiplyTexture),
    };
  }
  const old = await maps("base");
  const revised = await maps("soft");
  assert.notDeepEqual(old.color, revised.color);
  assert.notDeepEqual(old.light, revised.light);
  const { data, width, height, channels } = decode(revised.width);
  const sample = (u, v) => data[(Math.floor(v * height) * width + Math.floor(u * width)) * channels];
  assert.ok(sample(.5, .657) > 120 && sample(.5, .657) < 168);
  assert.equal(sample(.62, .657), 255, "cheek outline");
  assert.equal(sample(.5, .78), 255, "lower face outline");
  assert.deepEqual(await maps("base"), old);
});

test("exported brows stay front-facing under every expression on soft and round eyes", async () => {
  // These high lids and low arches exercise the smallest clearances in the
  // fitted masks, the wide Anime ink strip, and their respective eye offsets.
  for (const [base, eye, brow, head] of [
    ["Yvette-Proto", "soft", "lance", "soft"],
    ["Yvette-Proto", "round", "base", "heart"],
    ["Rimor", "round", "leaf", "square"],
    ["Rimor", "soft", "saber", "refined"],
  ]) {
    const p = detailedStarter(base);
    p.locks = { AllHair: "Bald" };
    Object.assign(p.detailed, { eye, brow, head });
    const model = await toModel(p);
    const mesh = face(model);
    const strip = mesh.primitives.find(pr => model.doc.materials[pr.material].name.includes("_FaceBrow_"));
    const order = stream(model, strip.indices);
    const pos = stream(model, strip.attributes.POSITION);
    assert.equal(strip.targets.length, mesh.extras.targetNames.length);
    for (let k = -1; k < strip.targets.length; k++) {
      const delta = k < 0 ? null : stream(model, strip.targets[k].POSITION);
      const at = (i, c) => pos[3*i+c] + (delta?.[3*i+c] ?? 0);
      for (let i = 0; i < order.length; i += 3) {
        const a = order[i], b = order[i+1], c = order[i+2];
        const area = (at(b,0)-at(a,0))*(at(c,1)-at(a,1)) - (at(b,1)-at(a,1))*(at(c,0)-at(a,0));
        assert.ok(area > 1e-8, [base, eye, brow, mesh.extras.targetNames[k] ?? "rest", i/3].join(" "));
      }
    }
  }
});

test("Cat curl keeps the outer lip seam facing out through the U vowel", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.locks = { AllHair: "Bald" };
  p.detailed.mouth = "point";
  for (const { id } of heads.slice(1)) {
    p.detailed.head = id;
    const model = await toModel(p);
    const mesh = face(model);
    const skin = mesh.primitives.find(pr => model.doc.materials[pr.material].name.includes("_Face_00_SKIN"));
    const pos = stream(model, skin.attributes.POSITION);
    const delta = stream(model, skin.targets[mesh.extras.targetNames.indexOf("Fcl_MTH_U")].POSITION);
    // Mirrored triangles at the outer roll of the upper lip on the female rig.
    // The inner mouth intentionally turns inside the head while speaking.
    for (const tri of [[2254, 2248, 2242], [2231, 2232, 2227]]) {
      const normal = t => Triangle.getNormal(...tri.map(i => new Vector3().fromArray(pos, i*3)
        .addScaledVector(new Vector3().fromArray(delta, i*3), t)), new Vector3());
      for (const t of [.5, .9, .98, 1])
        assert.ok(normal(0).dot(normal(t)) > 0, id + " folded lip at " + t);
    }
  }
});

for (const [sex,base] of [["F", "Yvette-Proto"], ["M", "Rimor"]]) {
  test(base + " head shapes keep the seam, rig, morphs and normal lengths", async () => {
    const p = detailedStarter(base);
    if (sex === "M") p.facialHair = "full";
    const original = await toModel(p);
    const attrs = face(original).primitives[0].attributes;
    const a = stream(original, attrs.POSITION);
    const bounds = original.doc.accessors[attrs.POSITION];
    const lengths = new Set();
    const spacing = new Map();
    const iris = face(original).primitives.find(pr => original.doc.materials[pr.material].name.includes("_EyeIris_"));
    const irisVertices = [...new Set(stream(original, iris.indices))];
    const beard = original.doc.meshes.flatMap(m => m.primitives)
      .find(pr => original.doc.materials[pr.material].extras?.beard);
    if (p.facialHair) assert.ok(beard);
    for (const { id } of heads.slice(1)) {
      const copy = { doc: structuredClone(original.doc), binary: original.binary.slice() };
      fitHead(copy, { head:id, sex });
      const b = stream(copy, attrs.POSITION), n = stream(copy, attrs.NORMAL);
      const centers = stream(copy, iris.attributes.POSITION);
      spacing.set(id, irisVertices.reduce((sum, i) => sum + Math.abs(centers[3 * i]), 0) / irisVertices.length);
      let far = 0;
      for (let i = 0; i < b.length; i += 3) {
        const movement = Math.hypot(a[i]-b[i], a[i+1]-b[i+1], a[i+2]-b[i+2]);
        far = Math.max(far, movement);
        if (a[i+1] > bounds.min[1] + .7*(bounds.max[1]-bounds.min[1]))
          assert.equal(movement, 0, "scalp seam");
        const len = Math.hypot(n[i], n[i+1], n[i+2]);
        assert.ok(Math.abs(len-1) < 1e-4, "normal " + i/3);
      }
      // Refined should stay close to the old model. Allow for the larger male rig.
      const limit = id !== "refined" ? .018 : sex === "M" ? .0068 : .003;
      assert.ok(far > .001 && far < limit, id + " distance " + far);
      lengths.add(far);
      if (beard) {
        const key = beard.attributes.POSITION;
        assert.ok(stream(copy,key).some((v,i) => v !== stream(original,key)[i]), "beard follows jaw");
      }
      for (const key of ["TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"])
        assert.deepEqual(stream(copy,attrs[key]), stream(original,attrs[key]));
      const part = face(copy).primitives[0];
      const keys = face(copy).extras.targetNames;
      assert.equal(part.targets.length, keys.length);
      for (const {POSITION, NORMAL} of part.targets) {
        assert.ok(stream(copy,POSITION).every(Number.isFinite));
        if (NORMAL != null) assert.ok(stream(copy,NORMAL).every(Number.isFinite));
      }
      const vowel = part.targets[keys.indexOf("Fcl_MTH_A")].POSITION;
      const old = stream(original,vowel);
      assert.ok(stream(copy,vowel).some((v,i) => Math.abs(v-old[i]) > 0.00001), "speech follows the profile");
    }
    assert.equal(lengths.size, heads.length - 1);
    const narrow = Math.max(...["refined", "heart", "angle"].map(id => spacing.get(id)));
    for (const id of ["soft", "oval", "square"])
      assert.ok(spacing.get(id) > narrow, id + " eye spacing");
  });
}
