import { half, mix, smooth, bell } from "./atelier-tops-pattern.mjs";
import { sleeve, torso } from "./atelier-tops-sew.mjs";

const { abs, sin, cos, PI } = Math;

// The print uses a separate 2048 px plate. Body panels meet across
// side seams, sleeves roll round the arms and the other panels are cut
// from offcuts. The fasteners and piping keep their unprinted finish.
function coordinate(x, y) {
  const pixel = (u, v) => (Math.floor(v) << 11) + Math.floor(u);
  if (y < 502) {
    const front = x < 512;
    const offset = front ? x - 256 : Math.sign(x - 768) * (480 - Math.abs(x - 768));
    return pixel(1014 + 1.32 * offset, 438 + 1.02 * y);
  }
  if (x < 445) return pixel(196 + 1.04 * x, 88 + 1.17 * y);
  if (y < 619) return pixel(760 + x, 850 + 0.54 * y);
  if (Math.abs(x - 551.5) < 52 && Math.abs(y - 851.5) < 67.5) return -1;
  if (x < 826) return pixel(744 + x, 232 + 1.21 * y);
  return -1;
}

export const reconStyle = {
  coordinate,
  swatches: ["#495352", "#737b66", "#bc9b63"],
  tone: [0, 0.94, 1, 0.54],
};

function zipper(loom, d, end) {
  function at(x, t) {
    const sign = x < 0 ? -1 : 1;
    const u = abs(x);
    if (t < 0) return d.stand(u * 2, -t, true, sign);
    const shift = smooth(0, 1, t);
    const start = d.neckUV(u * PI, true);
    const level = mix(start[1], end, t);
    return d.panel(mix(start[0], u, shift), level, true, sign);
  }
  const rows = loom.patch(8, 26, true, (i, j) => {
    const q = i / 4 - 1, t = j < 11 ? j / 11 - 1 : (j - 11) / 15;
    const p = at(0.029 * q, t);
    p.z += 2.39 - 1.19 * abs(q);
    p.y += 0.91 * smooth(-0.76, 0.32, t);
    return [p, 1810 + 116 * q, 1304 + 679 * j / 26];
  });
  loom.rims.push({ rows, flip: true, width: 1.2, dv: 18 });
  const pull = loom.patch(5, 7, true, (i, j) => {
    const q = i / 2.5 - 1, t = j / 7;
    const p = at(0.026 * q, -0.92 + 0.35 * t);
    p.z += 4.52 + 2.61 * t;
    return [p, 1430 + 126 * q, 1336 + 164 * t];
  });
  loom.rims.push({ rows: pull, flip: true, width: 1.94, dv: 15 });
}

function utility(d) {
  function panel(u, t, f, sign) {
    const p = d.panel(u, t, f, sign);
    const a = u * half;
    const cap = smooth(-3.41, -4.94, t);
    const taper = smooth(4.36, 8, t);
    const rise = smooth(5.28, 8, t);
    const ease = 4.17 + 2.73 * bell((t - 4.53) / 1.52) - 11.6 * taper;
    p.x += sign * ease * sin(a);
    p.y += 3.7 * cap + rise * (5.3 + 4.4 * sin(a) ** 2);
    p.z += (f ? 1 : -1) * ease * cos(a) * (1 - cap);
    return p;
  }
  function arm(v, t, f, sign) {
    const h = 5 * (v - 1), a = PI * v;
    const delta = panel(1, h, f, sign).sub(d.panel(1, h, f, sign));
    const p = d.sleeve(v, t, f, sign).addScaledVector(delta, 1 - smooth(0, 0.45, t));
    const peak = (3.18 * bell((t - 0.286) / 0.235) + 1.37 * bell((t - 0.711) / 0.151)) * smooth(0, 0.09, t);
    p.y += peak * cos(a);
    p.z += peak * sin(a) * (f ? 1 : -1);
    return p;
  }
  function stand(q, t, f, sign) {
    const a = q * half;
    const start = panel(...d.neckUV(a, f), f, sign);
    const p = d.stand(a, 1, f, sign);
    const nose = f ? cos(a) ** 2 : 0;
    p.x += sign * 3.48 * sin(a);
    p.y += 4.24 + (d.male ? 17.6 : 11.3) * nose;
    p.z += (f ? 1 : -1) * 5.63 * cos(a);
    return start.lerp(p, t);
  }
  return { ...d, panel, sleeve: arm, stand };
}

// Both shoulder pockets straddle the outer seam. Give the bellows and
// flap their own folded edges and a recessed hook-and-loop patch.
function shoulder(loom, d, sign) {
  const flip = sign < 0;
  function fabric(u, q, height) {
    const v = u * 0.223 + 0.075;
    const t = 0.095 + q * (d.male ? 0.249 : 0.231) + u * 0.026;
    const p = d.sleeve(abs(v), t, v > 0, sign);
    p.y += height * cos(PI * v);
    p.z += height * sin(PI * v);
    return p;
  }
  function wrap(grid, cap) {
    const end = grid[0].map((_, k) => grid.map(row => row[k]));
    const h = cap ? 2.1 : 2.6;
    loom.rims.push({ rows: end, flip: !flip, width: h, du: 14 });
    loom.rims.push({ rows: end.slice().reverse(), flip, width: h, du: -14 });
    loom.rims.push({ rows: grid, flip, width: h, dv: 16 });
  }
  const pocket = loom.patch(14, 14, flip, (i, j) => {
    const u = i / 7 - 1, q = j / 14;
    const rise = smooth(0.61, 1, q) * 0.107 * smooth(0.57, 1, abs(u));
    const h = 2.7 + 1.39 * sin(q * PI);
    return [fabric(u, q - rise, h), 1103 + 149 * u, 1308 + 629 * (q - rise)];
  });
  wrap(pocket, false);
  const flap = loom.patch(14, 6, flip, (i, j) => {
    const u = i / 7 - 1, q = j / 6;
    const edge = 0.4 - 0.094 * abs(u);
    const h = 2.31 + 4.17 * smooth(0, 0.51, q) + 0.73 * sin(PI * q);
    const p = fabric(u * 1.014, mix(-0.104, edge, q), h);
    return [p, 1463 + 149 * u, 1601 + 311 * q];
  });
  wrap(flap, true);
}

function neck(loom, d, sign, f) {
  const flip = f !== (sign > 0);
  const edge = loom.patch(34, 9, flip, (i, j) => {
    const q = i / 34, t = j / 9;
    const x = 1474 + sign * 257 * (f ? q : 2 - q);
    return [d.stand(q, t, f, sign), x, 1040 + 161 * t];
  });
  loom.rims.push({ rows: edge, flip, width: 2.48, dv: 18 });
}

export function sewDuty(loom, block) {
  const d = utility(block);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      const flip = f === (sign > 0);
      torso(loom, d, sign, f, flip);
      sleeve(loom, d, sign, f, flip);
      neck(loom, d, sign, f);
    }
    shoulder(loom, d, sign);
  }
  zipper(loom, d, 1.46);
}
