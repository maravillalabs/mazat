import { Vector3 } from "three";
import { curve } from "./atelier-tee-pattern.mjs";
import { half, bell, mix, range, smooth } from "./atelier-tops-pattern.mjs";
import { sleeve, torso } from "./atelier-tops-sew.mjs";

const { abs, cos, PI, sin } = Math;
const A = 34;

// Both jackets start with a close ribbed band. The zip jacket ends at
// the high hip. The pullover carries more ease and covers the waistband.
function sportsCut(d, hood) {
  const width = (d.male ? 64 : 57) + (hood ? 10 : 0);
  const frontDepth = hood ? 0.54 : 0.47;
  function neckUV(a, front) {
    const depth = front ? frontDepth : hood ? 0.395 : 0.326;
    return [width / d.reach * sin(a), 5 * (depth * cos(a) - 1)];
  }
  function panel(u, t, front, sign) {
    const p = d.panel(u, t, front, sign);
    const a = half * u;
    const crest = smooth(-3.3, -4.98, t);
    const fold = (hood ? 6 : 4.4) * bell((t - 6.47) / 0.49) - 2 * bell((t - 6.93) / 0.17);
    const drape = (hood ? 3.9 : 2.2) * cos(a * 10) * bell((t - 5.98) / 0.92);
    const gather = smooth(6.46, 7.07, t);
    const extension = hood ? 10 : 4;
    const ease = extension + fold + drape - 8 * gather - (hood ? 7 : 11) * smooth(6.87, 8, t);
    const waist = (hood ? 5.6 : 1.5) * bell((t - 3.83) / 1.93);
    p.x += sign * (ease + waist) * sin(a);
    p.y += (hood ? 5.7 : 3.4) * crest + (hood ? -12 : 25) * smooth(1.7, 8, t);
    p.z += (front ? 1 : -1) * (ease + 0.65 * waist) * cos(a) * (1 - crest);
    return p;
  }
  function arm(v, t, f, sign) {
    const s = 5 * (v - 1);
    const delta = panel(1, s, f, sign).sub(d.panel(1, s, f, sign));
    const p = d.sleeve(v, t, f, sign).addScaledVector(delta, 1 - smooth(0, 0.51, t));
    const a = PI * v;
    const ease = hood ? 5.3 * bell((t - 0.69) / 0.24) + 4.1 * bell((t - 0.27) / 0.27) : 2;
    const size = mix(ease * smooth(0, 0.12, t), hood ? -4.3 : -2.3, smooth(0.8, 0.89, t));
    p.y += size * cos(a);
    p.z += size * (f ? 1 : -1) * sin(a);
    return p;
  }
  function frame(x, t, height) {
    const sign = x < 0 ? -1 : 1;
    let u = abs(x) / 195;
    for (let i = 0; x && i < 4; i++) {
      const p = panel(u, t, true, sign), q = panel(u + 0.001, t, true, sign);
      u += 0.001 * (x - p.x) / (q.x - p.x);
    }
    const point = panel(u, t, true, sign);
    const dx = panel(u + 0.001, t, true, sign).sub(point).multiplyScalar(sign).normalize();
    const down = panel(u, t + 0.001, true, sign).sub(panel(u, t - 0.001, true, sign));
    const normal = down.cross(dx).normalize();
    return { point: point.addScaledVector(normal, height), normal, dx };
  }
  return { ...d, panel, sleeve: arm, neckUV, frame };
}

// A dropped hood with two separate returns. The lower section rounds out
// over the shoulder blades. The rolled lip sits behind the jaw with a deep
// recess between the lip and the neck seam.
function hoodPoint(d, q, t, sign) {
  const f = q <= 0.5;
  const a = PI * (f ? q : 1 - q);
  const root = d.panel(...d.neckUV(a, f), f, sign);
  // Bury the start of the fold under the neckline. The underside faces
  // down the back, so it has a separate normal from the back panel.
  root.y -= 2.7;
  root.x -= sign * 1.7 * sin(q * PI);
  root.z -= 1.55 * cos(q * PI);
  if (!t) return root;
  const mm = (x, y, z) => new Vector3(
    sign * curve(q, x) * (d.male ? 1.12 : 1) * (1 - 0.19 * bell((q - 0.47) / 0.23)),
    curve(q, y) + (d.male ? -6 : 0) - 5.2 * bell((q - 0.42) / 0.17),
    curve(q, z) - (d.male ? 12 : 0) * (1 - q),
  );
  const seat = mm(
    [0, 41, 76, 99, 103, 95, 72, 42, 0],
    [1224, 1231, 1251, 1272, 1282, 1259, 1194, 1150, 1137],
    [98, 92, 72, 28, -32, -81, -103, -107, -109],
  );
  const back = mm(
    [0, 47, 85, 111, 120, 111, 84, 48, 0],
    [1240, 1249, 1266, 1292, 1304, 1277, 1227, 1189, 1173],
    [101, 93, 70, 25, -36, -98, -132, -147, -153],
  );
  const crest = mm(
    [0, 46, 78, 99, 105, 96, 76, 41, 0],
    [1260, 1270, 1288, 1306, 1317, 1309, 1282, 1252, 1240],
    [80, 74, 52, 12, -49, -104, -140, -152, -155],
  );
  const lip = mm(
    [0, 39, 67, 85, 86, 79, 59, 29, 0],
    [1265, 1278, 1297, 1313, 1321, 1318, 1301, 1280, 1270],
    [64, 58, 36, -4, -48, -90, -119, -133, -140],
  );
  const lining = mm(
    [0, 30, 54, 69, 70, 67, 50, 26, 0],
    [1260, 1272, 1290, 1302, 1308, 1307, 1291, 1268, 1255],
    [53, 47, 28, -6, -43, -83, -108, -119, -122],
  );
  const neck = mm(
    [0, 25, 45, 56, 59, 55, 43, 24, 0],
    [1254, 1264, 1281, 1293, 1298, 1296, 1285, 1274, 1265],
    [48, 42, 23, -4, -32, -60, -79, -92, -96],
  );
  const controls = [root, seat, back, crest, lip, lining, neck];
  const xyz = ["x", "y", "z"].map(k => curve(t, controls.map(p => p[k])));
  const p = new Vector3(...xyz);
  const crease = 6.3 * sin(q * 9 * PI) * sin(q * 6 * PI) * bell((t - 0.28) / 0.21);
  p.y += crease * smooth(0, 0.19, t);
  p.z += 0.64 * crease * smooth(0, 0.18, t);
  return p;
}

function pouch(loom, d) {
  const { patch, rims } = loom;
  const rows = patch(26, 16, true, (i, j) => {
    const u = 2 * i / 26 - 1, v = j / 16;
    const x = u * (56 + 48 * smooth(0, 0.74, v));
    const t = mix(3.28, 6.78, v);
    const lip = 3.7 * bell((abs(u) - 0.92) / 0.13) * bell((v - 0.39) / 0.28);
    const h = mix(0.62, 4.4 + 4.3 * sin(PI * v), 1 - abs(2 * v - 1) ** 5);
    return [d.frame(x, t, h + lip).point, 1260 + u * 312, 1640 + 340 * v];
  });
  const edges = rows[0].map((_, i) => rows.map(row => row[i]));
  rims.push({ rows: edges, flip: false, width: 2.3, du: 16 });
  rims.push({ rows: edges.slice().reverse(), flip: true, width: 2.3, du: -16 });
}

// Transport a circular section along each cord. End caps and ferrules
// share the same axis, including at the bends across the chest.
export function tube(loom, centers, radii, tex, loop = false) {
  const n = centers.length;
  const frames = centers.map((p, i) => {
    const next = centers[i + 1] ?? centers[loop ? 0 : i];
    const prev = centers[i - 1] ?? centers[loop ? n - 1 : i];
    const axis = next.clone().sub(prev).normalize();
    const dx = new Vector3(...(loop ? [0, 0, 1] : [1, 0, 0]));
    dx.addScaledVector(axis, -axis.dot(dx)).normalize();
    return { dx, dy: axis.cross(dx).normalize() };
  });
  loom.patch(10, loop ? n : n - 1, false, (i, j) => {
    const u = i / 10, h = j % n;
    const { dx, dy } = frames[h], r = radii[h];
    const p = centers[h].clone().addScaledVector(dx, r * cos(2 * PI * u)).addScaledVector(dy, r * sin(2 * PI * u));
    return [p, ...tex(r ? u : 0.5, j)];
  });
}

function cords(loom, d, sign) {
  const q = 0.087, v = 0.435;
  const p = hoodPoint(d, q, v, sign);
  const x = hoodPoint(d, q + 0.003, v, sign).sub(p).normalize().multiplyScalar(sign);
  const y = hoodPoint(d, q, v + 0.003, sign).sub(p).normalize();
  const normal = x.clone().cross(y).normalize();
  const dy = normal.clone().cross(x).normalize();
  const at = p.clone().addScaledVector(normal, 1.4);
  const ring = range(15).map(i => at.clone()
    .addScaledVector(x, 6.9 * cos(PI * i / 8)).addScaledVector(dy, 6.9 * sin(PI * i / 8)));
  tube(loom, ring, ring.map(() => 1.95), (u, j) => [1710 + 122 * u, 1660 + 9 * j], true);

  const knots = [p, at.clone().addScaledVector(normal, 8.2).add(new Vector3(0, -5, 5)),
    at.clone().addScaledVector(normal, 10.6).add(new Vector3(0, -17, 10))];
  for (let i = 0; i <= 15; i++) {
    const t = mix(-1.86, sign > 0 ? 1.47 : 1.11, i / 15);
    const h = 10.4 + 3.1 * sin(PI * i / 15) + 12 * smooth(4.8, 0, i);
    knots.push(d.frame(sign * (27 + 4.2 * sin(i * 0.31)), t, h).point);
  }
  // Relax the turn after the eyelet, keeping both ends anchored.
  for (let pass = 0; pass < 2; pass++) {
    const line = knots.slice();
    for (let i = 1; i < knots.length - 1; i++) {
      const q = line[i - 1].clone().lerp(line[i + 1], 0.5);
      knots[i] = line[i].clone().lerp(q, i === 1 ? 0.19 : 0.47);
    }
  }
  const last = knots.at(-1), tangent = last.clone().sub(knots.at(-2)).normalize();
  const radii = knots.map(() => 3.35);
  for (const [dist, r] of [[1, 4], [3, 4.2], [16, 4.1], [17, 3.8], [17.5, 0]]) {
    knots.push(last.clone().addScaledVector(tangent, dist));
    radii.push(r);
  }
  tube(loom, knots, radii, (u, j) => [1880 + 111 * u, 1630 + 17 * j]);
}

function hood(loom, d) {
  for (const sign of [-1, 1]) {
    const rows = loom.patch(A * 2, 20, sign < 0, (i, j) => {
      const u = i / (2 * A), v = j / 20;
      return [hoodPoint(d, u, v, sign), 925 + 1090 * u, 1040 + 510 * v];
    });
    loom.rims.push({ rows, flip: sign < 0, width: 3.2, dv: 17 });
    cords(loom, d, sign);
  }
  pouch(loom, d);
}

function track(loom, d) {
  // Turn the collar up around the nape and lower it just below the chin.
  function stand(q, t, front, sign) {
    const a = half * q;
    const start = d.panel(...d.neckUV(a, front), front, sign);
    const peak = sin(a) ** 2;
    const width = (d.male ? 60 : 53) + 2.2 * sin(PI * t);
    const goal = new Vector3(
      sign * width * sin(a), mix(front ? 1281 : 1304, d.male ? 1308 : 1300, peak),
      -29 + (front ? 67 : -52) * cos(a),
    );
    return start.lerp(goal, t);
  }
  for (const sign of [-1, 1]) {
    for (const front of [true, false]) {
      const flip = front !== (sign > 0);
      const rows = loom.patch(A, 7, flip, (i, j) => {
        const q = i / A, t = j / 7;
        return [stand(q, t, front, sign), 927 + 690 * q, 1040 + 207 * t];
      });
      loom.rims.push({ rows, flip, width: 3.6, dv: 23 });
    }
    const rows = loom.patch(6, 17, true, (i, j) => {
      const q = i / 6, t = j / 17;
      const x = sign * mix(90, 48, t) + 13 * (q - 0.5);
      const v = mix(3.26, 6.4, t);
      const h = 0.16 + 3.82 * sin(PI * q);
      return [d.frame(x, v, h).point, 964 + q * 120, 1390 + t * 528];
    });
    loom.rims.push({ rows, flip: true, width: 1.1, dv: 15 });
  }

  const start = d.neckUV(0, true)[1];
  const offsets = [-1, -0.92, -0.73, -0.46, -0.31, 0, 0.31, 0.46, 0.73, 0.92, 1];
  loom.patch(offsets.length - 1, 53, true, (i, j) => {
    const u = offsets[i], x = 6.2 * u;
    const height = abs(u) > 0.96 ? -0.36 : abs(u) < 0.4 ? 2.53 : 1.4;
    const p = j >= 8
      ? d.frame(x, mix(start, 8, (j - 8) / 45), height).point
      : stand(abs(x) / 90, 1 - j / 8, true, x < 0 ? -1 : 1)
        .addScaledVector(new Vector3(0, 0.33, 0.94), height);
    return [p, 1800 + 82 * u, 1040 + 952 * j / 53];
  });

  const tilt = new Vector3(0, 0.68, 0.73).normalize();
  const pivot = stand(0, 0.78, true, 1).addScaledVector(tilt, 3.8);
  const right = new Vector3(1, 0, 0);
  const low = new Vector3(0, -tilt.z, tilt.y);
  // Compact slider with a slim pull that rounds out towards the grip.
  const profile = [[0.72, -3.6], [1, -1.6], [1, 1.55], [0.82, 2.8], [0, 2.8]];
  loom.patch(12, profile.length - 1, false, (i, j) => {
    const a = 2 * PI * i / 12, [r, z] = profile[j];
    const x = r * cos(a), y = r * sin(a);
    const p = pivot.clone().addScaledVector(right, 3.74 * x)
      .addScaledVector(low, -5.1 * y).addScaledVector(tilt, z);
    return [p, 1400 + 75 * x, 1550 + 106 * y];
  });
  const pull = [
    [-2.8, 0], [-3.4, 2], [-4.35, 15.7], [-3.29, 17.65], [-1.9, 18.13],
    [1.9, 18.13], [3.29, 17.65], [4.35, 15.7], [3.4, 2], [2.8, 0],
  ].map(([x, h]) => pivot.clone().addScaledVector(right, x).addScaledVector(low, h)
    .addScaledVector(tilt, 1 + 0.12 * h));
  tube(loom, pull, pull.map(() => 1.24), (u, j) => [1310 + 200 * u, 1410 + j * 36], true);
}

export function sewStreet(loom, d) {
  const cloud = d.key === "Cloud";
  const s = sportsCut(d, cloud);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, s, sign, f, flip);
      sleeve(loom, s, sign, f, flip);
    }
  }
  if (cloud) hood(loom, s);
  else track(loom, s);
}
