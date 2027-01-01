import { Matrix4, Quaternion, Vector3 } from "three";
import { readAvatar } from "../src/avatar.js";
import { fabricKey } from "../src/asset-ids.js";
import { stream } from "../src/fit.js";
import { bindMatrices } from "../src/sculpt.js";
import { imageAt } from "../src/compose.js";
import { breathing } from "../src/idle.js";
import { matrices, surface, contactLength, sampleMotions, withRelaxedIdle } from "./shirt-poses.mjs";

// Keep the original full twist as a separate regression case even when the
// editor uses the relaxed version. Walking and running exercise both leads.
export async function skirtPoses(sweep = false) {
  const frames = await sampleMotions([
    [breathing, "Breathing", null],
    ["studio-243", "Standing", 2],
    ["studio-215", "Walk", sweep ? null : 6],
    // The leading knee is most exposed between the old eight samples.
    // The run loop is short enough to include every frame on a fast pass.
    ["studio-208", "Run", null],
    ["studio-251", "Crouch", 1],
    ["studio-184", "Sit", 1],
  ]);
  // Keep five evenly spaced samples and both peaks of the inward twist.
  const last = frames.findLast(f => f.id === breathing).frame;
  const peaks = new Set([110, 140]);
  for (let i = 0; i < 5; i++) peaks.add(Math.round((i + 0.5) * last / 5));
  const result = withRelaxedIdle(sweep ? frames : frames.filter(f => f.id !== breathing || peaks.has(f.frame)));
  for (const side of ["left", "right"])
    result.push({
      label: "High knee", side,
      rotations: {
        [side + "UpperLeg"]: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI * 0.4),
        [side + "LowerLeg"]: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI * 0.48),
      },
    });
  return result;
}

export const limits = { flipped: 1, crushed: 15, hemFlipped: 1, contact: 5 };

export function needsReview(score) {
  return Object.entries(limits).some(([metric, limit]) => score[metric] > limit);
}

const vec = () => new Vector3();
const edge = vec(), normal = vec();
function area([a, b, c]) {
  return normal.subVectors(b, a).cross(edge.subVectors(c, a));
}

// Use the actual exported vertex and skin buffers. Never evaluate VRM
// constraints, spring simulation or an editor-only fabric correction.
export function skirtRig(model) {
  const d = model.doc;
  const body = d.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const skin = d.skins[body.skin];
  const humanoid = d.extensions.VRMC_vrm.humanoid.humanBones;
  const joints = Object.fromEntries(Object.entries(humanoid).map(([name, b]) => [name, skin.joints.indexOf(b.node)]));
  const binds = bindMatrices(model, skin);
  const pivot = (k) => vec().setFromMatrixPosition(new Matrix4().fromArray(binds, 16 * joints[k]).invert());
  const hip = pivot("leftUpperLeg"), knee = pivot("leftLowerLeg");
  const parents = [];
  d.nodes.forEach((n, i) => n.children?.forEach((child) => (parents[child] = i)));
  const ancestors = skin.joints.map((id) => {
    const chain = [];
    for (let i = parents[id]; i != null; i = parents[i]) {
      const k = skin.joints.indexOf(i);
      if (k >= 0) chain.push(k);
    }
    return chain;
  });
  return { model, parts: d.meshes[body.mesh].primitives, hip, knee, binds, joints, ancestors, arms: true, skin };
}

function geometry(model, q) {
  const a = q.attributes;
  return {
    pos: stream(model, a.POSITION), tri: stream(model, q.indices),
    uv: stream(model, a.TEXCOORD_0),
    weights: stream(model, a.WEIGHTS_0), indices: stream(model, a.JOINTS_0),
    png: imageAt(model, q.material), cutoff: model.doc.materials[q.material].alphaCutoff ?? 0.45,
  };
}

function visible({ tex: [a, b, c], visible }) {
  return visible((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
}

// Compare the triangle's oriented area with a locally rigid copy of the
// same triangle. A skirt lifting with the knee is not a fold. Projecting
// against the bind normal alone would classify a seated panel as collapsed.
function panels(pose, part, hip, knee, measured, hem) {
  const h = hip.y - knee.y;
  const centre = vec();
  for (const face of pose([])) {
    centre.setScalar(0);
    for (const p of face.rest) centre.addScaledVector(p, 1 / 3);
    if (centre.y > hip.y + 0.14 * h ||
        Math.abs(centre.x) > 1.2 * hip.x || Math.abs(centre.z) < 0.58 * hip.x || !visible(face)) continue;
    // Measure the long front panel separately. A fold further down the
    // shins otherwise disappears behind a good reading above the knees.
    const below = centre.y < knee.y - 0.13 * h;
    if (below && centre.z < hip.z) continue;
    const n = area(face.rest).clone(), size = n.length();
    if (size < 1e-8 || Math.abs(n.z) < 0.45 * size) continue;
    const weights = new Map();
    for (const id of face.ids)
      for (let i = 4 * id; i < 4 * id + 4; i++) {
        if (!part.weights[i]) continue;
        const j = part.indices[i];
        weights.set(j, (weights.get(j) || 0) + part.weights[i] / 3);
      }
    (below ? hem : measured).push({ face, n: n.normalize(), size, weights: [...weights] });
  }
}

function strain(panels, bones) {
  const m = new Matrix4(), forward = vec(), dir = vec();
  let total = 0, flipped = 0, crushed = 0;
  for (const { face, n, size, weights } of panels) {
    forward.setScalar(0);
    for (const [joint, w] of weights) {
      dir.copy(n);
      if (bones[joint]) dir.transformDirection(m.fromArray(bones[joint]));
      forward.addScaledVector(dir, w);
    }
    const ratio = area(face.points).dot(forward.normalize()) / size;
    if (!Number.isFinite(ratio)) throw Error("Non-finite deformation");
    total += size;
    if (ratio < 0) flipped += size;
    if (ratio < 0.35) crushed += size;
  }
  const percent = (x) => Math.round(1000 * x / total) / 10;
  return { flipped: percent(flipped), crushed: percent(crushed) };
}

export function scoreSkirt(bytes, frames, id) {
  const rig = skirtRig(readAvatar(bytes));
  const { hip, knee, parts, model, skin } = rig;
  const cloth = [], body = [], measured = [], hem = [];
  for (const q of parts) {
    const m = model.doc.materials[q.material], f = m.extras?.mazatFabric;
    const bare = /_Body_\d+_SKIN/.test(m.name);
    if (!bare && !f?.skirt && !(id && f?.key.startsWith(fabricKey(id, true) + "."))) continue;
    const part = geometry(model, q);
    if (!bare && !f?.skirt && part.pos.length === 5035 * 3) continue;
    const pose = surface(part, {
      include: (ids, pos) => ids.some((i) =>
        pos[i * 3 + 1] < hip.y + hip.x * 0.86 &&
        pos[i * 3 + 1] > 0 &&
        (!bare || Math.abs(pos[i * 3]) < hip.x * 3)),
    });
    if (bare) {
      body.push(pose);
      continue;
    }
    for (const i of new Set(part.tri)) {
      let sum = 0;
      for (let a = 4 * i; a < 4 * i + 4; a++) {
        if (part.indices[a] >= skin.joints.length || !(part.weights[a] >= 0)) throw Error("Invalid skirt skin");
        sum += part.weights[a];
      }
      if (Math.abs(1 - sum) > 0.0001) throw Error("Non-unit weights " + sum);
    }
    cloth.push(pose);
    panels(pose, part, hip, knee, measured, hem);
  }
  if (!measured.length || !body.length) throw Error("No visible skirt panels or skin");
  return frames.map(({ rotations }) => {
    const bones = matrices(rig, rotations);
    const faces = cloth.flatMap((apply) => apply(bones));
    const skinFaces = body.flatMap((apply) => apply(bones));
    const lower = hem.length ? strain(hem, bones) : null;
    return {
      ...strain(measured, bones),
      ...(lower && { hemFlipped: lower.flipped, hemCrushed: lower.crushed }),
      contact: contactLength(faces, skinFaces),
    };
  });
}
