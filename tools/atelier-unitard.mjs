// A seamless footed suit with an inset underarm strip, raglan seams and
// a short ribbed collar. Work in the common frame of both fitted rigs.
import { smooth, wave } from "./atelier-base-ink.mjs";

function unitard(ink, x, y, z) {
  const neck = 1296 - y - 5 * smooth((z + 32) / 61);
  if (neck < -0.5) return;

  // The side insert bends under the arm, then follows the lateral seam
  // down the leg. Keep the front and rear panels flat and unmarked.
  const arm = smooth((x - 105) / 47) * smooth((y - 1090) / 90);
  const height = 1202 + 9 * smooth((x - 204) / 220);
  const leg = smooth((820 - y) / 246);
  const sideAxis = -8 - 23 * leg + 9 * smooth((y - 774) / 270);
  const width = 19 - 8 * leg;
  const outer = smooth((x - 67) / 28) * smooth((y - 106) / 39);
  const body = Math.abs(z - sideAxis) - width + 54 * (1 - outer) + 60 * smooth((y - 1147) / 51);
  const under = (y - height) + 48 * smooth((x - 451) / 62);
  const seam = body + (under - body) * arm;

  const shoulder = 108 * (1 - Math.hypot(Math.max(0, 151 - x) / 108, Math.max(0, 1260 - y) / 123));
  const fold = smooth((y - 1104) / 58) * smooth((258 - x) / 67);
  const trim = 0.085 * fold * smooth(shoulder / 12);
  const panel = 0.157 * smooth(0.5 - seam);
  const glove = smooth((x - 506) / 3) * arm;
  const foot = smooth((117 - y) / 2);
  const shade = 1 - trim - panel - 0.075 * (glove + foot);
  ink.fill(neck, shade);

  if (Math.abs(seam) < 6) ink.welt(seam, 0, x * arm + y * (1 - arm));
  if (y > 1131 && x < 166)
    ink.welt(shoulder, 0, y);
  if (x > 460 && arm > 0.5) {
    const cuff = 507 - x;
    if (cuff >= -2) ink.trim(cuff, 16, 0, 0.86 - 0.033 * wave(y / 3.3));
  }
  if (y < 145) {
    const ankle = y - 117;
    if (ankle > -2) ink.trim(ankle, 14, 0, 0.87);
  }
  if (y > 1252) {
    const warp = Math.atan2(x, z + 11) * 38;
    ink.trim(neck, 28, 0, 0.89 - 0.05 * wave(warp / 3.75));
  }
  return true;
}

export const suit = {
  "InnerTop-Unitard": {
    label: "Full bodysuit", draw: unitard, colors: ["#ad2b43"],
    tags: ["Sporty", "Minimal", "Cool"], range: [-10, 1304],
  },
};