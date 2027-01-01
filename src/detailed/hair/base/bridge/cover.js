// Keep volume *between* locks inside a hat. A hard projection makes the
// surfaces of many different locks coincide and z-fight in the visible fringe.
// The envelope follows src/hats.js.
import { bounds, stream, syncBounds } from "../../../../fit.js";
import { materialRole } from "../../../../avatar.js";
import { fade, clamp } from "../curves.js";
import { seatBand } from "./headband.js";

function edge(kind, a) {
  const c = Math.cos(a);
  if (kind === "highcut" || kind === "maritime")
    return -30 - 23 * (1 - c) + (kind === "highcut" ? 46 : 61) * Math.sin(a) ** 6;
  if (kind === "flight" || kind === "riot") return -27 - 70 * clamp((0.88 - c) / 0.76);
  if (kind === "ach" || kind === "covered")
    return -32 - (1 - c) * 10 - 23 * fade(0.72, 0.33, c) - 10 * Math.max(0, -c);
  return 5;
}
function soften(x, cap, width) {
  const y = (x - cap + width) / width;
  return y < 0 ? x : cap - width + (width * y) / Math.hypot(1, y);
}
export function seatCover(model, hat, comms, optics, raised, hood = false, fittedHood = false) {
  if (!hat || hat === "none") return seatBand(model);
  const d = model.doc;
  const scalp = bounds(model, /_HairBack_/);
  const unit = scalp.max[0] / 96.1;
  const Y = scalp.max[1] - unit * (hat === "beanie" ? 82 : 72),
    Z = (scalp.max[2] + scalp.min[2]) * 0.5;
  const tilt = hat === "ranger" ? 0.105 : hat === "witch" ? 0.09 : 0.06;
  const ear = comms === "headset" || ["highcut", "covered", "flight", "riot"].includes(hat);
  const goggles = optics === "goggles" && !raised;
  const hair = d.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  if (!hair) return;
  const seen = new Set();
  for (const q of d.meshes[hair.mesh].primitives) {
    const idx = q.attributes.POSITION;
    if (seen.has(idx) || materialRole(d.materials[q.material].name) !== "hair") continue;
    seen.add(idx);
    const p = stream(model, idx);
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] / unit,
        z = (p[i + 2] - Z) / unit,
        h = (p[i + 1] - Y) / unit - tilt * z;
      const a = Math.abs(Math.atan2(x, z));
      const side = clamp((a - 0.62) / 0.48);
      let start = edge(hat, a) - 75;
      if (ear) start = Math.min(start, -85 - 101 * side);
      if (hat === "shemagh") start = -136 - 120 * side;
      if (goggles) start = Math.min(start, -150);
      if (h < start) continue;
      const weight = fade(start, start + 64, h);
      // The fitted crown turns down sooner over the temples. Keep the
      // quiff and buns tucked under that arc while letting the fringe out.
      const top = soften(h, fittedHood ? 78 : 84, 39);
      const limit = Math.sqrt(1 - (Math.max(0, top - 6) / (fittedHood ? 87 : 95)) ** 2);
      const seal = ear ? clamp((0.91 - Math.abs(Math.atan2(z, Math.abs(x)))) / 0.43) : 0;
      // In an open hood let the front locks come through the face opening.
      const free = hood && !goggles ? fade(1.07, 0.4, a) * fade(10, -62, h) : 0;
      const depth = goggles ? 108 : 122 + 17 * free;
      const r = Math.hypot(x / (109 - 16 * seal), z / depth) / limit;
      const k = r <= 0.84 ? 1 : 1 - weight * (1 - soften(r, 1, 0.16) / r);
      p[i] = x * k * unit;
      p[i + 1] = Y + (top + tilt * z * k) * unit;
      p[i + 2] = Z + z * k * unit;
    }
    syncBounds(d.accessors[idx], p);
  }
}
