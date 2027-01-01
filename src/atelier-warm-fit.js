import { stream, syncBounds } from "./fit.js";
import { columns, rows, project } from "./layers.js";

export const hasWarmer = id => id === "Socks-Warmer" || id === "Socks-Lace";

// Keep the gathered knit under full trouser legs and closed boot shafts.
// A tongue, heel or open sandal alone cannot close the ring. The flat
// stocking stays on the foot and neither skin nor outer clothes move.
export function fitWarmers(model, maps, rig) {
  const sleeves = [], outer = [];
  for (const mesh of model.doc.meshes)
    for (const p of mesh.primitives) {
      const f = model.doc.materials[p.material]?.extras?.mazatFabric;
      if (!f) continue;
      if (f.slot === "Socks" && hasWarmer(f.key.split(".")[0])) sleeves.push(p);
      if (maps.has(p.material) &&
          (f.slot === "Shoes" || (f.slot === "Bottoms" && !f.skirt) || f.slot === "Onepiece"))
        outer.push(p);
    }
  if (!sleeves.length || !outer.length) return;
  const scale = rig === "Rimor" ? 1.17 : 1;
  const axis = { x: 0.078, z: -0.038, step: 0.005 };
  const depth = new Float32Array(columns * rows);
  for (const p of outer)
    project(depth, {
      pos: stream(model, p.attributes.POSITION),
      uv: stream(model, p.attributes.TEXCOORD_0),
      index: stream(model, p.indices),
      map: maps.get(p.material),
    }, scale, axis);
  const enclosed = new Uint8Array(rows);
  for (let row = 24; row <= 96; row++) {
    let hits = 0;
    for (let i = row * columns; i < (row + 1) * columns; i++)
      if (depth[i] > 0.018) hits++;
    if (hits >= 0.8 * columns) enclosed[row] = 1;
  }
  if (!enclosed.some(Boolean)) return;
  // Tuck the whole turned edge when a boot or trouser exposes only a
  // sliver of rib. Shorter shafts leave enough room for a soft transition.
  if (enclosed.subarray(73, 84).some(Boolean)) enclosed.fill(1, 73);
  if (enclosed.subarray(30, 39).some(Boolean)) enclosed.fill(1, 0, 39);
  for (const p of sleeves) {
    const position = p.attributes.POSITION, pos = stream(model, position);
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1] / scale / axis.step;
      let turn = 0;
      for (let row = Math.floor(y) - 5; row < y + 5; row++)
        if (enclosed[row]) turn = Math.max(turn, 1 - Math.abs(row - y) / 5);
      const fold = turn * turn * (3 - 2 * turn) * 0.59;
      pos[i] -= (pos[i] - Math.sign(pos[i]) * axis.x * scale) * fold;
      pos[i + 2] -= (pos[i + 2] - axis.z * scale) * fold;
    }
    syncBounds(model.doc.accessors[position], pos);
  }
}