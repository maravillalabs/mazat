// Wrist patterns use forearm sections. A ring sits farther down the
// hand and has its own axis and joint in each exported rig.
import { V, shift, tau, samples, ellipse, arc, tilt } from "./atelier-jewel-mesh.mjs";
import { rounded } from "./signature-shapes.mjs";

const { sin, cos, PI, abs } = Math;

// A tangent plane at the clasp. +Y follows the arm, +X travels round
// the hand towards the thumb and the relief faces away from the skin.
function plate(p, a) {
  return (x,y,d) => p.clone().add(V(y, d * cos(a) - x * sin(a), x * cos(a) + d * sin(a)));
}
const angle = (u) => tau * (u - 0.5);

export function marquise(g) {
  // Raised shoulders split into two wires at the stone. The main shank
  // has a narrow, engraved central band and rolled inner edges.
  const hoop = (u,v,d) => {
    const a = angle(u);
    const lift = (0.5 + 0.5 * cos(a)) ** 6;
    const width = 3.8 + 1.9 * lift;
    return g.finger(width * (v - 0.5), a, d + 0.28 + 0.55 * lift);
  };
  g.tape(hoop, 42, 3, 1.12, "shank", 3, 3, true);
  for (const side of [-1,1]) {
    g.cord(samples(30, (u) => {
      const a = angle(u);
      const lift = (0.5 + 0.5 * cos(a)) ** 8;
      return g.finger(side * (1.8 + 2.2 * lift), a, 1 + 0.55 * lift);
    }), 0.48, 20, 5);
  }
  const seat = plate(g.finger(0,0,1.1), 0);
  g.mount(seat(0,0,0), () => {
    const stone = shift(seat, 0, 0, 0, -0.21);
    const cut = [[3.5,0],[2.65,3.25],[0,6.82],[-2.65,3.25],[-3.5,0],
      [-2.65,-3.25],[0,-6.82],[2.65,-3.25]];
    g.badge(stone, cut, [[-0.62,0.83],[1.05,1,18],[1.42,0.9,21]], 3, 19);
    g.stone(shift(stone,0,0,1.43), 2.86, 5.97, 2.32, 12, 8);
    for (const sign of [-1,1]) {
      g.stud(stone, 0, sign * 6.04, 1.22, 0.79, 20, 8);
      const claw = shift(seat, 4.28 * sign, 0, -0.42);
      g.stud(claw, 0, 0, -0.6, 1.57, 4);
      g.stud(claw, 0, 0, 0.46, 1.08, 12, 8);
    }
  });
}

export function corolla(g) {
  const hoop = (a) => g.wrist(462 + 2 * sin(a), a, 5.6);
  const line = arc(samples(30, (t) => hoop(tau * t)), 32);
  g.cord(line, 0.92, 20, 6);
  for (let i = 0; i < 32; i++) {
    const p = line[i], bead = plate(p, tau * i / 32);
    const r = i % 2 ? 1.28 : i % 8 === 4 ? 3.86 : 4.17;
    if (!i) continue;
    g.mount(p, () => g.bead(bead, r, i % 2 ? 20 : i % 8 === 4 ? "enamel" : "pearl", i % 2 ? 6 : 10));
  }

  // The secondary trace follows the pearls into a common five-petal clasp.
  // Leave a fine wire through the links as the cuff expands over a sleeve.
  const trace = arc(samples(34, (t) => {
    const a = t * tau;
    return g.wrist(448.5 + 10 * cos(a) ** 5 + 2 * sin(a), a, 4.4);
  }), 40);
  g.cord(trace, 0.71, 19, 5);
  for (let i = 1; i < 20; i++) {
    const p = trace[2*i];
    const x = trace[2*i+1].clone().sub(trace[2*i-1]).normalize();
    const d = x.clone().cross(V(1,0,0)).normalize();
    const y = d.clone().cross(x);
    const map = (u,v,w) => p.clone().addScaledVector(x, u).addScaledVector(y, v).addScaledVector(d, w);
    const ring = tilt(map, i % 2 ? -0.67 : 0.51);
    g.ring(ring, 4.52, 2.28, 0.87, 20, 10, 5);
  }
  const f = plate(g.wrist(461, 0, 5), 0);
  g.mount(f(0,0,0), () => {
    g.badge(f, ellipse(7.3, 7.3, 14), [[-2,0.77],[0,1,18],[1,0.96,21]], 19, 18);
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5 + PI / 2;
      const petal = shift(f, 5.4 * cos(a), 5.4 * sin(a), 0.4, a);
      g.badge(petal, ellipse(4.3, 2.77, 10), [[0,1],[1.45,1,19],[2,0.86,21]], 19, 4);
      g.stud(petal, 1, 0, 2, 1, 20, 8);
    }
    g.stone(shift(f,0,0,1.68), 4.25, 4.25, 2.74, 12, 10);
  });
}

export function rivet(g) {
  // A broad asymmetric piece of hide with the overlap on the inside
  // of the wrist. Both outer edges are rolled round the lining.
  const panel = (u,v,d) => {
    const a = angle(u);
    const x = 461 + 3.5 * sin(a) + (v - 0.5) * (52 + 7 * cos(a));
    return g.wrist(x, a, d + 2.25 + 0.46 * sin(v * 5 * PI));
  };
  g.tape(panel, 48, 12, 3.3, "cuff", 2, 3, true);
  const strap = (u,v,d) => {
    const a = angle(u);
    return g.wrist(461 + 3.5 * sin(a) + 17 * (v - 0.5), a, d + 5.67);
  };
  g.tape(strap, 50, 4, 2.2, "strap", 2, 3, true);
  for (const side of [0, 1]) g.cord(samples(48, (u) => panel(u, side, 2.62)), 0.91, 5, 6);
  const at = (a, y, d) => plate(g.wrist(461 + 3.5 * sin(a) + y, a, d), a);
  for (const a of [-2.33, -1.62, -0.91, 0.91, 1.62, 2.33, PI]) {
    const f = at(a, 0, 7.2);
    g.mount(f(0,0,0), () => {
      g.badge(f, ellipse(4.3,4.3,8), [[-1,1],[1.25,1,2],[1.64,0.86,4]], 2, 3);
      g.badge(f, ellipse(3.35,3.35,8), [[1.5,1],[2.25,1,18],[3.87,0.63,20]], null, 21);
    });
  }
  // Bevelled closure with an enamel mark and recessed fasteners.
  const f = at(0, 0, 10.1);
  g.mount(f(0,0,0), () => {
    g.badge(f, rounded(32, 13, 2.6), [[-6.3,1],[0,1,18],[1.2,0.94,21,0.86]], 18, "tab");
    for (const x of [-11.25, 11.25]) {
      g.stud(f, x, 0, 1.1, 2.24, 20, 8);
      g.pad(shift(f, x, 0, 2.8, -0.53), 0, 0, 0, 2.7, 0.53, 0.24, 17, 0.16);
    }
  });
  for (const a of [-0.63,0.63]) {
    const keeper = at(a, 0, 9.27);
    g.mount(keeper(0,0,0), () => {
      g.pad(keeper, 0, 0, -3.86, 5.7, 26.2, 5.46, 3, 1.2);
      g.pad(keeper, 0, 0, 1.5, 2.5, 20, 0.71, 12, 0.64);
      for (const s of [-1,1]) g.stud(keeper, 0, 10 * s, 1.51, 1.57, 20, 8);
    });
  }
}

export function taffeta(g) {
  // Gather the two scalloped frills into a snug band. The embroidered dots
  // and gold-thread motifs follow the standing folds, including the hem.
  const belt = (u, v, d) => g.wrist(467 + (v - 0.5) * 24, angle(u), d + 2.9);
  g.tape(belt, 44, 3, 2.63, "taffeta", 10, 3, true);
  for (const sign of [-1,1]) {
    g.tape((u, v, d) => {
      const t = sign === 1 ? v : 1 - v;
      const a = angle(u);
      const pleat = cos(8 * a + 0.46 * sign);
      const length = 18.4 + 1.45 * cos(16 * a);
      const flare = t * (9.6 + 4.25 * pleat) + 0.9 * sin(PI * t);
      return g.wrist(467 + sign * (9 + t * length), a, d + 2.32 + flare);
    }, 96, 4, 1, sign === 1 ? "lace" : (u,v) => ["lace", u, 1 - v], 3, 4, true);
    g.cord(samples(44, (u) => belt(u, sign === 1 ? 1 : 0, 2)), 0.72, 20, 5);
  }

  const f = plate(g.wrist(467, 0.14, 6), 0.14);
  for (const s of [-1,1]) {
    g.silk((u,v) => {
      const q = 2 * v - 1, a = PI * u;
      const x = (3 + sin(a) * (26 - 2 * q ** 4)) * s;
      const y = q * (4 + 6.7 * sin(a)) + 2 * sin(a);
      const d = 7 - 3 * sin(a) + cos(a) * (4.6 + 1.8 * cos(1.62 * PI * q));
      return f(x, y, d);
    }, 14, 8, 1.2, "petal", s < 0, 11, 10);
    g.silk((u,v) => {
      const t = 1 - v, q = u * 2 - 1;
      return f(s * (4 + 11 * t + q * (4 + 3 * t)), t * (-27 - abs(q) * 5 + 1.5 * q),
        3.6 + 15.4 * t + 1.6 * sin(q * PI + t));
    }, 6, 7, 1.15, "swallow", s < 0, 11, 10);
  }
  g.mount(f(0,0,9), () => {
    g.pad(f, 0, 0, 0, 14.7, 13.45, 13.3, 12, 3.2);
    g.ring(shift(f, 0, 0, 13.6), 5.3, 5.3, 1.05, 20, 16);
    g.bead(shift(f, 0, 0, 13.6), 4.36);
  });
}
