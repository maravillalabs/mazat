import { stream, syncBounds } from "./fit.js";
import { BufferAttribute, BufferGeometry } from "three";

// Only the new, closed socks use this finish. A custom drawing may have
// open toes. Closed shoes already enclose the foot with their own last.
const closed = /^Socks-(Crew|Tabi|Knee|Stripe|High|Pearl|Ember|Tights|Suspender|Warmer|Lace)$/;
const sandal = /^Shoes-Coast$/;

export function sockFeet(garments = [], textures = {}) {
  const shoe = garments.find(g => g.slot === "Shoes");
  if (shoe && !sandal.test(shoe.family || shoe.id)) return [];
  const feet = new Set();
  for (const r of garments) {
    if (r.slot !== "Socks" || !closed.test(r.id) || textures[r.id + ".layer"]) continue;
    for (const side of ["left", "right"])
      if (!r.side || r.side === "both" || side === r.side) feet.add(side);
  }
  return [...feet];
}

// Support directions for stretching one piece of knit over all five toes.
const columns = 24, rows = 12;
const directions = [];
for (let j = 0; j <= rows; j++) {
  const a = Math.PI * (j / rows - 0.5);
  for (let i = 0; i < (j && j < rows ? columns : 1); i++) {
    const b = Math.PI * 2 * i / columns;
    directions.push([Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]);
  }
}

function stocking(points, seam, left, ankle, toe, out) {
  const centre = [], radius = [];
  for (let k = 0; k < 3; k++) {
    const axis = points.map(q => q[k]);
    const a = Math.min(...axis), b = Math.max(...axis);
    centre[k] = (a + b) / 2;
    radius[k] = (b - a) / 2;
  }
  centre[2] = seam.reduce((s, v) => s + v[2], 0) / seam.length;
  radius[2] = Math.max(...points.map(q => q[2])) - centre[2];
  for (const point of points)
    for (let k = 0; k < 3; k++) point[k] -= centre[k];
  // Support planes span the valleys between toes. Allow approximately
  // 3 mm of loft before smoothing, with a little more under the ball.
  const planes = directions.map(([x, y, z]) => {
    let h = 0;
    for (const p of points) h = Math.max(h, x * p[0] + y * p[1] + z * p[2]);
    return [x, y, z, h + 0.0033 - 0.0006 * y];
  });
  // The ankle side follows existing skin edges. The opening and its
  // shading match the underlying body, even in the full-body export.
  for (const p of seam)
    p.angle = Math.atan2((p[1] - centre[1]) / radius[1], (p[0] - centre[0]) / radius[0]);
  seam.sort((a, b) => a.angle - b.angle);
  const n = seam.length, start = out.p.length / 3;
  const ring = (j, i) => start + j * n + (j === rows ? 0 : i % n);
  const step = Math.PI * 2 / n;
  const origin = seam.reduce((v, q, i) => v + q.angle - i * step, 0) / n;
  for (let j = 0; j <= rows; j++) {
    const u = j / rows, a = Math.PI * u / 2;
    const f = Math.min(1, u * 2);
    const blend = Math.min(1, (j / 1.65) ** 1.3);
    for (let i = 0; i < (j === rows ? 1 : n); i++) {
      const b = seam[i];
      const theta = b.angle + f * (origin + i * step - b.angle);
      const dx = Math.cos(theta) * Math.cos(a);
      const dy = Math.sin(theta) * Math.cos(a);
      const x = radius[0] * dx, y = radius[1] * dy, z = radius[2] * Math.sin(a);
      const base = (b[2] - centre[2]) * (1 - f);
      let size = Infinity;
      for (const plane of planes) {
        const dot = x * plane[0] + y * plane[1] + z * plane[2];
        if (dot > 0) size = Math.min(size, (plane[3] - base * plane[2]) / dot);
      }
      const px = x * size * blend + (b[0] - centre[0]) * (1 - blend);
      const py = y * size * blend + (b[1] - centre[1]) * (1 - blend);
      const pz = z * size + base;
      // Interpolate the local foot/toe weights. The rim keeps the exact
      // weights and normals of the fitted skin as the foot rolls.
      let sum = 0, weighted = 0;
      for (const p of points) {
        const d = (p[0] - px) ** 2 + (p[1] - py) ** 2 + (p[2] - pz) ** 2;
        const w = 1 / (d + 0.000019) ** 2;
        sum += w;
        weighted += w * p[3];
      }
      const s = j ? Math.min(1, weighted / sum) : b[3];
      if (j) out.p.push(centre[0] + px, centre[1] + py, centre[2] + pz);
      else {
        out.p.push(b[0], b[1], b[2]);
        out.normals.push([ring(j, i) * 3, b[4]]);
      }
      // Both foot islands have a solid patch of yarn here, away from the
      // UV splits for the nail beds. The body material carries each dye.
      out.uv.push(0.5 + (left ? 1 : -1) * (143 + dx) / 1024, (764 + dy) / 1024);
      out.j.push(s < 1 ? ankle : 0, toe, 0, 0);
      out.w.push(1 - s, s, 0, 0);
      if (j === rows) continue;
      const near = ring(j, i), next = ring(j, i + 1);
      const far = ring(j + 1, i), end = ring(j + 1, i + 1);
      out.t.push(near, next, far);
      if (far !== end) out.t.push(next, end, far);
    }
  }
}

// Smooth the transitions between planes without moving the attached rim.
function relax(out) {
  const fixed = new Set(out.normals.map(([i]) => i));
  const neighbours = Array.from({ length: out.p.length / 3 }, () => new Set());
  for (let i = 0; i < out.t.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = out.t[i + k], b = out.t[i + (k + 1) % 3];
      neighbours[a].add(b);
      neighbours[b].add(a);
    }
  for (let pass = 0; pass < 2; pass++) {
    const data = out.p.slice();
    neighbours.forEach((set, i) => {
      if (fixed.has(i * 3)) return;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const v of set) sum += data[3 * v + k];
        out.p[3 * i + k] = 0.71 * data[3 * i + k] + 0.29 * sum / set.size;
      }
    });
  }
}

// The thin strap sandal has a pitched insole. Compress both surfaces at
// contact so that the original foot cannot break through the knit. Only
// the bottom 23 mm can move. The ankle, shoe and opposite foot stay put.
function insole(points, i, male) {
  const y = points[i + 1];
  if (y >= 0.023) return;
  const t = Math.max(0, Math.min(1, ((male ? 0.103 : 0.074) - points[i + 2]) / (male ? 0.05 : 0.043)));
  const floor = (male ? -0.0022 : -0.0021) + (male ? 0.018 : 0.008) * t * t * (3 - 2 * t);
  if (y < floor + 0.007)
    points[i + 1] = floor + 0.007 * Math.exp((y - floor - 0.007) / 0.007);
}

// Share the skin material and its skeleton. No material slot, face morph,
// original index or user-edited UV is removed to make room for the knit.
export function fitSockToes(model, shoes, male) {
  if (!model.sockFeet?.length) return;
  const { doc, binary } = model;
  const node = doc.nodes.find(n => n.name === "Body" && n.mesh != null);
  const mesh = doc.meshes[node.mesh], skin = doc.skins[node.skin];
  const body = mesh.primitives.find(q => /_Body_\d+_SKIN/.test(doc.materials[q.material].name));
  const data = key => stream(model, body.attributes[key]);
  const p = data("POSITION"), j = data("JOINTS_0"), w = data("WEIGHTS_0");
  const bones = doc.extensions.VRMC_vrm.humanoid.humanBones;
  const indices = stream(model, body.indices), normals = data("NORMAL");
  const used = new Set(indices);
  const out = { p: [], w: [], j: [], uv: [], t: [], normals: [] };
  for (const side of model.sockFeet) {
    const ankle = skin.joints.indexOf(bones[side + "Foot"]?.node);
    const toe = skin.joints.indexOf(bones[side + "Toes"]?.node);
    if (ankle < 0 || toe < 0) continue;
    // On each native foot the first continuous loop encloses the region
    // with more than 22% weight on Toes. Weld UV duplicates for this loop.
    const points = [], lookup = new Map();
    for (const v of used)
      for (let i = 4 * v; i < 4 * v + 4; i++)
        if (j[i] === toe && w[i] > 0.22) {
          const point = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2], w[i], normals.subarray(v * 3, v * 3 + 3)];
          lookup.set(v, point);
          points.push(point);
        }
    const rim = new Map();
    for (let i = 0; i < indices.length; i += 3) {
      const a = lookup.get(indices[i]), b = lookup.get(indices[i + 1]), c = lookup.get(indices[i + 2]);
      if ((!a && !b && !c) || (a && b && c)) continue;
      for (const v of [a, b, c]) if (v) rim.set(v.slice(0, 3).join(","), v.slice());
    }
    if (rim.size >= 12) stocking(points, [...rim.values()], side === "left", ankle, toe, out);
  }
  if (!out.p.length) return;
  relax(out);
  if (/^Shoes-01[678]$/.test(shoes)) {
    for (const v of used)
      if (model.sockFeet.includes(p[v * 3] > 0 ? "left" : "right")) insole(p, v * 3, male);
    for (let i = 0; i < out.p.length; i += 3) insole(out.p, i, male);
    syncBounds(doc.accessors[body.attributes.POSITION], p);
  }
  const geo = new BufferGeometry();
  const pos = new Float32Array(out.p);
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setIndex(out.t);
  geo.computeVertexNormals();
  for (const [i, n] of out.normals) geo.attributes.normal.array.set(n, i);
  let end = binary.byteLength;
  const blocks = [];
  function add(data, type, size) {
    end = (end + 3) & ~3;
    blocks.push([end, data]);
    const view = doc.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: data.byteLength,
      target: type === "SCALAR" ? 34963 : 34962 }) - 1;
    end += data.byteLength;
    return doc.accessors.push({ bufferView: view, type, count: data.length / size,
      componentType: data instanceof Float32Array ? 5126 : 5123 }) - 1;
  }
  const attributes = {
    POSITION: add(pos, "VEC3", 3),
    NORMAL: add(geo.attributes.normal.array, "VEC3", 3),
    TEXCOORD_0: add(new Float32Array(out.uv), "VEC2", 2),
    JOINTS_0: add(new Uint16Array(out.j), "VEC4", 4),
    WEIGHTS_0: add(new Float32Array(out.w), "VEC4", 4),
  };
  syncBounds(doc.accessors[attributes.POSITION], pos);
  mesh.primitives.push({ attributes, indices: add(new Uint16Array(out.t), "SCALAR", 1),
    material: body.material, extras: { mazatLock: true, mazatSockToes: true } });
  const packed = new Uint8Array((end + 3) & ~3);
  packed.set(binary);
  for (const [offset, data] of blocks)
    packed.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), offset);
  model.binary = packed;
  doc.buffers[0].byteLength = packed.byteLength;
}
