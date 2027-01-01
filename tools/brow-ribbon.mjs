// The face has one skinned buffer for seven materials. Reserve exactly the
// brow slots. Generate the surface, UVs, head binding and expression curves
// from scratch, without reading any previous brow coordinates or deltas.
import { foreheadDepth } from "../src/brow-surface.js";
import { stream, syncBounds } from "../src/fit.js";
import { stitchBrow } from "../src/detailed/face/brow-strip.js";

const emotion = /^(?:Fcl_BRW|Fcl_ALL)_(Angry|Fun|Joy|Sorrow|Surprised)$/;
const close = /^Fcl_EYE_Close(?:_([RL]))?$/;

// Motion at the bridge, control point and tail, in the local head frame
// (mm). Each quadratic changes the line of action along the whole arch.
const movement = {
  F: {
    Angry: [
      [-2.5, -4, -0.6],
      [-14.5, -24, -1.5],
    ],
    Fun: [
      [2, 1.2, -0.4],
      [13, 8, 4],
    ],
    Joy: [
      [0, 0, -1],
      [7, 6, 2],
    ],
    Sorrow: [
      [1.5, -3, -1.25],
      [-4, -25, -14],
    ],
    Surprised: [
      [2, 2, 0],
      [13, 8, 3],
    ],
  },
  M: {
    Angry: [
      [0, -0.8, 0.5],
      [-5, -12, -0.5],
    ],
    Fun: [
      [-1.2, -1, 1.4],
      [2, 1, -5.5],
    ],
    Joy: [
      [1.5, 1, 2],
      [-7.6, -11, -1.8],
    ],
    Sorrow: [
      [-1.4, 1.4, 3.4],
      [4.8, -9, -9.5],
    ],
    Surprised: [
      [-1.8, -1.3, 0.5],
      [17, 16, 8.5],
    ],
  },
};
const arc = ([a, b, c], u) => a * (1 - u) ** 2 + 2 * b * u * (1 - u) + c * u * u;

export function drawRibbon(model, sex) {
  const { doc } = model;
  const node = doc.nodes.find((n) => n.name === "Face" && n.mesh != null);
  const face = doc.meshes[node.mesh];
  const find = (re) => face.primitives.find((q) => re.test(doc.materials[q.material].name));
  const brow = find(/_FaceBrow_/),
    skin = find(/_Face_\d+_SKIN/);
  const head = doc.skins[node.skin].joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones.head.node);
  const take = (k) => stream(model, k);
  const panel = take(brow.indices),
    surface = take(skin.indices);
  const ids = [...new Set(panel)].sort((a, b) => a - b);
  const widths = ids.length === 54 ? [9, 8, 10] : [10, 5, 10];
  const reserved = new Set(ids);
  if (
    head < 0 ||
    ![50, 54].includes(ids.length) ||
    face.primitives.some((q) => q !== brow && take(q.indices).some((i) => reserved.has(i)))
  )
    throw Error("Expected dedicated brow vertices and a head joint");
  const attr = (key) => take(brow.attributes[key]);
  const pos = attr("POSITION"),
    uv = attr("TEXCOORD_0"),
    normal = attr("NORMAL");
  const joints = attr("JOINTS_0"),
    weights = attr("WEIGHTS_0");
  const frame = doc.accessors[skin.attributes.POSITION];
  let chin = Infinity,
    crown = -Infinity;
  for (const i of surface) {
    chin = Math.min(chin, pos[3 * i + 1]);
    crown = Math.max(crown, pos[3 * i + 1]);
  }
  const male = sex === "M";
  const mm = (crown - chin) / (male ? 246 : 232);
  const project = (delta) => {
    const p = delta ? pos.map((v, i) => v + delta[i]) : pos;
    const at = foreheadDepth(p, surface, chin + 62 * mm, chin + 202 * mm);
    return (x, y) => {
      const z = at(x, y);
      if (z < 0) throw Error("Brow outside forehead at " + [x, y]);
      return z;
    };
  };
  const depth = project();
  let cursor = 0;
  const points = [],
    indices = [];
  for (const side of [1, -1]) {
    const rows = widths.map((n, row) =>
      Array.from({ length: n }, (_, col) => {
        const i = ids[cursor++],
          u = col / (n - 1),
          edge = 1 - row;
        const x = side * mm * (male ? 12 + 53 * u : 19 + 52 * u);
        const y =
          chin + mm * ((male ? 126.5 + 11.5 * u : 126 + u) + 1.85 * Math.sin(Math.PI * u) + edge * 9.05);
        const gap = mm * (1.33 + 0.85 * u * u);
        const z = depth(x, y) + gap;
        const angle = side * (0.15 + 0.56 * u),
          tilt = -0.13;
        pos.set([x, y, z], 3 * i);
        normal.set(
          [Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt)],
          3 * i,
        );
        uv.set([0.5 + (side * (42 + 409 * u)) / 1024, (128 - 69 * edge) / 256], 2 * i);
        joints.set([head, 0, 0, 0], 4 * i);
        weights.set([1, 0, 0, 0], 4 * i);
        points.push({ i, u, side, x, y, z, gap });
        return i;
      }),
    );
    stitchBrow(rows, side, indices, indices.length);
  }
  if (indices.length !== panel.length) throw Error("Brow triangle allocation changed.");
  panel.set(indices);
  brow.extras = { ...brow.extras, mazatBrowRibbon: 1 };
  for (const [k, target] of brow.targets.entries()) {
    const name = face.extras.targetNames[k];
    const motion = movement[sex][name.match(emotion)?.[1]];
    const wink = name.match(close);
    const delta = take(target.POSITION);
    const shade = target.NORMAL == null ? null : take(target.NORMAL);
    const raised = (motion || wink) && project(delta);
    for (const { i, u, side, x, y, z, gap } of points) {
      const j = 3 * i;
      shade?.fill(0, j, j + 3);
      if (!motion && (!wink || (wink[1] && wink[1] !== (side > 0 ? "L" : "R")))) {
        delta.fill(0, j, j + 3);
        continue;
      }
      const dx = motion ? side * mm * arc(motion[0], u) : 0;
      // The round female eye opens higher. Keep lowered expressions
      // clear of the upper lid even on the transparent lower margin.
      const fall = motion ? arc(motion[1], u) : 0.24 - 0.08 * u;
      const dy = mm * fall * (!male && ids.length === 50 && fall < 0 ? 0.74 : 1);
      const stand = wink ? 0.3 * mm : Math.min(0.55 * mm, -0.04 * Math.min(0, dy));
      const dz = raised(x + dx, y + dy) + gap + stand - z;
      delta.set([dx, dy, dz], j);
    }
    syncBounds(doc.accessors[target.POSITION], delta);
  }
  syncBounds(frame, pos);
  return points;
}
