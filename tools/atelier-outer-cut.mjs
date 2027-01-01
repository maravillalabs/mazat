// Headwear and outer layers in the same millimetre frame as the shirt blocks.
// Rows follow a fold or a binding so even the narrow decorative borders survive
// the transfer to another body. The ear version uses the same hood drafting.
import { Vector3 as V } from "three";
import { blank } from "./atelier-tee-mesh.mjs";
import { curve, draft } from "./atelier-tee-pattern.mjs";
import { types } from "./garment-block.mjs";

const { PI, sin, cos, abs, min, max } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = x => max(0, min(1, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const vertex = (p, u, v) => [p, 2 * u, 2 * v];
const turn = u => (2 * u - 1) * PI;
const lip = (b, rows, width, dv = 8) => b.rims.push({ rows, flip: true, width, dv });
const rim = (b, rows, width) => b.rims.push({ rows: rows.toReversed(), flip: false, width, dv: -8 });

// Two related knitted patterns. The large version doubles back on itself to
// make a rolled infinity scarf. The construction hides the back seam.
function cowl(b, male, style) {
  const infinity = style === "Loop", cape = style === "Harbor";
  const radius = infinity ? [57,68,88,92,94,101,109,112,115,121,121,112,92,68]
    : cape ? [49,54,63,65,69,81,93,101,108,110,102]
      : [70,79,95,109,115,115,120,127,130,129,117];
  const height = infinity ? [1296,1319,1317,1306,1290,1292,1297,1290,1270,1265,1255,1249,1257,1274]
    : cape ? [1312,1327,1326,1321,1317,1309,1308,1301,1292,1280,1283]
      : [1309,1331,1332,1328,1321,1309,1296,1282,1274,1262,1266];
  const length = radius.length - 1, rows = length * 2;
  b.patch(64, rows, true, (i, j) => {
    const u = i / 64, v = j / rows, a = turn(u), f = cos(a), s = sin(a);
    const roll = smooth(0, 0.38, v), bottom = smooth(0.16, 0.9, v);
    const edge = infinity ? 11 * sin(a + 1.3 * v) - 6 * sin(2 * a - 4.2 * v) : 0;
    const fold = infinity ? 2.4 * sin(7 * a + 4 * v) + 1.7 * cos(5 * a - 3.7 * v) : 0;
    const r = curve(v, radius) + roll * fold + (male ? 4 : 0);
    const drop = cape ? 11 : 17 + bottom * 26;
    const shoulder = (cape ? 4 : 0) * roll * (1 - f * f);
    const dip = style === "Dusk" ? (male ? 15 : 8) * max(0,f)**2 : 0;
    const y = curve(v, height) + shoulder + edge - drop * f * f - 4.5 * f + (male ? 5 : 0) - dip;
    const z = -13 + f * (r + 9 + (infinity ? 18 * bottom : 0));
    return cape ? vertex(new V(r*s,y,z),18+988*u,19 + 209*v) : vertex(new V(r * s, y, z), 12 + 1000 * u, 732 + 266 * v);
  });
}

// Both collars sit on the crew shoulder line. Fold one panel over it for
// the points, or turn up the upper edge of the knitted band. A generic
// cylinder leaves holes in front and a flat shelf above the shoulder.
function neckline(b, male, knit) {
  const block = draft(male, false);
  function fall(a, v, wing) {
    const f = cos(a), s = sin(a), front = f >= 0, h = smooth(.04, .9, v);
    const tip = wing ? Math.exp(-((a - .47) ** 2) * 7) : 0;
    const flare = wing ? 1.50 + .33 * tip : knit ? 1.29 : 1.14;
    const x = block.neck.width / block.shoulder * abs(s) * flare;
    const y = (front ? block.neck.front : block.neck.back) * abs(f) *
      (wing ? 1.26 + .43 * tip : knit ? 1.26 : 1.16);
    const seam = block.upper(x, y, front, s >= 0 ? 1 : -1);
    const r = (male ? 45 : 40) + (knit ? 0 : wing ? 6 : 1);
    const ridge = new V(s * r, (knit ? 1309 : wing ? 1303 : 1300) +
      (male ? 7 : 0) - 8 * f - 9 * f*f, -18 + f * (r + 8));
    const lift = wing ? 9.3 : 5.9;
    seam.y += (1 - abs(f) * .36) * lift;
    seam.z += lift * f;
    // A short near-vertical section before draping down onto the shirt.
    // The ridge rolls over the stand and flattens out at the edge.
    const p = ridge.lerp(seam, v);
    const rise = v * (1 - v), bulge = (wing ? 17 : knit ? 4 : 3) * rise;
    p.y += rise * (wing ? 13 : 3);
    p.x += s * bulge;
    p.z += f * (bulge - (knit ? 12 * rise : 0));
    if (knit) {
      p.x -= s * (1 - h) * 4;
      p.z -= f * (1 - h) * 4;
      p.y += 4 * (1 - h);
    }
    return p;
  }
  const stand = b.patch(72, 12, true, (i, j) => {
    const u = i / 72, v = j / 12;
    return vertex(fall(turn(u),v,false), 12 + 1000 * u, 732 + 266 * v);
  });
  rim(b, stand, knit ? 3 : 1.6);
  lip(b, stand, knit ? 1.55 : 1.35);
  if (knit) return;
  for (const side of [-1, 1]) {
    const rows = b.patch(36, 15, side > 0, (i, j) => {
      const u = i / 36, v = j / 15;
      const a = u * PI + (1-u) ** 3 * (.05 + .52 * v);
      const p = fall(a,v,true);
      p.x *= side;
      p.y -= 13 * v ** 2 * (1-u) ** 15;
      p.z += 6 * v ** 2 * (1-u) ** 15;
      return vertex(p,28+966*u,49+540*v);
    });
    b.rims.push({ rows, flip: side > 0, width: 2, dv: 10 });
    b.rims.push({ rows: rows.toReversed(), flip: side < 0, width: 1.5, dv: -10 });
  }
}

function kitten(b, side, top, center) {
  // A rounded triangular shell sewn into the crown, its inset following
  // the crease. Tilt the outer seam towards the back of the head.
  const height = [0,11,24,37,49,57,61,62];
  const radius = [42,38,32,24,16,10,5,0];
  const steps = 14;
  b.patch(24, steps, side < 0, (i, j) => {
    const u = i / 24, v = j / steps, s = sin(turn(u)), f = cos(turn(u));
    const h = curve(v, height), r = max(0, curve(v, radius));
    const x = 58 + 0.56 * h + s * r;
    const z = center + 26 - h * 0.23 + f * r * 0.57 - max(0, f) ** 4 * r * 0.34;
    const p = new V(x * side, top - 50 + h - s * r * 0.39, z);
    return j === steps ? vertex(p, 512, 619) : vertex(p, 148 + u * 728, 689 - v * 70);
  });
}

function hood(b, male, ears, unit, scalp) {
  const top = scalp.max[1] / unit + 23;
  const center = (scalp.max[2] + scalp.min[2]) / (2 * unit);
  const sideRadius = scalp.max[0] / unit + 22;
  // Down the raised edge of the face opening, across the bridge of the
  // brow, then into a tapered back panel. The crown ends in a single point.
  const cols = 64, rows = 36;
  const shell = b.patch(cols, rows, true, (i, j) => {
    const u = i / cols, v = j / rows;
    if (!j) return vertex(new V(0, top, center), 512, 13);
    const gap = 1.008 * smooth(0.19, 0.43, v) * (1 - 0.53 * smooth(0.72, 1, v));
    const a = gap + u * (2 * PI - 2 * gap), s = sin(a), f = cos(a);
    const cap = min(1, v / 0.44) * PI / 2;
    const rise = sin(cap);
    const tuck = smooth(0.64, 1, v), lip = (1 - smooth(0, 0.046, min(u, 1 - u))) * smooth(0.19, 0.29, v);
    const r = (sideRadius + lip * 4.1 + 1.6 * cos(9 * a + 3 * v) - tuck * 10) * rise;
    const x = r * s, z = center + (r + rise * 9) * f + max(0, f) ** 3 * rise * (29 - 18 * tuck) - 5 * tuck;
    const y = top - 99 * (1 - cos(cap)) - (top - 1389) * max(0, (v - 0.44) / 0.56)
      + tuck * (24 * s * s - 13 * f + 3 * cos(7 * a)) - 6 * max(0, f) * rise + 6 * max(0,f) * rise * (1 - smooth(.22,.44,v));
    return vertex(new V(x, y, z), 15 + 994 * u, 13 + v * 578);
  });
  const start = 7;
  for (const left of [true, false]) {
    const edges = [1, 0].map(d => shell.slice(start).map(row => left ? row[d] : row[cols - d]));
    b.rims.push({ rows: edges, flip: left, width: 4, du: left ? -9 : 9 });
  }
  if (ears) for (const s of [-1, 1]) kitten(b, s, top, center);
  cowl(b, male, "Dusk");
  // Woven cord with a narrow metal aglet. Both are carried by the yoke.
  for (const s of [-1, 1]) {
    b.patch(8, 16, true, (i, j) => {
      const u = i / 8, v = j / 16, a = turn(u);
      const radius = (v < 0.8 ? 2.35 : 3.25) * (j === 16 ? 0.3 : 1);
      const x = s * (34 + v * 9 - sin(v * PI) * 8);
      const y = 1285 - (male ? 13 : 7) - (98 + s * 11) * v;
      const z = 101 + 34 * smooth(0, 0.3, v) + (male ? 3 : 8) * v;
      return vertex(new V(x + radius * sin(a), y, z + cos(a) * radius), 900 + u * 94, 619 + 70 * v);
    });
  }
}

// Lay out the fabric in a relaxed A pose. Counter-rotate the panels
// into the bind pose by inverting the exact two-way skin blend. A weight
// painted onto a flat T-pose panel otherwise raises the corners of the
// border as the arms come down. The folded hem follows the same solution.
const capeAngle = 1.18;
function sleeve(s, v) {
  return smooth(.38,.99,s) * smooth(.065,.262,v);
}

function poncho(b, male) {
  const cols = 112, rows = 36;
  const armX = male ? 153 : 107, armY = male ? 1244 : 1250;
  const span = [63,149,181,201,216,233,249,263,278,295,312];
  const front = [61,99,135,165,179,167,151,149,151,155,158];
  const rear = [73,94,114,123,127,124,119,120,125,130,134];
  const centre = [1284,1239,1190,1138,1087,1036,986,938,894,853,811];
  const wing = [1300,1295,1265,1221,1178,1134,1090,1044,998,953,904];
  const body = b.patch(cols, rows, true, (i,j) => {
    const u = i / cols, v = j / rows, a = turn(u), s = abs(sin(a)), f = cos(a);
    const ease = smooth(.02,.23,v);
    const ripple = (3.7*sin(10*a+.71) + 2.3*sin(16*a-.21)) * v**1.39;
    const radius = curve(v,span) + (male ? 43 : 0)*ease;
    const depth = curve(v,f>0 ? front : rear) + (male ? 6-26*smooth(.05,.34,v)*(1-smooth(.39,.76,v)) : 0);
    const x = (radius + ripple) * s;
    const y = lerp(curve(v,centre),curve(v,wing),s*s) + ripple * v * .66;
    const z = (depth + (32*ease + 19*v) * s*s + 1.42*ripple)*f - 6;
    const w = sleeve(s,v);
    const c = 1 - (1-cos(capeAngle))*w, d = sin(capeAngle)*w;
    const det = c*c+d*d, dx = x-armX, dy = y-armY;
    const bx = armX + (c*dx-d*dy)/det, by = armY + (d*dx+c*dy)/det;
    // At the top of the sleeve a circular cross-section in the A pose can
    // fold back on itself when unbent. Run the seam along the shoulder.
    const rail = smooth(.79,1,s) * (1 - smooth(.48,.86,v));
    const xx = curve(v,[63,121,155,190,230,270,313,357,400,444,488]) + (male ? 44*ease : 0);
    const yy = curve(v,[1300,1317,1316,1312,1308,1306,1305,1304,1304,1304,1304]) + (male ? 5*ease : 0);
    const half = u < .5 ? -1 : 1;
    return vertex(new V(half*lerp(bx,xx,rail),lerp(by,yy - 128*f*f,rail),z),18+988*u,258+723*v);
  });
  lip(b,body,2.6);
}

export function outerCut({ doc, scalp }, male, style) {
  const b = blank(doc, male), scale = male ? 0.00117 : 0.001;
  const cap = style === "Dusk" || style === "Neko";
  if (cap) hood(b, male, style === "Neko", scale, scalp);
  else if (style === "Peak" || style === "Loft") neckline(b, male, style === "Loft");
  else {
    if (style === "Harbor") poncho(b, male);
    cowl(b, male, style);
  }
  const result = b.finish(), { bytes, n } = result;
  let offset = bytes.byteOffset;
  const [, , uv, j, w] = types.slice(0,5).map((T,k) => {
    const a = new T(bytes.buffer, offset, n * [3,3,2,4,4][k]);
    offset += a.byteLength;
    return a;
  });
  const skin = doc.skins[doc.nodes.find(node => node.name === "Body" && node.mesh != null).skin];
  const bone = name => {
    const index = skin.joints.findIndex(k => doc.nodes[k].name === "J_Bip_" + name);
    if (index < 0) throw Error("Unknown joint " + name);
    return index;
  };
  const chest = bone("C_UpperChest"), head = bone("C_Head"), hips = bone("C_Hips");
  const sides = [bone("R_UpperArm"),bone("L_UpperArm")];
  for (let i = 0; i < n; i++) {
    const x = 1024 * uv[2*i], y = 1024 * uv[2*i + 1], k = 4 * i;
    j.set([cap && (y < 604 || y < 712 && x < 880) ? head : chest, 0, 0, 0], k);
    w.set([1, 0, 0, 0], k);
    if (style !== "Harbor" || y < 255) continue;
    const a = turn((x - 18) / 988), s = abs(sin(a));
    const v = clamp((y - 258) / 723);
    const arm = sleeve(s, v);
    const hip = (1 - arm) * smooth(.37, .98, v);
    j.set([sides[a > 0 ? 1 : 0], hips, chest, 0], k);
    w.set([arm, hip, 1 - arm - hip, 0], k);
  }
  return result;
}
