import { Matrix4, Vector3 } from "three";
import { hairCollisionGroups } from "./collisions.js";
import { bindMatrices } from "../../sculpt.js";
import { hairMotionFor } from "../settings.js";
import { number } from "./catalog.js";
import { fade } from "./base/curves.js";

// Guides use the same millimetre frame as the haircut, before scalp fitting.
// Each bundle moves as a whole, including the thin strokes sitting on top of
// it. A row selects the *free* part. Never rotate the braid cap or a tie.
// [part pattern, mirrored, guide points from tie to tip, optional firmness]
const little = [/^petite tail/, false, [[0,1584,-155], [0,1491,-209], [0,1399,-194]], 1.35];
const bundles = {
  21: [little],
  42: [[/^(top tail|trailing plume|wind line)/, false, [[0,1620,-133], [0,1447,-250]], 1.7]],
  43: [[/^petal [1-]/, true, [[95,1590,-94], [148,1510,-65], [115,1414,-10]], 1.48]],
  47: [[/^silk fall/, false, [[0,1617,-128], [0,1402,-171]], 2.1]],
  49: [[/^(ribbon |windward)/, true, [[90,1597,-79], [174,1415,-138]], 2.2]],
  50: [[/^(pigtail|lilting)/, true, [[94,1603,-85], [165,1518,-72], [163,1398,-23]], 1.55]],
  51: [[/^pigtail/, true, [[105,1573,-59], [158,1483,-62], [136,1374,-44]], 1.48]],
  52: [little],
  59: [[/^(hanging braid|lock-?1|tag-?1)/, true, [[101,1613,-86], [116,1494,-16], [105,1372,49]], 1.6]],
};
// Weight share, stiffness multiplier and drag. Dynamic uses the same
// per-cut tuning as the motion study, including when selected manually.
const mode = {
  subtle: [0.6, 1.34, 0.67],
  natural: [1, 1, 0.55],
  expressive: [1.18, 0.74, 0.44],
};
const dynamicOverrides = {
  18: [1.52, 0.50, 0.40], // Soft shag
  36: [1.68, 0.47, 0.41], // Wavy bob, damped for low frame rates
  40: [1.38, 0.52, 0.41], // Long layers
  41: [1.45, 0.52, 0.40], // Loose waves
  42: [1.35, 0.56, 0.39], // Warrior tail
  43: [1.23, 0.59, 0.425], // Side pony
  51: [1.43, 0.53, 0.405], // Twin tails
  52: [1.38, 0.53, 0.425], // Twin braids
  54: [1.54, 0.48, 0.39], // Braided bun
};
function dynamic(id) {
  if (dynamicOverrides[id]) return dynamicOverrides[id];
  if (id < 18) return [1.68, 0.42, 0.35];
  if (id < 37) return [1.60, 0.46, 0.375];
  if (id >= 54) return [1.50, 0.48, 0.395];
  return [1.38, 0.53, 0.409];
}

// The donor rig carries springs for a completely different haircut. Nothing
// on a Detailed figure uses those bones. Leave all non-hair springs alone.
export function clearHairSprings(doc) {
  const ext = doc.extensions?.VRMC_springBone;
  if (ext?.springs) ext.springs = ext.springs.filter((s) => s.name !== "Hair");
}

// Skinning is additive only in the sense of motion. A new joint inherits
// its source's rest axes and the split weights sum to the original amount.
// A player without VRM spring support gets the original drape even in a pose.
export function springHair(model, frame, row, mesh, arrays, p) {
  let d = model.doc;
  const setting = hairMotionFor(row.id, p.detailed.hairMotion);
  clearHairSprings(d);
  if (!d.extensions.VRMC_springBone || (frame.layer && setting === "off")) return "off";
  // Fit each lock to the same parent bones even with simulation disabled.
  // In that case create the guides on a private skeleton and merge their
  // influences back into the parent joints in bindLocks. No extra nodes,
  // springs or bind matrices go into the export.
  if (setting === "off") {
    const skins = d.skins.slice(), skin = skins[frame.node.skin];
    skins[frame.node.skin] = { ...skin, joints: skin.joints.slice() };
    d = arrays.layout = {
      nodes: d.nodes.map(({ name }) => ({ name })),
      scenes: d.scenes, scene: d.scene, skins,
      extensions: { VRMC_springBone: {} },
    };
  }
  const ext = d.extensions.VRMC_springBone;
  const id = number(row), head = frame.joint;
  // Start with the calibrated profile. For exposed hair the strength is
  // adjusted after rebinding. Enclosed cuts use the garment's own drape.
  const profile = frame.layer ? setting : row.motion;
  const [amount, stiffness, drag] = profile === "dynamic" ? dynamic(id) : mode[profile];
  const skin = d.skins[frame.node.skin], bind = bindMatrices(model, skin);
  const collisions = hairCollisionGroups(ext, (node) => {
    const i = skin.joints.indexOf(node);
    return i < 0 ? null : new Matrix4().fromArray(bind, i * 16).invert();
  });
  const { skinIndex: index, skinWeight: weight, position } = arrays;
  const scale = frame.scale * 0.001, origin = new Vector3(...frame.delta);
  const matrices = [], sources = [];
  const hidden = frame.layer === "mantle" || frame.layer === "hood";
  const covered = hidden || (p.hat && p.hat !== "none");
  const sealed = covered || p.comms === "headset";
  const packed = frame.layer === "ruck" || frame.layer === "pack";

  function guide(name, parent, path, firmness, side = 1) {
    const points = path.map(([x,y,z]) => new Vector3(x * side,y,z).multiplyScalar(scale).add(origin));
    const radius = scale * (firmness > 1.5 ? 4 : 10);
    const root = skin.joints[parent];
    const inverse = new Matrix4().fromArray(bind, parent * 16);
    const spring = {
      name: "Mazat_Hair_" + name,
      center: skin.skeleton ?? d.scenes[d.scene ?? 0].nodes[0],
      joints: [],
    };
    const groups = collisions(points.slice(1), radius);
    if (groups.length) spring.colliderGroups = groups;
    let anchor = root, previous = new Vector3();
    const slots = [];
    for (const [i, point] of points.entries()) {
      const local = point.clone().applyMatrix4(inverse);
      const node = d.nodes.push({
        name: spring.name + "_" + i,
        translation: local.clone().sub(previous).toArray(),
      }) - 1;
      (d.nodes[anchor].children ??= []).push(node);
      previous = local;
      anchor = node;
      const joint = { node };
      if (i + 1 < points.length) {
        const length = points[i + 1].distanceTo(point);
        Object.assign(joint, {
          hitRadius: radius,
          stiffness: stiffness * firmness * Math.max(0.46, length * (11.3 - i * 1.25)),
          dragForce: Math.min(0.86, drag + (firmness - 1) * 0.09),
          gravityPower: 0, gravityDir: [0, -1, 0],
        });
        const slot = skin.joints.push(node) - 1;
        slots.push(slot);
        sources[slot] = parent;
        const matrix = new Matrix4().makeTranslation(-local.x, -local.y, -local.z).multiply(inverse);
        matrices.push(...matrix.elements);
      }
      spring.joints.push(joint);
    }
    (ext.springs ??= []).push(spring);
    return { slots, path };
  }

  // Fixed guide count and bind transforms for the life of this cut. Changing
  // length, volume or body proportions can therefore stream new weights into
  // the live preview without rebuilding its Three.js skeleton on every tick.
  const coiled = id === 4 || id === 5;
  const lifted = [1,2,3,7,9,17].includes(id);
  const cropped = id < 18;
  const upright = coiled || lifted;
  const fore = guide("Front", head, upright
    ? [[0,1570,12], [0,1674,43]]
    : [[0,1601,53], [0,1508,90]], cropped ? 2.3 : 1.8);
  const updo = id === 21 || (id >= 42 && id !== 49);
  const back = !coiled && !updo && guide("Nape", head, [[0,1548,-130], [0,1405,-130]], 1.73);
  const sideLocks = !coiled && [-1,1].map((sign) => guide(sign < 0 ? "R_Side" : "L_Side", head,
    cropped ? [[82,1560,27], [85,1457,41]] : [[80,1522,42], [86,1442,55], [82,1364,65]],
    cropped ? 2.3 : 1.88, sign));
  const tails = (bundles[id] || []).map(([pattern, mirror, path, firm = 1], i) => ({
    pattern, strands: (mirror ? [-1,1] : [1]).map((sign) =>
      guide((mirror ? (sign < 0 ? "R_" : "L_") : "") + "Tail" + i, head, path, firm, sign)),
  }));

  // Long draped sheets are already weighted down the torso. Give their
  // lower sections their own follow-through instead of pulling them around
  // the neck when the character looks back. Keep shoulder shares untouched.
  const long = (id >= 37 && id <= 41) || [44,45,46,47,49].includes(id);
  const drape = [];
  // Use an overlapping fall from shoulder to waist. Offsetting the lower
  // pivots toward the same plane keeps a sheet of hair from doubling back
  // when the avatar is moving quickly in world space.
  const drop = [37,38,40,45,46,49].includes(id);
  const sheet = drop && mesh.flow === "silk" && !frame.layer;
  if (long) {
    const split = [45,46].includes(id);
    for (const [i, y, extent, freedom] of [[2,1380,149,0.38], [3,1235,159,0.55], [4,1095,170,0.68]]) {
      const parent = frame.chain[i];
      if (parent < 0 || (i === 4 && !drop) || (i === 3 && id === 41)) continue;
      const x = split ? 163 : 0;
      const rootY = y + (sheet ? (i - 2) * 22 : 0);
      const rootZ = split ? -181 : sheet ? -169 : -139;
      const path = [[x,rootY,rootZ], [x * 1.08,rootY - extent,rootZ - 8]];
      const tracks = (split ? [-1,1] : [1]).map((side) =>
        guide((split ? (side < 0 ? "R_" : "L_") : "") + "Fall" + i, parent, path, split ? 0.98 : 1.24, side));
      drape.push({ parent, tracks, y, freedom: sheet ? freedom : 0.68 });
    }
  }

  // Front plaits and curling ends rest over the collarbone. Drive the
  // share already travelling with the chest so twisting the neck doesn't
  // swing the tassels through the body. At the tie the original rig takes over.
  const chest = frame.chain[2];
  const plaits = [38,40,41,48,52,53,59].includes(id) && chest >= 0 && [-1,1].map((side) =>
    guide(side < 0 ? "R_Curl" : "L_Curl", chest, [[87,1408,79], [90,1272,135]], 1.24, side));

  function share(start, parent, chain, influence, y) {
    if (!chain || influence < 0.001) return;
    let old = -1, free = -1, next = -1;
    for (let j = start; j < start + 4; j++) {
      if (!weight[j]) {
        if (free < 0) free = j;
        else next = j;
      } else if (index[j] === parent) old = j;
    }
    if (old < 0 || free < 0) return;
    const { slots, path } = chain;
    const part = weight[old] * Math.min(0.98, influence * amount);
    if (part < 0.0001) return;
    let n = 0, blend = 0;
    while (n + 1 < slots.length && y < path[n+1][1]) n++;
    if (n + 1 < slots.length) blend = fade(path[n][1], path[n+1][1], y);
    if (next < 0 && blend > 0.5) n++;
    weight[old] -= part;
    index[free] = slots[n];
    weight[free] = part;
    if (next >= 0 && blend > 0.001) {
      weight[free] *= 1 - blend;
      index[next] = slots[n+1];
      weight[next] = part * blend;
    }
  }

  for (const { name, start, length, stride, ink } of mesh.parts) {
    const tail = tails.find((t) => t.pattern.test(name));
    if (!tail && !coiled && (ink?.static || /^(crown ground|soft hairline|silk pull|roots |temple sweep|hairband|collar)/.test(name))) continue;
    if (updo && !tail && /^(rosette|plait|roll|outer roll|return|soft pleat|reverse fold|loose wrap|spiral|high twist|chignon|wrap |loop braid|bow tie)/.test(name)) continue;
    for (let i = start, end = start + stride * length; i < end; i += 3) {
      const j = (i / 3) * 4;
      const x = position[i] / scale, y = (position[i+1] - origin.y) / scale, z = (position[i+2] - origin.z) / scale;
      const side = x < 0 ? 0 : 1, lateral = Math.abs(x);
      if (coiled) {
        // A close-cropped coil is one continuous mass. Ease only its loft.
        share(j, head, fore, (covered ? 0 : 0.14) * fade(1581,1670,y), y);
        continue;
      }
      const exposed = covered ? fade(1531,1418,y) : 1;
      if (tail) {
        const strand = tail.strands[side] ?? tail.strands[0];
        const [a,b] = strand.path;
        const travel = Math.hypot(lateral - a[0], y - a[1], z - a[2]);
        const ramp = fade(7, Math.max(148, a[1] - b[1]), travel);
        const free = hidden ? 0.06 : packed ? 0.48 : 1;
        if (strand.slots.length === 1 && !covered && !packed) {
          // On a swept-back tail the shoulder blend already provides a
          // downward fade. Pivot the complete head share at its tie.
          for (let k = j; k < j + 4; k++) {
            if (index[k] === head && weight[k]) index[k] = strand.slots[0];
          }
        } else share(j, head, strand, 0.54 * ramp * free * exposed, y);
      } else {
        const left = sideLocks[side];
        const fringe = fade(4,70,z) * fade(1420,1510,y) * fade(89,47,lateral);
        const tuft = lifted ? fade(1559,1668,y) * fade(-73,40,z) : 0;
        const flank = fade(37,86,lateral) * fade(1600,1460,y) * fade(-76,19,z);
        const nape = back ? fade(1524,1400,y) * fade(24,-79,z) : 0;
        const temple = (sealed ? 0.28 : 1) * (cropped ? 0.25 : 0.29);
        const front = Math.max(fringe * fade(1615,1517,y), tuft) * (cropped ? 0.26 : 0.43);
        share(j, head, fore, front * exposed, y);
        share(j, head, left, temple * flank * exposed, y);
        share(j, head, back, nape * (cropped ? 0.16 : 0.42) * exposed, y);
      }
      if (plaits && z > 0 && y < 1375 && !hidden)
        share(j, chest, plaits[side], 0.61 * fade(1375,1290,y) * fade(0,50,z), y);
      if (!long || y >= 1372 || z > -12) continue;
      const loose = fade(1372,sheet ? 1160 : 1220,y) * (hidden ? 0 : packed ? 0.24 : 1);
      for (const section of drape) {
        const fall = section.tracks[side] ?? section.tracks[0];
        share(j, section.parent, fall, section.freedom * loose * fade(section.y + 16, section.y - 90, y), y);
      }
    }
  }
  if (!coiled && (!cropped || covered)) easeJoins(arrays, sources, scale);
  arrays.sources = sources;
  if (setting === "off") return "off";
  const updated = new Float32Array(bind.length + matrices.length);
  updated.set(bind);
  updated.set(matrices, bind.length);
  arrays.hairBind = updated;
  arrays.skin = skin;
  return setting;
}

// Four skin slots are enough for a lock in flight. Where it rests against
// the shoulders, the drape can need all four. Feather secondary movement
// along the edges approaching that boundary. The adjustment is returned
// to the same parent, so the fallback for engines without springs is exact.
function easeJoins({ position: p, skinIndex: bone, skinWeight: weight, index }, sources, scale) {
  const limit = 1 / (scale * 65);
  function relax(a, b, margin) {
    for (let j = a; j < a + 4; j++) {
      const id = bone[j], source = sources[id];
      if (source == null || weight[j] <= margin) continue;
      let dest = -1, allowed = margin;
      for (let k = 0; k < 4; k++) {
        if (bone[a + k] === source && weight[a + k]) dest = a + k;
        if (bone[b + k] === id) allowed += weight[b + k];
      }
      if (dest >= 0 && weight[j] > allowed) {
        weight[dest] += weight[j] - allowed;
        weight[j] = allowed;
      }
    }
  }
  // A forward and reverse sweep along the original strip order.
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < index.length; k++) {
      const i = pass ? index.length - 1 - k : k;
      const a = index[i], b = index[i % 3 === 2 ? i - 2 : i + 1];
      const x = p[a*3] - p[b*3], y = p[a*3+1] - p[b*3+1], z = p[a*3+2] - p[b*3+2];
      const margin = Math.sqrt(x*x + y*y + z*z) * limit;
      relax(a*4, b*4, margin);
      relax(b*4, a*4, margin);
    }
  }
}
