import { encode } from "fast-png";
import { chart, measure, paint } from "./atelier-base-chart.mjs";
import { Ink } from "./atelier-base-ink.mjs";
import { linen } from "./atelier-base-linen.mjs";

// Both the shell baker and the lining preview must publish the same rows.
// The fitted hardware stays shared with the outer carrier where one exists.
export const liningFile = "InnerTop-RibCharcoal.png";
export const linedStyles = {
  SoftArmor: ["Lined soft armor", ["Neutral", "Minimal"]],
  PlateCarrier: ["Lined plate carrier", ["Detailed"]],
  LoadedCarrier: ["Lined loaded carrier", ["Detailed", "Statement"]],
};

export async function drawLining() {
  const { draw, range } = linen["InnerTop-Rib"];
  const mesh = await measure(), surface = chart(mesh);
  const art = paint(surface, draw, new Ink(["#242732"]), ...range);
  const png = encode(art, { zlib: { level: 9 } });
  return { mesh, surface, art, png };
}

export function linedArmor(name, shell) {
  const id = "InnerTop-Lined" + name;
  const [label] = linedStyles[name];
  const zone = { ...shell.zone, key: id + ".0" };
  const dyes = shell.dyes.map(({ key, color }) => ({
    key: key.replace(shell.id, id), color,
  }));
  return { id, label, slot: "InnerTop", mask: shell.mask, layers: [liningFile],
    parts: shell.parts, zone, dyes };
}
