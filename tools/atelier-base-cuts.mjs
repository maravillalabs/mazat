import { cinch, linen } from "./atelier-base-linen.mjs";
import { emberHose, hose } from "./atelier-base-hose.mjs";
import { suit } from "./atelier-unitard.mjs";

// The production maps and their wardrobe tiles must select the same
// drawings and staging directory. Keep the separate batches independent.
export function collection(args) {
  const unitard = args.includes("--unitard"), detail = args.includes("--detail");
  if (unitard && detail) throw Error("Choose --unitard or --detail.");
  const styles = unitard ? suit : detail ? { ...cinch, ...emberHose } : { ...linen, ...hose };
  const folder = unitard ? "atelier-unitard" : detail ? "atelier-base-detail" : "atelier-base";
  const stage = file => new URL("../exports/" + folder + "/" + file, import.meta.url);
  const names = args.filter(k => k !== "--unitard" && k !== "--detail");
  const ids = names.length ? names : Object.keys(styles);
  for (const id of ids)
    if (!Object.hasOwn(styles, id)) throw Error("Unknown base drawing " + id);
  return { unitard, styles, stage, ids, all: !names.length };
}
