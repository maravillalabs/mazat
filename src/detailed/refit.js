import { finishSkin } from "./compact.js";
import { fitHeadpiece } from "../signature-head-fit.js";
import { fitBody } from "./body.js";
import { detailedSettings } from "./settings.js";
import { install } from "./hair/bridge/install.js";
import { bindMatrices, pivots } from "../sculpt.js";
import { stream } from "../fit.js";

// Keep a single, unmodified fitting room in the worker while the user
// drags a slider. Skip painting, PNG compression and the glTF round trip.
// Only a complete compose can supply an export or a new fitting room.
export function refitter(model, recipe, art, garments, lib, load, { hat, hood }) {
  const source = structuredClone(model);
  const sex = recipe.detailed.sex;
  return async ({ settings, hairLength, hairVolume }) => {
    const p = {
      ...recipe,
      values: { ...recipe.values, hairLength, hairVolume },
      detailed: detailedSettings(sex === "F" ? "Female" : "Male", settings),
    };
    if (p.detailed.motion !== recipe.detailed.motion || p.detailed.hairMotion !== recipe.detailed.hairMotion) return;
    const work = structuredClone(source);
    fitBody(work, p.detailed, art, garments, p.wear, p.preserveFullBody);
    await install(work, p, lib, load, { hat, hood });
    if (p.headpiece && p.headpiece !== "none") fitHeadpiece(work, p);
    finishSkin(work, false);
    const { doc: d } = work;
    const geometry = {},
      transfer = new Set();
    const read = (x) => {
      transfer.add(x.buffer);
      return x;
    };
    const saved = new Map();
    for (const node of d.nodes) {
      if (!["Body", "Hair"].includes(node.name) || node.mesh == null) continue;
      const parts = d.meshes[node.mesh].primitives;
      geometry[node.mesh] = parts.map((q) => {
        const a = q.attributes;
        if (!saved.has(a.POSITION)) {
          const data = {};
          for (const [key, name] of [
            ["position", "POSITION"],
            ["normal", "NORMAL"],
            ["skinIndex", "JOINTS_0"],
            ["skinWeight", "WEIGHTS_0"],
          ]) {
            if (a[name] != null) data[key] = read(stream(work, a[name]).slice());
          }
          saved.set(a.POSITION, data);
        }
        return { material: q.material, attributes: saved.get(a.POSITION) };
      });
    }
    const joints = pivots.map((k) => d.nodes[d.extensions.VRMC_vrm.humanoid.humanBones[k].node].translation);
    const binds = d.skins.map((s) => read(bindMatrices(work, s).slice()));
    return { patch: { geometry, joints, binds }, transfer: [...transfer] };
  };
}
