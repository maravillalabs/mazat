// Mazat scalp. A polar patch with a single crown pole and an ear saddle.
// Sections are in millimetres in Mazat's hair authoring frame. The patch
// sits a few mm above the skull. The outer ring is a transparent gutter.
import { BufferGeometry, Float32BufferAttribute } from "three";
import { encode } from "fast-png";
import { cap } from "../src/detailed/hair/base/scalp.js";

const sections = [
  // drop from crown, width radius, forward radius, rear radius
  [0,0,0,0], [3,24,27,27], [8,36,42,42], [16,51,58,58],
  [26,64,74,73], [41,78,91,89], [57,87,101,98],
  [76,93,108,105], [102,96.1,111,110], [122,94,109,108],
  [142,90,106,103], [158,85,103,96], [176,77,99,86],
  [192,66,92,72], [208,51,75,54], [221,43,62,47],
  [235,37,54,41], [256,33,50,37],
];
const hairline = [
  // heading from forehead, hairline drop, polar angle in the paint disk
  [0,55,0], [15,59,14], [30,66,29], [46,77,45], [57,96,60],
  [67,124,74], [73,151,85], [81,142,90], [89,139,94],
  [98,141,100], [106,150,106], [114,165,112], [125,185,123],
  [138,205,137], [155,222,154], [172,229,172], [180,230,180],
];

function sample(table, x, column) {
  const i = Math.min(table.length - 2, table.findLastIndex(row => row[0] <= x));
  const a = table[i], b = table[i+1], dx = b[0] - a[0];
  const prev = table[i-1] ?? a, next = table[i+2] ?? b;
  const m = (b[column] - prev[column]) / (b[0] - prev[0]);
  const n = (next[column] - a[column]) / (next[0] - a[0]);
  const t = (x - a[0]) / dx;
  return a[column] + (b[column] - a[column]) * t*t*(3 - 2*t)
    + dx*t*(1-t)*((1-t)*m - t*n);
}

// Fit the boundary directly to the contour of our analytic hairline.
// Preserve a clean continuous UV across the crown and both temples.
const rgba = cap("Base-Default", "#656565").data;
function contour(heading) {
  const theta = sample(hairline, heading, 2) * Math.PI / 180;
  const x = Math.sin(theta), y = -Math.cos(theta);
  let radius = 0;
  for (let r = 310; r < 470; r++) {
    const u = Math.floor(512 + r*x), v = Math.floor(469 + r*y);
    const a = rgba[(v*1024 + u)*4 + 3], b = rgba[(v*1024 + 1023-u)*4 + 3];
    if (a + b > 254) radius = r;
  }
  return [radius*x, radius*y];
}

export function scalpMesh(frame, head) {
  const xyz = [0, 0, -29], uv = [0.5,469/1024], tri = [];
  const spokes = 64, rings = 20;
  for (let i = 0; i < spokes; i++) {
    const a = i * 2 * Math.PI / spokes, sin = Math.sin(a), cos = Math.cos(a);
    const angle = Math.min(i, spokes-i) * 360 / spokes;
    const depth = sample(hairline, angle, 1);
    const [u,v] = contour(angle);
    for (let j = 1; j <= rings; j++) {
      const t = j / (rings-2);
      const y = depth * t**1.72 * (1.94 - 0.94*t);
      const lateral = sample(sections, y, 1), front = cos > 0;
      const axial = sample(sections, y, front ? 2 : 3);
      // Round the forehead into the temples, flatten the area above the ears.
      const broad = 0.62 + 0.38*Math.cos(2*(y-88)/110);
      const occiput = Math.exp(-(((angle-126)/29)**2 + ((y-31)/33)**2));
      const bias = Math.sin(2*a)**2 * (front ? 0.052 : -0.006) * broad + 0.06*occiput;
      const radius = (1+bias) / Math.hypot(sin/lateral,cos/axial);
      xyz.push(radius*sin,-y,radius*cos-29);
      uv.push((512 + (i <= spokes/2 ? 1 : -1)*t*u)/1024, (469+t*v)/1024);
      const n = 1 + i*rings + j-1, m = 1 + ((i+1)%spokes)*rings + j-1;
      if (j === 1) tri.push(0,n,m);
      else tri.push(n-1,n,m,m,m-1,n-1);
    }
  }
  // The fitted head frame also anchors hats, face donors, springs and Chibi
  // proportions. Land exactly on its six bounds for every starter.
  for (let k = 0; k < 3; k++) {
    const axis = xyz.filter((_,i) => i%3 === k);
    const lo = Math.min(...axis), hi = Math.max(...axis);
    for (let i = k; i < xyz.length; i+=3) {
      const t = (xyz[i]-lo)/(hi-lo);
      xyz[i] = (1-t)*frame.min[k] + t*frame.max[k];
    }
  }
  // Ease the last turns back onto the neck instead of leaving a lip
  // behind the ear. Tall and compact rigs have different nape radii.
  const scale = frame.max[0]/96.1, tall = (frame.max[1]-frame.min[1])/scale > 250;
  const nape = tall ? [
    [133,95,104], [160,84,93], [180,72,77], [190,63,67], [200,55,57],
    [210,52,53], [222,50,50], [235,49,48], [255,44,42],
  ] : [
    [133,95,105], [160,85,94], [180,75,81], [190,68,72], [200,58,61],
    [210,49,51], [222,42,45], [235,37,40], [255,31,36],
  ];
  const smooth = t => t < 0 ? 0 : t > 1 ? 1 : t*t*(3-2*t);
  for (let i=3; i<xyz.length; i+=3) {
    const y = (frame.max[1]-xyz[i+1])/scale;
    const x = xyz[i]/scale, z = (xyz[i+2]-frame.min[2])/scale - 110;
    const r = Math.hypot(x,z), c = -z/r;
    if (y <= 133 || c <= 0.08) continue;
    const a = sample(nape,y,1), b = sample(nape,y,2);
    const k = (a + (b-a)*c*c - r) * smooth((y-133)/48) * smooth((c-0.08)/0.38);
    xyz[i] += scale*k*x/r;
    xyz[i+2] -= scale*k*c;
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(xyz,3));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const n = xyz.length/3, joints = new Uint16Array(n*4), weights = new Float32Array(n*4);
  for (let i = 0; i < n; i++) {
    joints[4*i] = head;
    weights[4*i] = 1;
  }
  return {
    indices: new Uint16Array(tri),
    attributes: {
      POSITION: geo.attributes.position.array, NORMAL: geo.attributes.normal.array,
      TEXCOORD_0: new Float32Array(uv), JOINTS_0: joints, WEIGHTS_0: weights,
    },
  };
}

export function scalpPaint(slim = false) {
  const map = cap(slim ? "Base-001" : "Base-Default", "#777777");
  return Buffer.from(encode(map));
}
