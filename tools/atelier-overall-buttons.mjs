// Dome and rolled rim of the strap buttons. Locate the anchor on the
// finished bodice, so the same point on the painted strap works on both
// rigs. All rows of a button share its interpolated attachment weights.
import { Vector3, Triangle } from "three";
import { types } from "./garment-block.mjs";

function anchor([p, normals, uv, joints, weights, faces], x, y) {
  const point = new Vector3(x / 1024, y / 1024, 0), t = new Vector3();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const tex = (v, i) => v.set(uv[2*i], uv[2*i+1], 0);
  for (let k = 0; k < faces.length; k += 3) {
    const ids = faces.subarray(k, k + 3);
    if (!Triangle.getBarycoord(point, tex(a,ids[0]), tex(b,ids[1]), tex(c,ids[2]), t) ||
        Math.min(t.x, t.y, t.z) < -1e-6) continue;
    const center = new Vector3(), normal = new Vector3(), blend = new Map();
    for (let s = 0; s < 3; s++) {
      const i = ids[s], m = t.getComponent(s);
      center.addScaledVector(a.fromArray(p, 3*i), m);
      normal.addScaledVector(a.fromArray(normals, 3*i), m);
      for (let j = i*4; j < i*4 + 4; j++) {
        const q = joints[j];
        blend.set(q, (blend.get(q) ?? 0) + weights[j]*m);
      }
    }
    const list = [...blend].filter(([,w]) => w > 0).sort((a,b) => b[1]-a[1]).slice(0,4);
    const total = list.reduce((sum, [,w]) => sum + w, 0);
    while (list.length < 4) list.push([0,0]);
    return { center, normal:normal.normalize(), list:list.map(([j,w]) => [j,w/total]) };
  }
  throw Error("Strap button outside the bib");
}

export function bibButtons(top, male, start) {
  const positions = [], normals = [], uv = [], joints = [], weights = [], faces = [];
  const mounts = [];
  for (const front of [true, false]) for (const side of [-1,1]) {
    const { center, normal, list } = anchor(top,
      front ? 256 + side * 81 : 768 + side * 21, front ? 115 : 161);
    const radius = (male ? 0.00117 : 0.001) * (front ? 9.3 : 5.4);
    const x = new Vector3(normal.z, 0, -normal.x).normalize();
    const y = new Vector3().crossVectors(normal, x);
    const n = front ? 20 : 14, first = positions.length / 3;
    function vertex(r, h, tilt, angle, swatch) {
      const a = Math.cos(angle), b = Math.sin(angle);
      const radial = x.clone().multiplyScalar(a).addScaledVector(y,b);
      const p = center.clone().addScaledVector(radial, radius*r).addScaledVector(normal, radius*h);
      const dir = normal.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(radial,Math.sin(tilt));
      positions.push(...p.toArray());
      normals.push(...dir.toArray());
      uv.push((48 + swatch*a)/1024, (17 - swatch*b)/1024);
      for (const [joint,weight] of list) {
        joints.push(joint);
        weights.push(weight);
      }
      return positions.length / 3 - 1;
    }
    const cap = vertex(0, 0.52, 0, 0, 0);
    let last;
    // Radius, height, normal tilt and radius on the metal swatch.
    for (const [r,h,s,t] of [
      [0.48, 0.48, 0.18, 5.8], [0.72, 0.39, 0.39, 8],
      [0.77, 0.38, -0.22, 9.1], [0.86, 0.45, 0.09, 10.4],
      [0.96, 0.38, 0.89, 11.9], [1, 0.22, 1.48, 13],
      [0.94, 0.12, 2.52, 13.9], [0.61, 0.09, 2.76, 14.3],
      [0.51, -0.44, 1.65, 14.6],
    ]) {
      const ring = Array.from({length:n}, (_,i) => vertex(r,h,s,2*Math.PI*i/n,t));
      for (let i = 0; i < n; i++) {
        const j = (i+1)%n;
        if (last) faces.push(last[i],ring[i],ring[j],last[i],ring[j],last[j]);
        else faces.push(cap,ring[i],ring[j]);
      }
      last = ring;
    }
    mounts.push([start+first, start+positions.length/3]);
  }
  const arrays = [positions, normals, uv, joints, weights, faces];
  return {
    n: positions.length/3, count: faces.length, mounts,
    bytes: Buffer.concat(arrays.map((a,i) => Buffer.from(new types[i](a).buffer))),
  };
}
