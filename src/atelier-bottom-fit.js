// These boots have a second cuff or a tight upper overlapping the
// shin. Some extend above the measuring range of the ankle fitter. The
// heights below mark the top opaque ring in the neutral leg frame.
const shafts = {
  "Shoes-Cavalier": 0.399,
  "Shoes-Dawn": 0.323,
  "Shoes-110": 0.384,
  "Shoes-121": 0.576,
  "Shoes-122": 0.376,
  "Shoes-136": 0.360,
  "Shoes-138": 0.320,
  "Shoes-Initial_070": 0.440,
  "Shoes-220eff1f6dbf71c2": 0.376,
};

function ramp(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Find the actual shin after the physique sliders and shoe fitting. Cross
// the body triangles just once, at 4 mm intervals. Fold both legs into one
// reference so the inner and outer seams stay paired through a pose.
function sections({ POSITION: p, grid }, top, unit) {
  const rings = Array.from({ length: Math.ceil((top + 0.08) / 0.004) }, () => []);
  const faces = grid.faces;
  for (let i = 0; i < faces.length; i++) {
    const a = 3 * faces[i], b = 3 * faces[i % 3 === 2 ? i - 2 : i + 1];
    const low = p[a + 1] / (0.004 * unit), high = p[b + 1] / (0.004 * unit);
    for (let r = Math.max(36, Math.ceil(low)); r < high && r < rings.length; r++) {
      const t = (r - low) / (high - low);
      rings[r].push(
        Math.abs(p[a] + (p[b] - p[a]) * t) / unit,
        (p[a + 2] + (p[b + 2] - p[a + 2]) * t) / unit,
      );
    }
  }
  return rings.map((points) => {
    if (!points.length) return { x: 0, z: 0, points };
    let left = Infinity, right = -Infinity, front = -Infinity, back = Infinity;
    for (let i = 0; i < points.length; i += 2) {
      left = Math.min(left, points[i]);
      right = Math.max(right, points[i]);
      front = Math.max(front, points[i + 1]);
      back = Math.min(back, points[i + 1]);
    }
    return { x: (left + right) / 2, z: (front + back) / 2, points };
  });
}

// Keep the exposed turnover just outside the fitted leg, then fold only
// the fabric into the boot. No changes to skin, coverage or shoe geometry.
export function tuckTrousers(p, top, unit, skin) {
  const rings = sections(skin, top, unit);
  for (let k = 0; k < p.length; k += 3) {
    const y = p[k + 1] / unit, h = y - top;
    if (h > 0.073) continue;
    const ring = rings[Math.max(36, Math.round(y / 0.004))];
    const { x, z, points } = ring;
    if (!points.length) continue;
    const dx = Math.abs(p[k]) / unit - x, dz = p[k + 2] / unit - z;
    const d = Math.hypot(dx, dz);
    if (d < 0.001) continue;
    let radius = 0;
    for (let j = 0; j < points.length; j += 2)
      radius = Math.max(radius, ((points[j] - x) * dx + (points[j + 1] - z) * dz) / d);
    const cover = radius + 0.0037;
    const inside = ramp((-h - 0.009) / 0.033);
    const ease = ramp((h - 0.011) / 0.062);
    const target = cover + (d - cover) * ease - 0.41 * cover * inside;
    p[k] = Math.sign(p[k]) * unit * (x + dx * target / d);
    p[k + 2] = unit * (z + dz * target / d);
  }
}

// The displacement cage follows the outline of the calf. For woven legs,
// suspend the free cloth from the thigh to the last untucked row. The new
// atlas keeps each lengthwise thread on a single U coordinate. Work in the
// fitted rest pose so the result exports as ordinary skinned vertices.
export function hangTrousers(sex, id, { POSITION: p, TEXCOORD_0: uv }, kit, skin) {
  if (id === "Onepiece-Overalls") id = "Bottoms-Denim";
  if (id === "Onepiece-Relay" || id === "Onepiece-Flier") id = "Bottoms-Flex";
  const wide = id === "Bottoms-Wide";
  const flex = id === "Bottoms-Flex" || (id === "Bottoms-Pedal" && kit?.shoes === "Shoes-121");
  const track = id === "Bottoms-Track";
  const tapered = id === "Bottoms-Breeches" || id === "Bottoms-Field" || id === "Bottoms-Recon";
  const pressed = id === "Bottoms-Tailored" || id === "Bottoms-TailoredCheck" || id === "Bottoms-Patrol";
  if (!wide && !track && !flex && !tapered && !pressed && id !== "Bottoms-Denim") return;
  const scale = sex === "M" ? 1.17 : 1;
  // The high-backed riding boot has a taller cuff on the men's last.
  const top = sex === "M" && kit?.shoes === "Shoes-Initial_070"
    ? 0.456 : shafts[kit?.shoes] || 0;
  if (top && skin) tuckTrousers(p, top, scale, skin);
  if (flex || tapered || !uv) return;
  const upper = scale * (wide ? 0.727 : 0.659);
  // Keep the gathers and ribbing above the jogger cuff free of tension.
  const lower = scale * Math.max(track ? 0.215 : 0.182, top + 0.073);
  const lines = new Map();
  for (let k = 0, i = 0; k < p.length; k += 3, i += 2) {
    const y = p[k + 1];
    if (y > upper || y < lower) continue;
    const line = uv[i] * Math.sign(p[k]);
    if (!lines.has(line)) lines.set(line, []);
    lines.get(line).push(k);
  }
  const outside = (i) => Math.hypot(Math.abs(p[i]) / scale - 0.076, p[i + 2] / scale + 0.033);
  for (const strand of lines.values()) {
    if (strand.length < 3) continue;
    strand.sort((a, b) => p[b + 1] - p[a + 1]);
    // The folded rows of a tucked boot must keep their measured clearance.
    const start = strand[0];
    let last = strand.length - 1;
    while (last > 1 && outside(strand[last]) < (wide ? 0.063 : 0.043)) last--;
    const end = strand[last], span = p[start + 1] - p[end + 1];
    if (span < 0.09 * scale) continue;
    for (let j = 1; j < last; j++) {
      const k = strand[j], t = (p[start + 1] - p[k + 1]) / span;
      const free = Math.min(1, 8 * t, 8 * (1 - t));
      const ease = free * (wide ? 0.94 : 0.71);
      for (const axis of [0, 2]) {
        const a = p[start + axis], b = p[end + axis], value = p[k + axis];
        const delta = a + (b - a) * t - value;
        const radius = axis ? value / scale + 0.033 : Math.abs(value) / scale - 0.076;
        const inward = (axis ? delta : delta * Math.sign(value)) * radius < 0;
        // A side seam has more room to slide fore and aft than the back
        // crease, which lies closer to the calf.
        const slide = axis ? ramp(1 - Math.abs(radius) / 0.05) : 0;
        const margin = scale * ((wide ? 0.019 : track ? 0.004 : 0.002) + 0.024 * slide);
        p[k + axis] += ease * (inward ? Math.max(-margin, Math.min(margin, delta)) : delta);
      }
    }
  }
}
