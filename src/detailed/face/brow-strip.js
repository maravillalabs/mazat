import { stream } from "../../fit.js";

// Join unequal rows in arch order, flipping the winding for the other side.
// The baked templates and the wider Anime inks use the same triangulation.
export function stitchBrow(rows, side, index, count) {
  for (let band = 0; band < 2; band++) {
    const a = rows[band], b = rows[band+1];
    let i = 0, j = 0;
    while (i+1 < a.length || j+1 < b.length) {
      const p = a[i], q = b[j];
      const next = (i+1)/(a.length-1) <= (j+1)/(b.length-1) ? a[++i] : b[++j];
      index[count++] = side > 0 ? p : q;
      index[count++] = side > 0 ? q : p;
      index[count++] = next;
    }
  }
  return count;
}

// Draw the new inks on full-height, curved ribbons. The expression panel
// supplies motion along the arch, never the neutral outline or UVs. Reuse
// its allocation and joint, so face uploads and expression indices do not
// move. These designs use a denser central row than the baked masks.
export function browStrip(rig) {
  const { model, pos, uv, prim, targets } = rig;
  const male = rig.sex === "M";
  const skin = model.doc.accessors[prim.skin.attributes.POSITION];
  const size = (skin.max[1] - skin.min[1]) / (male ? .246 : .232);
  const normal = stream(model, prim.brow.attributes.NORMAL);
  const morphs = [...Object.values(targets)];
  for (const target of prim.brow.targets)
    if (target.NORMAL != null) morphs.push(stream(model, target.NORMAL));
  const index = rig.indices("brow"), vertices = rig.ids("brow");
  let count = 0;
  for (const side of [-1, 1]) {
    const ids = vertices.filter(i => pos[3*i] * side > 0);
    const line = ids.filter(i => Math.abs(uv[i*2+1] - .5) < .06)
      .sort((a,b) => side * (pos[3*a] - pos[3*b]));
    if (ids.length !== 27 || line.length < 2 || index.length < 180) throw Error("Unexpected brow panel.");
    const curves = morphs.map(a => line.map(i => a.slice(3*i, 3*i+3)));
    let cursor = 0;
    const rows = [10, 7, 10].map((n, row) => {
      const edge = 1 - row;
      const rowIds = [];
      for (let col = 0; col < n; col++) {
        const i = ids[cursor++], u = col / (n - 1);
        const x = male ? .012 + .053*u : .019 + .052*u;
        const y = (male ? .1265 + .0115*u : .126 + .001*u) + .00175*Math.sin(Math.PI*u);
        pos[3*i] = side * size * x;
        pos[3*i+1] = skin.min[1] + size * (y + edge*.00835);
        // Z is fitted to the actual neutral and posed forehead in fitBrow.
        const angle = side * (.12 + .62*u);
        normal.set([Math.sin(angle),0,Math.cos(angle)],3*i);
        uv[i*2] = .5 + side*(46 + 380*u)/1024;
        uv[i*2+1] = (128 - 67*edge)/256;
        const t = u*(line.length-1);
        const j = Math.min(line.length-2, Math.floor(t));
        for (let k = 0; k < morphs.length; k++) {
          const a = curves[k][j], b = curves[k][j+1];
          for (let axis = 0; axis < 3; axis++) morphs[k][3*i+axis] = a[axis] + (b[axis]-a[axis])*(t-j);
        }
        rowIds.push(i);
      }
      return rowIds;
    });
    count = stitchBrow(rows, side, index, count);
  }
  model.doc.accessors[prim.brow.indices].count = count;
}
