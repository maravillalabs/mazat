// All cuts use millimetres, with narrow seams and thickness on both folded
// and exposed edges. Hard fittings follow the standard rigid mount ranges.
import { CatmullRomCurve3 } from "three";
import { shapes, V, shift, ellipse, tau, clamp } from "./signature-shapes.mjs";
import { shirtFront } from "../src/atelier-jewel-fit.js";

export { V, shift, ellipse, tau, clamp };
const { sin, cos, PI, min, max } = Math;
export const samples = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const arc = (knots, n) => new CatmullRomCurve3(knots).getSpacedPoints(n);
export const flip = (color) => (u, v) => [color, 1 - u, v];
export const tilt = (f, a) => (x, y, d) => f(x, y * cos(a) - d * sin(a), y * sin(a) + d * cos(a));

export function mesh(rig, doc, atlas, arm, finger) {
  const g = shapes({ rig, doc, neck: true, atlas: {
    at: (c, u, v) => typeof c === "function" ? atlas.at(...c(u, v)) : atlas.at(c, u, v),
  } });
  const factor = g.male ? 1.17 : 1;
  g.front = (x, y, d) => V(x, y, shirtFront(g.male, y) + d);
  const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const joints = doc.skins[body.skin].joints;
  const bone = (name) => {
    const index = joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[name].node);
    if (index < 0) throw Error("Missing " + name);
    return index;
  };
  if (arm) {
    // Positive X is the wearer's left. The opposite hand is reflected when
    // packing. Both sides are independent islands for the normal side picker.
    g.wrist = (x, a, d) => {
      const t = g.male ? x * 1.25 + 2 : x;
      const [y, z, r] = arm(t, a), radius = r + d * factor;
      return V(t, y + radius * cos(a), z + radius * sin(a)).divideScalar(factor);
    };
    g.finger = (x, a, d) => {
      const rx = g.male ? 9.43 : 7.57;
      const ry = g.male ? 9.83 : 7.86;
      return V((g.male ? 744 : 594) + factor * x,
        (g.male ? 1430.6 : 1234.45) + (rx + d * factor) * cos(a),
        (g.male ? -43.55 : -37.86) + (ry + d * factor) * sin(a)).divideScalar(factor);
    };
  }

  // Surface-normal offset keeps the lining inside a return fold even where
  // the tangent is vertical. Both hems and cut ends have actual thickness.
  g.silk = (f, n, m, thickness, color, reverse = false, lining = 3, binding = 3) => {
    const points = samples(m, (v) => samples(n, (u) => f(reverse ? 1 - u : u, v)));
    const normals = points.map((row, j) => row.map((_, i) => {
      const du = row[min(i + 1, n)].clone().sub(row[max(i - 1, 0)]);
      const dv = points[min(j + 1, m)][i].clone().sub(points[max(j - 1, 0)][i]);
      return du.cross(dv).normalize();
    }));
    g.tape((u, v, d) => {
      const i = Math.round(u * n), j = Math.round(v * m);
      return points[j][i].clone().addScaledVector(normals[j][i], d - thickness * 0.5);
    }, n, m, thickness, reverse ? flip(color) : color, binding, lining);
  };

  // A bias ribbon follows the sweep, rolling between a broad face and the
  // thin edge. Tangent is measured along its own centre line.
  g.ribbon = (points, width, roll, color, edge = 3, thick = 1.1) => {
    const n = points.length - 1;
    const bases = points.map((p, i) => {
      const t = points[min(i + 1, n)].clone().sub(points[max(i - 1, 0)]).normalize();
      const cross = V(0, 0.32, 1).cross(t).normalize().applyAxisAngle(t, roll(i / n));
      return [p, cross, t.cross(cross)];
    });
    g.tape((u, v, d) => {
      const [p, side, out] = bases[Math.round(n * u)];
      return p.clone().addScaledVector(side, (v - 0.5) * width)
        .addScaledVector(out, d - 0.5 * thick + 0.5 * sin(PI * v));
    }, n, 4, thick, color, edge, color);
  };

  // Faceted stones. Split every crown triangle at the cut line so lighting
  // cannot blur its table and alternating facets into a rounded button.
  g.stone = (f, rx, ry, depth, color = 12, n = 8, taper = 0) => {
    const at = (i, s, d) => {
      const a = tau * i / n, y = sin(a);
      return f(s * rx * cos(a) * (1 - taper * y), s * ry * y, depth * d);
    };
    const path = ellipse(rx, ry, n).map(([x,y]) => [x * (1 - taper * y / ry), y]);
    g.badge(f, path, [[0, 1], [0.16 * depth, 1, color - 2]], color - 2, null);
    const shades = [0, 2, 1, -1, 0, -1, 2, 1];
    for (let i = 0; i < n; i++) {
      const c = color + shades[Math.floor(i * 8 / n)];
      g.patch(1, 1, (u, v) => at(i + u, v ? 0.54 : 1, v ? 1 : 0.16), c);
    }
    g.badge(f, path, [[depth, 0.54]], null, "table");
  };

  g.bead = (f, r, color = "pearl", n = 10) => {
    g.patch(n, 6, (u,v) => {
      const phi = PI * (v - 0.5), a = tau * (u - 0.5);
      return f(r * cos(phi) * sin(a), r * sin(phi), r * cos(phi) * cos(a));
    }, typeof color === "number" ? color : (u, v) => {
      const phi = PI * (v - 0.5);
      return [color, 0.5 + 0.5 * sin(tau * (u - 0.5)) * cos(phi), 0.5 + 0.5 * sin(phi)];
    }, true);
  };

  const pack = g.pack;
  g.pack = () => {
    const out = pack();
    const { n, count, bytes, mounts = [] } = out;
    const pos = new Float32Array(bytes.buffer, bytes.byteOffset, n * 3);
    const j = new Uint16Array(bytes.buffer, bytes.byteOffset + n * 32, n * 4);
    const w = new Float32Array(bytes.buffer, bytes.byteOffset + n * 40, n * 4);
    if (!arm) {
      const [hips, spine, chest, upper, neck] = ["hips", "spine", "chest", "upperChest", "neck"].map(bone);
      const curve = (t) => (t = clamp(t), t * t * (3 - 2 * t));
      // Keep the bottom of the tie on the spine. Leave the brooch with
      // the chest when turning the head and move each rigid clip as one.
      for (let i = 0, k = 0; i < n;) {
        const end = mounts[k]?.[0] === i ? mounts[k++][1] : i + 1;
        let y = 0, z = 0;
        for (let q = i; q < end; q++) {
          y += pos[3*q+1];
          z += pos[3*q+2];
        }
        y *= 1000 / factor / (end - i);
        z *= 1000 / factor / (end - i);
        const throat = curve((y - 1251) / 60) * (0.1 + 0.57 * curve((36 - z) / 72));
        const rise = curve((y - 1008) / 133);
        const low = 0.96 * curve((1087 - y) / 144);
        const hip = 0.28 * curve((1021 - y) / 78);
        const fixed = end > i + 1;
        for (; i < end; i++) {
          const turn = g.turn ? g.turn(pos[i * 3 + 1] * 1000 / factor, z, fixed, curve) : throat;
          j.set([upper, chest, spine, turn ? neck : hips], 4 * i);
          w.set([rise - turn, 1 - rise - low, low - hip, turn || hip], 4 * i);
        }
      }
      if (w.some((v) => v < -1e-6)) throw Error("Negative chest influence");
      return out;
    }
    const normal = new Float32Array(bytes.buffer, bytes.byteOffset + n * 12, n * 3);
    const uv = new Float32Array(bytes.buffer, bytes.byteOffset + n * 24, n * 2);
    const faces = new Uint16Array(bytes.buffer, bytes.byteOffset + n * 56, count);
    if (n * 2 > 65535 || pos.some((v, i) => !(i % 3) && v <= 0)) throw Error("Unseparable arm piece");
    const winding = [0, 1, -1];
    const second = faces.map((_, i) => n + faces[i + winding[i % 3]]);
    const reflect = (a) => a.map((v, i) => i % 3 ? v : -v);
    const bind = (side) => {
      const slot = bone(side + (finger ? "RingProximal" : "LowerArm"));
      return j.map((_, i) => i % 4 ? 0 : slot);
    };
    w.fill(0);
    for (let i = 0; i < n; i++) w[i * 4] = 1;
    const streams = [pos, reflect(pos), normal, reflect(normal), uv, uv,
      bind("left"), bind("right"), w, w, faces, second];
    return { n: n * 2, count: count * 2,
      ...(mounts.length ? { mounts: [...mounts, ...mounts.map(([a,b]) => [a+n, b+n])] } : {}),
      bytes: Buffer.concat(streams.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))) };
  };
  return g;
}
