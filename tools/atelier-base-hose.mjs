import { clamp, smooth, wave } from "./atelier-base-ink.mjs";

// The foot chart includes the toes, the sole and the heel return. Measure
// the reinforcements across the bind-pose foot, independent of UV splits.
function foot(ink, x, y, z, tabi) {
  const yarn = ink.swatches.length > 3 ? 3 : 1;
  const toe = z - 65 + 0.005 * (x - 73) ** 2;
  const heel = 44 - Math.hypot((z + 71) * 1.24, Math.max(0, y - 55));
  const patch = Math.max(heel, toe);
  ink.mix(yarn, 1, clamp(patch + 0.5));
  ink.line(patch, 1.1, yarn, 0.83);
  ink.line(patch - 2.4, 0.83, yarn, 1.09);
  if (!tabi) return;
  // The ankle-tab finish has a continuous toe box and a stitched cloth sole.
  const sole = 22 - y + 12 * smooth((88 - z) / 56);
  if (sole > 0) ink.mix(1, 0.94);
  ink.line(sole, 1.65, 2);
  ink.line(sole + 2.2, 0.76, 1, 0.78);
}

function jersey(ink, x, y, z, u, height, rib, hosiery, tabi = false) {
  // One turn of the leg spans 240 drawing units. Use an integer repeat
  // so the columns meet along the inside seam of both legs.
  const repeat = (u - 268) / 240;
  const leg = smooth((y - 142) / 46) * smooth((808 - y) / 90);
  const shade = 0.985 + leg * (0.035 * wave(repeat - 0.25)
    - rib * Math.max(0, wave(repeat * 56)) ** 3);
  if (!ink.fill(height - y, shade)) return false;
  if (y < 136) foot(ink, x, y, z, tabi);
  if (hosiery && y > 161 && y < height - 15) {
    const thread = Math.abs(u - 448);
    if (thread < 1.5) ink.mix(1, 0.97, smooth((y - 161) / 43) * smooth((747 - y) / 42)
      * clamp(1 - thread / 1.32));
  }
  return true;
}

function elastic(ink, u, depth, length) {
  if (depth > length + 3) return;
  ink.trim(depth, length, 0, 0.97 - 0.065 * wave((u - 268) / 4));
  ink.line(depth - 5.1, 1, 0, 0.83);
  ink.line(depth - length + 5, 0.75, 0, 0.81);
}

function tabi(ink, x, y, z, u) {
  const height = 182;
  if (!jersey(ink, x, y, z, u, height, 0.02, false, true)) return;
  if (y > 153) {
    ink.trim(height - y, 14);
    ink.line(height - y - 15.5, 1.2, 2);
    // Short clasp tape on the outside of the ankle.
    const tab = Math.abs(u - 399);
    if (tab < 10 && y < height - 3) {
      const d = Math.min(8 - tab, y - 155);
      ink.mix(1, 0.92, clamp(0.5 + d));
      ink.line(d, 1, 2, 0.87);
      if (tab < 4.5) {
        ink.line(y - 161, 2, 2);
        ink.line(y - 170, 2, 2);
      }
    }
  }
  return true;
}

function crew(ink, x, y, z, u) {
  const height = 304;
  if (!jersey(ink, x, y, z, u, height, 0.07, false)) return;
  elastic(ink, u, height - y, 37);
  ink.line(height - y - 28, 2.4, 1);
  ink.line(height - y - 22, 1.4, 1);
  return true;
}

function knee(ink, x, y, z, u, stripe = false) {
  const height = 475;
  if (!jersey(ink, x, y, z, u, height, 0.038, false)) return;
  const depth = height - y;
  elastic(ink, u, depth, stripe ? 59 : 40);
  if (stripe) {
    ink.line(depth - 18, 10.1, 1);
    ink.line(depth - 29, 3, 2);
    ink.line(depth - 40, 10.1, 1);
  }
  return true;
}

// Leave a visible break below a short hem and room for the slider.
const stay = 626;

function high(ink, x, y, z, u) {
  const height = stay;
  if (!jersey(ink, x, y, z, u, height, 0, true)) return;
  const depth = height - y;
  ink.trim(depth, 37, 1);
  ink.line(depth - 9, 2.7, 0, 1.08);
  ink.line(depth - 29, 1.2, 0, 1.13);
  return true;
}

// Keep the legs plain. A single amber thread runs around the upper welt.
function ember(ink, x, y, z, u) {
  if (!jersey(ink, x, y, z, u, stay, 0, true)) return;
  const drop = stay - y;
  ink.trim(drop, 23, 0, 0.8);
  ink.line(drop - 17, 1.8, 2, 0.96);
  return true;
}

export const emberHose = {
  "Socks-Ember": {
    label: "Ember stockings", family: "Socks-High", draw: ember,
    colors: ["#20212a", "#393a49", "#ec8c43"], range: [0, 680],
    tags: ["Sporty", "Alternative", "Cool", "Detailed"],
  },
};

function pearl(ink, x, y, z, u) {
  const depth = stay - y;
  const scallop = depth - 3.5 * (1 - wave((u - 358) / 12));
  if (!jersey(ink, x, y, z, u, stay, 0, true) || scallop < -0.5) return;
  ink.alpha = clamp(scallop + 0.5);
  if (depth > 91) return true;
  ink.trim(scallop, 5.5, 2);
  ink.line(depth - 20, 13, 1);
  ink.line(depth - 12.8, 1.5, 2);
  ink.line(depth - 27, 1.5, 2);
  // Each stocking has one small pendant toward the outside of the leg.
  const across = Math.abs(u - 358) * 1.74;
  const arc = depth - 26 - 0.85 * Math.max(0, 34 - across);
  if (across < 34) ink.line(arc, 2.5, 2, 0.9);
  if (across < 35 && depth > 25 && arc < 0) ink.mix(1, 1, 0.83);
  const bezel = across + Math.abs(depth - 31) * 0.79;
  if (bezel < 13) ink.mix(2);
  ink.line(bezel - 12.4, 1.45, 1, 0.69);
  ink.line(bezel - 9.5, 1.1, 2, 1.3);
  if (bezel < 7) ink.mix(0, 1.12);
  const drop = Math.hypot(across, depth - 65);
  if (across < 1.3 && depth > 54 && depth < 66) ink.mix(2);
  if (drop < 5.2) ink.mix(0, 1.12);
  ink.line(drop - 4.9, 1.7, 2, 0.78);
  return true;
}

function tights(ink, x, y, z, u) {
  const waist = 928 - 5 * wave(u / 528);
  if (!jersey(ink, x, y, z, u, waist, 0, true)) return;
  ink.trim(waist - y, 29, 1);
  ink.line(waist - y - 22, 1.4, 0, 1.07);
  return true;
}

function suspender(ink, x, y, z, u) {
  const waist = 910 - 4 * wave(u / 528);
  if (y < stay - 74) return high(ink, x, y, z, u);
  const depth = waist - y;
  const tab = Math.abs(x - 77 + 16 * smooth((y - 666) / 218) - 8 * smooth(z / 64));
  const width = 6.6 + 3.1 * smooth((y - 839) / 40);
  const slider = Math.min(9.2 - tab, 6.8 - Math.abs(y - 835));
  if (y < stay) high(ink, x, y, z, u);
  else if (!ink.fill(Math.min(depth, Math.max(24 - depth, width - tab, slider)), 0.93, 1)) return;
  if (depth <= 24) {
    ink.trim(depth, 24, 1);
    ink.line(depth - 16, 1.43, 2, 0.95);
  } else if (tab < width + 2 && y > stay - 24) {
    ink.mix(1, 0.91);
    ink.line(tab - width + 0.7, 1.3, 1, 0.51);
    ink.line(tab - width + 2.6, 0.81, 0, 1.14);
  }
  for (const centre of [stay - 9, 835]) {
    const d = Math.min(8.9 - tab, 6.5 - Math.abs(y - centre));
    ink.line(d - 1, 2.7, 2, 0.88);
    ink.line(d - 2.2, 1, 2, 1.12);
  }
  return true;
}

const casual = ["Casual", "Minimal", "Neutral"];
const formal = ["Elegant", "Minimal", "Neutral"];
const midnight = ["#35374b", "#25283c"];
export const hose = {
  "Socks-Tabi": {
    label: "Foldover socks", draw: tabi, colors: ["#efeae0", "#dbd8d2", "#666079"],
    tags: ["Traditional", "Neutral", "Detailed"], range: [0, 185],
  },
  "Socks-Crew": {
    label: "Ribbed crew socks", draw: crew, colors: ["#eae6df", "#c0c3cc"],
    tags: ["Casual", "Cozy", "Neutral"], range: [0, 308],
  },
  "Socks-Knee": {
    label: "Knee socks", draw: knee, colors: ["#363d53", "#25283a"],
    tags: [...casual, "School"], range: [0, 480], family: "Socks-Knee",
  },
  "Socks-Stripe": {
    label: "Varsity socks", draw: (...args) => knee(...args, true),
    colors: ["#eeeae2", "#354969", "#bf5b49"], tags: ["Sporty", "Neutral", "School"],
    range: [0, 480], family: "Socks-Knee",
  },
  "Socks-High": {
    label: "Thigh highs", draw: high, colors: midnight, tags: formal, range: [0, 680],
    family: "Socks-High",
  },
  "Socks-Pearl": {
    label: "Pearl stockings", draw: pearl, colors: ["#ebe3d9", "#885162", "#c8a06b", "#cbbfcb"],
    tags: ["Feminine", "Fantasy", "Detailed", "Elegant"], range: [0, 680], family: "Socks-High",
  },
  "Socks-Tights": {
    label: "Opaque tights", draw: tights, colors: ["#333543", "#262737"],
    tags: formal, range: [0, 940], family: "Socks-Tights",
  },
  "Socks-Suspender": {
    label: "Suspender stockings", draw: suspender, colors: [...midnight, "#cfaf7a"],
    tags: ["Elegant", "Alternative", "Detailed"], range: [0, 918], family: "Socks-Tights",
  },
};
