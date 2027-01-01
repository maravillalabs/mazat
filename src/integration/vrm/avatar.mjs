import { bindMaterials } from "./material.mjs";
import { constraints, gaze, humanoid } from "./pose.mjs";
import { expressions } from "./expressions.mjs";
import { springRig } from "./springs.mjs";

// GLTFLoader owns glTF, including geometry, skinning and texture decoding.
// This plugin binds the VRM 1.0 extensions consumed by Mazat.
export class MazatPlugin {
  constructor(parser) {
    this.name = "VRMC_vrm";
    this.parser = parser;
  }
  async afterRoot(gltf) {
    const { parser, scene } = gltf;
    const info = parser.json.extensions?.VRMC_vrm;
    if (!info?.humanoid?.humanBones || info.specVersion !== "1.0") return;
    const nodes = await parser.getDependencies("node");
    const materials = await bindMaterials(gltf);
    scene.updateMatrixWorld(true);
    const rig = humanoid(info.humanoid, nodes, scene);
    const face = expressions(info.expressions, nodes, materials, parser);
    const springs = springRig(parser.json, nodes);
    const constraintsRig = constraints(parser.json, nodes);
    const eyes = gaze(info.lookAt, rig, face);
    const animated = materials.filter((m) => m.advanceUV);
    const vrm = {
      scene,
      meta: info.meta,
      materials,
      humanoid: rig,
      expressionManager: face,
      lookAt: eyes,
      springBoneManager: springs,
      nodeConstraintManager: constraintsRig,
      userData: {},
      update(dt) {
        eyes?.update(dt);
        if (rig.autoUpdateHumanBones) rig.update();
        face.update();
        if (dt > 0) for (const m of animated) m.advanceUV(dt);
        constraintsRig?.update();
        if (springs) springs.update(dt, scene);
        else scene.updateMatrixWorld(true);
      },
    };
    gltf.userData.vrm = vrm;
  }
}

export function disposeAvatar(scene, { keepImages = false } = {}) {
  const assets = new Set(),
    bitmaps = new Set();
  scene.traverse((o) => {
    if (o.geometry) assets.add(o.geometry);
    if (o.skeleton) assets.add(o.skeleton);
    for (const m of [o.material ?? []].flat()) {
      if (assets.has(m)) continue;
      assets.add(m);
      for (const t of Object.values(m)) {
        if (!t?.isTexture) continue;
        assets.add(t);
        if (!keepImages && t.image?.close) bitmaps.add(t.image);
      }
    }
  });
  for (const a of assets) a.dispose();
  for (const b of bitmaps) b.close();
}
