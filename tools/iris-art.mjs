// Source artwork for the six named Base iris maps. Baked offline, including the
// fallback maps in the library rigs. The editor only needs the resulting PNGs.
import { encode } from "fast-png";
import { bell, image, mix, put, rgb, smooth, tint } from "../src/detailed/face/paint.js";

const { abs, atan2, cos, hypot, min } = Math;

// Outer ink, lid shadow, iris, lower return, small inlay, opposing accent.
// Tio has always used the Yvette design in a darker chestnut palette.
const palettes = {
  Yvette: ["241120", "4c2430", "ac521e", "ffb431", "fff4ab", "ff8263"],
  Tio:    ["221322", "452334", "883c29", "e78236", "ffdf8d", "ed7761"],
  Rimor:  ["101a36", "203270", "1465ce", "18e1f8", "cdfff9", "6aa2ff"],
  Ella:   ["241944", "473184", "7772d6", "83eaff", "f3ffff", "ffa3cc"],
  Raya:   ["290e27", "661238", "d01451", "ff4981", "ffcfaa", "ff86a4"],
  Samira: ["171329", "2a2158", "5145a5", "9180f5", "91ecff", "fbb8eb"],
  Astrid: ["301929", "683230", "bc7041", "ffbf71", "fff5c9", "ffd78e"],
};
const edge = (d, s = 0.01) => smooth(s, -s, d);
const ring = (d, w) => edge(abs(d) - w);
const oval = (x, y, w, h) => (hypot(x / w, y / h) - 1) * min(w, h);
const gem = (x, y, w, h) => edge((abs(x / w) + abs(y / h) - 1) * min(w, h));

// y runs down the eye, u points out toward the temple. Draw the details in
// the middle two thirds, where the smaller eye openings still expose them.
function paint(name, colors, u, y, r) {
  const [ink, shade, mid, light, pearl, accent] = colors;
  const x = abs(u), a = atan2(u, y);
  const band = y - (0.17 * u * u - 0.1);
  const top = smooth(-0.85, 0.07, y);
  const c = mix(ink, shade, 0.35 + 0.65 * top);
  tint(c, mid, 0.23 * top + 0.77 * smooth(-0.09, 0.015, band));
  tint(c, light, smooth(-0.08, 0.65, band) * bell(u, 1.06));
  tint(c, shade, 0.57 * smooth(0.64, 0.97, r));
  const low = smooth(-0.15, 0.25, y);
  switch (name) {
    case "Yvette":
    case "Tio": {
      // Honey. A dark suspended seed, bevelled in gold, above a pool of light.
      const p = oval(u, y + 0.088, 0.332, 0.435);
      tint(c, light, 0.44 * ring(r - 0.69, 0.027) * low);
      tint(c, pearl, 0.53 * edge(oval(u + 0.06, y - 0.712, 0.494, 0.271)));
      tint(c, accent, 0.56 * edge(oval(u - 0.545, y + 0.1, 0.076, 0.043)));
      tint(c, pearl, gem(u + 0.503, y - 0.315, 0.103, 0.11));
      tint(c, pearl, gem(u - 0.571, y - 0.209, 0.044, 0.063));
      tint(c, light, edge(p - 0.037) * low);
      tint(c, ink, edge(p));
      tint(c, shade, edge(p + 0.057) * smooth(-0.15, 0.31, y));
      break;
    }
    case "Rimor": {
      // Glacier. A luminous, pale pupil with a navy border, and two light fins.
      const p = oval(u, y + 0.054, 0.298, 0.417);
      const fin = 0.452 - 0.55 * u * u + 0.052 * u;
      tint(c, accent, edge(0.07 - y + u * 0.13) * edge(y - fin) * 0.39);
      tint(c, pearl, edge(abs(y - fin) - 0.035) * smooth(0.31, 0.56, x) * low * 0.82);
      tint(c, pearl, edge(oval(u, y - 0.743 + 0.075 * u * u, 0.441, 0.241)) * 0.88);
      tint(c, ink, edge(p + 0.001));
      tint(c, mix(accent, light, top), edge(p + 0.088));
      tint(c, pearl, edge(p + 0.1) * (0.08 + 0.92 * smooth(-0.14, 0.26, y)));
      tint(c, pearl, gem(u + 0.578, y + 0.035, 0.046, 0.049));
      break;
    }
    case "Ella": {
      // Aurora. Cool facets fall behind the small pupil and a pink rim.
      const p = oval(u, y + 0.04, 0.235, 0.29);
      const cut = y + 0.24 * u - 0.129 + 0.18 * u * u;
      tint(c, light, edge(-cut) * 0.51);
      tint(c, pearl, edge(0.31 - 0.19 * u * u - y) * 0.57);
      tint(c, shade, edge(0.445 - r) * edge(r - 0.71) * edge(cut) * 0.4);
      tint(c, accent, ring(r - 0.751, 0.018) * smooth(-0.055, 0.2, -u));
      tint(c, pearl, gem(u - 0.436, y - 0.188, 0.092, 0.121));
      tint(c, accent, gem(u + 0.47, y - 0.231, 0.064, 0.072));
      tint(c, pearl, edge(p - 0.053) * low * 0.83);
      tint(c, ink, edge(p));
      tint(c, mid, edge(p + 0.045) * smooth(-0.05, 0.26, y));
      break;
    }
    case "Raya": {
      // Rose. An interrupted garnet ring around a long wine-red centre.
      const p = oval(u, y + 0.074, 0.194, 0.436);
      const halo = oval(u, y + 0.06, 0.524, 0.61);
      tint(c, ink, 0.49 * edge(halo - 0.018) * edge(-halo - 0.125));
      tint(c, accent, ring(halo, 0.026) * smooth(0.17, 0.33, x));
      tint(c, light, 0.64 * edge(p - 0.073) * low);
      tint(c, ink, edge(p));
      tint(c, mid, edge(p + 0.047) * smooth(0.042, 0.396, y));
      const glow = oval(u, y - 0.716, 0.533, 0.227);
      tint(c, pearl, 0.71 * edge(glow));
      tint(c, light, 0.5 * edge(glow + 0.059));
      tint(c, pearl, gem(u + 0.486, y - 0.218, 0.076, 0.12));
      tint(c, accent, gem(u - 0.545, y + 0.115, 0.054, 0.077));
      break;
    }
    case "Samira": {
      // Indigo. Leave the field quiet around the fine pupil and lunar arc.
      const p = oval(u, y + 0.087, 0.183, 0.415);
      const arc = oval(u + 0.055, y + 0.132, 0.67, 0.744);
      tint(c, shade, 0.26 * edge(arc));
      tint(c, light, edge(arc) * smooth(0.123, 0.51, y) * 0.65);
      tint(c, pearl, edge(arc) * edge(-arc - 0.136 + 0.25 * u * u) * low * 0.75);
      tint(c, accent, edge(oval(u - 0.443, y - 0.117, 0.055, 0.052)));
      tint(c, ink, edge(p));
      tint(c, shade, edge(p + 0.04) * low);
      break;
    }
    case "Astrid": {
      // Sunstone. A small central bead with broad alternating gold flutes.
      const p = hypot(u, (y + 0.057) * 0.91) - 0.244;
      const ray = cos(14 * a);
      const gate = smooth(-0.125, 0.21, y) * smooth(0.91, 0.63, r);
      tint(c, shade, 0.23 * gate * edge(ray - 0.34 + r, 0.2));
      tint(c, pearl, gate * edge(0.97 - ray - 0.24 * r, 0.13) * 0.53);
      tint(c, accent, ring(p - 0.135, 0.026) * low);
      tint(c, pearl, edge(oval(u, y - 0.711, 0.469, 0.26)) * 0.59);
      tint(c, ink, edge(p));
      tint(c, pearl, edge(oval(u + 0.547, y - 0.189, 0.062, 0.057)));
      tint(c, light, edge(oval(u - 0.49, y + 0.093, 0.079, 0.047)));
      break;
    }
  }
  // Keep a dark edge even with a bright or white dye.
  tint(c, shade, smooth(0.819, 0.943, r) * 0.85);
  tint(c, ink, edge(0.923 - r));
  return c;
}

export function baseIris(id) {
  const colors = palettes[id].map(hex => rgb("#" + hex));
  const out = image(1024, 512);
  for (const side of [-1, 1]) {
    const cx = 512 + side * 256;
    for (let j = 128; j < 390; j++) {
      const y = (j + 0.5 - 259) / 123;
      for (let i = cx - 116; i < cx + 116; i++) {
        const u = side * (i + 0.5 - cx) / 110;
        const r = hypot(u, y);
        const c = r > 1.01 ? colors[0] : paint(id, colors, u, y, r);
        put(out, i, j, c, edge(r - 1, 0.009));
      }
    }
  }
  return encode(out);
}

// The catchlight is a separate layer. Register each flash inside its UV
// island so it follows gaze, blink coverage and the highlight-hide morph.
// The two eyes share a light source. Neither the light nor its UVs mirror.
function catchlights(id, left) {
  // [x, y, half width, half height, tilt down] in highlight UV space.
  if (id === "Rimor") return [
    [left ? -0.836 : -0.884, left ? -0.072 : -0.044, 0.15, 0.109],
  ];
  // Tio’s upper islands sit behind the lid. Use the lower pair for the light.
  if (id === "Tio") return [
    [left ? 0.775 : 0.669, left ? 0.467 : 0.431, 0.117, 0.078],
  ];
  if (id === "Yvette-Proto" || id === "Samira") return [
    [-0.578, left ? -0.337 : -0.297, 0.12, left ? 0.079 : 0.068, true],
    [left ? 0.784 : 0.692, 0.486, 0.076, 0.061],
  ];
  return [
    [left ? -0.564 : -0.586, left ? -0.414 : -0.39, 0.207, 0.129],
    [left ? 0.847 : 0.772, left ? 0.44 : 0.47, 0.078, 0.066],
  ];
}

export function baseLight(id) {
  const out = image(1024, 512);
  const white = [255, 254, 251];
  for (const side of [-1, 1]) {
    const cx = 512 + side * 256;
    for (const [x, y, w, h, tilt] of catchlights(id, side < 0)) {
      const X = cx + x * 110, Y = 259 + y * 123;
      for (let j = Math.floor(Y) - 25; j <= Y + 25; j++)
        for (let i = Math.floor(X) - 28; i <= X + 28; i++) {
          const u = (i + 0.5 - X) / 110;
          const v = (j + 0.5 - Y) / 123;
          const d = tilt ? oval(u * 0.866 + v * 0.5, v * 0.866 - u * 0.5, w, h)
            : oval(u * 0.94 - v * 0.342, v * 0.94 + u * 0.342, w, h);
          put(out, i, j, white, edge(d, 0.012));
        }
    }
  }
  return encode(out);
}
