// One seamless gaiter. Measured elliptical calf sections in millimetres,
// with a turnback at each end, a soft double fold and a separate ankle rib.
import { Vector3 } from "three";

const block = {
  Astrid: {
    unit: 0.001, thigh: [113, 148], shin: [138, 173], foot: [146, 181],
    // height, centre, depth, half-width and half-thickness
    leg: [
      [424, 81, -35, 42, 53], [402, 82, -40, 44, 54],
      [380, 81, -43, 45, 55], [360, 81, -44, 45, 54],
      [326, 80, -44, 42, 50], [293, 80, -42, 38, 46],
      [265, 80, -41, 34, 42], [239, 79, -39, 31, 39],
      [210, 79, -37, 28, 37], [182, 78, -36, 26, 35],
      [157, 77, -34, 25, 34], [142, 76, -33, 25, 34],
    ],
  },
  Rimor: {
    unit: 0.00117, thigh: [186, 204], shin: [187, 205], foot: [202, 220],
    leg: [
      [424, 80, -35, 50, 57], [402, 80, -39, 51, 58],
      [380, 79, -41, 51, 58], [360, 79, -42, 50, 57],
      [326, 80, -42, 44, 53], [293, 79, -41, 38, 48],
      [265, 78, -39, 34, 44], [239, 77, -37, 31, 40],
      [210, 76, -34, 28, 36], [182, 76, -33, 26, 35],
      [157, 74, -33, 24, 34], [142, 73, -31, 24, 35],
    ],
  },
};

const sides = 40;
const courses = [
  // Height, ease, atlas row, fold amplitudes
  [411, 2.2, 9], [417, 3.8, 24], [417, 6.2, 35],
  [414, 8, 45], [397, 8.2, 97], [383, 8, 147],
  [379, 7.1, 157], [377, 5.8, 162],
  [373, 6.2, 175], [366, 9.4, 200, 2], [353, 11, 235, 5],
  [333, 12, 303, 11], [320, 11, 342, 14], [309, 7.6, 371, 16],
  [305, 7.8, 388, 15], [297, 11.9, 416, 12, 2],
  [282, 15.1, 472, 7, 6], [263, 17.5, 538, 2, 9],
  [251, 16.2, 577, 0, 11], [242, 12.8, 607, 0, 12],
  [239, 10.9, 625, 0, 12], [233, 13.5, 648, 0, 10],
  [223, 16.2, 701, -3, 7], [211, 16.4, 759, -6, 4],
  [201, 14.5, 795, -8, 1], [194, 11, 823, -7],
  [190, 7.4, 845, -6], [187, 6.8, 854, -5],
  [183, 7.9, 868, -4], [168, 8.6, 931, -2],
  [156, 7.5, 988], [154, 5, 1001], [158, 2.3, 1014],
];

function section(leg, y) {
  const i = leg.findIndex(row => row[0] <= y);
  const a = leg[i - 1], b = leg[i];
  const t = (y - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((x, k) => x + t * (b[k + 1] - x));
}

export function warmer(name) {
  const rig = block[name], n = 2 * (sides + 1) * courses.length;
  const pos = new Float32Array(3 * n), normal = new Float32Array(3 * n);
  const uv = new Float32Array(2 * n), j = new Uint16Array(4 * n), w = new Float32Array(4 * n);
  const vertices = [], normals = [], faces = [];
  function triangle(a, b, c) {
    const ab = vertices[b].clone().sub(vertices[a]), ac = vertices[c].clone().sub(vertices[a]);
    const area = ab.cross(ac);
    if (area.lengthSq() < 1e-8) throw Error("Collapsed knit");
    for (const i of [a, b, c]) normals[i].add(area);
    faces.push(a, b, c);
  }
  for (const limb of [0, 1]) {
    const side = limb ? -1 : 1;
    for (const [row, [level, extra, v, a = 0, b = 0]] of courses.entries()) {
      const first = vertices.length;
      for (let c = 0; c <= sides; c++) {
        const arc = 2 * Math.PI * ((c % sides) / sides - 0.25);
        const dx = Math.sin(arc), dz = Math.cos(arc);
        const fold = Math.cos(arc + 0.44) * a + Math.sin(arc + 0.19) * b;
        const y = level + fold + 2.2 * Math.sin(arc - 0.31);
        const [cx, cz, rx, rz] = section(rig.leg, y);
        const ease = extra + (0.38 + 0.06 * extra) * Math.sin(5 * arc + 0.017 * y);
        const point = new Vector3(side * (cx + dx * (rx + ease)), y, cz + dz * (rz + ease));
        const i = vertices.length;
        vertices.push(point);
        normals.push(c === sides ? normals[first] : new Vector3());
        point.clone().multiplyScalar(rig.unit).toArray(pos, i * 3);
        uv.set([(16 + 992 * c / sides) / 1024, v / 1024], i * 2);
        const ankle = Math.max(0, (221 - y) / 74) * (0.066 + 0.025 * dz);
        const knee = Math.max(0, (y - 381) / 48) * 0.021;
        j.set([rig.shin[limb], rig.foot[limb], rig.thigh[limb]], i * 4);
        w.set([1 - ankle - knee, ankle, knee], i * 4);
        if (!row || !c) continue;
        const up = i - sides - 1;
        if (side > 0) {
          triangle(up - 1, i - 1, up);
          triangle(up, i - 1, i);
        } else {
          triangle(up - 1, up, i - 1);
          triangle(up, i, i - 1);
        }
      }
    }
  }
  for (const [i, dir] of normals.entries()) dir.clone().normalize().toArray(normal, 3 * i);
  const arrays = [pos, normal, uv, j, w, new Uint16Array(faces)];
  return { bytes: Buffer.concat(arrays.map(a => Buffer.from(a.buffer))), n, count: faces.length };
}
