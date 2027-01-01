import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { packAvatar } from "../src/avatar.js";
import { applyMazatStyle } from "../src/integration/loader.mjs";
import { MazatPlugin, disposeAvatar } from "../src/integration/vrm/avatar.mjs";
import { bindMaterials } from "../src/integration/vrm/material.mjs";
import { constraints } from "../src/integration/vrm/pose.mjs";
import { springRig } from "../src/integration/vrm/springs.mjs";
import { stageTextures, trimFaceBuffers } from "../src/preview-resources.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " differs from " + b);

// A real binary glTF with one primitive, one morph, a head and two joints.
// No browser, external buffers, textures or user project needed.
async function avatar() {
  const data = new Uint8Array(
    new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0]).buffer,
  );
  const doc = {
    asset: { version: "2.0", extras: { mazatStyle: "Manga" } },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: "hips", translation: [0, 1, 0], children: [1] },
      { name: "head", translation: [0, 0.5, 0], mesh: 0, children: [2] },
      { name: "root", translation: [0, 0.2, 0], children: [3] },
      { name: "tip", translation: [0, 0, -0.12] },
    ],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 }, targets: [{ POSITION: 1 }], material: 0 }] },
    ],
    buffers: [{ byteLength: data.length }],
    bufferViews: [0, 36].map((byteOffset) => ({ buffer: 0, byteOffset, byteLength: 36 })),
    accessors: [0, 1].map((bufferView) => ({
      bufferView,
      componentType: 5126,
      count: 3,
      type: "VEC3",
      min: bufferView ? [0, -1, 0] : [0, 0, 0],
      max: bufferView ? [0, 0, 0] : [1, 1, 0],
    })),
    materials: [
      {
        name: "Hair",
        alphaMode: "MASK",
        alphaCutoff: 0.77,
        extensions: {
          VRMC_materials_mtoon: {
            specVersion: "1.0",
            outlineWidthMode: "worldCoordinates",
            outlineWidthFactor: 0.002,
            uvAnimationScrollYSpeedFactor: 0.25,
            shadeColorFactor: [0.5, 0.5, 0.5],
          },
        },
      },
    ],
    extensionsUsed: ["VRMC_vrm", "VRMC_springBone", "VRMC_materials_mtoon"],
    extensions: {
      VRMC_vrm: {
        specVersion: "1.0",
        meta: { name: "Fixture" },
        humanoid: { humanBones: { hips: { node: 0 }, head: { node: 1 } } },
        expressions: {
          preset: {
            blink: { morphTargetBinds: [{ node: 1, index: 0, weight: 1 }] },
            happy: {
              overrideBlink: "blend",
              materialColorBinds: [{ material: 0, type: "shadeColor", targetValue: [1, 0, 1, 1] }],
            },
            surprised: { isBinary: true, overrideBlink: "block" },
          },
        },
      },
      VRMC_springBone: {
        specVersion: "1.0",
        springs: [{ center: 0, joints: [{ node: 2 }, { node: 3 }] }],
      },
    },
  };
  const loader = new GLTFLoader().register((p) => new MazatPlugin(p));
  const gltf = await loader.parseAsync(packAvatar(doc, [data], data.length).buffer, "");
  const vrm = gltf.userData.vrm;
  applyMazatStyle(vrm, doc);
  return vrm;
}

test("VRM import preserves the material, outline, render hooks and live controls", async () => {
  const vrm = await avatar();
  const [fill, outline] = vrm.materials;
  assert.equal(vrm.meta.name, "Fixture");
  assert.equal(fill.alphaTest, 0.77);
  assert.equal(outline.side, T.BackSide);
  assert.equal(outline.isOutline, true);
  assert.equal(fill.defines.MAZAT_MANGA, 1);
  const mesh = vrm.humanoid.getRawBoneNode("head");
  assert.deepEqual(
    mesh.geometry.groups.map((g) => g.materialIndex),
    [0, 1],
  );
  const shader = { ...T.ShaderLib.lambert, uniforms: {} };
  fill.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /vec3 directBand/);
  assert.match(shader.vertexShader, /vec2 animateUV/);
  vrm.update(0.2);
  near(shader.uniforms.uvMotion.value.y, 0.05);
  fill.shadingToonyFactor = 0.8;
  near(shader.uniforms.shadingToonyFactor.value, 0.8);
  let count = 0;
  mesh.geometry.addEventListener("dispose", () => count++);
  for (const m of vrm.materials) m.addEventListener("dispose", () => count++);
  disposeAvatar(vrm.scene);
  assert.equal(count, 3);
});

test("texture completion order cannot change the draw order of overlapping parts", async () => {
  const scene = new T.Scene(),
    associations = new Map();
  const names = ["Face", "Hair"];
  const json = {
    meshes: names.map((_, material) => ({ primitives: [{ material }] })),
    materials: names.map((name, index) => ({
      name,
      pbrMetallicRoughness: { baseColorTexture: { index } },
      extensions: { VRMC_materials_mtoon: { specVersion: "1.0" } },
    })),
  };
  for (const meshes of [0, 1, 0]) {
    const mesh = new T.Mesh();
    associations.set(mesh, { meshes });
    scene.add(mesh);
  }
  let release;
  const first = new Promise((resolve) => {
    release = resolve;
  });
  const parser = {
    json,
    associations,
    assignTexture(params, name, info) {
      params[name] = new T.Texture();
      if (info.index === 0) return first;
    },
  };
  const ready = bindMaterials({ scene, parser });
  // Let the second texture finish before the first.
  await new Promise((resolve) => setImmediate(resolve));
  release();
  const materials = await ready;
  assert.deepEqual(
    materials.map((m) => m.name),
    names,
  );
  assert.ok(materials[0].id < materials[1].id);
  assert.equal(scene.children[0].material, scene.children[2].material);
  disposeAvatar(scene);
});

test("facial materials upload only their own vertices and preserve all indexed expression data", () => {
  const g = new T.BufferGeometry();
  const base = new T.BufferAttribute(Float32Array.from({ length: 24 }, (_, i) => i), 3);
  const weights = new T.BufferAttribute(Uint8Array.from({ length: 32 }, (_, i) => i), 4, true);
  g.setAttribute("position", base);
  g.setAttribute("skinWeight", weights);
  g.setIndex([3, 5, 4, 4, 6, 5]);
  const original = g.index;
  g.morphAttributes.position = [base, base.clone()];
  g.morphAttributes.normal = [base.clone(), base.clone()];
  trimFaceBuffers(g);
  assert.deepEqual([...g.index.array], [0, 2, 1, 1, 3, 2]);
  assert.deepEqual([...original.array], [3, 5, 4, 4, 6, 5]);
  for (const a of [g.attributes.position, ...Object.values(g.morphAttributes).flat()]) {
    assert.equal(a.count, 4);
    for (let i = 0; i < original.count; i++)
      assert.equal(a.getX(g.index.getX(i)), base.getX(original.getX(i)));
  }
  assert.equal(g.attributes.position.array.buffer, base.array.buffer);
  assert.equal(g.attributes.skinWeight.getW(0), weights.getW(3));
  assert.equal(base.count, 8);
});

test("texture staging restores full-size originals, including shared maps on a rapid outfit swap", t => {
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) };
  let closed = 0;
  const scene = new T.Scene();
  const originals = Array.from({ length: 4 }, () => ({
    width: 2048, height: 1024, close() { closed++; },
  }));
  for (const image of originals) {
    const map = new T.Texture(image);
    scene.add(new T.Mesh(undefined, new T.MeshBasicMaterial({ map, alphaMap: map.clone() })));
  }
  const pending = stageTextures(scene, false);
  assert.equal(pending.length, originals.length);
  assert.equal(scene.children[0].material.map.image.width, 1024);
  pending.shift()();
  assert.equal(scene.children[0].material.map.image, originals[0]);
  assert.equal(scene.children[1].material.map.image.height, 512);
  for (const restore of pending) restore();
  for (const [i, child] of scene.children.entries()) {
    assert.equal(child.material.map.image, originals[i]);
    assert.equal(child.material.alphaMap.image, originals[i]);
  }
  assert.equal(closed, 0);
  assert.equal(stageTextures(scene, true).length, 0);
  assert.equal(closed, 4);
  disposeAvatar(scene);
  assert.equal(closed, 4);
});

test("a context reset releases GPU objects but keeps shared image data until the avatar is closed", () => {
  const scene = new T.Scene();
  let closed = 0, released = 0;
  const map = new T.Texture({ close() { closed++; } });
  map.addEventListener("dispose", () => released++);
  const cloth = new T.MeshBasicMaterial({ map });
  const lining = new T.MeshBasicMaterial({ map: map.clone() });
  scene.add(new T.Mesh(undefined, [cloth, lining]), new T.Mesh(undefined, cloth));
  disposeAvatar(scene, { keepImages: true });
  assert.equal(released, 1);
  assert.equal(closed, 0);
  disposeAvatar(scene);
  assert.equal(released, 2);
  assert.equal(closed, 1);
});

test("expressions blend, block and reset without accumulating morphs or dyes", async () => {
  const vrm = await avatar(),
    ex = vrm.expressionManager;
  const head = vrm.humanoid.getRawBoneNode("head");
  ex.setValue("blink", 1);
  ex.setValue("happy", 0.25);
  for (let i = 0; i < 4; i++) vrm.update(1 / 60);
  near(head.morphTargetInfluences[0], 0.75);
  for (const m of vrm.materials) near(m.shadeColorFactor.g, 0.375);
  ex.setValue("surprised", 0.75);
  vrm.update(0);
  near(head.morphTargetInfluences[0], 0);
  ex.resetValues();
  vrm.update(0);
  near(head.morphTargetInfluences[0], 0);
  near(vrm.materials[0].shadeColorFactor.g, 0.5);
});

test("normalized poses work under a transformed parent and reset springs", async () => {
  const vrm = await avatar(),
    body = vrm.humanoid;
  vrm.scene.scale.setScalar(1.3);
  vrm.scene.rotation.y = 0.8;
  vrm.scene.position.set(0.1, 2, 3);
  body.setNormalizedPose({
    hips: { position: [0, 0.2, 0] },
    head: { rotation: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 0.6).toArray() },
  });
  vrm.update(1 / 60);
  near(body.getRawBoneNode("hips").position.y, 1.2);
  near(body.getRawBoneNode("head").rotation.y, 0.6);
  assert.equal(vrm.springBoneManager.joints.size, 1);
  const [{ bone, child }] = vrm.springBoneManager.joints;
  near(child.position.length(), 0.12);
  body.resetNormalizedPose();
  vrm.update(0);
  vrm.springBoneManager.reset();
  near(body.getRawBoneNode("hips").position.y, 1);
  near(body.getRawBoneNode("head").rotation.y, 0);
  near(bone.quaternion.w, 1);
});

test("roll, rotation and aim constraints resolve their inputs before applying weights", () => {
  const nodes = Array.from({ length: 4 }, () => new T.Bone());
  const constraintsByNode = [
    { roll: { source: 1, rollAxis: "X", weight: 1 } },
    { rotation: { source: 2, weight: 0.5 } },
    null,
    { aim: { source: 2, aimAxis: "PositiveZ", weight: 1 } },
  ];
  const doc = {
    nodes: constraintsByNode.map((constraint) => ({
      extensions: { VRMC_node_constraint: { constraint } },
    })),
  };
  const rig = constraints(doc, nodes);
  nodes[2].rotation.x = 0.8;
  nodes[2].position.x = 1;
  rig.update();
  near(nodes[0].rotation.x, 0.4);
  near(nodes[1].rotation.x, 0.4);
  near(new T.Vector3(0, 0, 1).applyQuaternion(nodes[3].quaternion).x, 1);
  constraintsByNode[1].rotation.source = 0;
  assert.throws(() => constraints(doc, nodes), /Cyclic/);
});

test("sphere and capsule contacts deflect spring joints without stretching links", () => {
  for (const type of ["sphere", "capsule"]) {
    const nodes = [new T.Group(), new T.Bone(), new T.Bone()];
    nodes[0].add(nodes[1]);
    nodes[1].add(nodes[2]);
    nodes[2].position.y = -0.1;
    nodes[0].updateMatrixWorld(true);
    const data = { offset: [0.01, -0.1, 0], radius: 0.025 };
    if (type === "capsule") data.tail = [0.01, -0.2, 0];
    const rig = springRig(
      {
        extensions: {
          VRMC_springBone: {
            colliders: [{ node: 0, shape: { [type]: data } }],
            colliderGroups: [{ colliders: [0] }],
            springs: [{ joints: [{ node: 1 }, { node: 2 }], colliderGroups: [0] }],
          },
        },
      },
      nodes,
    );
    rig.update(1 / 60);
    const pos = nodes[2].getWorldPosition(new T.Vector3());
    near(pos.length(), 0.1);
    assert(pos.x < -0.01);
  }
});
