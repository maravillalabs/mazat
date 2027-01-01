import { customColor, makeupSettings } from "./cosmetics.js";
import presets from "./presets.json" with { type: "json" };
import features from "./features.json" with { type: "json" };
import cuts from "./hair/cuts.json" with { type: "json" };

export const detailed = "AnimeDetailed";
export const hairMotions = {
  auto: "Auto", off: "Off", subtle: "Subtle", natural: "Natural", expressive: "Expressive", dynamic: "Dynamic",
};
export const eyeShapes = ["Soft", "Almond", "Round", "Sharp", "Feline", "Hooded", "Base"];
export const designs = {
  eye: eyeShapes.map((name) => ({ id: name.toLowerCase(), name })),
  ...features,
};
export const fullCuts = new Map(cuts.map((row) => [row.id, row]));

// Palette names stay stable in saved projects. A custom dye takes the
// same path as a swatch, including matched brows, scalp and facial hair.
export function hairSwatch(palette, value) {
  if (!customColor(value)) return palette.find(item => item.label === value);
  const color = value.toLowerCase();
  // PS2 has extra color grading for a couple of palette entries.
  return palette.find(item => item.color?.toLowerCase() === color) ?? { label: color, color };
}
// Keep retired full-cut selectors readable on every native build.
const previousCuts = new Map([
  ["AllHair-high-medium", "AllHair-high-short"],
  ["AllHair-3ca2030c14e052a4", "AllHair-229"],
  ["AllHair-9ea8c7a9062d1391", "AllHair-a5e131cedde06917"],
  ["AllHair-6663486c46780d87", "AllHair-9d94523aea539770"],
  ["AllHair-7bd28acb70063242", "AllHair-9d94523aea539770"],
  ["AllHair-99d0f2bc1a95ccf2", "AllHair-9d94523aea539770"],
  ["AllHair-a521431fa87c7624", "AllHair-d8ef7bb1655122d1"],
]);
export const canonicalCut = (id) => previousCuts.get(id) ?? id;

// Keep Auto in the project so a new cut can pick its own response.
export function hairMotionFor(id, setting = "auto") {
  if (id === "Bald") return "off";
  if (setting !== "auto") return setting;
  return fullCuts.get(canonicalCut(id)).motion;
}

export const detailGroups = {
  Female: presets.F,
  Male: presets.M,
};
export const detailedLimits = (key) =>
  key === "bust" ? [0, 700, 1] : key === "tone" ? [0, 100, 10] : [-100, 100, 1];

export function detailedDefaults(body, preset = "Athletic") {
  const female = body === "Female";
  return {
    preset,
    values: {},
    motion: female,
    head: "base",
    eye: female ? "almond" : "sharp",
    brow: female ? "dawn" : "saber",
    iris: female ? "kiln" : "lagoon",
    mouth: female ? "smile" : "quiet",
    hairMotion: "auto",
    saturation: 0,
    tips: "",
    reach: 0.6,
    shine: 100,
    fringe: 75,
  };
}

export function detailedSettings(body, input, hair) {
  const sex = body === "Female" ? "F" : "M";
  const valid = (x) => x && typeof x === "object" && !Array.isArray(x);
  if (input !== undefined && !valid(input)) throw Error("Invalid Anime settings.");
  const r = { ...detailedDefaults(body), ...input };
  if (r.skinColor !== undefined && r.skinColor !== "" && !customColor(r.skinColor))
    throw Error("Invalid Detailed skin color.");
  if (r.makeup !== undefined) r.makeup = makeupSettings(r.makeup);
  if (!Object.hasOwn(presets[sex], r.preset) || !valid(r.values)) throw Error("Unknown Anime physique.");
  const base = presets[sex][r.preset];
  for (const [key, x] of Object.entries(r.values)) {
    const [a, b, step] = detailedLimits(key);
    if (!Object.hasOwn(base, key) || !Number.isInteger(x) || x < a || x > b || x % step)
      throw Error("Invalid Detailed body control: " + key);
  }
  for (const [key, options] of Object.entries(designs))
    if (r[key] !== "base" && !options.some((x) => x.id === r[key]))
      throw Error("Unknown Detailed " + key + " design.");
  if (typeof r.hairMotion !== "string" || !Object.hasOwn(hairMotions, r.hairMotion))
    throw Error("Invalid hair motion.");
  if (typeof r.motion !== "boolean") throw Error("Invalid Detailed motion setting.");
  if (typeof r.tips !== "string" || (r.tips && hair && !hairSwatch(hair, r.tips)))
    throw Error("Unknown hair tip color.");
  for (const [key, maximum] of Object.entries({ reach: 1, saturation: 100, shine: 150, fringe: 100 }))
    if (!Number.isFinite(r[key]) || r[key] < 0 || r[key] > maximum)
      throw Error("Invalid Detailed hair control: " + key);
  return { ...r, sex, motion: sex === "F" && r.motion, values: { ...base, ...r.values } };
}

// A rig name and an AllHair selector both identify complete cuts.
export function fullCut(p) {
  return canonicalCut(p.locks?.AllHair || p.style);
}
export function detailedRender(p, body) {
  const base = body === "Female" ? "Yvette-Proto" : "Rimor";
  const cut = fullCut(p);
  const native = !cut.startsWith("AllHair-") && cut !== "Bald";
  // Both figures use the canonical face topology, including expression
  // deltas. A change of style must never write over the user's source rig.
  return {
    ...p,
    base,
    style: native ? cut : base,
    locks: { ...(native ? {} : { AllHair: cut }), ...(p.locks?.Base && { Base: p.locks.Base }) },
    rigPreset: "starter-" + body.toLowerCase(),
    detailed: detailedSettings(body, p.detailed),
  };
}
