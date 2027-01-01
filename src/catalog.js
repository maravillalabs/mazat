import { detailed, detailedDefaults, detailedSettings, designs, fullCut, fullCuts, hairSwatch } from "./detailed/settings.js";
import { customColor } from "./detailed/cosmetics.js";
import { printFile } from "./patterns.js";
import { validateTraits } from "./traits.js";
import { builds, defaultPreset, sculptSettings } from "./physiques.js";
import { shadingFor } from "./shading.js";
export const cast = [
  {
    id: "Ella",
    name: "Ella",
    body: "Female",
    style: "Waves",
    outfit: "Redline",
    tone: 4,
    color: "Light Blue",
    background: "#acdbf2",
  },
  {
    id: "Rimor",
    name: "Rimor",
    body: "Male",
    style: "Side part",
    outfit: "High court",
    tone: 26,
    color: "Black",
    background: "#aec1ec",
  },
  {
    id: "Astrid",
    name: "Astrid",
    body: "Female",
    style: "Layered crop",
    outfit: "Pathfinder",
    tone: 9,
    color: "White",
    background: "#e0c6ad",
  },
  {
    id: "Yvette-Proto",
    name: "Yvette",
    body: "Female",
    style: "High bun",
    outfit: "Solar racing",
    tone: 24,
    color: "Dark Purple",
    background: "#f3c484",
  },
  {
    id: "Raya",
    name: "Raya",
    body: "Female",
    style: "Blunt bob",
    outfit: "Onyx",
    tone: 2,
    color: "Black",
    background: "#e6b6d7",
  },
  {
    id: "Samira",
    name: "Samira",
    body: "Female",
    style: "Wolf cut",
    outfit: "Wayfarer",
    tone: 13,
    color: "Dark Brown",
    background: "#bcdfd0",
  },
  {
    id: "Tio",
    name: "Tio",
    body: "Male",
    style: "Short fringe",
    outfit: "Island shirt",
    tone: 20,
    color: "Cool Gray",
    background: "#c5d4f8",
  },
];
export const findModel = (id) => cast.find((x) => x.id === id);
export const browStyles = designs.brow.filter(row => row.mask);
export const brows = browStyles.map(row => row.mask);
// Preserve the nearest silhouette when opening a pre-vector mask.
const browAliases = new Map([
  [101, 201], [110, 209], [115, 205], [121, 203],
  [126, 201], [130, 207], [133, 203], [145, 205],
  [148, 211], [151, 201], [153, 204], [156, 206],
]);
export const currentBrow = id => browAliases.get(id) ?? id;
// A saved zero means "the face's default". The same two original masks are
// embedded in the prepared templates so offline and modular builds agree.
export const fittedBrow = p => currentBrow(p.brow) ||
  (findModel(p.base)?.body === "Male" ? 207 : 201);
export const irises = ["Yvette", "Rimor", "Ella", "Raya", "Samira", "Astrid"];
export const features = {
  eyeSize: "Eye size",
  spacing: "Eye spacing",
  tilt: "Outer corner",
  browHeight: "Brow height",
  browAngle: "Brow angle",
  jaw: "Jaw width",
  chin: "Chin length",
  nose: "Nose depth",
  mouth: "Mouth width",
  shoulders: "Shoulders",
  bust: "Bust",
  waist: "Waist",
  hips: "Hips",
  thighs: "Thighs",
  hairLength: "Length",
  hairVolume: "Volume",
};
export const starterWear = {
  Tops: "Tops-Crew",
  Bottoms: "Bottoms-Tailored",
  Shoes: "Shoes-Kickflip",
};
// Reserved IDs keep saved projects stable when the numbered library grows.
export const fantasyTones = [
  [101, "#f4ebff"],
  [102, "#d1b9ee"],
  [103, "#ad83d0"],
  [104, "#8663aa"],
  [105, "#594584"],
  [106, "#382d55"],
  [107, "#d9f6f5"],
  [108, "#98ddee"],
  [109, "#72b3dd"],
  [110, "#5977b1"],
  [111, "#405083"],
  [112, "#273655"],
  [113, "#daf6c0"],
  [114, "#98d9b8"],
  [115, "#5eb9ac"],
  [116, "#55876f"],
  [117, "#8a9f55"],
  [118, "#495d39"],
  [119, "#f9bee1"],
  [120, "#df809c"],
  [121, "#bf5057"],
  [122, "#843641"],
  [123, "#949aad"],
  [124, "#474b59"],
].map(([value, color]) => ({ value, color, label: color }));

export function skinFor(lib, tone) {
  const tint = fantasyTones.find((s) => s.value === tone);
  if (tint && lib.skins[7]) return { ...lib.skins[7], ...tint, fantasy: true };
  return lib.skins[tone - 1];
}
export const naturalLip = "#743a3e";
export function project(id, blank = false) {
  const m = findModel(id);
  return {
    version: 1,
    ...(m ? {
      build: "Sculpt",
      rigPreset: blank ? "starter-" + m.body.toLowerCase() : "",
      shading: { preset: "Anime" },
    } : {}),
    name: blank ? "Untitled character" : m?.name || "Imported character",
    base: id,
    outfit: id,
    style: id,
    tone: m ? (blank ? 8 : m.tone) : 0,
    hair: m ? (blank ? "Black" : m.color) : "",
    iris: "",
    eyeColor: "",
    lip: m ? naturalLip : "",
    brow: 0,
    browColor: m ? "hair" : "",
    wear:
      m && blank
        ? {
            InnerBottom:
              m.body === "Male" ? "InnerBottom-Trunk" : "InnerBottom-Brief",
            InnerTop: m.body === "Male" ? "InnerTop-Rib" : "InnerTop-Band",
            ...starterWear,
          }
        : {},
    locks: {},
    values: {},
    tints: blank && m?.body === "Male" ? { "InnerTop-Rib.layer": "#ffffff" } : {},
    textures: {},
  };
}
export function sculptStarter(id) {
  const p = project(id, true);
  const body = findModel(id).body;
  const male = body === "Male";
  p.build = "Sculpt";
  p.sculpt = { preset: defaultPreset(body) };
  p.wear = {
    InnerBottom: p.wear.InnerBottom,
    InnerTop: p.wear.InnerTop,
    ...(male ? {} : { Tops: "Tops-Iris" }),
    Bottoms: "Bottoms-Denim",
    Shoes: "Shoes-Kickflip",
  };
  p.tone = male ? 21 : 15;
  p.hair = male ? "Dark Brown" : "Medium Brown";
  p.locks = { AllHair: male ? "AllHair-79e95dc780163479" : "AllHair-223" };
  p.iris = male ? "Rimor" : "Samira";
  p.eyeColor = male ? "#538d88" : "#b36a2a";
  p.tints["Bottoms-Denim.0.primary"] = "#31374f";
  return p;
}
export function detailedStarter(id) {
  const p = sculptStarter(id);
  const body = findModel(id).body;
  p.build = detailed;
  p.shading = { preset: "AAA Anime" };
  p.detailed = detailedDefaults(body);
  delete p.tints["Bottoms-Denim.0.primary"];
  if (body === "Female") p.locks = { AllHair: "AllHair-a5e131cedde06917" };
  p.eyeColor = "";
  return p;
}
export function validate(p, lib) {
  if (
    !p ||
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    p.name.length > 90
  )
    throw Error("Choose a valid .avatar.json character project.");
  if (p.textureLayouts !== undefined &&
      (!p.textureLayouts || typeof p.textureLayouts !== "object" ||
       Array.isArray(p.textureLayouts) || Object.values(p.textureLayouts).some(v => v !== 2)))
    throw Error("Invalid project field: textureLayouts");
  if (p.patterns !== undefined) {
    if (!p.patterns || typeof p.patterns !== "object" || Array.isArray(p.patterns))
      throw Error("Invalid project field: patterns");
    for (const [id, name] of Object.entries(p.patterns)) printFile(id, name);
  }
  for (const key of ["tints", "textures", "values"])
    if (!p[key] || typeof p[key] !== "object" || Array.isArray(p[key]))
      throw Error("Invalid project field: " + key);
  if (
    ![p.iris, p.hair, p.eyeColor].every((s) => typeof s === "string") ||
    (p.browColor !== undefined && typeof p.browColor !== "string") ||
    !Number.isInteger(p.brow)
  )
    throw Error("Invalid appearance settings.");
  for (const field of ["wear", "locks"])
    if (
      p[field] !== undefined &&
      (!p[field] ||
        typeof p[field] !== "object" ||
        Array.isArray(p[field]) ||
        Object.values(p[field]).some((v) => typeof v !== "string"))
    )
      throw Error("Invalid parts");
  if (
    p.build !== undefined &&
    ((!builds.includes(p.build) && p.build !== "Sculpt" && p.build !== "Hoyo-like") || p.base === "import")
  )
    throw Error("Choose a supported starter build.");
  if (p.base === "import") {
    if (
      typeof p.source !== "string" ||
      !p.source ||
      p.outfit !== "import" ||
      p.style !== "import"
    )
      throw Error("The project needs its embedded source model.");
  } else if (
    !findModel(p.base) ||
    (p.outfit !== "none" &&
      findModel(p.outfit)?.body !== findModel(p.base).body) ||
    !findModel(p.style)
  )
    throw Error("Unknown starter or incompatible outfit.");
  if (p.build === detailed || p.detailed !== undefined) {
    if (p.base === "import") throw Error("Anime requires a Mazat starter.");
    detailedSettings(findModel(p.base).body, p.detailed, lib.hair);
    if (p.build === detailed && p.outfit !== "none" && !Object.keys(p.wear || {}).length)
      throw Error("Anime needs fitted clothes. Choose wardrobe pieces or set outfit to none.");
  }
  if (p.base !== "import" && fullCut(p) !== "Bald" && !fullCuts.has(fullCut(p)))
    throw Error("Choose a complete hairstyle.");
  validateTraits(p);
  if (p.preserveFullBody !== undefined && typeof p.preserveFullBody !== "boolean")
    throw Error("Invalid body export setting.");
  if (p.preserveFullBody && (p.base === "import" ||
      (p.outfit !== "none" && !Object.keys(p.wear ?? {}).length)))
    throw Error("Use a fitted Mazat project to preserve the full body.");
  if (p.nipples !== undefined && typeof p.nipples !== "boolean")
    throw Error("Invalid body detail setting.");
  if (p.sculpt !== undefined) {
    if (p.base === "import") throw Error("Sculpt requires a fitted starter.");
    sculptSettings(findModel(p.base).body, p.sculpt);
  }
  if (p.tone !== 0 && (!Number.isInteger(p.tone) || !skinFor(lib, p.tone)))
    throw Error("Unknown skin tone.");
  if (p.skinColor !== undefined && (!customColor(p.skinColor) || !lib.skins[7]))
    throw Error("Invalid custom skin color.");
  if (p.hair && !hairSwatch(lib.hair, p.hair))
    throw Error("Unknown hair color.");
  if (
    (p.iris && !irises.includes(p.iris)) ||
    (p.brow && !brows.includes(currentBrow(p.brow)))
  )
    throw Error("Unknown face texture.");
  for (const [key, v] of Object.entries(p.values))
    if (
      !Object.hasOwn(features, key) ||
      !Number.isFinite(v) ||
      Math.abs(v) > 100
    )
      throw Error("Invalid shape control: " + key);
  const browTint = p.browColor === "hair" ? "" : p.browColor;
  for (const value of [p.eyeColor, browTint, p.lip, ...Object.values(p.tints)])
    if (value && !/^#[\da-f]{6}$/i.test(value)) throw Error("Invalid swatch.");
  shadingFor(p);
  return p;
}
