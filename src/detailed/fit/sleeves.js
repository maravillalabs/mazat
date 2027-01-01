import { smooth } from "./warp.js";
import panels from "./sleeve-bindings.json" with { type: "json" };

// Two independent UV borders meet on the centre back. In the original
// garment they separate by roughly 10 mm toward the hem.
const seam = [
  [1011, 1010, 1009, 1008, 774, 768, 767, 761, 755, 752, 748, 743, 737, 732, 728, 723, 720, 33, 24, 15, 5, 1, 0],
  [
    982, 980, 979, 978, 305, 300, 299, 294, 289, 282, 277, 272, 265, 259, 253, 247, 244, 240, 235, 232, 229, 227,
    228,
  ],
];

// The hem is one continuous panel, even across the arms. Work in the
// flat pattern so the high points and the fall of the painted border
// stay together for different shoulder widths and bust settings.
export function finishPoncho(sex, part, g) {
  if (part.key !== "Outerwear-Initial_010.0") return;
  const { POSITION: p, NORMAL: n, TEXCOORD_0: uv } = g;
  const scale = sex === "F" ? 1 : 1.17;
  const angle = sex === "F" ? 1.32 : 1.16;
  for (let j = 0, k = 0; j < p.length; j += 3, k += 2) {
    const u = Math.abs(uv[k] - 0.5), v = uv[k + 1];
    if (v <= 0.42) continue;
    const peak = (x, d) => Math.exp(-(((x - u) / d) ** 2));
    p[j + 1] += scale * smooth(0.756, 0.97, v) * (
      0.043 * peak(0.095, 0.019) + 0.044 * peak(0.386, 0.023) -
      0.027 * peak(0, 0.065) - 0.018 * peak(0.482, 0.055)
    );
    if (u < 0.18 && v > 0.49) {
      const band = smooth(0.505, 0.635, v) * smooth(0.966, 0.828, v) *
        smooth(0.18, 0.155, u) * smooth(0.023, 0.065, u);
      const front = (0.138 + 0.051 * smooth(0.5, 0.875, v)) * Math.cos(u * Math.PI * 1.79) + 0.011;
      p[j + 2] += band * (scale * front - p[j + 2]);
    }
    // Broad, radial normals shade a continuous fold across the upper arm.
    const theta = u * Math.PI / 0.482, sin = Math.sin(theta);
    const arm = smooth(0.39, 1, sin), h = arm * Math.sin(angle), c = 1 - arm * (1 - Math.cos(angle));
    const nx = sin * (0.55 + 0.04 * Math.cos(10 * theta));
    const aim = [(uv[k] > 0.5 ? 1 : -1) * (c * nx - h * 0.18), h * nx + c * 0.18, Math.cos(theta)];
    const mag = Math.hypot(...aim), blend = 0.88 * smooth(0.42, 0.7, v);
    for (let d = 0; d < 3; d++) n[j + d] += blend * (aim[d] / mag - n[j + d]);
    const length = Math.hypot(n[j], n[j + 1], n[j + 2]) || 1;
    for (let d = 0; d < 3; d++) n[j + d] /= length;
  }
  for (let q = 0; q < seam[0].length; q++) {
    const a = 3 * seam[0][q],
      b = 3 * seam[1][q];
    const len = Math.hypot(n[a] + n[b], n[a + 1] + n[b + 1], n[a + 2] + n[b + 2]);
    if (len > 1e-6) for (let k = 0; k < 3; k++) n[a + k] = n[b + k] = (n[a + k] + n[b + k]) / len;
  }
}

// A poncho bridges the arms and the trunk. The original outer columns were
// driven almost entirely by the upper arm, including vertices at the wrist.
// The offline pose fit stores mirrored corrections to those columns only.
// Apply after body shaping and any underlayer clearance, before normals.
export function tailorPoncho(sex, part, g, joints) {
  if (part.key !== "Outerwear-Initial_010.0") return;
  const { POSITION: p, WEIGHTS_0: w, JOINTS_0: j } = g;
  if (p.length !== 1015 * 3) throw Error("Re-fit the updated plain poncho topology.");
  for (let q = 0; q < seam[0].length; q++) {
    const a = seam[0][q],
      b = seam[1][q];
    for (let k = 0; k < 3; k++) p[3 * a + k] = p[3 * b + k] = (p[3 * a + k] + p[3 * b + k]) * 0.5;
    for (let k = 0; k < 4; k++) {
      j[4 * b + k] = j[4 * a + k];
      w[4 * b + k] = w[4 * a + k];
    }
  }
  for (const [a, b, x, y, z, upper, hips, humerus, radius] of panels[sex]) {
    for (let side = 0; side < 2; side++) {
      const v = side ? b : a,
        i = v * 3,
        k = v * 4;
      p[i] += (side ? -x : x) * 1e-6;
      p[i + 1] += y * 1e-6;
      p[i + 2] += z * 1e-6;
      j[k] = joints.chest;
      j[k + 1] = joints.hips;
      j[k + 2] = joints.arms[side];
      j[k + 3] = joints.elbows[side];
      w[k] = upper * 1e-6;
      w[k + 1] = hips * 1e-6;
      w[k + 2] = humerus * 1e-6;
      w[k + 3] = radius * 1e-6;
    }
  }
}
