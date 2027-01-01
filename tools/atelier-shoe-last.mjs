// Shared construction for athletic shoes, leather uppers and boots.
// Each stack is a separate pattern of colour breaks and bevels.
import { V, angle, basis, clamp, ease, rounded, section, sideArt, sides, station, underside } from "./atelier-shoe-mesh.mjs";

const { sin, cos, abs, max, min, PI } = Math;
export const spring = z => 0.002 * max(0, z - 64) ** 2 + 0.007 * max(0, -z - 73) ** 2;

export function outsole(g, plan, bands, options = {}) {
  const { rise = spring, floor = 2.25, edge = 10, tread = true, power = 0.74 } = options;
  const [rear, front, w] = plan;
  const loop = (a, h, r) => {
    const p = section(a, h, rear - r, front + r, w + r, power);
    p.y += rise(p.z, h);
    return p;
  };
  const rim = (a, k) => loop(a, bands[k][0], bands[k][1]);
  for (let i = 1; i < bands.length; i++) {
    const [,,paint] = bands[i];
    g.skin(44, 1, (u,v) => rim(angle(u), i - 1 + v), paint);
  }
  // The outsole has enough longitudinal subdivisions for its tip to
  // turn up from the ground and flex across the toe joint.
  function cap(k, reverse, color) {
    g.skin(44, 5, (u, v) => {
      const p = rim(angle(u), k);
      p.x *= v;
      p.z = (front + rear) / 2 * (1 - v) + p.z * v;
      p.y = bands[k][0] + rise(p.z, bands[k][0]);
      return p;
    }, color, true, reverse);
  }
  cap(0, false, underside);
  cap(bands.length - 1, true, edge);
  if (!tread) return;
  // A row of low, swept rubber chevrons leaves a flex channel down the
  // centre of the sole. Give both the heel and toe a contact patch.
  for (const sign of sides) {
    for (let i = 0; i < 10; i++) {
      const z = -75 + i * 20;
      if (z > front - 15) continue;
      const span = w * (i === 0 || i === 9 ? 0.40 : i < 5 ? 0.57 : 0.70);
      const pad = (x,t,d) => {
        const depth = z + t + x * sign * (i < 4 ? -0.24 : 0.26);
        return V(x + sign * (span / 2 + 3), floor + rise(depth, floor) - d, depth);
      };
      g.badge(pad, rounded(span, 10.5, 2, 1), [[-0.6,1], [floor - 0.6,1,9],
        [floor,0.94,10,0.83]], null, i === 2 || i === 6 ? 20 : 10);
    }
  }
}

// One continuous shell from the feather edge to the topline. The padded
// return is lined, so the wearer can show the ankle without a cut rim.
export function upper(g, rows, options = {}) {
  const { cut = () => 0, rise = spring, paint = sideArt, power = 0.74,
    fade = 2.9, counter = 0, lip = 4, trim = 4, lining = 2, pipe = 5 } = options;
  const top = rows.length - 1;
  const at = (a, k) => {
    const [y,b,f,w] = station(rows, k);
    const p = section(a, y, b, f, w, power);
    if (counter) p.x *= 1 + counter * ease(-20,-57,p.z);
    p.y += rise(p.z, y) * ease(fade, 0, k) + cut(a) * ease(top-2.6,top,k);
    return p;
  };
  const field = (a, k, d = 0) => d ? basis(at, a, k)(0,0,d) : at(a, k);
  g.skin(44, top * 2, (u, v) => at(angle(u), top * v), paint);
  const rim = (a, k) => {
    const [dr,dy] = [[0,-2], [1,0], [0.75,0.55], [-0.4,0.84], [-1,0.42],
      [-1.1,0], [-1.22,-1.45], [-1.27,-4.6]][k];
    return at(a, top).add(V(dr * lip * sin(a), dy * lip, dr * lip * cos(a)));
  };
  for (const [k, c] of [trim, trim, pipe, trim, lining, lining, lining].entries()) {
    g.skin(44, 1, (u, v) => rim(angle(u),k+v), c);
  }
  return { at, field, top };
}

// Flat springy tapes follow the instep. The ties cross above one another
// with a separate lift on the upper crossing, between the paired eyelets.
export function laces(g, last, { start, end, count, width = 0.57, braid = 12, metal = 18 }) {
  const { at, field, top } = last;
  const pos = v => start + (end - start) * v;
  const angleAt = v => width * (1.07 - 0.17 * v);
  const tongue = (u,v,d) => {
    const t = start - 0.50 + v * (top - start + 1.58);
    const q = u * 2 - 1;
    const p = field(q * (width + 0.08), t, 1.25 + d + 0.65 * (1 - q*q));
    p.y -= 5 * q**6 * v**8;
    return p;
  };
  g.tape(tongue, 10, 18, 2.5, "tongue", 2, 3);
  for (const s of sides) {
    g.tape((u,v,d) => {
      const a = s * angleAt(v) + 0.38 * (u - 0.5);
      return field(a, pos(v) + (v - 0.5) * 1.16, 1.5 + d);
    }, 3, 12, 3.1, "eyestay", 2, 3);
    for (let i = 0; i < count; i++) {
      const v = i / (count - 1), t = pos(v);
      const f = basis(at, s * angleAt(v), t);
      g.ring((x, y, d) => f(x, y, 5.6 + d), 4.1, 4.1, 1.15, i === count - 1 ? 20 : metal, 10, 4);
      g.badge(f, rounded(6.4, 6.4, 3.15, 1), [[5.3,1]], null, 1);
    }
  }
  function lace(a, b, left, right, lift) {
    g.tape((u,v,d) => {
      const h = a * (1-u) + b * u, m = sin(PI * u);
      const t = pos(h);
      const theta = (left * (1-u) + right * u) * angleAt(h);
      const frame = basis(at, theta, t);
      return frame(0, (v - 0.5) * 5.4, 4.7 + d + m * lift + 0.48 * sin(PI * v));
    }, 8, 2, 1.65, "braid", braid - 2, braid - 1);
  }
  lace(0,0,-1,1,1.05);
  for (let k = 0; k < count - 1; k++) {
    const a = k / (count - 1), b = (k + 1) / (count - 1);
    lace(a,b,-1,1,2.75);
    lace(b,a,-1,1,5.8);
  }
}
