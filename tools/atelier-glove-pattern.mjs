// A glove last in millimetres, measured out from the wearer's wrist.
// Both patterns follow the client's own knuckles. No garment is an input.
import { Matrix4, Ray, Triangle, Vector3 } from "three";
import { encode } from "fast-png";
import { stream } from "../src/fit.js";
import { bindMatrices } from "../src/sculpt.js";

const { abs, min, max, cos, sin, exp } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
export const bell = x => exp(-x * x);
export const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function blend(samples, ratios) {
  const normal = new Vector3(), links = new Map();
  for (let i = 0; i < samples.length; i++) {
    const { n, weights } = samples[i];
    normal.addScaledVector(n, ratios[i]);
    for (const [bone, w] of weights) links.set(bone, (links.get(bone) || 0) + w * ratios[i]);
  }
  const weights = [...links].filter(([, w]) => w > 0.00001).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = weights.reduce((a, b) => a + b[1], 0);
  for (const w of weights) w[1] /= sum;
  return { n: normal.normalize(), weights };
}

// Cast out from a point inside the arm, or from above the back of the
// hand. Interpolate the binding of the support triangle, so a seam can
// cross the elbow or a knuckle without drifting as the user poses it.
export function projector(faces) {
  const cells = faces.map(f => ({
    f, lo: min(...f.map(g => g.p.x)), hi: max(...f.map(g => g.p.x)),
  }));
  const hit = new Vector3(), bary = new Vector3();
  return (origin, direction) => {
    const ray = new Ray(origin, direction);
    let nearest = Infinity, result = null;
    for (const { f, lo, hi } of cells) {
      if (origin.x < lo || origin.x > hi) continue;
      const a = f[0].p, b = f[1].p, c = f[2].p;
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
      const d = hit.distanceToSquared(origin);
      if (nearest <= d) continue;
      nearest = d;
      Triangle.getBarycoord(hit, a, b, c, bary);
      result = { p: hit.clone(), ...blend(f, bary.toArray()) };
    }
    return result;
  };
}

export function handGuide(model, male, sign) {
  const { doc } = model;
  const body = doc.nodes.find(n => n.name === "Body" && n.mesh != null);
  const skin = doc.skins[body.skin];
  const joint = "J_Bip_" + (sign === 1 ? "L" : "R") + "_Hand";
  const wrist = skin.joints.findIndex(i => doc.nodes[i].name === joint);
  if (wrist < 0) throw Error("Missing wrist " + joint);
  const unit = male ? 1 : 0.825;
  const center = new Vector3().setFromMatrixPosition(
    new Matrix4().fromArray(bindMatrices(model, skin), wrist * 16).invert(),
  ).multiplyScalar(1000);
  const surface = doc.meshes[body.mesh].primitives.find(prim =>
    /_Body_\d+_SKIN/.test(doc.materials[prim.material].name));
  const attr = name => stream(model, surface.attributes[name]);
  const pos = attr("POSITION"), nor = attr("NORMAL"), uv = attr("TEXCOORD_0");
  const j = attr("JOINTS_0"), w = attr("WEIGHTS_0"), index = stream(model, surface.indices);
  const welded = new Map(), skinUV = [], vertices = [];
  function local(i) {
    if (vertices[i]) return vertices[i];
    const p = new Vector3().fromArray(pos, 3 * i).multiplyScalar(1000).sub(center).divideScalar(unit);
    p.x *= sign;
    const n = new Vector3().fromArray(nor, 3 * i);
    n.x *= sign;
    const weights = [];
    for (let k = i * 4; k < i * 4 + 4; k++)
      if (w[k] > 0) weights.push([j[k], w[k]]);
    const key = p.toArray().map(c => Math.round(c * 100)).join("/");
    if (!welded.has(key)) welded.set(key, { p, n, weights });
    vertices[i] = welded.get(key);
    skinUV[i] = { p, u: uv[2 * i], v: uv[2 * i + 1] };
    return vertices[i];
  }
  const arm = [], hand = [], guide = [];
  const boundary = male ? -20 : -15;
  for (let i = 0; i < index.length; i += 3) {
    const ids = [index[i], index[i + 1], index[i + 2]];
    if (!ids.every(k => sign * (pos[3 * k] * 1000 - center.x) >= -360 * unit)) continue;
    if (sign < 0) ids.reverse();
    const face = ids.map(local);
    if (face.every(g => g.p.x > boundary)) hand.push(face);
    if (face.some(g => g.p.x < boundary + 26)) arm.push(face);
    guide.push(ids.map(i => skinUV[i]));
  }
  const sample = projector(arm);
  function armAt(x, angle) {
    const dir = new Vector3(0, cos(angle), sin(angle));
    const hit = sample(new Vector3(x, 0, 0), dir);
    if (!hit) throw Error("No arm at " + x + " / " + angle);
    return hit;
  }
  const prefix = sign > 0 ? "J_Bip_L_" : "J_Bip_R_";
  const bones = {};
  skin.joints.forEach((i, j) => {
    const name = doc.nodes[i].name;
    if (name.startsWith(prefix)) bones[name.slice(prefix.length)] = j;
  });
  return { center, sign, unit, male, hand, armAt, guide, bones };
}

// Find the ordered cuff / finger boundaries on the pattern. The seams
// follow actual finger joints rather than five straight guillotine cuts.
function openings(triangles) {
  const around = new Map();
  for (const f of triangles) {
    for (let i = 0; i < 3; i++) {
      const a = f[i], b = f[(i + 1) % 3];
      if (around.get(b)?.delete(a)) continue;
      if (!around.has(a)) around.set(a, new Set());
      around.get(a).add(b);
    }
  }
  const next = new Map();
  for (const [a, b] of around) {
    if (b.size === 1) next.set(a, b.values().next().value);
    else if (b.size) throw Error("Forked glove seam");
  }
  const loops = [];
  while (next.size) {
    const path = [];
    let p = next.keys().next().value;
    do {
      path.push(p);
      const q = next.get(p);
      if (!next.delete(p)) throw Error("Broken glove seam");
      p = q;
    } while (p !== path[0]);
    loops.push(path);
  }
  return loops;
}

// Round the finger tubes and introduce new edge flow at each fold. Guide
// normals determine the height off the chord. Bound the lift through the
// close creases at the finger roots to keep the fourchettes separated.
function divide(triangles) {
  const edges = new Map();
  function middle(a, b) {
    const cached = edges.get(a)?.get(b) ?? edges.get(b)?.get(a);
    if (cached) return cached;
    // A chord on the inside of a hinge should stay straight when it
    // folds. Interpolating both weights and positions here would make
    // the glove bulge through the skin when the fingers close.
    if (min(a.p.x, b.p.x) > 92 && a.n.y + b.n.y < -0.12) {
      const shared = a.weights.reduce((sum, [k, w]) =>
        sum + min(w, b.weights.find(link => link[0] === k)?.[1] || 0), 0);
      if (shared < 0.61) return null;
    }
    const g = blend([a, b], [0.5, 0.5]);
    const d = a.p.clone().sub(b.p);
    const rise = max(-0.38, min(0.68, (d.dot(a.n) - d.dot(b.n)) * 0.108));
    g.p = a.p.clone().lerp(b.p, 0.5).addScaledVector(g.n, rise);
    if (!edges.has(a)) edges.set(a, new Map());
    edges.get(a).set(b, g);
    return g;
  }
  const out = [];
  for (const [a, b, c] of triangles) {
    const u = middle(a, b), v = middle(b, c), w = middle(c, a);
    if (u && v && w) out.push([a, u, w], [u, b, v], [w, v, c], [u, v, w]);
    else if (u && v) out.push([b, v, u], [u, v, c], [u, c, a]);
    else if (u && w) out.push([a, u, w], [u, b, c], [u, c, w]);
    else if (v && w) out.push([c, w, v], [v, w, a], [v, a, b]);
    else if (u) out.push([a, u, c], [u, b, c]);
    else if (v) out.push([b, v, a], [v, c, a]);
    else if (w) out.push([c, w, b], [w, a, b]);
    else out.push([a, b, c]);
  }
  return out;
}

// Follow only the connected hand. Separate nail surfaces in the client
// rig inform the allowance at the tips but never become glove geometry.
function connectedHand(faces) {
  const adjacent = new Map();
  for (const f of faces) {
    for (const g of f) {
      if (!adjacent.has(g)) adjacent.set(g, []);
      adjacent.get(g).push(...f);
    }
  }
  const wrist = faces.flat().find(g => g.p.x < 0);
  const used = new Set([wrist]);
  for (const g of used) for (const neighbor of adjacent.get(g)) used.add(neighbor);
  return faces.filter(f => used.has(f[0]));
}

// Neighbouring fingers can touch in the neutral hand. Set a minimum
// signed area in the webbing, where two independently offset surfaces
// could otherwise meet behind the fold and produce inverted triangles.
function webbing(shell) {
  const cells = shell.filter(f => f.some(g => g.p.x > 63 && g.p.x < 104 && g.p.z < 36))
    .map(([a, b, c]) => ({
      a: a.p, b: b.p, c: c.p, n: a.n.clone().add(b.n).add(c.n).normalize(),
    }));
  const ab = new Vector3(), ac = new Vector3();
  const da = new Vector3(), db = new Vector3(), dc = new Vector3();
  for (let i = 0; i < 32; i++) {
    let remaining = 0;
    for (const { a, b, c, n } of cells) {
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      const area = da.crossVectors(ab, ac).dot(n);
      const goal = max(0.22, 0.041 * (ab.lengthSq() + ac.lengthSq() + b.distanceToSquared(c)));
      if (area >= goal) continue;
      const step = goal - area;
      remaining = max(step, remaining);
      da.subVectors(b, c).cross(n);
      db.crossVectors(ac, n);
      dc.crossVectors(n, ab);
      const factor = step / max(1e-6, da.lengthSq() + db.lengthSq() + dc.lengthSq());
      a.addScaledVector(da, factor);
      b.addScaledVector(db, factor);
      c.addScaledVector(dc, factor);
    }
    if (remaining < 0.001) break;
  }
}

export function handShell(form, opera) {
  const faces = form.hand.filter(f => opera || f.every(({ p }) =>
    p.x < 111.6 && (p.z < 34 || p.x * 0.75 + p.z * 0.66 < 85)));
  const original = divide(connectedHand(faces));
  const points = new Map();
  function spread(g) {
    if (points.has(g)) return points.get(g);
    const { x, z } = g.p;
    const fingers = max(smooth(65, 88, x), smooth(35, 54, z));
    const ease = mix(opera ? 1.26 : 1.88, opera ? 0.91 : 1.21, fingers) +
      (form.male ? 1.62 : 0.61) * bell((x + 8) / 14);
    const side = 1 - 0.43 * fingers * abs(g.n.z);
    const knuckle = smooth(116, 142, x);
    const thumb = smooth(55, 75, z);
    const cap = opera ? max(knuckle, thumb) : 0;
    // The thumb saddle opens into the index when the hand closes. A
    // separate fourchette at the little finger eases its sharper bend.
    const saddle = bell((x - 61) / 13) * bell((z - 37) / 9);
    const fork = bell((x - 85) / (form.male ? 8.75 : 7)) * bell((z + 25) / 3.4);
    const outer = bell((x - 99) / 13) * bell((z + 31.5) / 10);
    const expansion = (ease + 1.34 * cap) * side + 2.6 * saddle +
      0.82 * outer * smooth(-0.91, 0.24, g.n.y);
    const p = g.p.clone().addScaledVector(g.n, expansion);
    p.x += 0.91 * saddle + (form.male ? 6.1 : 4.16) * fork;
    // Keep a little extra length in the lower little finger. It folds at
    // the first knuckle before the other fingers close over the palm.
    if (opera) p.x += 1.78 * bell((x - 103) / 12) * bell((z + 32) / 8.5) *
      bell((g.p.y + 3) / 5.1);
    p.z += 0.88 * saddle + 0.74 * fork;
    p.y += 0.72 * fork * (2 * smooth(-1, 6, g.p.y) - 1);
    if (cap) {
      p.x += 1.35 * knuckle + 0.91 * thumb;
      p.y += 0.53 * cap * smooth(0, 0.6, g.n.y);
      p.z += 1.21 * thumb;
    }
    const point = { p, n: g.n, weights: g.weights };
    points.set(g, point);
    return point;
  }
  const shell = original.map(f => f.map(spread));
  webbing(shell);
  const loops = openings(shell);
  const rim = loops.find(loop => loop[0].p.x < 0);
  const fingers = loops.filter(loop => loop !== rim);
  if (!rim || fingers.length !== (opera ? 0 : 5)) throw Error("Unexpected glove openings");
  return { shell, fingers, rim };
}

// Intersect the two wearers' covered areas in body UV space. Keep a strip
// of skin inside each opening for oblique views. Standard side masking can
// then select either half independently, including unlike pairs.
export function gloveMask(forms, opera) {
  return handMask(forms, (x, z) => opera ? x > -277 :
    x > -48 && x < 96 && (z < 33 || x * 0.75 + z * 0.66 < 68));
}

export function handMask(forms, inside, pad = 0) {
  const size = 1024, data = new Uint8Array(size * size);
  for (const pair of forms) {
    const cover = new Uint8Array(size * size);
    for (const { guide } of pair) {
      for (const [a, b, c] of guide) {
        const bx = b.u - a.u, by = b.v - a.v, cx = c.u - a.u, cy = c.v - a.v;
        const det = bx * cy - by * cx;
        if (abs(det) < 1e-12) continue;
        const lo = (a, b, c) => max(0, Math.floor(size * min(a, b, c)));
        const hi = (a, b, c) => min(size - 1, Math.ceil(size * max(a, b, c)));
        const left = lo(a.u, b.u, c.u), right = hi(a.u, b.u, c.u);
        const top = lo(a.v, b.v, c.v), bottom = hi(a.v, b.v, c.v);
        for (let row = top; row <= bottom; row++) {
          for (let col = left; col <= right; col++) {
            const u = (col + 0.5) / size - a.u, v = (row + 0.5) / size - a.v;
            const s = (u * cy - v * cx) / det, t = (v * bx - u * by) / det, r = 1 - s - t;
            if (min(r, s, t) < -1e-6) continue;
            const x = a.p.x * r + b.p.x * s + c.p.x * t;
            const z = a.p.z * r + b.p.z * s + c.p.z * t;
            if (!inside(x, z)) continue;
            // On an enclosed fingertip a single extra texel catches UV
            // boundaries when the hand closes inside a looser mitten.
            for (let y = max(0, row - pad); y <= min(size - 1, row + pad); y++)
              cover.fill(1, y * size + max(0, col - pad), y * size + min(size, col + pad + 1));
          }
        }
      }
    }
    for (let i = 0; i < data.length; i++) if (!cover[i]) data[i] = 255;
  }
  return Buffer.from(encode({ width: size, height: size, channels: 1, data }));
}
