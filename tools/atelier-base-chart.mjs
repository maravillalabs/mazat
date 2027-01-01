// Both skins share triangle indices and UVs. Measure the skin only, in
// millimetres on a common frame, so a cuff lands level around either shin.
// No clothes, texture pixels, coverage maps or previous layers are sampled.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stream } from "../src/fit.js";
import { loadRig } from "../src/rig.js";

export const extent = 2048;
export const load = name => readFile(new URL("../public/library/" + name, import.meta.url));

async function surface(library, rig) {
  const model = await loadRig(library, load, rig, "Body"), { doc } = model;
  const body = doc.meshes[doc.nodes.find(x => x.name === "Body").mesh];
  const skin = body.primitives.find(p => /_Body_\d+_SKIN/.test(doc.materials[p.material].name));
  return {
    tri: stream(model, skin.indices),
    pos: stream(model, skin.attributes.POSITION),
    uv: stream(model, skin.attributes.TEXCOORD_0),
  };
}

// Use the same drawing coordinate at each duplicate UV seam vertex. The
// sole, toes and upper foot are distinct UV islands touching in 3D.
export async function measure() {
  const library = JSON.parse(await load("index.json"));
  const a = await surface(library, "Astrid"), b = await surface(library, "Rimor");
  assert.deepEqual(a.tri, b.tri);
  const points = [];
  for (const i of new Set(a.tri)) {
    const u = a.uv[2 * i], v = a.uv[2 * i + 1];
    assert.ok(u === b.uv[2 * i] && v === b.uv[2 * i + 1], "Mismatched body atlas");
    const at = k => 500 * (a.pos[3 * i + k] + b.pos[3 * i + k] / 1.17);
    points[i] = { u: extent * u, v: extent * v, x: at(0), y: at(1), z: at(2) };
  }
  return { points, tri: a.tri };
}

// Rasterize a chart once. Barycentric coordinates keep each painted seam
// continuous through the pinched heel, the instep and the shoulder.
export function chart({ points, tri }, sleeves = false) {
  const count = extent ** 2;
  const X = new Float32Array(count), Y = new Float32Array(count), Z = new Float32Array(count);
  const occupied = new Uint8Array(count);
  for (let i = 0; i < tri.length; i += 3) {
    const a = points[tri[i]], b = points[tri[i + 1]], c = points[tri[i + 2]];
    const bx = b.u - a.u, by = b.v - a.v, cx = c.u - a.u, cy = c.v - a.v;
    const det = bx * cy - by * cx;
    if (!det) continue;
    const left = Math.max(0, Math.floor(Math.min(a.u, b.u, c.u)));
    const right = Math.min(extent - 1, Math.floor(Math.max(a.u, b.u, c.u)));
    const top = Math.max(0, Math.floor(Math.min(a.v, b.v, c.v)));
    const bottom = Math.min(extent - 1, Math.floor(Math.max(a.v, b.v, c.v)));
    const mid = (a.u + b.u + c.u) / (3 * extent), level = (a.y + b.y + c.y) / 3;
    // Mark the rest of the atlas as occupied too. UV padding must never
    // run from the toes onto the fingers or from a strap onto the hand.
    const side = Math.abs(mid - 0.5) > 0.261;
    const arm = Math.abs(a.x + b.x + c.x) / 3 > 205 || (side && level > 920);
    const zone = level > 1330 || (!sleeves && arm) ? 2 : 1;
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const u = x + 0.5 - a.u, v = y + 0.5 - a.v;
      const s = (u * cy - v * cx) / det, t = (v * bx - u * by) / det;
      if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
      const k = y * extent + x;
      occupied[k] = zone;
      if (zone !== 1) continue;
      X[k] = Math.abs(a.x * (1 - s - t) + b.x * s + c.x * t);
      Y[k] = a.y * (1 - s - t) + b.y * s + c.y * t;
      Z[k] = a.z * (1 - s - t) + b.z * s + c.z * t;
    }
  }

  // A PS2 skin downsamples to 256. Reserve every 8x8 texel sampled by
  // neighboring hand, fingernail and neck islands before extending the
  // sock into its UV gutter, including vertices on exact texel boundaries.
  for (const p of points) {
    if (!p || !((!sleeves && Math.abs(p.x) > 190) || p.y > 1330)) continue;
    const j = 8 * Math.floor(p.v / 8) * extent + 8 * Math.floor(p.u / 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const k = j + y * extent + x;
      if (!occupied[k]) occupied[k] = 2;
    }
  }

  // Extend the outermost texels into unused gutters for mipmapping. Keep
  // the parent relationship so every map shares exactly the same border.
  const outline = [];
  for (let i = extent + 1; i < count - extent - 1; i++)
    if (occupied[i] === 1 && (!occupied[i - 1] || !occupied[i + 1] ||
        !occupied[i - extent] || !occupied[i + extent])) outline.push(i);
  let start = 0;
  const gutter = [];
  // Toe polish paints two complete strips. Fill the unused gaps between
  // those islands too, preventing bright colors leaking into mip levels.
  const nailStrip = k => Math.abs(Math.abs((k % extent + 0.5) / extent - 0.5) - 0.141) < 0.0165
    && k > extent * extent * 0.789 && k < extent * extent * 0.997;
  // Leg strips abut the heel just beyond the 244/780 column breaks.
  // A 256-wide texture samples either side independently at these breaks.
  const legStrip = k => k % extent < 488 || k % extent >= 1560;
  for (let pass = 0; pass < 27; pass++) {
    const end = outline.length;
    for (; start < end; start++) {
      const index = outline[start];
      for (const k of [index - 1, index + 1, index - extent, index + extent]) {
        if (k < 0 || k >= count || occupied[k] || k % extent === 0 || k % extent === extent - 1) continue;
        // The unitard also covers the long, narrow fingertip islands.
        if (!sleeves && pass >= 13 && !nailStrip(k)) continue;
        if (legStrip(index) !== legStrip(k)) continue;
        occupied[k] = 3;
        outline.push(k);
        gutter.push(index, k);
      }
    }
  }
  return { X, Y, Z, occupied, gutter };
}

export function paint({ X, Y, Z, occupied, gutter }, draw, ink, floor, ceiling) {
  const rgba = new Uint8Array(extent * extent * 4);
  for (let i = 0; i < occupied.length; i++) {
    if (occupied[i] !== 1 || Y[i] < floor || Y[i] > ceiling) continue;
    const u = Math.abs((i % extent + 0.5) / 2 - 512);
    if (draw(ink, X[i], Y[i], Z[i], u)) ink.write(rgba, 4 * i);
  }
  const pixels = new Uint32Array(rgba.buffer);
  for (let j = 0; j < gutter.length; j += 2) pixels[gutter[j + 1]] = pixels[gutter[j]];
  return { width: extent, height: extent, data: rgba, channels: 4 };
}
