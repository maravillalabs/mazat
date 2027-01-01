// The tailor's frame is +X to the wearer's left, +Y up and +Z forward.
// Each cut is drawn independently in the bind frame for each rig.
import { V, shift, tau, ellipse, arc, clamp, tilt, samples } from "./atelier-jewel-mesh.mjs";
import { rounded } from "./signature-shapes.mjs";

const { sin, cos, abs, PI, exp } = Math;
const sides = [-1, 1];
const height = (g) => g.male ? 1254 : 1262;
function setting(g, y, d, slope) {
  const p = g.front(0, y, d);
  return tilt((x, h, z) => p.clone().add(V(x, h, z)), -Math.atan(slope));
}

// A continuous neckband sits underneath spread collars and supports the
// knot on open necks. Pull the back up to the base of the nape.
function collar(g, width, color, extra = 0) {
  const h = height(g);
  const w = (g.male ? 48 : 39) + extra;
  g.tape((u, v, d) => {
    const a = tau * (u - 0.5), c = cos(a);
    const y = h + (1290 - h) * (1 - c) / 2 + (v - 0.5) * width + 4 * sin(a) ** 2;
    return V((w + d) * sin(a), y, -24 + (c > 0 ? 59 : 40) * c + d * c);
  }, 56, 3, 1.5, color, 3, 3, true);
}

function centrefold(g, frame, w, h, paint, pinch) {
  // The keeper wraps vertically so the folded ends enter from the sides.
  g.tape((u, v, d) => {
    const a = (v - 0.5) * tau, q = 2 * u - 1;
    const radius = h * (1 - pinch * q * q);
    return frame(q * w + 1.4 * sin(a + 0.5),
      (radius + d) * sin(a) - 1.5 * q,
      (radius * 1.21 + d) * cos(a) + q * 0.9);
  }, 10, 32, 1.4, paint, 3, 3);
}

export function pennant(g) {
  collar(g, 15, 4);
  const h = height(g) - 6;
  for (const sign of sides) {
    // Cut the diagonally notched falls on the bias. Stagger the two at
    // the bottom and lift the corners where the seam turns under.
    g.silk((u,v) => {
      const t = 1 - v, q = u * 2 - 1;
      const angle = 0.82 * t + 0.25;
      const x = sign * (5 + 37 * sin(t * 1.48) + q * (12 + 14 * t));
      const y = h - t * (107 + sign * 5 + q * 8 + (abs(q) - 1) * 18 * t ** 3);
      const fold = 5 * sin(PI * q + angle) + 2 * sin(PI * 1.82 * q - 0.3);
      const z = 12 + 4 * sin(t * PI) + fold * (1 - t * 0.41) + q * q * t * 2;
      return g.front(x, y, z);
    }, 14, 18, 1.55, "fall", sign < 0, 3, 2);

    // Follow the visible face outwards, roll around a hollow selvage
    // and return behind it. The pinched pleats fade into the broad end.
    g.silk((u,v) => {
      const a = u * PI, q = v * 2 - 1, f = sin(a), r = cos(a);
      const x = (9 + 77 * f - q ** 6 * f ** 2 * 7.5 + 3.1 * q * f) * sign;
      const y = 10 * f + sign * f * 1.5 + q * (10 + 24.5 * f ** 0.88) + 1.7 * sin(q * PI);
      const ridge = cos(1.83 * PI * q + 0.28 + 0.33 * f) * (5.8 - 3.7 * f);
      const z = 29 - 8 * f + r * (9.7 + 4.9 * f + ridge * 0.79 + 2 * sin(a * 3)) - 0.6 * q * q;
      return g.front(x, h + y, z);
    }, 28, 18, 1.6, "wing", sign < 0, 3, 2);
  }
  const knot = (x, y, d) => g.front(x, h + y, 29 + d);
  centrefold(g, knot, 17, 16.8, "centre", -0.15);
  // Small enamel tack and a highlight at the crown.
  const pin = setting(g, h, 51, g.male ? 0.58 : 0.84);
  g.mount(pin(0, 0, 0), () => {
    const path = [[0,10],[-8,0],[0,-10],[8,0]];
    g.badge(pin, path, [[-2,1],[1,1,18],[2,0.86,21]], 17, 19);
    g.stone(shift(pin, 0, 0, 2), 5.6, 6.9, 2.1, 12, 4);
  });
}

export function signet(g) {
  collar(g, 18, 4);
  const h = height(g) - 3;
  // A hand-folded, tapered blade. Increase the final row spacing towards
  // its point and set a dimple where the blade leaves the knot.
  const blade = (u, v) => {
    const q = u * 2 - 1, t = 1 - v;
    const x = q * (13.5 + 17.5 * t) + 1.2 * sin(t * 5);
    const y = h - 9 - t * 302 + 24 * abs(q) * t ** 6;
    const crease = exp(-t * 8) * (5.5 * sin(q * 1.8 * PI + 0.18) - 2 * q);
    return g.front(x, y, 9 + 3.8 * (1 - q * q) + crease + 3.5 * t);
  };
  const stripe = (u, v) => ["blade", u, v + 24 / 302 * abs(2 * u - 1) * (1 - v) ** 6];
  g.silk(blade, 12, 46, 2.3, stripe, false, 3, 2);
  const frame = (x, y, d) => g.front(x, h + y, 17 + d);
  const wrap = (u, v, d, s = 1) => {
    const a = tau * (u - 0.5);
    const x = (12.5 + 9 * v - 1.6 * sin(v * PI) + d) * sin(a);
    const y = 35 * (v - 0.5) + 1.75 * sin(a) * s + v * cos(2 * a) * s;
    return frame(x * s, y + 2 * (1 - s * s), (12 + d - v) * cos(a) * s);
  };
  g.tape(wrap, 32, 8, 1.65, "windsor", 3, 3, true);
  g.patch(32, 4, (u, v) => wrap(u, 1, 1.65, 1 - v), 5, true);
  g.patch(32, 2, (u, v) => wrap(u, 0, 1.65, 1 - v), 2, true, false, true);

  // A separate rolled tie bar with a bevel, inset, turned end and rivet.
  const y = 1092;
  const f = shift((x, v, d) => g.front(x, y + v, 16 + d), 1, 0, 0, 0.038);
  g.mount(f(0, 0, 0), () => {
    g.pad(f, -23, 0, -9.4, 3, 6.2, 10, 20, 0.9);
    g.pad(f, -12, 0, -9.4, 22, 6.2, 2, 19, 0.9);
    g.badge(f, rounded(44, 6.5, 1.3),
      [[-0.6,1],[1,1,18],[1.7,0.98,22,0.84]], 19, "slide");
    g.badge(shift(f, -11, 0, 1.7), [[0,5],[-5,0],[0,-5],[5,0]],
      [[-0.5,1],[0.6,1,18],[1,0.84,21]], 19, 4);
    g.stud(f, -11, 0, 2.5, 2, 12);
  });
}

// A turned ferrule holds the two stitched ends. Follow each tail tangent
// to keep the metal seated against the ribbon on different chests.
function aglet(g, path) {
  const p = path.at(-1);
  const up = path.at(-3).clone().sub(p).normalize();
  const right = up.clone().cross(V(0, 0.25, 1)).normalize();
  const out = right.clone().cross(up);
  const f = (x,y,d) => p.clone().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(out, d);
  g.mount(p, () => {
    const rows = [[-18, 0], [-16, 3.2, 21], [-5, 3.8, 20], [-4, 4.5, 21],
      [-2, 4.5, 19], [-1.4, 4, 18], [0, 4, 12], [1, 4.7, 21], [4, 4.8, 20], [5, 4.4, 21]];
    for (let j = 1; j < rows.length; j++)
      g.patch(12, 1, (u, v) => {
        const [y, r] = rows[j + v - 1];
        return f(r * sin(tau * u), y, 0.81 * r * cos(tau * u));
      }, rows[j][2], true);
    g.pad(f, 0, -10.3, 2.6, 1.65, 8, 0.56, 12, 0.6);
  });
}

export function accord(g) {
  const h = height(g) - 3;
  collar(g, 8, 4);
  const knots = [];
  for (const side of sides) {
    const f = (x,y,d) => g.front(side * x, h + y, d);
    const ear = arc([f(2, 2, 26), f(34, 19, 24), f(59, 22, 25), f(71, 8, 18),
      f(66, -10, 12), f(46, -17, 11), f(23, -12, 14), f(0, 0, 16)], 46);
    g.ribbon(ear, 8.7, (u) => side * (0.22 - 1.18 * sin(PI * u) ** 4), "loop");
    const drop = arc([f(1, 1, 14), f(15, -22, 13), f(30, -68, 18),
      f(34, -99, 15), f(29, -118 - side * 7, 13), f(30, -141 - side * 10, 15)], 29);
    g.ribbon(drop, 8, (u) => 0.38 * side * sin(2.2 * PI * u), "string");
    knots.push(drop);
  }
  const cinch = (x, y, d) => g.front(x, h + y, 20 + d);
  centrefold(g, cinch, 11.6, 9, "keeper", -0.12);
  const button = setting(g, h, 34.1, g.male ? 0.46 : 0.57);
  g.mount(button(0, 0, 0), () => {
    g.ring(button, 7.1, 7.1, 1.4, 20, 16);
    g.badge(button, ellipse(6.3, 6.3, 12), [[-2, 1], [0, 1, 18]], 19, 19);
    g.stone(button, 6, 6, 3.6);
  });
  for (const path of knots) aglet(g, path);
}

export function vesper(g) {
  const h = height(g) - 5;
  const span = g.male ? 44 : 36;
  for (const sign of sides) {
    // Drape the folded stock in one sweep. Turn the ends under the
    // spread shirt collar and return around the nape, behind the stone.
    const trace = arc([g.front(-3 * sign, h + 1, 22 + sign * 2.8),
      g.front(18 * sign, h + 7, 8), g.front(30 * sign, h + 14, -8),
      V(sign * span, 1277, -3), V(sign * span, 1284, -27),
      V(sign * 0.67 * span, 1288, -55), V(0, 1288, -64)], 38);
    g.silk((u, v) => {
      const p = trace[Math.round(u * 38)];
      const q = v * 2 - 1, fold = 3.7 * sin(PI * q + u * 1.8) + 2.2 * cos(2 * PI * q);
      const y = q * (15 - 6 * u) - 1.7 * sin(tau * u);
      const turn = 13 * clamp(q) * clamp(8 * u - 0.8);
      const depth = (fold - 0.42 * y - turn) * (1 - clamp(2.5 * u - 0.5));
      return p.clone().add(V(0, y, depth));
    }, 38, 14, 1.75, "pleat", sign < 0);
  }

  // The long inner jabot falls towards the wearer's left. The short layer
  // folds the other way, revealing the scallops of both embroidered hems.
  for (const outer of [false, true]) {
    g.silk((u, v) => {
      const t = 1 - v, q = 2 * u - 1, s = sin(t * PI * 0.72);
      const x = q * (11 + s * (outer ? 44 : 39)) + (outer ? -15 : 16) * t;
      const y = h - t * (outer ? 118 : 170) +
        t ** 4 * (22 * q * q + (outer ? -10 : 13) * q + 3.7 * cos(q * 4 * PI));
      const pinch = 0.52 + 0.57 * s;
      const flutes = pinch * (8.8 * sin(PI * 3.6 * q - 0.22 - t) - 2.8 * cos(PI * 2 * q));
      const d = (outer ? 32.85 : 12.8) + flutes + 3 * s + 2.3 * q * t;
      return g.front(x, y, d);
    }, 32, outer ? 17 : 20, 1.45, outer ? "ruffle" : "train", false, 3, 3);
  }
  const face = setting(g, h - 8, 43, g.male ? 0.65 : 0.9);
  g.mount(face(0, 0, 0), () => {
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      const f = shift(face, 14.5 * cos(a), 19 * sin(a), 0, a);
      g.ring(f, i % 2 ? 5 : 7.4, 3.1, 1.2, 20, 14);
      g.stud(f, i % 2 ? 3.9 : 5.5, 0, -0.6, i % 2 ? 1.89 : 2.53, 4);
    }
    g.badge(face, ellipse(15, 20), [[-8, 0.8], [-1, 1, 18], [2, 0.95, 21]], 18, 18);
    g.ring(shift(face, 0, 0, 2), 13.8, 18, 1.4, 20, 24);
    g.stone(shift(face, 0, 0, 2.3), 12.8, 17, 7.3, 12, 12);
  });
}

export function nocturne(g) {
  const h = 1218;
  const w = g.male ? 54 : 44;
  const f = (x, y, d) => g.front(x, h + y, 10 + d);
  for (const s of sides) {
    // Space the pearls along the suspended arc, with small linking rings
    // between groups. A second, finer trace meets both sides of the bail.
    const line = arc([V(0, 1284, -72), V(s * 0.72 * w, 1283, -59),
      V(s * w, 1278, -24), V(s * w, 1267, 15), f(s * w, 37, -5), f(s * 0.8 * w, 29, -3),
      f(s * 0.45 * w, 10, -1), f(s * 4, 0, 1)], 40);
    g.cord(line, 1.05, 20, 7);
    for (const i of [3, 8, 12, 15, 20, 23, 26, 28, 30, 32, 34, 36]) {
      const p = line[i];
      const map = (x,y,d) => p.clone().add(V(x,y,d));
      const size = i < 25 ? 2.8 : 3.6 + 0.069 * (i - 26);
      g.mount(p, () => g.bead(map, size, i === 20 || i === 30 ? "enamel" : "pearl", 10));
    }
    for (const i of [21, 31, 35, 38]) {
      const p = line[i];
      g.bead((x,y,d) => p.clone().add(V(x,y,d)), 1.95, 20, 8);
    }
    g.cord(arc([line[28], f(35 * s, 8, 0), f(17 * s, -6, 1), f(4 * s, -8, 1)], 18), 0.86, 20, 6);
  }
  const face = setting(g, h, 11, g.male ? 0.8 : 1.2);
  g.mount(face(0, -4, 0), () => {
    g.ring(face, 6.5, 6, 1.37, 20, 16);
    for (let i = 0; i < 5; i++) {
      const a = tau * i / 5 + PI / 2;
      const petal = shift(face, 6 * cos(a), 6 * sin(a), 1.2, a);
      g.badge(petal, ellipse(4.5, 2.8, 8), [[0, 1], [1.4, 1, 20], [2, 0.76, 21]], 18, 4);
    }
    g.stone(shift(face, 0, 0, 3), 4.4, 4.4, 2.4);
    g.ring(shift(face, 0, -10, 0), 2.6, 4.8, 1.07, 20, 12);
    const drop = shift(face, 0, -26, 0);
    const pear = ellipse(8.1, 13.4, 16).map(([x, y]) => [x * (1 - 0.55 * y / 13.4), y]);
    g.badge(drop, pear, [[-3, 0.85], [0, 1, 18], [1, 0.9, 21]], 18, 18);
    g.stone(shift(drop, 0, 0, 1), 7.1, 12.2, 5, 12, 12, 0.54);
    g.stud(drop, -4.2, 0, 4.5, 1.55, 20);
  });
}

// A velvet ribbon, two hanging swags and a separate articulated star.
// Keep the bail and stone on the same mount as the metalwork they pierce.
export function asteria(g) {
  // Flex the jump ring when the wearer tucks their chin. Keep both
  // stones stable, with the lower one following the chest more closely.
  g.turn = (y, z, fixed, curve) => {
    const base = g.male ? 0.75 : 0.78;
    if (!fixed) return base + (0.84 - base) * curve((5 - z) / 39);
    const h = y - (g.male ? 1294 : 1297);
    return 0.14 + 0.14 * curve((h + 45) / 10) + (base - 0.28) * curve((h + 21) / 17);
  };
  const rx = g.male ? 45 : 32, front = g.male ? 40 : 36, back = g.male ? 47 : 42;
  const band = (a, h, d) => {
    const c = cos(a), s = sin(a), taper = Math.max(0, -h) * 0.13;
    return V((rx + d + taper) * s, 1302 + 2.2 * s * s - (g.male && c > 0 ? 8 : 5) * c + h,
      -24 + ((c > 0 ? front : back) + d + taper * 0.5) * c);
  };
  const edge = (u, v, d) => band(tau * (u - 0.5), (v - 0.5) * 17, d);
  g.tape(edge, 64, 4, 1.8, "velour", 3, 3, true);
  for (const v of [0, 1]) g.cord(samples(64, u => edge(u, v, 1.6)), 0.68, 20);

  for (const sign of sides) {
    const a = sign * 1.33;
    const side = (x, y, d) => band(a + x / rx, y, 1.5 + d);
    g.stud(side, 0, 0, 0, 4.2, 19);
    g.stone(shift(side, 0, 0, 3), 2.3, 2.7, 1.4, 12, 4);
    const swag = t => band(sign * (0.09 + 1.24 * t), -2 + 2 * t - 14 * sin(PI * t), 3.1 + 1.9 * sin(PI * t));
    g.cord(samples(24, swag), 0.73, 21);
    for (const t of [0.3, 0.5, 0.7])
      g.bead((x, y, d) => swag(t).add(V(x, y, d)), t === 0.5 ? 1.7 : 1.28, 20, 8);
  }
  const clasp = (x, y, d) => band(PI, 0, 1.3).add(V(-x, y, -d));
  g.pad(clasp, 0, 0, 0, 12, 18, 2.1, 19);
  for (const s of sides) {
    g.pad(clasp, s * 4.6, 0, 2, 1.2, 15, 0.8, 21);
    g.stud(clasp, 0, s * 6, 2, 1.35, 20);
  }
  g.stone(shift(clasp, 0, 0, 2), 2.9, 3.8, 1.8, 12, 4);

  const pin = (x, y, d) => band(0, 0, 1.7).add(V(x, y, d));
  g.mount(pin(0, 0, 2), () => {
    const path = [[15,5],[9,4],[0,8],[-9,4],[-15,5],[-11,0],[-14,-2],[-6,-4],
      [0,-10],[6,-4],[14,-2],[11,0]];
    g.badge(pin, path, [[-1,0.93],[1,1,18],[2,0.83,21]], 17, 19);
    for (const s of sides) g.stud(pin, 8.9 * s, 0.9, 2, 1.35, 20);
    g.stone(shift(pin, 0, 0, 2), 6.5, 4.6, 3.1);
    g.ring(tilt(shift(pin, 0, -10, 2.6), -0.5), 3.15, 4.4, 1.12, 21);

    const drop = tilt(shift(pin, 0, -27, 12.2), -0.58);
    const rays = ellipse(1, 1, 16).map(([x,y], i) => {
      const r = i % 2 ? 6.4 : i % 4 ? 12.1 : 16;
      return [r * x, r * y * (i === 12 ? 1.28 : 1.12)];
    });
    g.badge(drop, rays, [[0,0.94],[1,1,18],[1.6,0.93,22]], 17, null);
    for (let i = 0; i < rays.length; i++) {
      g.patch(1, 1, (u, v) => {
        const [x,y] = rays[(i + u) % rays.length], r = v ? 0.26 : 0.93;
        return drop(x * r, y * r, 1.6 + v * 2.8);
      }, i % 2 ? 19 : 22);
    }
    g.badge(drop, ellipse(6.2, 8, 8), [[2.4,1],[4.7,1,20],[5.2,0.9,22]], 18, 18);
    g.stone(shift(drop, 0, 0, 5.2), 5.2, 6.75, 3.8);
  });
}
