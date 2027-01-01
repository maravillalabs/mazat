import { Vector3 } from "three";

// Leather keepers, metal frames, riveted buttons. Each hard fitting has a
// single mount and its own island below the front pattern in the atlas.
export function details(name, pat, point, mesh) {
  const steps = n => Array.from({ length: n + 1 }, (_, i) => i / n);
  function keeper(side, face, s, half) {
    const waist = pat.band;
    const rows = [1, 3, 6, 12, waist - 11, waist - 5, waist + 1.5, waist + 5, waist + 7];
    mesh.gridPanel([-1, -0.87, 0, 0.87, 1], rows, (t, d) => {
      const edge = d <= 1 || d >= waist + 7;
      const drape = 2.9 - 1.95 * t ** 6;
      const at = s + half * t;
      const p = point((at < 0 ? -1 : 1) * side, face, Math.abs(at), d, edge ? -0.3 : drape);
      return mesh.vertex(p, 34 + 12 * t, 933 + 74 * (d - 1) / (waist + 6), "loop");
    }, side !== face);
  }
  // A plane tangent to the garment at a chosen drafting mark. Coordinates
  // on the plane are millimetres, so a round snap stays round on both rigs.
  function mount(side, face, s, level, rise = 0) {
    const origin = point(side, face, s, level, rise);
    const u = s === 0 ? new Vector3(face, 0, 0) :
      point(side, face, s + 0.005, level, rise).sub(origin).normalize().multiplyScalar(side * face);
    const v = point(side, face, s, level - 0.5, rise).sub(origin);
    const n = new Vector3().crossVectors(u, v).normalize();
    v.crossVectors(n, u).normalize();
    return (x, y, z) => origin.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, z);
  }
  function disc(side, face, s, level, radius, height = 2.4) {
    const at = mount(side, face, s, level, 0.6);
    const arc = steps(18);
    mesh.pin(() => {
      const center = mesh.vertex(at(0, 0, height), 224, 968, "snap");
      const rim = [];
      mesh.gridPanel(arc, [[0.74, height], [0.915, height + 0.2], [1, height - 0.8], [1, -1.3]], (f, [r, z]) => {
        const x = r * Math.cos(f * Math.PI * 2), y = r * Math.sin(f * Math.PI * 2);
        const k = mesh.vertex(at(x * radius, y * radius, z), 224 + x * 27, 968 - y * 27, "snap");
        if (r === 0.74) rim.push(k);
        return k;
      });
      for (let i = 1; i < rim.length; i++) mesh.triangle(center, rim[i - 1], rim[i]);
    });
  }
  function buckle(side, face, s, level, width, height, rim, tongue) {
    const at = mount(side, face, s, level, 1.1);
    const lip = Math.min(rim * 0.27, 0.92);
    const outline = [
      [0, 0.2], [0, 2.6], [lip, 3.3], [rim - lip, 3.3], [rim, 2.6], [rim, -1.6],
    ];
    const corners = [];
    for (let q = 0; q < 4; q++)
      for (const f of steps(4)) {
        const phi = Math.PI * (q + f) * 0.5;
        corners.push([q < 1 || q > 2 ? 1 : -1, q < 2 ? 1 : -1, Math.cos(phi), Math.sin(phi)]);
      }
    corners.push(corners[0]);
    mesh.pin(() => {
      mesh.gridPanel(corners, outline, ([sx, sy, dx, dy], [r, z]) => {
        const x = (width / 2 - rim - 1.75) * sx + (r + 1.75) * dx;
        const y = (height / 2 - rim - 1.75) * sy + (r + 1.75) * dy;
        return mesh.vertex(at(x, y, z), 124 + 96 * x / width, 968 - 65 * y / height, "frame");
      });
      const strip = (l, r, t, b, z) => {
        mesh.gridPanel([l, l + 0.6, r - 0.6, r], [t, t - 0.6, b + 0.6, b], (x, y) => {
          const depth = x === l || x === r || y === t || y === b ? z - 1.1 : z;
          return mesh.vertex(at(x, y, depth), 144 + 1.15 * x, 968 - 1.3 * y, "bridge");
        });
      };
      strip(-2, 2, height / 2 - 0.8, -height / 2 + 0.8, 3.3);
      if (tongue) strip(-width / 2 - 1.4, 2.9, 1.55, -1.55, 4.2);
    });
  }
  if (name === "Denim" || name === "Turnup" || name === "Breeches" || name === "Field") {
    for (const side of [-1, 1]) {
      keeper(side, 1, 0.337, 0.041);
      keeper(side, 1, 0.91, 0.023);
      keeper(side, -1, 0.63, 0.027);
    }
    keeper(1, -1, 0, 0.052);
  }
  if (name === "Denim") buckle(1, 1, 0, pat.band / 2, 42, 32, 4.5, true);
  if (name === "Field") {
    buckle(1, 1, 0, pat.band / 2, 49, 32, 5.1, false);
    for (const side of [-1, 1]) pocket(side, point, mesh);
  }
  if (name === "Breeches") {
    buckle(1, 1, 0, pat.band / 2, 45, 35, 4.5, true);
    buckle(-1, 1, 0.568, 302, 28, 23, 3.1, true);
    disc(-1, 1, 0.741, 302, 3.5, 1.8);
  }
  if (name === "Puff") disc(1, 1, 0, 26, 6.9);
  if (name === "Turnup") disc(1, 1, 0, 17.5, 8);
  if (name === "Tailored") {
    disc(1, 1, 0.137, 17, 6.6);
    for (const side of [-1, 1]) buckle(side, 1, 0.827, 17, 22.5, 17, 2.4, false);
  }
  if (name === "Wide")
    for (const side of [-1, 1])
      for (const [x, drop] of [[0.405, 29], [0.386, 78], [0.34, 125]])
        disc(side, 1, x, drop, 8.3);
}

// A folded canvas pocket wraps the outseam. Both the bellows and the flap
// follow the thigh independently of the belt and the knee. Progress along
// a row goes from the front to the back of the leg.
function pocket(side, point, mesh) {
  const widths = [-1, -0.973, -0.945, -0.903, -0.824, -0.666, -0.411, -0.215,
    -0.19, -0.135, -0.093, 0, 0.093, 0.135, 0.19, 0.215, 0.411, 0.666, 0.824, 0.903, 0.945, 0.973, 1];
  function at(u, drop, height) {
    const arc = 0.274 * u - 0.051;
    const face = arc < 0 ? 1 : -1;
    return point(side, face, 1 - Math.abs(arc), drop + 6.4 * u, height);
  }
  const rows = [0, 0.025, 0.12, 0.27, 0.42, 0.56, 0.77, 0.899, 0.951, 0.978, 1];
  mesh.gridPanel(widths, rows, (u, v) => {
    const a = Math.abs(u);
    const corner = Math.max(0, v - 0.88) * Math.max(0, a - 0.78);
    const depth = Math.min(1, (1 - a) * 10.4, (1 - v) * 17.5);
    const pleat = Math.max(0, 1 - Math.abs(a - 0.165) / 0.07);
    const ease = -1.5 + depth * (19.6 - 6.3 * pleat - 1.55 * (1 - a) + 1.35 * Math.sin(v * 3.8));
    const p = at(u, 192 + 151 * v - 303 * corner, ease);
    return mesh.vertex(p, 392 + 82 * u, 862 + 145 * v, "bellows");
  }, side < 0);
  mesh.gridPanel(widths, [0, 0.08, 0.17, 0.31, 0.44, 0.67, 0.90, 0.96, 1], (u, v) => {
    const bevel = Math.max(0, Math.abs(u) - 0.71) * 38;
    const drop = 177 + v * (58 - bevel);
    const relief = Math.min(1, v * 2.69) * (23.7 - 11 * Math.abs(u) ** 18)
      - (v === 0 ? 1.6 : 0) - (v > 0.96 ? 2.8 : 0);
    const p = at(u * 1.013, drop, relief);
    return mesh.vertex(p, 598 + 88 * u, 854 + 58 * v, "cover");
  }, side < 0);
}
