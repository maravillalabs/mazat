import { detailGroups, detailed, detailedDefaults } from "./detailed/settings.js";
import { defaultPreset, physiques } from "./physiques.js";

// PS2 simplifies the classic sculpt after fitting. The two share a preset
// definition, while the detailed sculpt has its own controls and defaults.
export const physiqueFamilies = { [detailed]: detailGroups, Sculpt: physiques };

export function physiqueFor(p, body) {
  if (!body) return;
  const anime = p.build === detailed;
  if (!anime && p.build !== "Sculpt" && p.build !== "PS2") return;
  const family = anime ? detailed : "Sculpt";
  const input = anime ? p.detailed : p.sculpt;
  const preset = input?.preset ?? (anime ? detailedDefaults(body).preset : defaultPreset(body));
  const choices = physiqueFamilies[family][body];
  if (!Object.hasOwn(choices, preset)) return;
  return { key: family + "." + body + "." + preset, preset, defaults: choices[preset], values: input?.values };
}

// Missing legacy controls mean zero. Tone controls a painted map only.
// Keep the canonical form independent of JSON property order.
export function proportions(values) {
  return Object.entries(values)
    .filter(([key, value]) => key !== "tone" && value !== 0)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
