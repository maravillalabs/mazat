import { stream, syncBounds } from "../../fit.js";
import { bell, smooth } from "./paint.js";

// Fractions of the neutral eye-to-chin distance. Keeping length, cheek
// width and jaw curvature independent leaves the scalp seam and neck fixed.
// Base intentionally has no deformation, including on earlier projects.
export const heads = [
  { id: "base", name: "Base" },
  { id: "refined", name: "Refined", round: 0.6, length: .035, cheek: -.018, jaw: -.021, chin: .008, corner: .002, tip: .006, nose: .006, lip: .56, plane: .015, eye: .009 },
  { id: "soft", name: "Soft round", round: 1, length: .041, cheek: -.008, jaw: .048, chin: .106, corner: .001, tip: .005, nose: -.012, lip: .86, plane: .039, eye: .022 },
  { id: "oval", name: "Long oval", round: 0.83, length: .111, cheek: -.041, jaw: -.064, chin: -.023, corner: -.008, tip: .011, nose: .019, lip: .83, plane: .019, eye: .016 },
  { id: "heart", name: "Heart", round: 0.08, length: .064, cheek: -.012, jaw: -.092, chin: -.075, corner: -.003, tip: .006, nose: -.003, lip: 1, plane: .044, eye: .024 },
  { id: "angle", name: "Angular", round: 0.16, length: .105, cheek: -.027, jaw: -.044, chin: .023, corner: .016, tip: .028, nose: .025, lip: 1, plane: .029, eye: .019 },
  { id: "square", name: "Strong jaw", round: 0.8, length: .096, cheek: -.006, jaw: .058, chin: .163, corner: .024, tip: .04, nose: .027, lip: .84, plane: .023, eye: .019 },
];

function sculpt(d, male, bounds) {
  // Derive the coordinate frame before moving any vertices. These ratios
  // scale with the actual transplanted face, even on a different body rig.
  const chin = bounds.min[1];
  const unit = (bounds.max[1] - chin) * (male ? .432 : .3865);
  const origin = bounds.max[2] - (male ? .374 : .387) * unit;
  const near = d.id === "refined";
  const k = near ? .46 : 1;
  // Give the rounder silhouettes a little more space at the bridge.
  // Apply this to the same socket field as the lids, lashes and expressions.
  const open = d.id === "soft" || d.id === "oval" || d.id === "square";
  const eye = d.eye + (male ? .012 : .004) * k + (open ? (male ? .018 : .022) : 0);
  const length = d.length + (male && !near ? .016 : 0);
  const round = d.round;
  const raise = (male ? -.019 : .052) * k;
  return (x, y, z) => {
    const h = (y - chin) / unit;
    const depth = (z - origin) / unit;
    if (h < -.44 || h > 1.33 || depth < -.78) return [x, y, z];
    const side = Math.abs(x) / unit;
    // Fade behind the cheek and under the jaw. Widen the lower face at
    // a different level from the cheekbone so a round face still tapers.
    const rim = smooth(-.78, -.41, depth);
    const front = rim * smooth(1.33, .87, h) * smooth(-.44, -.18, h);
    const jaw = bell(h - .311, .205);
    const cheek = bell(h - .687, .26);
    const chinTip = bell(h, .154);
    const angle = d.id === "angle" ? .032 * bell(h - .44, .12)
      : d.id === "soft" ? .019 * bell(h - .43, .19)
      : d.id === "square" ? .044 * bell(h - .277, .145) : 0;
    const sx = (d.cheek * cheek + d.jaw * jaw + d.chin * chinTip + angle) *
      smooth(.066, .304, side);
    const socket = smooth(.01, .208, side) * smooth(.787, .53, side) * bell(h - .99, .255);
    const rimWidth = (male ? .073 : .095) * round * bell(h, .139) * bell(side, .222);
    const dx = x * (sx + rimWidth) + Math.sign(x) * unit * eye * socket;
    // Let the ear and rear jaw lead smoothly into the chin. At the tip of
    // the nose move only the small central plane. Its bridge, the mouth
    // opening and the chin each have a separate, continuous falloff.
    const center = bell(side, .332);
    const tip = bell(side, .132) * bell(h - .643, .159);
    const lengthMask = (1 - h) * smooth(1.01, .68, h);
    const corner = smooth(.04, .416, side) * bell(h - .272, .219);
    // The lowest part of the chin is a separate arc. Its roll into the
    // underside controls the taper seen in three-quarter views.
    const roll = round * bell(h - .016, .158);
    const underside = bell(depth - .012, .117);
    const smoothTip = roll * underside * (male ? .015 * bell(side, .195) :
      .007 * bell(side, .060) + .018 * bell(side, .198));
    const chinFront = (male ? .003 : -.002) * roll * bell(side, .19) * bell(depth - .035, .08);
    const jawline = bell(h - .143, .188) * bell(side - .323, .214);
    const under = bell(depth + .205, .174) * bell(h, .15);

    // Both lip rolls share a seal. Warp the mouth interior with the
    // opening, then taper the relief toward the corners.
    const seal = male ? .374 : .350;
    const mouth = bell(side, .174) * smooth(male ? -.03 : .025, male ? .102 : .152, depth);
    const lift = (male ? -.018 : .021) * bell(h - seal, .158) * bell(side, .248);
    const top = (male ? .004 : .005) * bell(h - seal - .045, .037)
      - .006 * bell(h - seal + .018, .027);
    const dy = -length * lengthMask - d.corner * corner + raise * tip +
      smoothTip - .006 * round * jawline + (male ? -.024 : .006) * round * under + lift + top * mouth;
    const malar = cheek * bell(side - (male ? .529 : .625), .22);
    const lips = d.lip * (male ? .013 : -.019) * bell(h - .405, .143);
    const pad = d.tip * bell(h - .075, .22);
    const bridge = k * (male ? -.017 : -.007) * bell(side, .157) * bell(h - .938, .133);
    const nose = d.nose + (male ? .004 : .023) * k;
    // Two shallow lip planes with a short return into the base of the
    // nose. Keep detail near the midline and clear of the mouth corners.
    const r = h - seal;
    const lower = (male ? .026 : .025) * bell(r + .005, .048)
      - .008 * bell(r + .119, .048);
    const upper = (male ? .009 : -.001) * bell(r - .038, .043)
      - (male ? .008 : .003) * bell(r - .098, .052);
    const soften = chinFront + roll * (male ? .005 : -.002) * bell(depth - .117, .06) * bell(side, .235);
    const dz = d.plane * malar + center * (lips + pad) + nose * tip + bridge + soften + mouth * (lower + upper);
    return [x + dx * front, y + dy * unit * front, z + dz * unit * front];
  };
}

// Inverse transpose via the cofactor columns. This keeps the authored
// lighting normals and UV splits intact on the cheeks and eyelids.
function transport(fn, x, y, z, p, u, v, w) {
  const e = .00001;
  const a = fn(x + e, y, z), b = fn(x, y + e, z), c = fn(x, y, z + e);
  for (let j = 0; j < 3; j++) {
    a[j] -= p[j];
    b[j] -= p[j];
    c[j] -= p[j];
  }
  function component(j, k) {
    return u * (b[j]*c[k] - c[j]*b[k]) + v * (c[j]*a[k] - a[j]*c[k]) + w * (a[j]*b[k] - b[j]*a[k]);
  }
  const X = component(1,2), Y = component(2,0), Z = component(0,1);
  const length = Math.hypot(X,Y,Z);
  return length ? [X / length, Y / length, Z / length] : [u,v,w];
}

export function fitHead(model, { head, sex }) {
  if (!head || head === "base") return;
  const d = heads.find(row => row.id === head);
  if (!d) throw Error("Unknown Anime head " + head);
  const applied = new Set(), { doc } = model;
  const face = doc.nodes.find(node => node.name === "Face" && node.mesh != null);
  const attribute = doc.meshes[face.mesh].primitives[0].attributes.POSITION;
  const fn = sculpt(d, sex === "M", doc.accessors[attribute]);
  for (const node of doc.nodes) {
    if (node.mesh == null) continue;
    for (const part of doc.meshes[node.mesh].primitives) {
      if (node.name !== "Face" && !doc.materials[part.material].extras?.beard) continue;
      const { POSITION, NORMAL } = part.attributes;
      if (applied.has(POSITION)) continue;
      applied.add(POSITION);
      const pos = stream(model, POSITION), normals = stream(model, NORMAL);
      const targets = (part.targets || []).map(t => ({
        id: t.POSITION, delta: stream(model, t.POSITION),
        normal: t.NORMAL == null ? null : stream(model, t.NORMAL),
      }));
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i+1], z = pos[i+2];
        const u = normals[i], v = normals[i+1], w = normals[i+2];
        const p = fn(x,y,z);
        const n = transport(fn,x,y,z,p,u,v,w);
        // Transform each endpoint, then recover its relative deltas. A blink,
        // vowel or smile must land in the same space as the neutral shape.
        for (const {delta,normal} of targets) {
          const dx = delta[i], dy = delta[i+1], dz = delta[i+2];
          if (!(dx || dy || dz || normal && (normal[i] || normal[i+1] || normal[i+2]))) continue;
          const q = fn(x+dx,y+dy,z+dz);
          if (normal) {
            const r = transport(fn,x+dx,y+dy,z+dz,q,u+normal[i],v+normal[i+1],w+normal[i+2]);
            for (let j = 0; j < 3; j++) normal[i+j] = r[j] - n[j];
          }
          for (let j = 0; j < 3; j++) delta[i+j] = q[j] - p[j];
        }
        pos.set(p, i);
        normals.set(n, i);
      }
      syncBounds(doc.accessors[POSITION], pos);
      for (const {id,delta} of targets) syncBounds(doc.accessors[id], delta);
    }
  }
}
