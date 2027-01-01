import { pattern } from "./atelier-tops-cut.mjs";
import { sewWaistcoat } from "./atelier-tops-gala.mjs";
import { sewTunic } from "./atelier-tops-jade.mjs";
import { sewTrench } from "./atelier-tops-trench.mjs";
import { sewRacer } from "./atelier-tops-race.mjs";
import { sewSoccer } from "./atelier-tops-soccer.mjs";
import { sewDuty } from "./atelier-tops-duty.mjs";
import { sewUniform } from "./atelier-tops-uniform.mjs";
import { sewIsland } from "./atelier-tops-island.mjs";
import { sewHoops } from "./atelier-tops-basketball.mjs";
import { sewLilac, drape } from "./atelier-tops-lilac.mjs";
import { sewKnit } from "./atelier-tops-knit.mjs";
import { sewStreet } from "./atelier-tops-street.mjs";
import { sewBlouse } from "./atelier-tops-blouse.mjs";
import { sewCoat } from "./atelier-tops-coat.mjs";
import { sew } from "./atelier-tops-sew.mjs";
import { blank } from "./atelier-tee-mesh.mjs";
import { half, mix, range, halter } from "./atelier-tops-pattern.mjs";

function sewHalter(loom, male) {
  const d = halter(male);
  const { patch, rims } = loom;
  const W = 22, H = 23, L = 24;
  const band = [0, 0.15, 0.5, 0.85, 1];
  for (const sign of [-1, 1]) {
    for (const front of [true, false]) {
      const invert = front === (sign > 0);
      const dir = front ? sign : -sign;
      const panel = u => (front ? 512 : 1536) + dir * 480 * u;
      patch(W, H, invert, (i, j) => {
        const u = i / W, v = j / H;
        return [d.upper(u, v, front, sign), panel(u), 32 + 456 * v];
      });
      const lower = patch(W, L, invert, (i, j) => {
        const u = i / W, v = j / L;
        return [d.lower(u, v, front, sign), panel(u), 488 + 752 * v];
      });
      rims.push({ rows: lower, flip: invert, width: 1.65, dv: 15 });

      const arm = patch(H, band.length - 1, !invert, (i, j) => {
        const v = i / H, t = band[j];
        const x = (sign > 0 ? 512 : 1536) + 480 * (front ? -1 : 1) * (1 - v);
        return [d.binding(v, t, front, sign), x, 1650 + 64 * t];
      });
      rims.push({ rows: arm, flip: !invert, width: 2.4, dv: 28 });

      const a = d.angle(front);
      const angles = [
        ...range(W).map(i => a * i / W),
        ...band.slice(1).map(t => a + 0.15 * t),
        ...range(8).slice(1).map(i => mix(a + 0.15, half, i / 8)),
      ];
      const neck = patch(angles.length - 1, 8, !invert, (i, j) => {
        const t = j / 8, u = angles[i] / half;
        const x = 1024 + sign * 480 * (front ? u : 2 - u);
        return [d.roll(angles[i], t, front, sign), x, 1360 + 160 * t];
      });
      rims.push({ rows: neck, flip: !invert, width: 2.5, dv: 23 });
    }
  }
}

export function garment(doc, male, key) {
  const armBlend = key === "Lilac" ? drape : null;
  const loom = blank(doc, male, { longSleeves: true, tails: key === "Trench", armBlend });
  if (key === "Iris") sewHalter(loom, male);
  else if (key === "Gala") sewWaistcoat(loom, pattern(male, key));
  else if (key === "Jade") sewTunic(loom, pattern(male, key));
  else if (key === "Trench") sewTrench(loom, pattern(male, key));
  else if (key === "Apex") sewRacer(loom, pattern(male, key));
  else if (key === "Striker" || key === "Slugger") sewSoccer(loom, pattern(male, key));
  else if (key === "Scout") sewDuty(loom, pattern(male, key));
  else if (key === "Badge" || key === "Court") sewUniform(loom, pattern(male, key));
  else if (key === "Lagoon") sewIsland(loom, pattern(male, key));
  else if (key === "Hoops") sewHoops(loom, pattern(male, key));
  else if (key === "Lilac") sewLilac(loom, pattern(male, key));
  else if (key === "Loom" || key === "Scholar") sewKnit(loom, pattern(male, key));
  else if (key === "Cloud" || key === "Rally") sewStreet(loom, pattern(male, key));
  else if (key === "Rose" || key === "Tide") sewBlouse(loom, pattern(male, key));
  else if (key === "Prefect") sewCoat(loom, pattern(male, key));
  else sew(loom, pattern(male, key));
  return loom.finish();
}
