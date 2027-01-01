import { smooth, wave } from "./atelier-base-ink.mjs";

// The strap crosses the top of the shoulder in front of the arm seam.
// Use shoulder-space distances here: the UV chart splits the strap at
// the crest and reverses the direction of the grain on the other side.
function openings(x, y, z, u, race) {
  const front = smooth((z + 40) / 32);
  const depth = race ? 29 + 43 * front : 18 + 59 * front;
  const neck = Math.hypot(x / (42 + 5 * front), Math.max(0, 1255 - y) / depth) - 1;
  const racer = race ? 26 * smooth((y - 1111) / 72) * smooth((1250 - y) / 56) * (1 - front) : 0;
  const arm = Math.hypot(Math.max(0, 133 - x - racer) / 62,
    Math.max(0, 1234 - y) / (race ? 103 : 94)) - 1;
  // Start the curve below the arm on the straight grain. Blend onto
  // the strap above the armpit, before the UV seam at the shoulder.
  const armhole = (race ? 1133 : 1141) - y + 0.006 * (u - (race ? 153 : 143)) ** 2;
  const flat = smooth(1 - Math.abs(u - 142) / 53) * smooth((1190 - y) / 41);
  return Math.min(neck * Math.min(depth, 47), armhole * flat + arm * 68 * (1 - flat));
}

function rib(ink, x, y, z, u) {
  const hem = y - 881 - 6 * wave((u - 133) / 264);
  const binding = openings(x, y, z, u, false);
  const warp = u + (u > 130 ? 264 - x - u : x - u) * smooth((y - 1193) / 49);
  const ridge = wave(warp / 4);
  const tone = 0.985 - 0.048 * Math.max(0, ridge) ** 3
    - 0.054 * smooth((u - 92) / 50) * smooth((211 - u) / 79);
  if (!ink.fill(Math.min(hem, binding), tone)) return;
  if (y < 1158) ink.welt(u - 141, 0, y);
  if (hem < 18) {
    ink.trim(hem, 15, 0, 0.98);
    ink.line(hem - 10.3, 0.8, 0, 0.8);
  }
  ink.trim(binding, 8);
  return true;
}

function tempo(ink, x, y, z, u) {
  const hem = y - 1049 - 3 * wave(u / 264);
  const binding = openings(x, y, z, u, true);
  if (!ink.fill(Math.min(hem, binding), 1)) return;
  // Self-fabric binding. Both turned edges use the same dye as the body.
  ink.trim(binding, 7, 0, 0.98);
  ink.trim(hem, 21, 0, 0.97);
  return true;
}

function band(ink, x, y, z, u) {
  const top = 1166 + 13 * wave(u / 528) - y;
  const hem = y - 1069 - 3 * wave(u / 264);
  const edge = Math.min(top, hem);
  if (!ink.fill(edge, 1 - 0.07 * smooth((u - 90) / 55))) return;
  ink.welt(u - 144, 0, y);
  ink.trim(top, 7.5);
  if (hem < 14) ink.trim(hem, 12, 0, 0.87 - 0.045 * wave(u / 3));
  return true;
}

const strapless = (u, y) => 1188 - 26 * smooth((u - 50) / 64) - y;
function longline(ink, x, y, z, u) {
  const top = strapless(u, y);
  const hem = y - 984 - 6 * wave((u - 126) / 264);
  if (!ink.fill(Math.min(hem, top), 0.997)) return;
  const inset = Math.abs(u - 145) - 51 + 17 * smooth((y - 1002) / 157);
  if (inset < 0) ink.mix(1, 0.96 + 0.04 * wave(u / 4));
  ink.welt(inset, 1, y);
  ink.line(inset - 3, 1, 2);
  ink.line(264 - u, 1.4, 1, 0.75);
  // An embroidered picot row, inset so the upper edge retains coverage.
  const picot = top - 11 - 2.3 * wave(u / 11);
  ink.line(picot, 1.34, 1);
  ink.line(picot - 2.3, 0.87, 2);
  if (wave(u / 11) < -0.4) ink.line(top - 13.1, 1.6, 2);
  ink.trim(top, 6, 1);
  ink.trim(hem, 11, 1);
  ink.line(hem - 12.6, 1, 2);
  return true;
}

// The upper darts stop at the waist seam. Below it, a continuous panel
// of charcoal satin wraps to the back with soft shading at the sides.
function cincher(ink, x, y, z, u) {
  const top = strapless(u, y) - 9 * smooth((31 - u) / 30);
  const hem = y - 875 - 13 * smooth((u - 72) / 71);
  const waist = 1040 - 7 * wave(u / 264) - y;
  const tone = 1.015 - 0.065 * smooth((u - 63) / 44);
  if (!ink.fill(Math.min(top, hem), tone)) return;
  if (waist > 0) {
    ink.mix(1, tone - 0.12 * smooth(1 - Math.abs(u - 146) / 66));
  } else {
    const dart = u - 59 - 23 * smooth((y - 1050) / 110);
    const side = Math.abs(u - 146) - 30 - 8 * smooth((1070 - y) / 118);
    if (side < 0) ink.mix(0, 0.84);
    ink.welt(side, 0, y);
    ink.welt(dart, 0, y);
    ink.welt(264 - u, 0, y);
  }
  ink.trim(top, 9, 0, 0.85);
  ink.trim(hem, 10, 0, 0.97);
  ink.line(waist, 7, 0, 0.61);
  ink.line(waist - 2.9, 1.1, 1, 1.15);
  return true;
}

export const cinch = {
  "InnerTop-Cincher": {
    label: "Contrast waist cincher", family: "InnerTop-Longline", draw: cincher,
    colors: ["#1d202a", "#353740"], range: [868, 1193],
    tags: ["Minimal", "Alternative", "Feminine", "Cool"],
  },
};

// Both lower layers have an opaque gusset. The binding curves higher at
// the outside of the leg and drops over the seat on the shorter cut.
function brief(ink, x, y, z, u) {
  const waist = 893 - y - 7 * wave(u / 528);
  const turn = y - 784 - 13 * smooth((x - 9) / 35) - 50 * smooth((x - 18) / 116)
    + 7 * smooth(-z / 66);
  if (!ink.fill(Math.min(waist, turn), 0.99)) return;
  ink.welt(u - 145);
  ink.trim(waist, 16, 0, 0.85 - 0.035 * wave(u / 3));
  ink.line(waist - 12, 0.84, 0, 1.2);
  ink.trim(turn, 6.8);
  return true;
}

function trunk(ink, x, y, z, u) {
  const waist = 898 - y - 6 * wave(u / 528);
  const hem = y - 727 - 7 * smooth((x - 70) / 67);
  if (!ink.fill(Math.min(waist, hem), 1)) return;
  const stripe = x - 112 - 13 * smooth((823 - y) / 86);
  if (stripe > 0) ink.mix(1, 0.95);
  ink.welt(stripe, 1, y);
  ink.line(stripe + 2.5, 1.1, 1, 1.04);
  if (waist < 24) {
    ink.trim(waist, 22, 1, 0.92 - 0.036 * wave(u / 3));
    ink.line(waist - 15, 2.1, 2);
  }
  ink.trim(hem, 10, 1);
  return true;
}

const basics = ["Casual", "Minimal", "Neutral"];
export const linen = {
  "InnerTop-Rib": {
    label: "Ribbed tank", draw: rib, colors: ["#e7e4df"], tags: basics, range: [870, 1288],
  },
  "InnerTop-Tempo": {
    label: "Sports crop", draw: tempo, colors: ["#283955"],
    tags: ["Sporty", "Cool", "Casual", "Feminine"], range: [1040, 1288],
  },
  "InnerTop-Band": {
    label: "Bandeau", draw: band, colors: ["#282731"],
    tags: ["Minimal", "Casual", "Feminine"], range: [1060, 1190],
  },
  "InnerTop-Longline": {
    label: "Longline top", draw: longline, colors: ["#945f72", "#744759", "#e8c4ba"],
    tags: ["Elegant", "Feminine", "Detailed"], range: [973, 1193],
  },
  "InnerBottom-Brief": {
    label: "Briefs", draw: brief, colors: ["#282731"], tags: basics, range: [768, 907],
  },
  "InnerBottom-Trunk": {
    label: "Boxer briefs", draw: trunk, colors: ["#2a2d3a", "#424861", "#94a6ba"],
    tags: basics, range: [720, 909],
  },
};
