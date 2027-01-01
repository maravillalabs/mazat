// Patterns use millimetres in a left shoe frame. Positive Z points to
// the toe, positive X to the outside. Build a second, mirrored shoe with
// reversed winding and an independent joint table, on each of the two rigs.
import { shapes, V, clamp, tau, ellipse, rounded, shift } from "./signature-shapes.mjs";

export { V, clamp, tau, ellipse, rounded, shift };
export const sides = [-1, 1];
export const ease = (a, b, t) => (t = clamp((t - a) / (b - a)), t * t * (3 - 2 * t));
export const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
export const angle = u => tau * (u - 0.5);
const { sin, cos, min, max, abs, sign, pow } = Math;
const spow = (x, p) => sign(x) * pow(abs(x), p);

export function mesh(rig, doc, paint) {
  const atlas = { at: (c,u,v) => typeof c === "function" ? paint.at(...c(u,v)) : paint.at(c,u,v) };
  const g = shapes({ rig, doc, atlas });
  const body = doc.nodes.find(n => n.name === "Body" && n.mesh != null);
  const bones = doc.skins[body.skin].joints;
  const leg = side => ["LowerLeg", "Foot", "Toes"].map(kind => {
    const k = bones.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[side + kind].node);
    if (k < 0) throw Error("Missing joint " + side + kind);
    return k;
  });
  const left = leg("left"), right = leg("right");
  const pack = g.pack;
  g.pack = () => {
    const { n, count, bytes, mounts = [] } = pack();
    if (2 * n > 65535) throw Error("Split the shoe into smaller parts");
    const arr = (Type, k, length) => new Type(bytes.buffer, bytes.byteOffset + n * k, length);
    const p = arr(Float32Array, 0, n * 3), normals = arr(Float32Array, 12, n * 3);
    const uv = arr(Float32Array, 24, n * 2), j = arr(Uint16Array, 32, n * 4);
    const w = arr(Float32Array, 40, n * 4), faces = arr(Uint16Array, 56, count);
    const rj = new Uint16Array(j.length), s = g.male ? 0.00117 : 0.001;
    for (let i = 0; i < n; i++) {
      const k = i * 3, y = p[k + 1] / s, z = p[k + 2] / s;
      const calf = ease(103, 344, y);
      const cx = g.male ? 73.1 + calf * 6.7 : 75.8 + calf * 4.8;
      const dx = g.male ? 1.067 : 1;
      const dy = g.male ? 1 + 0.065 * ease(235, 105, y) : 1;
      const dz = g.male ? 1.045 + 0.049 * ease(-30, 96, z) : 1;
      p[k] = s * cx + p[k] * dx;
      p[k+1] *= dy;
      p[k+2] *= dz;
      if (p[k] <= 0) throw Error("Last crosses the other foot");
      const normal = V().fromArray(normals, k).divide(V(dx, dy, dz)).normalize();
      normal.toArray(normals, k);
      // The instep stays on the foot longer than the Achilles. The toe
      // spring and outer tread roll on the same joint as the toe box.
      const rear = ease(0, -64, z);
      const shin = ease(78 - 59 * rear, 161 + 11 * rear, y);
      const toe = (1 - shin) * ease(42, 104, z) * ease(108, 50, y) * 0.86;
      j.set([...left, 0], 4 * i);
      rj.set([...right, 0], 4 * i);
      w.set([shin, 1 - shin - toe, toe, 0], 4 * i);
    }
    // The flexible last crosses the toe and ankle joints. Its buckles
    // and zipper pulls must follow one joint each, even during toe-off.
    for (const [start, end] of mounts) {
      const sum = [0, 0, 0];
      for (let i = start; i < end; i++)
        for (let k = 0; k < sum.length; k++) sum[k] += w[i * 4 + k];
      const anchor = sum.indexOf(Math.max(...sum));
      for (let i = start; i < end; i++) {
        w.fill(0, i * 4, i * 4 + 4);
        w[i * 4 + anchor] = 1;
      }
    }
    const flip = values => values.map((v, i) => i % 3 === 0 ? -v : v);
    const winding = [0, 2, 1], mirrored = faces.map((_, i) => n + faces[i - i % 3 + winding[i % 3]]);
    const streams = [p, flip(p), normals, flip(normals), uv, uv, j, rj, w, w, faces, mirrored];
    return { n: n * 2, count: count * 2,
      ...(mounts.length ? { mounts: mounts.concat(mounts.map(([a,b]) => [a+n, b+n])) } : {}),
      bytes: Buffer.concat(streams.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))) };
  };

  // Paint can be a palette index, a rectangular tile, or a projection
  // onto a side elevation. Splitting islands at trim keeps bevels crisp.
  g.skin = (n, m, f, color, closed = true, reverse = false) => {
    const map = typeof color === "function" ? (u, v) => color(f(u, v), u, v) : color;
    g.patch(n, m, f, map, closed, false, reverse);
  };
  g.piping = (f, radius, c, n = 40) => g.cord(samples(n, f), radius, c);
  return g;
}

// Last sections taper at the heel and widen at the ball of the big toe.
// Shallow asymmetric relief on the inner side forms the arch.
export function section(a, y, rear, front, w, power = 0.76) {
  const t = (1 + cos(a)) * 0.5, s = sin(a), z = rear + (front - rear) * t;
  const sole = ease(113, 197, front - rear);
  const instep = Math.exp(-((t - 0.4) ** 2) / 0.022);
  const span = 1 + sole * (0.18 * (2 * t - 1) - (s < 0 ? 0.11 : 0.038) * instep);
  const dx = sole * (2.8 * instep - 4.2 * ease(0.77, 1, t));
  return V(dx + w * spow(s, power) * span, y, z);
}

// Interpolate successive pattern stations without flattening the ridge
// along the tongue. The final tangent extends under a raised tongue.
export function station(rows, k) {
  const end = rows.length - 1;
  const i = min(end - 1, max(0, Math.floor(k))), t = clamp(k - i);
  const a = rows[max(0, i - 1)], b = rows[i], c = rows[i+1], d = rows[min(end, i+2)];
  const result = b.map((v,j) => {
    const u = (c[j] - a[j]) / 2, w = (d[j] - b[j]) / 2;
    return v + t * (u + t * (3 * (c[j] - v) - 2 * u - w + t * (2 * (v - c[j]) + u + w)));
  });
  if (k > end) result[0] += 16 * (k - end);
  return result;
}

// Recover a local outward frame to keep eyelets, stitches and the lace
// channel seated as the slope rolls around the front of the ankle.
export function basis(f, a, t) {
  const p = f(a, t);
  const across = f(a + 0.002, t).sub(f(a - 0.002, t)).normalize();
  const out = across.clone().cross(f(a, t + 0.002).sub(f(a, t - 0.002))).normalize();
  const rise = out.clone().cross(across);
  return (x, y, d) => p.clone().addScaledVector(across, x).addScaledVector(rise, y).addScaledVector(out, d);
}

export const sideArt = ({y,z}) => ["side", clamp((z + 110) / 260), clamp(y / 218)];
export const underside = ({x,z}) => ["tread", clamp((z + 110) / 260), clamp(0.5 - x / 120)];
export const toeArt = ({x,z}) => ["vamp", clamp(0.5 + x / 120), clamp((150 - z) / 200)];
