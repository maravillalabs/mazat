import { Matrix4, Vector3 } from "three";
import { stream, syncBounds } from "./fit.js";
import { bindMatrices } from "./sculpt.js";
import { sat, smooth, geometric, liftNormals } from "./detailed/fit/warp.js";

export const dressPattern = /dress|sheath|gown|yukata|robe|tunic|apron|academy uniform|travel coat|corset set/i;
// Positions in this field are measured in hip half-widths (x, z) and
// hip-to-knee lengths (drop). Zero drop is the top of the thigh.
// A broad shape needs to distribute the forward swing across a wider
// area. Fitted cuts rely more on the shin just above the knee.
const cuts = {
  straight: { frontEnd: 0.31, power: 0.6, lift: 0.85, start: 0.2, end: 0.8, backWidth: 0.52 },
  pleated: { frontEnd: 0.25, power: 0.6, lift: 0.5, start: 0.125, end: 0.39, backWidth: 2.1 },
  bell: { frontEnd: 0.36, power: 0.7, lift: 0.14, start: 0.05, end: 0.31, backWidth: 2.1 },
  gathered: { frontEnd: 0.415, power: 0.7, lift: 0.28, start: 0.2, end: 0.44, backWidth: 2.1 },
};
const mix = (a, b, t) => a + (b - a) * t;

// A one-piece may also have sleeves, shoes and a body-shaped underlayer.
// Only a continuous panel reaching across the centre below the hip can
// carry an entire skirt. Look at the indexed surface, not the shared mesh.
function cut(info, p, vertices, hip, length) {
  if (info.skirt) return info.bell ? "bell" : info.flared ? "pleated" : "straight";

  // Skip the standard body topology used for fitted underlayers.
  if (p.length === 5035 * 3) return;
  const unit = hip.x;
  let width = 0, front = 0, peak = 0, longest = 0;
  for (const i of vertices) {
    const drop = (hip.y - p[3 * i + 1]) / length;
    longest = Math.max(longest, drop);
    if (drop < 0.12 || drop > 1.1) continue;
    const x = Math.abs(p[3 * i]) / unit, z = (p[3 * i + 2] - hip.z) / unit;
    width = Math.max(width, x);
    if (x < 0.65 && z > 0.75) {
      front++;
      if (drop < 0.66) peak = Math.max(peak, z);
    }
  }
  if (front < 2 || width < 1.3) return;
  if (longest < 1.5 && peak * unit / length > 0.515) return "bell";
  return width * unit / length < 0.674 ? "straight" : "gathered";
}

// The farther a panel hangs from the thigh axis, the farther an inward
// twist carries it sideways. A hard left/right seam reverses the centre
// triangles. Spread that transition across the cloth and ease into the
// nearer leg at the outside. The seat needs a much narrower blend.
function sharing(x, width, rate) {
  let u = Math.abs(x) / width;
  u *= 1 + rate * Math.min(0.9, u * u);
  return 0.5 + Math.sign(x) * 0.5 * (u < 0.8 ? u : 1 - 0.2 * Math.exp(-5 * (u - 0.8)));
}

// Cross-fade from one thigh to the other across the front. Approach
// independent lower legs gradually for cuts that reach below the knee.
function leftShare(kind, dress, x, z, drop, ratio, longDress) {
  const top = smooth(0.34, 0, drop);
  let span, rate;
  if (kind === "straight") {
    span = 2.48 + 0.88 * smooth(0, 0.46, drop) + 0.48 * top;
    span += 0.84 * ratio * smooth(0.52, 0.2, drop);
    if (!dress) span += 0.33 * smooth(0.12, 0.5, drop);
    if (dress) span += 0.7 * smooth(0.5, 0.78, drop);
    span = mix(span, dress ? 4.3 : 3.28, smooth(0.55, 1.15, drop));
    rate = 1.43 * smooth(0.84, 0.36, drop);
  } else {
    if (kind === "pleated") span = 2.3 + ratio * 0.36 + 1.35 * smooth(0, 0.94, drop) + 0.46 * top;
    else span = kind === "bell" ? 5.45 + 1.7 * top : 4.15 + 0.35 * top;
    span = mix(span, 4.9, smooth(0.55, 1.15, drop));
    rate = kind === "pleated" ? 0.8 : 0.2;
  }
  const width = mix(cuts[kind].backWidth, span, smooth(-0.32, 0.69, z));
  const hem = dress ? smooth(1.1, 1.65, drop) : smooth(1.17, 1.91, drop);
  if (longDress) {
    // Archived ankle-length cuts have a continuous front. Sharing the
    // front trim across both shins stops it inverting in a crossed pose.
    // Keep the back narrower to clear the trailing calf during a stride.
    const front = smooth(-0.55, 0.9, z);
    const base = mix(width, mix(1.38, 3.4, front), hem);
    return sharing(x, mix(base, 1.38, smooth(0.33, 0.99, drop) * (1 - front)), rate);
  }
  return sharing(x, mix(width, 0.87, hem), rate);
}

function skirtWeights(kind, dress, x, z, drop, ratio, longDress) {
  const { frontEnd, power, lift, start, end } = cuts[kind];
  const bell = kind === "bell", straight = kind === "straight", train = dress && !bell;
  const front = smooth(-0.28, 0.86, z), ax = Math.abs(x);
  const left = leftShare(kind, dress, x, z, drop, ratio, longDress);

  // Ramp from pelvis to legs. Keep the back anchored longer so the cloth
  // stays over the seat as the front is lifted by the advancing knee.
  const startLeg = -0.27;
  const share = sat((drop - startLeg) / (frontEnd - startLeg));
  const forward = Math.pow(mix(share, smooth(startLeg, frontEnd, drop), 0.12), power);
  let seat = bell ? 0.5 : 0.63;
  if (straight)
    seat = 1 - 0.42 * smooth(0.4, 1.3, drop) * smooth(1.75, 1.32, drop) * smooth(1.36, 0, ax);
  if (train) seat = mix(seat, 1, smooth(0.26, 0.63, drop));
  const leg = mix(seat * smooth(-0.01, 0.43, drop), forward, front);

  // Transfer part of each leg's influence to the shin, even above the
  // joint. The broad front panels can then swing clear of a bent knee.
  const shin = train
    ? smooth(0.33 + 0.33 * front, 1.58 + 0.05 * front, drop)
    : smooth(0.5 + 0.16 * front, 1.38 + 0.16 * front, straight ? drop : drop - 0.17);
  const frontPanel = smooth(0.01, 1.24, z) * smooth(2.15, 1.35, ax);
  const hem = lift * smooth(start, end, drop) *
    smooth(straight ? 1.57 : 1.18, straight ? 1.14 : 0.75, drop) * frontPanel;
  const bend = bell || kind === "gathered"
    ? smooth(0.26, 0.64, drop) * smooth(1.76, 1.3, drop) *
      smooth(0.1, 1.7, z) * smooth(4.4, 2.35, ax)
    : 0;
  const low = Math.max(shin, hem, bend);
  const mid = straight ? smooth(0.22, 0.46, drop) * smooth(1.39, 0.91, drop) * smooth(0, 1, z) : 0;
  const shift = Math.sign(x) * Math.min(0.98, (dress ? 0.72 : 1.19) * ax) * mid;
  const follow = (dress ? 0.33 : 0.23) * mid;
  const leftShin = Math.min(1, low * (1 + shift) + follow);
  const rightShin = Math.min(1, low * (1 - shift) + follow);
  return [
    1 - leg,
    leg * (1 - leftShin) * left, leg * (1 - rightShin) * (1 - left),
    leg * leftShin * left, leg * rightShin * (1 - left),
  ];
}

// Blend with the existing waistband instead of introducing a rigid seam.
// Keep glTF's four strongest influences, combining any repeated joints.
function writeWeights(weights, ids, target, fade, j, w, a) {
  weights.clear();
  if (fade < 1)
    for (let n = a; n < a + 4; n++)
      if (w[n]) weights.set(j[n], (weights.get(j[n]) || 0) + w[n] * (1 - fade));
  for (let n = 0; n < target.length; n++)
    if (target[n]) weights.set(ids[n], (weights.get(ids[n]) || 0) + target[n] * fade);
  const best = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = best.reduce((s, pair) => s + pair[1], 0);
  for (let n = 0; n < 4; n++) {
    j[a + n] = best[n]?.[0] ?? 0;
    w[a + n] = best[n] ? best[n][1] / sum : 0;
  }
}

// Add local clearance where the cut would otherwise meet the moving leg.
// Keep the silhouette of full skirts. Only ease pleats at wider hips.
function addEase({ kind, dress, reduced, ratio, unit }, p, k, x, z, d) {
  const ax = Math.abs(x);
  if (kind === "pleated") {
    // A high waistband on the upper hip needs room for the opposite thigh
    // when the knees turn in. Leave the side seam and flat centre alone.
    const slack = reduced
      ? 0.045 * smooth(0.08, -0.12, d) * smooth(0.9, 1.32, ax)
      : 0.073 * smooth(0.46, 0.15, d) * smooth(0.54, 1.14, ax);
    p[k + 2] += unit * slack * smooth(-0.29, -0.21, d) * smooth(2.04, 1.58, ax) * smooth(0.12, 0.7, z);
    p[k] += Math.sign(x) * unit * ratio * 0.065 * smooth(-0.29, -0.19, d) *
      smooth(0.2, -0.05, d) * smooth(1.25, 1.95, ax);
  }
  if (kind === "straight") {
    const hip = dress || reduced ? 0.098 * smooth(0.26, -0.04, d) : 0.18 * smooth(0.46, 0.14, d);
    p[k + 2] += unit * hip * smooth(-0.31, -0.14, d) * smooth(0.2, 1, z) * smooth(2.3, 1, ax);
    if (!dress) {
      const ease = smooth(0.05, 0.78, z) * smooth(-0.184, 0.385, d) * smooth(2.25, 1.05, ax);
      const seat = smooth(-0.18, -0.95, z) * smooth(0.55, 1.31, d) * smooth(1.92, 0.6, ax);
      const depth = reduced
        ? 0.445 * (1 + 0.3 * smooth(0.47, 1, d))
        : 0.48 + 0.07 * smooth(0.37, 0.65, d) + 0.16 * smooth(0.65, 1.14, d);
      p[k + 2] += unit * (ease * depth - 0.13 * seat);
    }
  }
  if (dress) {
    const hip = smooth(2.55, 1.18, z) * smooth(0.12, 1, z) * smooth(-0.27, 0.14, d);
    const knee = smooth(0.18, 0.64, d) * smooth(0, 1.5, z) * smooth(3.45, 2.1, z) * smooth(2.5, 1.25, ax);
    const hem = smooth(1.18, 1.78, d) * (smooth(0, 0.48, z) * smooth(2.9, 1.2, z) - 0.36 * smooth(-0.12, -0.85, z));
    p[k + 2] += unit * (0.6 * hip * smooth(2.8, 1.1, ax) + 0.28 * knee + 0.4 * hem);
    p[k + 2] -= unit * 0.13 * smooth(-0.05, -0.88, z) * smooth(0.16, 0.55, d) *
      smooth(1.66, 1.02, d) * smooth(-2.15, -1.4, z);
    p[k] += Math.sign(x) * unit * 0.16 * smooth(0.88, 1.88, ax) * smooth(2.8, 1.98, ax) * smooth(-0.19, 0.14, d);
  }
}

// Measure the room over the knees before adding ease. Use soft bounds so
// changing the hip or leg sliders doesn't move a whole row into the sample
// at once. A short gathered hem ends above the knees.
function kneeRoom(vertices, p, hip, length, unit, pattern) {
  const gathered = pattern === "gathered";
  const long = pattern === "midi" || pattern === "train";
  const sample = gathered ? 0.68 : 0.95;
  let total = 0, depth = 0;
  for (const i of vertices) {
    const k = i * 3, z = p[k + 2] - hip.z;
    if (z <= 0) continue;
    const reach = Math.abs((hip.y - p[k + 1]) / length - sample);
    const weight = smooth(0.18, 0.04, reach) * smooth(1.4, 0.9, Math.abs(p[k]) / unit);
    depth += weight * z / length;
    total += weight;
  }
  const measured = total > 0 ? depth / total : 0.34;
  // Short bells stop above the knee. Use the lower trim to judge the
  // extra swing they need, leaving the hip blend independent of the flare.
  const room = gathered ? 0.34 : measured;
  const width = sat((room - 0.302) / 0.118);
  return {
    long,
    reach: long ? 0 : gathered
      ? mix(0.02, 0.065, smooth(0.455, 0.417, measured))
      : mix(0.04, 0.105, smooth(0.495, 0.46, measured)),
    thigh: mix(0.315, 0.22, width),
    knee: mix(0.42, 0.25, width),
    follow: mix(0.6, 1, smooth(0.435, 0.37, room)),
    narrow: smooth(0.405, 0.315, room),
  };
}

// Keep the close fit of the original waistband by default. With all the
// skin retained, give the upper thigh more room during a stride. The
// racing skirt already has a deep flare. Reduced rigs need a wider blend
// near the waist because a single triangle can span several pleats.
function shortPanel(pattern, slim, ratio, { preserveFullBody, reduced }) {
  const narrow = smooth(0.234, 0.22, ratio);
  const racing = pattern === "racing";
  const full = preserveFullBody && !racing;
  // Waist, centre and hem control the width of the blend between the
  // thighs. Seat and calf control how much the back follows the stride.
  if (slim) {
    if (reduced) return {
      waist: 0.61, centre: 0.31, hem: 0.477, bend: 0.444, clearance: 0.034 + 0.036 * narrow,
      seat: 0.84, lowerSeat: 0.68, rear: 0.06, calf: 0.37,
    };
    if (full) return {
      full, waist: 1.13, centre: 0.225, hem: 0.56, bend: 0.43, clearance: 0.021 + 0.03 * narrow,
      seat: 0.81, lowerSeat: 0.66, rear: 0.085, calf: 0.16,
    };
    return {
      waist: 0.6, centre: 0.35, hem: 0.562, bend: 0.48, clearance: 0.015 + 0.022 * narrow,
      seat: 0.68, lowerSeat: 0.75, rear: 0.06, calf: 0.16,
    };
  }
  const back = { seat: 0.68, lowerSeat: 1, rear: reduced ? 0.065 : 0.024, calf: reduced ? 0.57 : 0.52 };
  if (full) return {
    ...back, full, waist: 1.3, centre: 0.3, hem: 0.54 + 0.127 * smooth(0.25, 0.22, ratio),
    bend: 0.36, clearance: 0.025 * narrow,
  };
  if (reduced && !racing)
    return { ...back, waist: 0.97, centre: 0.31, hem: 0.61, bend: 0.33, clearance: 0.007 * narrow };
  return { ...back, waist: 1.35, centre: 0.33, hem: 0.65, bend: 0.36, clearance: 0.007 * narrow };
}

// Waist-to-hem panels drafted on a continuous ring. The seat and front
// cross the centre at different rates. Let the lower leading edge lift
// with the shin on a step, while the back vent stays near the thigh.
function waistPanel(p, k, d, { hip, length, unit, slim, pattern, room, panelFit, reduced }) {
  // The two sides of the UV seam can land either side of zero by a
  // rounding error. Give both copies the same shin at the centre.
  const x = Math.abs(p[k]) < 1e-7 ? 0 : p[k] / unit, z = (p[k + 2] - hip.z) / unit;
  const front = smooth(-0.63, 0.81, z);
  const hipLine = smooth(-0.07, 0.345, d);
  const low = smooth(-0.065, 0.745, d);
  if (room) {
    const midi = pattern !== "gathered";
    // A low-poly skirt spans more of the back with each triangle. Move
    // the lower edge with the trailing leg so it clears the raised calf.
    const reducedBell = reduced && !midi;
    const reducedSun = reduced && pattern === "sundress";
    // The rear of a long panel has to follow the shin during a run.
    // On a shorter bell the ruffle ends above the knee. Keep the two
    // layers together and avoid twisting a single fold at the centre.
    const ax = Math.abs(x);
    const side = smooth(0.31, 1.69, ax);
    const waist = mix(midi ? 1.13 : 0.88, mix(reducedSun ? 0.22 : 0.28, midi ? 0.43 : 0.377, low), hipLine);
    // Share the front across both thighs. If each half follows one leg
    // too closely the centre pleats fold into each other in crossed idles.
    const share = mix(0.32, room.thigh, smooth(0.25, 0.65, d));
    const thighShare = mix(waist, mix(share, room.knee, smooth(0.68, 0.99, d)), smooth(-0.14, 0.23, d));
    // On hems that finish above the knee, pick up the leading thigh
    // earlier. Otherwise a long step can pass through the lower trim.
    const facing = thighShare + room.reach * smooth(0.38, 0.63, d) * smooth(1.24, 0.9, d);
    const back = midi ? (reducedSun ? 1.22 : 1.52) + 0.81 * smooth(0.9, 1.36, d)
      : mix(mix(1.54, 1.74, hipLine), 1.3, smooth(0.08, 0.75, d));
    const curve = 1 + side * (midi ? 1.45 : 0.02) * (1 - front);
    let left = 0.5 + 0.5 * Math.tanh(x * curve * mix(back, facing, front));
    const seat = smooth(-0.06, midi ? 0.43 : 0.45, d) * mix(reducedSun ? 0.79 : midi ? 0.43 : 0.48, 1, smooth(0.12, 0.84, d));
    // Leave a little weight on the pelvis behind each knee. Otherwise
    // the bent shin pulls the trailing fold through the back of the thigh.
    const hold = 0.095 * smooth(0.38, 0.74, ax) * smooth(0.44, 0.88, d) * smooth(1.61, 1.14, d);
    // Short gathered skirts need to follow the near thigh sooner. This
    // also keeps the front clear when exporting the full body underneath.
    // With fewer rings, delay the bend on long thighs. Keep Chibi's
    // shorter thigh engaged early so the upper row stays flat.
    const bend = reducedBell ? mix(0.295, 0.34, smooth(0.26, 0.32, length)) : 0.295;
    const leg = mix(seat * (1 - hold), smooth(-0.39, midi ? 0.365 : bend, d), front);
    const lift = mix(0.91, 0.96, smooth(0.36, 0.87, d));
    const knee = lift * smooth(0.02, midi ? 0.673 : 0.66, d) * smooth(-0.035, 1.015, z);
    const heel = midi
      ? (reducedSun ? 0.89 : 0.91) * smooth(0.19, 1.49, d)
      : (reducedBell ? 0.36 : 0.26) * smooth(0.41, 0.72, d);
    const shin = knee * (1 - 0.03 * smooth(0.44, 2.18, ax))
      + (1 - front) * heel * (1 - 0.13 * smooth(1.4, 2.91, ax));
    // Ease into the front of the thigh just below the waistband. Wider
    // hips need the extra room off centre when the whole body is retained.
    const width = smooth(0.24, 0.277, unit / length);
    const thigh = 0.08 + smooth(0.5, 1.22, ax) * (0.025 + 0.047 * width);
    const forward = mix(thigh * smooth(-0.29, -0.18, d), midi ? 0.164 : 0.11, low);
    const rear = 0.006 * smooth(-0.2, 0.1, d) * smooth(0.42, 0.2, d)
      + (midi ? 0.13 : 0.041) * low * smooth(-0.168, 0.322, d);
    p[k + 2] += length * (forward * smooth(0.06, 1.1, z) - rear * smooth(-0.08, -0.92, z));
    p[k] += length * (midi ? 0.029 : 0.022) * Math.sign(x) * smooth(-0.138, 0.332, d) * smooth(0.45, 1.72, ax);
    if (room.long) {
      // Shape an inverted pleat between the knees. The folded centre
      // takes up the slack when legs cross. The two ridges have enough
      // reach to clear a leading shin without ballooning the side seams.
      const fold = Math.tanh(ax / 0.39);
      const ridges = mix(0.072, 0.082, room.narrow) * smooth(1.65, 0.7, ax);
      const depth = smooth(0.28, 0.72, d) * mix(0.92, 1.08, smooth(0.78, 1.53, d));
      p[k + 2] += length * (ridges - 0.15 * (1 - fold)) * front * depth;
      const swing = mix(0.313, 0.41, room.narrow) - 0.073 * smooth(0.9, 1.45, d);
      const lead = mix(Math.tanh(x * swing), Math.tanh(x / 0.46), mix(0.125, 0.208, room.narrow));
      left = mix(left, 0.5 + 0.5 * lead, smooth(0.5, 0.84, d) * front * smooth(2.51, 1.37, ax));
    }
    // Keep the step on the near shin even as the thighs share the cloth.
    // Blend across the centre to keep the two copies of the UV seam shut.
    const center = mix(smooth(0, 0.65, ax), 1, smooth(0.285, 0.53, d));
    const pull = shin * mix(1, center, front);
    const step = smooth(0.15, 0.88, d) * front *
      mix(room.follow, 1, smooth(1, 1.35, d)) * smooth(2.78, 1.42, ax);
    const span = room.long ? mix(0.56, 2.17, smooth(0.91, 1.36, d)) : 0.58;
    const nearLeft = smooth(-span, span, x);
    return drapeWeights(leg, left, mix(pull, nearLeft, step), mix(pull, 1 - nearLeft, step));
  }
  const centre = mix(panelFit.centre, panelFit.hem, low);
  const facing = mix(panelFit.waist, centre, hipLine);
  const back = slim ? mix(1.92, 3.25, hipLine) : mix(1.76, 1.94, hipLine);
  const curve = 1 + (slim ? 0.12 : 0.08) * front * Math.min(1, x * x);
  const left = 0.5 + 0.5 * Math.tanh(x * curve * mix(back, facing, front));
  // Keep the fitted back edge closer to the pelvis so the swinging calf
  // doesn't catch it when the knee bends past a right angle.
  const seat = smooth(-0.055, 0.44, d) *
    mix(panelFit.seat, panelFit.lowerSeat, smooth(0.12, 0.84, d));
  // The short racing pleats span a raised thigh before reaching the knee.
  // Spread the bend across the hip and taper the shin pull to zero at
  // centre front so the two sides meet smoothly on a full stride.
  const racing = pattern === "racing";
  let thigh = smooth(-0.32, panelFit.bend, d);
  if (racing) thigh = reduced ? smooth(-0.55, 0.7, d) : smooth(-0.58, 0.57, d);
  let ease = 0;
  if (panelFit.full) {
    // Let the sides follow their own thighs. Keep the centre anchored to
    // the pelvis so that turning both knees inward doesn't pull it inside.
    const side = smooth(slim ? 0.25 : 0.24, 1.26, Math.abs(x));
    const waist = slim
      ? smooth(-0.275, -0.11, d) * smooth(0.41, 0.12, d)
      : smooth(-0.27, -0.09, d) * smooth(0.328, 0.075, d);
    thigh = sat(thigh + waist * (slim ? 0.15 * side : mix(-0.096, 0.14, side)));
    ease = waist * (slim ? 0.045 * side : mix(0.02, 0.042, side));
    if (slim) p[k] += Math.sign(x) * length * 0.03 * waist * smooth(0.55, 1.85, Math.abs(x));
  }
  const leg = mix(seat, thigh, front);
  const lift = slim ? mix(0.84, 0.99, smooth(0.36, 0.87, d)) : mix(0.60, 0.84, smooth(0.36, 0.87, d));
  const pull = racing ? lift * smooth(0, 0.81, Math.abs(x)) : lift;
  const shin = pull * smooth(0.02, slim ? 0.64 : 0.68, d) * smooth(-0.035, 1.015, z) +
    (1 - front) * smooth(0.53, 1.46, d) * panelFit.calf;
  const forward = ease + 0.01 * smooth(-0.238, 0.022, d) * (1 - hipLine)
    + 0.029 * hipLine * (1 - low) + (slim ? 0.051 : 0.033) * low;
  const rear = panelFit.rear * low * smooth(-0.168, 0.322, d);
  p[k + 2] += length * (forward * smooth(0.06, 1.1, z) - rear * smooth(-0.08, -0.92, z));
  p[k] += length * 0.008 * Math.sign(x) * smooth(-0.138, 0.332, d) * smooth(0.45, 1.72, Math.abs(x));
  if (!racing) {
    // On narrow hips the shortest front panels can catch the knee in a
    // sprint. Ease the lower front without pulling the pleat across the leg.
    const clearance = front * smooth(1.9, 0.9, Math.abs(x)) * smooth(0.32, 0.6, d);
    p[k + 2] += length * panelFit.clearance * clearance;
  }
  return drapeWeights(leg, left, shin);
}

function drapeWeights(leg, left, shin, rightShin = shin) {
  // Retain four active joints without dropping the far thigh at the tip.
  const legs = leg >= 0.98 ? 1 : leg;
  const l = legs * left, r = legs - l;
  const sl = legs === 1 || left >= 0.5 ? shin * l : 0;
  const sr = legs === 1 || left < 0.5 ? rightShin * r : 0;
  return [1 - legs, l - sl, r - sr, sl, sr];
}

function panel(kind, vertices, g, hip, length, ids, dress, options, tailored) {
  const { reduced } = options;
  const { POSITION: p, WEIGHTS_0: w, JOINTS_0: j } = g;
  const unit = Math.max(hip.x, length * 0.233);
  const ratio = smooth(0.238, 0.27, unit / length);
  // The mobile and retro exporters collapse rows of vertices. Smaller
  // offsets keep long triangles from forming creases across those rows.
  const fit = { kind, dress, reduced, ratio, unit };
  const longDress = !tailored && dress && [...vertices].some(i => p[3 * i + 1] < hip.y - 1.48 * length);
  const room = ["midi", "train", "sundress", "gathered"].includes(tailored)
    ? kneeRoom(vertices, p, hip, length, unit, tailored) : null;
  const slim = kind === "straight";
  const panelFit = tailored && !room && shortPanel(tailored, slim, hip.x / length, options);
  const panelData = { hip, length, unit, slim, pattern: tailored, room, panelFit, reduced };
  const weights = new Map();
  for (const i of vertices) {
    const k = i * 3, drop = (hip.y - p[k + 1]) / length;
    const fade = smooth(-0.29, -0.14, drop);
    if (!fade) continue;
    const x = p[k] / unit, z = (p[k + 2] - hip.z) / unit;
    addEase(fit, p, k, x, z, drop);
    const target = tailored
      ? waistPanel(p, k, drop, panelData)
      : skirtWeights(kind, dress, x, z, drop, ratio, longDress);
    writeWeights(weights, ids, target, fade, j, w, i * 4);
  }
}

// Run once on fresh, fitted geometry. Use the actual joint slots and
// inverse binds so a different body, rig or slider preset scales the field.
// Only standard glTF vertex attributes change. No pose-time correction.
export function fitSkirts(model, options = {}) {
  const { doc } = model;
  const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const parts = doc.meshes[node.mesh].primitives.filter((q) => {
    const f = doc.materials[q.material].extras?.mazatFabric;
    return f?.skirt || (f?.slot === "Onepiece" && dressPattern.test(f.label) && !model.mounts?.[f.key]?.length);
  });
  if (!parts.length) return;
  const skin = doc.skins[node.skin], bones = doc.extensions.VRMC_vrm.humanoid.humanBones;
  const ids = ["hips", "leftUpperLeg", "rightUpperLeg", "leftLowerLeg", "rightLowerLeg"]
    .map((name) => skin.joints.indexOf(bones[name]?.node));
  if (ids.includes(-1)) return;
  const bind = bindMatrices(model, skin);
  const pivot = (id) => new Vector3().setFromMatrixPosition(new Matrix4().fromArray(bind, 16 * id).invert());
  const hip = pivot(ids[1]), length = hip.y - pivot(ids[3]).y;
  if (!(hip.x > 0 && length > 0)) return;
  for (const q of parts) {
    const a = q.attributes, info = doc.materials[q.material].extras.mazatFabric;
    const p = stream(model, a.POSITION), t = stream(model, q.indices);
    const vertices = new Set(t);
    const kind = cut(info, p, vertices, hip, length);
    if (!kind) continue;
    const before = (kind !== "bell" || !info.skirt) && geometric(p, t);
    panel(kind, vertices, {
      POSITION: p, WEIGHTS_0: stream(model, a.WEIGHTS_0), JOINTS_0: stream(model, a.JOINTS_0),
    }, hip, length, ids, !info.skirt, options, info.waistPanel);
    if (before) {
      const n = stream(model, a.NORMAL);
      liftNormals(n, n, before, geometric(p, t));
      syncBounds(doc.accessors[a.POSITION], p);
    }
  }
}
