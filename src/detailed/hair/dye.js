// The picker interpolates pigments, before MToon or the camera. This
// leaves lighting, glints and the built-in line/shadow controls independent.
// Missing values must keep all previously approved Shade C pixels.
import { pigment, rgb } from "./base/ink.js";
import { clamp, ease, mix } from "./shape.js";

export const amount = (n) => (Number.isFinite(n) ? clamp(n, 0, 100) : 0);
export const strengthOf = (o) => (o?.old ? 0 : amount(o?.saturation));
export const blend3 = (left, right, t) => left.map((c, i) => mix(c, right[i], t));

// The old texture's broad, lit plane was the literal picker colour.
// Keep that chroma and dark value, even for saturated colours near the
// sRGB boundary. Save a little headroom for highlights on near-white hair.
export function classicInk(hex) {
  const c = rgb(hex),
    l = 0.26 * c[0] + 0.62 * c[1] + 0.12 * c[2];
  const light = ease(196, 249, l),
    dark = ease(96, 22, l);
  const chroma = ease(26, 130, Math.max(...c) - Math.min(...c));
  const main = c.map((v, j) => {
    // The old sheets were mostly flat. Recover the colour on the lit
    // mid-plane, leaving each lock's darker values and glints intact.
    const mid = v * (1 + 0.018 * ease(69, 183, v)) + (v - l) * 0.018;
    const low = (1 - ease(12, 125, v)) * (0.5 + chroma * 1.23);
    const peak = ease(224, 255, Math.max(...c)) * ease(0, 50, Math.max(...c) - Math.min(...c));
    const adjust = peak * (v - l) * 0.019 + (j === 1 ? 0.76 * ease(64, 130, l) : 0);
    return clamp(mid + adjust - low - dark * [1.46, 0.41, 1.18][j] - [0, 0, 0.48][j], 1, 255 + 4.6 * peak);
  });
  const ink = main.map((v, j) =>
    clamp(
      v * ([0.401, 0.354, 0.433][j] + 0.118 * light - 0.077 * dark) + [0, 0, 2][j] + [0, 4, 11][j] * light,
      1,
      255,
    ),
  );
  const sheen = main.map((v, j) =>
    clamp(v + ([51, 52, 59][j] + 5 * dark) * (1 - 0.37 * ease(181, 255, v)) + (l - v) * 0.081, 0, 255),
  );
  const edge = main.map((v, j) =>
    clamp(v * (0.236 + ease(14, 196, l) * 0.218) + [3, 3, 7][j] + [11, 12, 19][j] * light, 3, 255),
  );
  return { main, ink, sheen, edge };
}

// Match the color endpoints of the visible roots and the fitted locks.
export function dyeFor(percent) {
  const t = amount(percent) / 100;
  if (!t) return pigment;
  return (hex) => {
    const base = pigment(hex),
      alt = classicInk(hex);
    for (const key of ["main", "ink", "sheen", "edge"]) base[key] = blend3(base[key], alt[key], t);
    return base;
  };
}
