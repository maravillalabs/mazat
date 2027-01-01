import { curve } from "./atelier-tee-pattern.mjs";
import { half, bell, mix, smooth } from "./atelier-tops-pattern.mjs";
import { torso } from "./atelier-tops-sew.mjs";

const { sin, cos, PI, abs } = Math;
const A = 34, H = 16;

function blouse(d, puff) {
  const width = ((d.male ? 68 : 59) + (puff ? 14 : 0)) / d.reach;
  const depth = puff ? 0.675 : 0.55;
  const back = puff ? 0.44 : 0.36;
  function neckUV(a, front) {
    return [width * sin(a), 5 * ((front ? depth : back) * cos(a) - 1)];
  }
  // Follow the ribs into the natural waist, then open just enough
  // for the waistband. Keep the front and back darts independent.
  const sideFit = d.male
    ? [0, 3.9, 6.1, 7.4, 8.2, 10.8, 15.7, 20.4, 23.9]
    : [0, 5.4, 8.6, 8.3, 10.2, 16.1, 21.5, 25.5, 27.4];
  const frontFit = d.male
    ? [0, 1.4, 2.5, 3.93, 6.1, 8.2, 13.2, 19.5, 22.8]
    : [0, 0.8, 6.8, 8.1, 9.8, 11.4, 16.5, 21.9, 24.8];
  const backFit = [0, 0.39, 1.05, 2.61, 5.33, 11.8, 17.7, 21.4, 23.6];
  function panel(u, t, f, sign) {
    const p = d.panel(u, t, f, sign);
    const a = half * u;
    const tuck = smooth(2.2, 8, t);
    const side = sin(a) ** 2;
    const peak = f ? 18 * (1 - smooth(0, 0.37, u)) : 0;
    const rib = curve(t / 8, sideFit);
    const dart = curve(t / 8, f ? frontFit : backFit);
    const press = (puff ? 1.29 : 0.55) * bell((t - 6.79) / 0.23);
    p.x -= sign * (rib + press) * sin(a);
    p.y += tuck * (puff ? 34 - peak : 39 - 4 * side);
    p.z -= (f ? 1 : -1) * (dart + press) * cos(a);
    return p;
  }
  return { ...d, neckUV, width, depth, back, panel };
}

function sleeve(loom, d, f, sign, puff) {
  const flip = f === (sign > 0);
  const steps = puff ? 20 : 14;
  const rows = loom.patch(H, steps, flip, (i, j) => {
    const v = 1 - i / H, u = j / steps, a = PI * v;
    const end = (d.male ? 280 : 252) + 5.5 * cos(a);
    const x = abs(d.sleeve(v, 0, f, sign).x);
    const t = u * (end - x) / (d.end - x);
    const p = d.sleeve(v, t, f, sign);
    if (puff) {
      // Short gathered sleeve. Break the radial gathers at a fitted cuff,
      // then release them into a small petal-shaped flounce.
      const phase = 8 * a + (f ? 1 : -1) * sin(a) * (0.57 + u * 0.45);
      const flute = cos(phase) - 0.38 * cos(2 * phase);
      const cap = bell((u - 0.335) / 0.52) * smooth(0.768, 0.47, u);
      const volume = 65.5 + 2.5 * flute + 1.7 * cos(a) + 9.5 * smooth(0.69, 1, v);
      const band = (d.male ? 46 : 41) + bell((u - 0.8) / 0.06);
      const frill = smooth(0.89, 1, u) * (7.7 + 3.1 * flute);
      const radius = mix(band + frill, volume, cap);
      const pitch = d.male ? 1215 : 1223;
      const roll = 1 - (1 - smooth(0, 0.39, u)) ** 3;
      p.y = mix(p.y, pitch + (radius - 4 * sin(a)) * cos(a), roll);
      p.z = mix(p.z, -19 + radius * sin(a) * (f ? 1 : -1), roll);
      const move = (35 - 2.35 * flute) * smooth(0, 1, u);
      p.x -= sign * move;
    } else {
      const lip = 2.4 * bell((u - 0.78) / 0.036) + 2.2 * bell((u - 0.97) / 0.052);
      p.y += lip * cos(a);
      p.z += lip * (f ? 1 : -1) * sin(a);
    }
    return [p, 446 + (f ? -414 : 414) * v, 1040 + 950 * u];
  });
  loom.rims.push({ rows, flip, width: puff ? 1.55 : 2.2, dv: 15 });
}

function flounce(loom, d, f, sign) {
  const flip = f !== (sign > 0);
  const rows = loom.patch(A, 7, flip, (i, j) => {
    const u = i / A, t = j / 7, a = half * u;
    const scallop = (1 - cos(16 * PI * u)) * 0.5;
    const cut = 14.5 + 4.2 * scallop;
    const x = (d.width - t * cut / d.reach) * sin(a);
    const v = (f ? d.depth : d.back) - t * cut * (f ? 0.0055 : 0.0048);
    const p = d.panel(x, 5 * (v * cos(a) - 1), f, sign);
    const ridge = 2.2 * sin(PI * t) + 1.35 * scallop * smooth(0, 0.43, t);
    p.y += ridge * (0.5 + 0.5 * sin(a));
    p.z += ridge * (f ? 1 : -1) * cos(a);
    return [p, 942 + 702 * u, 1040 + 223 * t];
  });
  loom.rims.push({ rows, flip, width: 1.7, dv: 21 });
}

// One folded band runs up each front, crosses the shoulder and opens into
// a square naval collar. The two outer corners are turned with the cloth.
function sailor(loom, d, f, sign) {
  const flip = f === (sign > 0);
  const rows = loom.patch(A, 12, flip, (i, j) => {
    const q = i / A, a = half * q, v = j / 12;
    const [x, t] = d.neckUV(a, f);
    const corner = smooth(19 / A, 1, q);
    const edge = f ? 0.93 * q : q < 19 / A ? 0.68 * q * A / 19 : 0.68 + 0.25 * corner;
    const end = f ? mix(-0.08, -5, q ** 1.27) : mix(1.17, -5, corner);
    const a0 = x - 0.028 * sin(a);
    const t0 = t - 0.12 * cos(a);
    const u = mix(a0, edge, v), s = mix(t0, end, v);
    const p = d.panel(u, s, f, sign);
    const lift = 5 + 2.9 * sin(PI * v);
    p.x += sign * sin(half * u) * lift;
    p.y += (0.43 + 0.57 * sin(a)) * lift;
    p.z += (f ? 1 : -1) * cos(a) * lift;
    if (!f) p.z -= 10 * smooth(0.36, 0.68, q) * smooth(1, 0.83, q) * smooth(0.17, 0.78, v);
    return f ? [p, 942 + 702 * q, 1040 + 223 * v] : [p, 942 + 705 * u, 1390 + 550 * (s + 5) / 6.17];
  });
  loom.rims.push({ rows, flip, width: 2.25, dv: 15 });
  loom.rims.push({ rows: rows.slice(0, 2).reverse(), flip: !flip, width: 2.1, dv: -13 });
}

function scarf(loom, d) {
  const body = loom.patch(10, 27, true, (i, j) => {
    const u = i / 5 - 1, v = j / 27;
    const a = abs(u);
    const w = 10.2 + 11.8 * smooth(0.05, 0.77, v);
    const x = w * u + 4.2 * sin(PI * v) * v;
    const t = mix(-0.42, 3.21, v) + 0.6 * smooth(0.77, 1, v) * (1 - a);
    const h = 12.4 + 4.6 * v - 7.45 * smooth(0.38, 0.93, v) + 3.1 * (1 - a * a) + 0.7 * cos(2 * PI * u) * (1 - v);
    const p = d.front(x, t, h).point;
    const fall = smooth(0.36, 0.95, v);
    p.y -= 12.7 * fall;
    p.z += (d.male ? 1.5 : 4.8) * fall;
    return [p, 1854 + 114 * u, 1370 + 600 * v];
  });
  const edge = body[0].map((_, i) => body.map(row => row[i]));
  loom.rims.push({ rows: edge, flip: false, width: 1.9, du: 17 });
  loom.rims.push({ rows: edge.slice().reverse(), flip: true, width: 1.9, du: -17 });
  loom.rims.push({ rows: body, flip: true, width: 1.9, dv: 14 });
  // A short loop of cloth cinches the tail against the folded collar.
  loom.patch(18, 6, true, (i, j) => {
    const a = PI * (2 * i / 18 - 1), v = j / 6;
    const x = (20.5 - 4.7 * v) * sin(a);
    const h = 16 + (9.2 - 1.6 * v) * cos(a) + 1.75 * sin(PI * v);
    const p = d.front(x, -0.77 + 0.76 * v, h).point;
    return [p, 1710 + 256 * i / 18, 1040 + 211 * v];
  });
}

export function sewBlouse(loom, draft) {
  const puff = draft.key === "Rose";
  const d = blouse(draft, puff);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      torso(loom, d, sign, f, f === (sign > 0));
      sleeve(loom, d, f, sign, puff);
      if (puff) flounce(loom, d, f, sign);
      else sailor(loom, d, f, sign);
    }
  }
  if (!puff) scarf(loom, d);
}
