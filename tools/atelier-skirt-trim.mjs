// Leather tabs follow the actual cut panel, including its waist roll
// and pleat returns. Local coordinates are weft position and drop in mm.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// Use the spare edge of the atlas outside the back seam. Turn the long
// strip on its side to leave the whole plaid and its stitch lines intact.
export function trimInk(race, { seam, dot, fade }) {
  const leather = race ? 3 : 2;
  fade("M1 24H30V428H1Z", leather, [
    [0, 0.47], [0.14, 0.64], [0.22, 1.1], [0.67, 1.04], [0.84, 0.88], [1, 0.5],
  ]);
  seam("M9 43V407M23 43V407", 0.92, leather, 1.32, "4 3.3");
  if (race) return;
  for (const y of [105, 148, 191]) dot(16, y, 2.15, 2, 0.38);
  fade("M1 450H30V690H1Z", 3, [
    [0, 0.68], [0.2, 1.28], [0.34, 0.89], [0.59, 1.15], [0.87, 0.8], [1, 0.68],
  ], true);
  seam("M3 490L27 474M3 607L27 591", 8.6, 3, 1.56);
  seam("M1 508L30 490M1 621L30 603", 2.9, 3, 1.73);
}

const span = n => Array.from({ length:n + 1 }, (_, i) => i / n);

export function trimSkirt(race, male, rows, cols, shell) {
  const scale = male ? 0.001166 : 0.001;
  const base = shell[0].length / 3;
  const pos = [], uv = [], joints = [], weights = [], faces = [], mounts = [];
  const count = () => pos.length / 3;
  function vertex(x, d, height, u, v) {
    // Interpolate the two horizontal rows bracketing the drafting mark.
    const r = rows.findIndex(([y], i) => i >= 3 && y >= d);
    const c = cols.findIndex(([s]) => s >= x);
    if (r < 3 || c < 1) throw Error("Skirt tab falls outside its panel");
    const t = (x - cols[c-1][0]) / (cols[c][0] - cols[c-1][0]);
    const at = (row, col) => new Vector3().fromArray(shell[0], 3 * (row * cols.length + col));
    const line = n => at(n, c-1).lerp(at(n, c), t);
    const q = line(r-1).lerp(line(r), (d - rows[r-1][0]) / (rows[r][0] - rows[r-1][0]));
    const phi = (x-512) * Math.PI / 480;
    pos.push(q.x + Math.sin(phi)*height*scale, q.y, q.z + Math.cos(phi)*height*scale);
    uv.push(u/1024, v/1024);
    const s = Math.max(0, Math.min(1, (q.y/scale - 884) / 137));
    const spine = s*s*(3-2*s) * 0.48;
    joints.push(1, male ? 2 : 26, 0, 0);
    weights.push(1 - spine, spine, 0, 0);
  }
  function grid(columns, layers, make, flip) {
    const stride = columns.length;
    for (const [r, layer] of layers.entries()) for (const [c, col] of columns.entries()) {
      const i = count();
      make(col, layer);
      if (!r || !c) continue;
      if (flip) faces.push(i-1-stride, i, i-1, i, i-1-stride, i-stride);
      else faces.push(i-1-stride, i-1, i, i, i-stride, i-1-stride);
    }
  }
  function tab(x, y, side, slope, waist = false) {
    const put = (a, b, z, u, v) => vertex(x + side*(a-slope*b), y + b+slope*a, z, u, v);
    const flip = side < 0;
    if (!waist) {
      const left = race ? -19 : -108, right = race ? 124 : 76;
      const outline = [[-1, -0.35], [-1, 2], [-0.88, 3], [-0.6, 3.15],
        [0, 3.19], [0.6, 3.15], [0.88, 3], [1, 2], [1, -0.35]];
      const ends = [0, 0.01, ...span(23).slice(1,-1), 0.99, 1];
      grid(ends, outline, (t, [b,h]) => {
        const point = race ? 1 : Math.min(1, 0.07 + t*12);
        const lift = Math.min(1, t*100, (1-t)*100);
        const edge = h < 0;
        put(left+(right-left)*t, 9.27*b*point, edge ? h : h*lift, 16+b*(edge ? 13 : 11), 42+t*365);
      }, flip);
      const keeper = race ? 24 : 32;
      grid(outline, [-12, -10, -7, 0, 7, 10, 12], ([a,h], b) => {
        const t = Math.min(1, (12-Math.abs(b))/2);
        const edge = h < 0;
        put(keeper+a*4.8, b, edge ? h : (h+2.3)*t, 16+a*(edge ? 13 : 11), 323+2.5*b);
      }, flip);
    }
    // On the racing pleats the sewn tabs are the entire trim.
    if (race) return;
    // Bevel the outer edge of each frame, then turn down inside its
    // opening. The tongue and crossbar are separate raised strips.
    const start = count(), w = waist ? 30 : 18, h = waist ? 17.8 : 13;
    const crown = waist ? 4.3 : 7.35;
    const corners = [];
    for (let k = 0; k < 4; k++) for (const t of span(4)) {
      const phi = (k+t)*Math.PI/2;
      corners.push([k === 0 || k === 3 ? 1 : -1, k < 2 ? 1 : -1, Math.cos(phi), Math.sin(phi)]);
    }
    corners.push(corners[0]);
    grid(corners, [[5,0.25], [5,crown-0.88], [4.23,crown], [2.44,crown],
      [1.76,crown-0.82], [1.76,0.5]], ([sx, sy, dx, dy], [r, z]) => {
      const a = sx*(w-5) + r*dx, b = sy*(h-5) + r*dy;
      // Carry the swatch around the bevel so side faces retain an area
      // when exporting a model for texture painting.
      const rim = z > 1 ? r : r === 5 ? 6.5 : 0.66;
      put(a, b, z, 16+10*(sx*(w-5)+rim*dx)/w, 567+99*(sy*(h-5)+rim*dy)/h);
    }, flip);
    function plate(ax, ay, width, height, z) {
      grid([-1,-0.68,0.68,1], [-1,-0.68,0.68,1], (u,v) => {
        const edge = Math.abs(u) === 1 || Math.abs(v) === 1;
        put(ax+width*u, ay+height*v, edge ? z-1.44 : z, 16+9*u, 557+71*v);
      }, flip);
    }
    plate(1, 0, waist ? 2.38 : 1.69, h-0.92, crown);
    plate(-w/2, 0, w/2+1.41, 1.58, crown+0.66);
    mounts.push([base+start, base+count()]);
  }
  if (race) {
    for (const side of [-1, 1]) tab(512+side*90, 84, side, -0.375);
  } else {
    tab(512, 21, 1, 0, true);
    for (const y of [92, 157]) tab(685, y, 1, 0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const trim = [pos, geo.getAttribute("normal").array, uv, joints, weights, faces.map(i => i+base)];
  const arrays = shell.map((a,i) => new a.constructor([...a, ...trim[i]]));
  if (base+count() >= 65536 || !arrays.every(a => a.every(Number.isFinite)))
    throw Error("Invalid skirt fittings");
  return { bytes: Buffer.concat(arrays.map(a => Buffer.from(a.buffer))),
    ...(mounts.length ? { mounts } : {}), n:base+count(), count:arrays[5].length };
}
