import { half, range, smooth, bell, mix } from "./atelier-tops-pattern.mjs";

const { abs, sin, cos, PI, max } = Math;
const H = 3, W = 23, L = 26, S = 17;
const depth = 2.5;
const band = 171 / 104, join = band - depth, side = 1 + join / 5;

// Ease the fold over the shoulder, so the upper arm can rotate under it.
export function drape(x, y, z, male) {
  const width = male ? 211 : 184;
  const side = smooth(10, 44, abs(z + 18));
  const roll = bell((x - width) / 38) * bell((y - 1231) / 38);
  const lower = bell((x - width + 11) / 30) * bell((y - 1188) / 43);
  return 1 - ((male ? 0.23 : 0.245) * roll + (male ? 0.17 : 0.391) * lower) * side;
}

// The opening continues across the sleeve. Each ribbed course meets
// at the side seam and the lower edge rolls over the cable knit.
function shoulder(d) {
  const fold = v => 4.6 * (1 - smooth(0.91, 1.05, v)) +
    2.66 * bell((v - 0.92) / 0.075) + 2.35 * bell((v - 0.09) / 0.08);
  function body(u, t, front, sign) {
    const v = (t + depth) / 1.64;
    const a = u * half, side = sin(a);
    const cap = 1 - smooth(-1.95, 0, t);
    const dip = ((front ? 0.697 : 0.29) * cos(a) ** 2 + 0.299 * side ** 4) * cap;
    const p = d.panel(u, t + dip, front, sign);
    const rib = smooth(6.47, 6.92, t);
    const blouson = 5.7 * bell((t - 6.31) / 0.31) + 2.14 * cos(11 * a) * bell((t - 6.08) / 0.57);
    const ease = 3.92 + blouson + fold(v) - 5.33 * rib - 10.4 * smooth(6.91, 8, t);
    p.y += 14.7 * smooth(4.66, 8, t);
    p.x += sign * (ease * side - 2.3 * cap * side ** 3);
    p.z += (front ? 1 : -1) * (ease * cos(a) + (front ? 12.9 : 4.3) * side ** 5 * cap);
    return p;
  }
  function arm(v, t, front, sign) {
    const angle = PI * v, cy = cos(angle), cz = sin(angle) * (front ? 1 : -1);
    const y = 5 * (v - 1);
    const join = max(0.5, v);
    const s = 5 * (join - 1);
    const start = d.sleeve(v, 0, front, sign);
    const width = d.end - abs(start.x);
    const radius = max(0, 1 - 4 * v * v);
    const opening = (d.male ? 57 : 63) * radius - 4.81 * bell((v - 0.385) / 0.116) * smooth(0.5, 0.415, v);
    const offset = opening / width;
    const band = d.cut.wrist / width;
    const u = t < 0.84 ? mix(offset, 1 - band, t / 0.84) : 1 - (1 - t) * band / 0.16;
    const raw = d.sleeve(v, u, front, sign);
    const delta = body(1, s, front, sign).sub(d.sleeve(join, 0, front, sign));
    const turn = smooth(0.16, 0.5, v) * (1 - smooth(0, 0.33, t));
    raw.addScaledVector(delta, turn);
    const distance = max(0, y + depth) * 34 + t * 308;
    const fullness = (fold(distance / 56) + 1.38 - 4.77 * bell(t / 0.168)) * (1 - turn);
    const fall = 2.8 * bell((t - 0.72) / 0.092);
    raw.y += (fullness + fall) * cy + 2.72 * bell((v - 0.436) / 0.147) * bell((t - 0.09) / 0.117) * smooth(0, 0.045, t);
    raw.z += (fullness + fall) * cz;
    return raw;
  }
  return { body, arm };
}

// Trace the fold from centre front or centre back to the crown of the
// sleeve. The stripes follow actual courses all the way around the bend.
const border = u => 0.17955 * (1 - max(0, 1 - u / 0.48) ** 1.45);
// In the bind pose the stripe climbs the arm. Feed extra length around
// that corner so lowering the arm does not pinch the two lines together.
const bend = (u, male) => (male ? 0.49 : 0.68) * u *
  bell((u - 0.083) / 0.28) * smooth(0.87, 0.56, u);
const levels = [0, 0.072, 0.16, 39 / 171, 0.29, 61 / 171, 0.44, 0.56, 0.68, 0.8, 0.89, 0.95, 1];
function collar(d, front, sign, male) {
  const edge = [];
  const fold = levels.map(level => {
    const panel = range(W).map(i => d.body(i / W, band * level - depth, front, sign));
    const shoulder = range(S).slice(1).map(i => {
      const u = i / S;
      const turn = 1 - u + bend(u, male) * smooth(0, 0.36, level) * (1 - 0.8 * smooth(0.43, 1, level));
      return d.arm(mix(0.5, side, level) * turn, border(u) * level, front, sign);
    });
    // Round out the change in direction where the knit turns onto the arm.
    let row = [...panel, ...shoulder];
    if (level === 1) edge.push(...row.map(p => p.clone()));
    for (let pass = 0; pass < 13; pass++) {
      row = row.map((p, i) => {
        const weight = 0.5 * smooth(12, 4, abs(i - W));
        if (!weight) return p;
        const average = row[i - 1].clone().lerp(row[i + 1], 0.5);
        return p.clone().lerp(average, weight);
      });
    }
    for (const [i, p] of row.entries()) {
      const u = (i - W) / S;
      const ease = bell((u - 0.241) / 0.237) * sin(PI * level) *
        smooth(0.87, 0.6, u) * smooth(0.94, 0.5, level);
      const cuff = (male ? 3.8 : 9.1) * bell((u - 0.421) / 0.211) *
        smooth(0.168, 0.46, level) * smooth(0.91, 0.64, u);
      p.y -= (male ? 7.8 : 10.3) * ease + 0.4 * cuff;
      p.x += sign * (4.2 * ease + 0.91 * cuff);
      p.z += (front ? 1.85 : -1.31) * ease;
    }
    return row;
  });
  // Ease the adjoining fabric by the same amount at the join.
  const shift = fold.at(-1).map((point, i) => point.clone().sub(edge[i]));
  return { fold, shift };
}

export function sewLilac(loom, block) {
  const d = shoulder(block);
  const courses = [
    ...range(H).map(i => join * (1 - i / H)),
    ...range(L).slice(1).map(i => 8 * i / L),
  ];
  const arm = [
    0, 0.014, 0.031,
    ...range(23).slice(1).map(k => mix(0.031, 0.822, k / 23)),
    0.831, 0.84, 0.857, 0.896, 0.957, 0.985, 1,
  ];
  for (const sign of [-1, 1]) {
    for (const front of [true, false]) {
      const flip = front === (sign > 0);
      const across = u => (front ? 512 : 1536) + 480 * (front ? sign : -sign) * u;
      const down = v => 446 + (front ? -414 : 414) * v;
      const { fold, shift } = collar(d, front, sign, block.male);
      const bib = loom.patch(W, levels.length - 1, flip, (i, j) =>
        [fold[j][i], across(i / W), 42 + 171 * levels[j]]);
      const turn = loom.patch(S, levels.length - 1, flip, (i, j) =>
        [fold[j][i + W], down(255 / 414 * (1 - i / S)), 1040 + 171 * levels[j]]);
      const panel = loom.patch(W, H + L, flip, (i, j) => {
        const t = courses[j], u = i / W;
        const point = d.body(u, t, front, sign).addScaledVector(shift[i], smooth(0, join, t));
        return [point, across(u), 302 + t * (t < 0 ? 104 : 84)];
      });
      const sleeve = loom.patch(H + S, arm.length - 1, flip, (i, j) => {
        const u = max(0, (i - H) / S), t = arm[j];
        const turn = 1 - u + 0.2 * bend(u, block.male) * smooth(0.52, 0, t);
        const v = i < H ? mix(1, side, i / H) : side * turn;
        const along = t < 0.84 ? mix(border(u), 0.84, t / 0.84) : t;
        const start = 1211 + 520 * max(0, v - side);
        const y = t < 0.84 ? mix(start, 1840, t / 0.84) : mix(1840, 1990, (t - 0.84) / 0.16);
        const ease = i < H ? smooth(0, join, 5 * (v - 1)) : 1;
        const point = d.arm(v, along, front, sign)
          .addScaledVector(shift[W + max(0, i - H)], ease * smooth(0.12, 0, t));
        return [point, down(v), y];
      });
      for (const top of [bib, turn])
        loom.rims.push({ rows: top.slice(0, 2).reverse(), flip: !flip, width: 3.6, dv: -19 });
      loom.rims.push({ rows: panel, flip, width: 2.9, dv: 16 });
      loom.rims.push({ rows: sleeve, flip, width: 2.9, dv: 15 });
    }
  }
}
