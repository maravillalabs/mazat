// One set of coordinates for the eight selectable prints and the native
// three-ink finish. Derive folds directly from the new plain draft.
import { decode, encode } from "fast-png";
import { noiseTable } from "./camouflage.mjs";
import { patterns } from "./atelier-bottom-cut.mjs";

const size = 2048;
const rgb = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16));
const brightness = colors => colors.map(hex => Math.max(...rgb(hex)));
const maxByte = a => Math.min(255, Math.max(0, Math.round(a)));
const code = (zone, light) => (Math.min(63, Math.max(1, Math.round(light))) << 2) | zone;

// Match the outseams of the front and rear legs. Cut the two flaps and
// the bellows from a separate section of the cloth. Omit the buckle.
function trouserCoordinate(x, y) {
  if (y < 839) {
    const u = x < 512 ? x - 256 : Math.sign(x - 768) * (476 - Math.abs(x - 768));
    return (Math.floor(394 + y) << 11) + Math.floor(1000 + u);
  }
  if (x < 58 && y > 923) return (Math.floor(y) << 11) + Math.floor(x);
  if (x < 294 || x > 696 || (y > 922 && x > 492)) return -1;
  return (Math.floor(681 + y) << 11) + Math.floor(36 + x);
}

// A coordinate callback receives SVG units and returns a flat index in
// the 2048 square. Mark unprinted areas with -1. The last swatch is for
// hardware and webbing, independent of the two printed cloth panels.
export function fieldPrint({ color, zone }, {
  coordinate = trouserCoordinate,
  swatches = patterns.Field.colors,
  tone = [0, 1, 0.812, 0.529],
} = {}) {
  const art = decode(color), mask = decode(zone);
  if (art.width !== size || art.height !== size || art.channels !== 3 ||
      mask.width !== size || mask.height !== size || mask.channels !== 1)
    throw Error("Field artwork must use the 2048px draft");
  const index = new Int32Array(size ** 2).fill(-1);
  const light = new Uint8Array(size ** 2);
  const base = brightness(swatches);
  const ink = mask.data, data = art.data;
  for (let i = 0; i < index.length; i++) {
    const k = 3 * i, dye = ink[i];
    const shade = Math.max(data[k], data[k + 1], data[k + 2]) / base[dye - 1];
    light[i] = maxByte(40 * shade * tone[dye]);
    if (dye === 3) continue;
    const j = coordinate((i % size + 0.5) / 2, (Math.floor(i / size) + 0.5) / 2);
    if (!Number.isInteger(j) || j < -1 || j >= index.length)
      throw Error("Print coordinates fall outside the field at " + i);
    index[i] = j;
  }
  return sample => {
    const result = new Uint8Array(index.length);
    for (let i = 0; i < index.length; i++) {
      const j = index[i];
      if (j < 0) continue;
      const pick = sample(j);
      result[i] = code(pick & 3, light[i] * (pick >> 2) / 40);
    }
    return result;
  };
}

// Low, wind-swept patches form the long value pattern, with small broken
// deposits on top. A low-frequency second ink keeps the lighter tan and
// muted green connected under the yoke and at the knee.
function disruptive() {
  const noise = noiseTable(912537), edge = noiseTable(64091);
  return i => {
    const x = i & 2047, y = i >> 11;
    const sx = x + 24 * noise(y / 36, x / 59) + 4.3 * edge(y / 9, x / 13);
    const sy = y + 12 * noise(x / 53, y / 27) + 2.8 * edge(x / 12, y / 6);
    const broad = noise(sx / 92, sy / 42);
    const fine = edge(sx / 7.5, sy / 4.2) + 0.62 * edge(y / 2.2, x / 2.7);
    const streak = noise(sx / 33, sy / 13) + 0.36 * fine;
    const soil = edge(sx / 46, sy / 27) + 0.39 * streak + 0.23 * broad;
    if (streak > 1.018) return code(1, 49);
    if (streak < -1.034) return code(3, 24);
    if (soil > 0.418) return code(3, soil > 0.714 ? 35 : 44);
    const sage = broad + 0.62 * streak + 0.23 * noise(sx / 23, sy / 9);
    if (sage > -0.14) return code(2, sage > 0.442 ? 35 : 44);
    return code(1, sage < -0.644 ? 43 : 36);
  };
}

export function recon(field, options = {}) {
  const tones = fieldPrint(field, options)(disruptive());
  const base = decode(field.color).data, zone = decode(field.zone).data;
  const mid = brightness(options.swatches ?? patterns.Field.colors);
  const palette = (options.colors ?? patterns.Recon.colors).map(rgb);
  for (let i = 0; i < tones.length; i++) {
    const k = i * 3, mask = tones[i];
    const shade = mask ? (mask >> 2) / 40
      : Math.max(base[k], base[k + 1], base[k + 2]) / mid[zone[i] - 1] *
        (zone[i] === 3 ? options.webbing ?? 0.504 : 1);
    if (mask) zone[i] = mask & 3;
    for (let c = 0; c < 3; c++) base[k + c] = maxByte(palette[zone[i] - 1][c] * shade);
  }
  const png = (data, channels) => encode({ width: size, height: size, data, channels },
    { zlib: { level: 9 } });
  return { color: png(base, 3), zone: png(zone, 1) };
}
