import { Vector3 } from "three";
import { curve } from "./atelier-tee-pattern.mjs";
import { half, smooth, mix, range, bell } from "./atelier-tops-pattern.mjs";
import { button, sleeve } from "./atelier-tops-sew.mjs";
import { lapel } from "./atelier-tops-coat.mjs";

const { abs, sin, cos, min, PI } = Math;
const W = 22, H = 16, A = W + H;
const times = [
  ...range(H).map(i => 5 * (i / H - 1)),
  ...range(28).slice(1).map(i => 8 * i / 28),
  ...range(21).slice(1).map(i => 8 + 9 * i / 21),
];
const Y = t => 32 + 942 * (t + 5) / 22;

// Joined panels through the waist. At the seat the closing edges separate
// to form a front slit and a short centre-back riding vent.
function trench(d) {
  const { male } = d;
  const neck = (d.collar.width + 15) / d.reach;
  function neckUV(a) {
    return [neck * sin(a), 5 * (0.412 * cos(a) - 1)];
  }
  function panel(u, t, f, sign) {
    const a = half * u;
    const side = sin(a), front = cos(a);
    if (t > 8) {
      const p = panel(u, 8, f, sign);
      const q = (t - 8) / 9;
      const scale = male ? 1 : 1.082;
      const hem = scale * curve(q, [154, 172, 179, 186, 192, 201]);
      const depth = scale * (f ? 133 + 15 * q : 154 + 15 * q);
      const pleat = smooth(0, 1, q) * (3.6 * cos(8 * a) + 1.5 * cos(14 * a));
      p.x = mix(abs(p.x), (hem + pleat) * side, smooth(-0.11, 0.4, q)) * sign;
      p.y = mix(p.y, (male ? 610 : 631) - 5 * side ** 2 - 8 * (f ? 0 : 1) * front, q);
      p.z = mix(p.z, (f ? 1 : -1) * (depth + pleat) * front, smooth(-0.03, 0.38, q));
      return p;
    }
    const p = d.panel(u, t, f, sign);
    const blend = smooth(0.34, 1.31, t) * smooth(7.42, 6.1, t);
    if (blend) {
      const mean = d.panel(u, t - 0.51, f, sign).lerp(d.panel(u, t + 0.51, f, sign), 0.5);
      p.lerp(mean, 0.64 * blend);
    }
    const rise = smooth(-3.4, -4.95, t);
    const skirt = smooth(4.62, 8, t);
    const width = 13.6 - 5.6 * bell((t - 4.84) / 0.98) + (male ? 2.4 : 9.7) * skirt;
    const space = 13.7 - 4 * bell((t - 4.84) / 1.44) + (f ? 6.3 : 24) * skirt;
    p.x += sign * side * width;
    p.y += 7.4 * rise;
    p.z += (f ? 1 : -1) * front * space * (1 - rise);
    return p;
  }
  function arm(v, t, f, sign) {
    const y = 5 * (v - 1);
    const root = panel(1, y, f, sign);
    const delta = root.sub(d.panel(1, y, f, sign));
    const p = d.sleeve(v, t, f, sign).addScaledVector(delta, 1 - smooth(0, 0.43, t));
    const strap = 2.15 * bell((t - 0.806) / 0.044) + 3.35 * smooth(0.813, 0.872, t);
    p.y += strap * cos(PI * v);
    p.z += strap * sin(PI * v) * (f ? 1 : -1);
    return p;
  }
  function face(q, t, sign, f = true) {
    const breakLine = neck * (1 - smooth(-4.95, 2.8, t));
    const vent = (f ? 0.161 : 0.133) * smooth(f ? 8 : 10, 17, t);
    const edge = (f ? breakLine : 0) + vent;
    const p = panel(mix(edge, 1, q), t, f, sign);
    p.y += 9.3 * smooth(0.24, 0, q) * smooth(14.8, 17, t);
    return p;
  }
  function frame(q, t, sign, height = 0, f = true) {
    const point = face(q, t, sign, f);
    const dx = face(q + 0.001, t, sign, f).sub(point).multiplyScalar(sign).normalize();
    const down = face(q, t + 0.001, sign, f).sub(face(q, t - 0.001, sign, f));
    const normal = down.cross(dx).normalize().multiplyScalar(f ? 1 : -1);
    return { point: point.addScaledVector(normal, height), normal, dx };
  }
  return { ...d, neckUV, panel, face, frame, sleeve: arm };
}

function panel(loom, d, f, sign) {
  const flip = f === (sign > 0);
  const x = q => f ? 512 + sign * (34 + 446 * q) : 1536 - sign * 480 * q;
  if (!f) {
    loom.patch(A, W, flip, (i, j) => {
      const [u, t] = d.neckUV(i * half / A);
      const a = mix(u, min(1, i / W), j / W);
      const b = mix(t, 5 * (min(1, (A - i) / H) - 1), j / W);
      return [d.panel(a, b, false, sign), x(a), Y(b)];
    });
  }
  const courses = f ? times : times.slice(H);
  const block = loom.patch(W, courses.length - 1, flip, (i, j) => {
    const q = i / W, t = courses[j];
    return [d.face(q, t, sign, f), x(q), Y(t)];
  });
  const edge = block[0].map((_, k) => block.map(row => row[W - k]));
  const turn = (rows, width) => loom.rims.push({ rows, flip, width, du: (f ? -17 : 17) * sign });
  if (f) turn(edge.map(col => col.slice(0, courses.findIndex(t => t >= 2.8))), 2.7);
  turn(edge.map(col => col.slice(courses.findIndex(t => t > (f ? 8.38 : 10.38)))), 2.45);
  loom.rims.push({ rows: block, flip, width: 2.25, dv: 16 });
  sleeve(loom, d, sign, f, flip);
}

// A knitted undercollar sits inside the lapel stand, leaving a clean
// surface between the notch and the double row of horn buttons.
function inset(loom, d, f, sign) {
  const flip = f === (sign > 0), x = u => 1250 + 445 * sign * u;
  const N = 23, L = 11;
  loom.patch(N + L, 12, flip, (i, j) => {
    const [a, b] = d.neckUV(half * i / (N + L), f);
    const u = mix(a, 0.69 * min(1, i / N), j / 12);
    const t = mix(b, (f ? 5 : 3.24) * min(1, (N + L - i) / L) - 5, j / 12);
    return [d.panel(u, t, f, sign), x(u), 1060 + 51 * (5 + t)];
  });
  if (f) {
    loom.patch(N, 11, flip, (i, j) => {
      const u = 0.69 * i / N, t = 3.3 * j / 11;
      return [d.panel(u, t, f, sign), x(u), 1315 + 51 * t];
    });
  }
  const neck = loom.patch(N + L, 8, !flip, (i, j) => {
    const u = i / (N + L), q = j / 8, a = u * half;
    const p = d.stand(a, q, f, sign);
    const height = q * (f ? 15.7 - 10.3 * sin(a) ** 2 : 5.4);
    const roll = 2.8 * sin(PI * q) + 2.64 * bell((q - 0.92) / 0.11);
    p.x += sign * roll * sin(a);
    p.y += height;
    p.z += (f ? 1 : -1) * roll * cos(a);
    return [p, 956 + 613 * u, 1530 + 114 * q];
  });
  loom.rims.push({ rows: neck, flip: !flip, width: 2.2, dv: 16 });
}

// A narrow storm flap is sewn down along the shoulder above the back
// half-belt. The free edge dips towards the centre-back seam.
function storm(loom, d, sign) {
  const top = loom.patch(20, 11, sign < 0, (i, j) => {
    const u = i / 20, t = j / 11;
    const a = u * half;
    const h = mix(-2.49 - 1.1 * sin(a), 0.97 - 0.49 * u, t);
    const p = d.panel(0.959 * u, h, false, sign);
    const rise = 0.61 + 7.8 * t + 0.7 * sin(PI * t);
    p.x += sign * rise * sin(a);
    p.z -= rise * cos(a);
    return [p, 939 + 619 * u, 1870 + 129 * t];
  });
  loom.rims.push({ rows: top, flip: sign < 0, width: 3.25, dv: 16 });
}

function waist(loom, d, f, sign) {
  const flip = f === (sign > 0);
  const strap = loom.patch(W, 6, flip, (i, j) => {
    const q = i / W, h = j / 6;
    const a = half * q, t = 4.46 + 1.037 * h;
    const p = d.face(q, t, sign, f);
    const ease = 4.36 + 0.83 * sin(h * PI);
    p.x += sign * ease * sin(a);
    p.z += (f ? 1 : -1) * ease * cos(a);
    return [p, 940 + 614 * q, 1698 + 122 * h];
  });
  loom.rims.push({ rows: strap, flip, width: 3.6, dv: 17 });
  loom.rims.push({ rows: strap.slice().reverse(), flip: !flip, width: 3.6, dv: -17 });
}

function buckle(loom, d) {
  const { point, dx, normal } = d.frame(0, 4.97, 1, 5.23);
  const top = normal.clone().cross(dx).normalize();
  const arc = range(32).map(i => {
    const a = 2 * PI * i / 32;
    const scale = 1 / (cos(a) ** 8 + sin(a) ** 8) ** (1 / 8);
    return [cos(a) * scale, sin(a) * scale];
  });
  const section = [[0, 0], [0, 4.6], [1.05, 6.23], [4.7, 6.23], [6.01, 4.5], [6.01, 0]];
  loom.patch(32, section.length - 1, false, (i, j) => {
    const [x, y] = arc[i], [t, z] = section[j];
    const p = point.clone().addScaledVector(dx, x * (31 - t))
      .addScaledVector(top, y * (23 - t)).addScaledVector(normal, z);
    return [p, 1758 + (77 - 2.44 * t) * x, 1125 + (64 - 2.62 * t) * y];
  });
}

function tab(loom, d) {
  const { point, dx, normal } = d.frame(0, 4.97, 1, 10.29);
  const top = normal.clone().cross(dx).normalize();
  const rows = loom.patch(7, 4, false, (i, j) => {
    const q = i / 7, u = j / 2 - 1;
    const p = point.clone().addScaledVector(dx, 29.2 - 33.9 * q).addScaledVector(top, -2.3 * u)
      .addScaledVector(normal, 2.54 - 4.7 * q ** 2);
    return [p, 1758 + 56 * q, 1125 + 11 * u];
  });
  loom.rims.push({ rows, flip: false, width: 1.4, dv: 12 });
  loom.rims.push({ rows: rows.slice().reverse(), flip: true, width: 1.4, dv: -12 });
}

function welt(loom, d, sign) {
  const flip = sign > 0;
  const rows = loom.patch(5, 15, flip, (i, j) => {
    const u = i / 5, q = j / 15;
    const edge = 0.56 - q * 0.232;
    const t = 6.28 + 2.87 * q + 0.263 * u;
    const ease = 2.13 + 1.64 * sin(PI * u);
    const p = d.frame(edge + 0.057 * u, t, sign, ease).point;
    return [p, 1913 + 87 * u, 1040 + 326 * q];
  });
  const side = rows[0].map((_, k) => rows.map(row => row[k]));
  loom.rims.push({ rows: side, flip: !flip, width: 2.2, du: 15 });
  loom.rims.push({ rows: side.slice().reverse(), flip, width: 2.2, du: -15 });
}

function cuff(loom, d, sign) {
  const v = 0.506, q = 0.809;
  const point = d.sleeve(v, q, true, sign);
  const normal = new Vector3(0, cos(v * PI), sin(v * PI));
  button(loom, { point, dx: new Vector3(1, 0, 0), normal }, 6.34, 3.8);
}

export function sewTrench(loom, block) {
  const d = trench(block);
  for (const sign of [-1, 1]) {
    for (const f of [true, false]) {
      panel(loom, d, f, sign);
      inset(loom, block, f, sign);
      waist(loom, d, f, sign);
    }
    lapel(loom, d, sign);
    storm(loom, d, sign);
    cuff(loom, d, sign);
    welt(loom, d, sign);
    for (const t of [1.51, 3.38, 6.53, 8.42]) {
      const q = (t < 2 ? 0.204 : t < 5 ? 0.232 : t < 8 ? 0.203 : 0.171);
      button(loom, d.frame(q, t, sign, 0.64), 8.8, 4.26);
    }
  }
  buckle(loom, d);
  tab(loom, d);
}
