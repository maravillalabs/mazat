// Local brushwork for the Anime skin atlases. Coordinates are in pixels on
// the original UV islands. Only the RGB channels of the existing maps change.
import { clamp, smooth } from "../face/paint.js";

const { min, max, sqrt } = Math;
// A quadratic tapered stroke, evaluated in atlas space with a soft penumbra.
// Project points onto a short chain to avoid width changing with tilt.
export function brush(a, b, c, width, soft = 1, lean = 0) {
  const steps = 14,
    pts = [];
  let [x, y] = a;
  for (let j = 1; j <= steps; j++) {
    const t = j / steps,
      u = 1 - t;
    const X = u * u * a[0] + 2 * t * u * b[0] + t * t * c[0],
      Y = u * u * a[1] + 2 * t * u * b[1] + t * t * c[1],
      dx = X - x,
      dy = Y - y;
    pts.push({ x, y, dx, dy, inv: 1 / (dx * dx + dy * dy) });
    x = X;
    y = Y;
  }
  const margin = width * 1.6 + soft + 2;
  const lo = min(a[0], b[0], c[0]) - margin,
    hi = max(a[0], b[0], c[0]) + margin;
  const top = min(a[1], b[1], c[1]) - margin,
    bot = max(a[1], b[1], c[1]) + margin;
  return (x, y) => {
    if (x < lo || x > hi || y < top || y > bot) return 0;
    let dist2 = Infinity,
      v = 0;
    for (let i = 0; i < steps; i++) {
      const s = pts[i],
        rx = x - s.x,
        ry = y - s.y,
        k = clamp((rx * s.dx + ry * s.dy) * s.inv);
      const d2 = (rx - k * s.dx) ** 2 + (ry - k * s.dy) ** 2;
      if (d2 < dist2) {
        dist2 = d2;
        v = (i + k) / steps;
      }
    }
    const w = width * 4 * v * (1 - v) * (1 + lean * (2 * v - 1));
    return smooth(w + soft, w - soft, sqrt(dist2)) * smooth(0, 0.05, min(v, 1 - v));
  };
}

// Preserve undertone across the swatch range. On cool custom skins shift the
// contrast, but don't add makeup-like red pigmentation to a fantasy palette.
export function palette(base) {
  const [r, g, b] = base;
  const natural = smooth(-6, 22, r - g) * smooth(-26, 24, r - b);
  const albedo = (r + g + b) / 3;
  const k = 0.52 + 0.48 * min(albedo / 210, 1);
  const shadow = [(0.71 - 0.22 * natural) * r, (0.9 + 0.18 * natural) * g, (0.95 + 0.035 * natural) * b];
  const warm = [(2 + max(0, 232 - r) * 0.092) * natural, -11.8 * k * natural, -9.6 * k * natural];
  const light = [0.87, 0.79, 0.73].map(
    (s, i) => s * (57 + max(0, 235 - base[i]) * 0.13) * (0.4 + 0.6 * min(1, albedo / 180)),
  );
  return { shadow, warm, light };
}

// Offsets in both masks are relative to the incoming texel. Never cache a
// painted face or body here, as those can contain other artwork and alpha.
export function blend(data, i, layer, offset) {
  for (let c = 0; c < 3; c++) data[i + c] = clamp(data[i + c] + layer[offset + c], 0, 255);
}
