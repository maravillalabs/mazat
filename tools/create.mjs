import { catalogRows, listPieces, pieceArgs } from "./pieces.mjs";
import { assetId, readProjectIds, storedProject } from "../src/asset-ids.js";
import { findArgs, findAssets, tagNames } from "./find.mjs";
import { prints, printCuts, printHats } from "../src/patterns.js";
import { traits } from "../src/traits.js";
import { wearEntries } from "../src/sides.js";
import { sidedHeadpieces } from "../src/signature-head-data.js";
import {
  builds,
  physiques,
  sculptLabels,
  sculptGroups,
  defaultPreset,
} from "../src/physiques.js";
import { hairStyle, hairColors, normalizeHair } from "../src/hair.js";
import { defaultTints, restoreOutfit, wardrobeCatalog, fabrics } from "../src/wardrobe.js";
import { visiblePresets as presets, ranges, shadowColors, exportShader, shaderName, shadingFor } from "../src/shading.js";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { templates, fromTemplate } from "../src/templates.js";
import {
  cast,
  browStyles,
  irises,
  features,
  project,
  sculptStarter,
  detailedStarter,
  fantasyTones,
} from "../src/catalog.js";
import { detailed, detailedDefaults, detailedLimits, detailGroups, designs, fullCuts, hairMotions } from "../src/detailed/settings.js";
import { cosmeticChoices, cosmeticStrengths, cosmeticColors, makeupDefaults, looks } from "../src/detailed/cosmetics.js";
import { compose } from "../src/compose.js";
import { readAvatar, projectSource, detailedHairReport } from "../src/avatar.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const library = path.join(root, "public", "library");
async function index() {
  try {
    return JSON.parse(await readFile(path.join(library, "index.json"), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { importOnly: true, skins: [], hair: [] };
  }
}
// Preserve the full catalog when no fields are requested. Agents can read a
// smaller section by its ordinary JSON path, without loading it into chat.
export async function availableOptions(fields = []) {
  const data = await catalog();
  if (!fields.length || data.importOnly) return data;
  return Object.fromEntries(fields.map(field => {
    let value = data;
    for (const key of field.split(".")) {
      if (value == null || typeof value !== "object" || !Object.hasOwn(value, key))
        throw Error("Unknown option " + field + ". Top-level fields include " + Object.keys(data).join(", "));
      value = value[key];
    }
    return [field, value];
  }));
}

function presetIds(family, body, group) {
  return Object.fromEntries(Object.keys(group).map(name => [name, assetId("physique", [family, body, name].join("."))]));
}

async function catalog() {
  const lib = await index();
  if (lib.importOnly)
    return {
      importOnly: true,
      templates: [],
      rigs: [],
      fabrics,
      features,
      shading: { presets, ranges, shadowColors },
      usage:
        "Use inputVrm with a path to a self-contained VRM 1.0. Inspect that file for material indices before choosing tints. Starters require a local library.",
    };
  // Legacy prints can still be loaded by ID on existing characters.
  const current = new Set((await catalogRows()).filter(r => r.parts && !r.hidden).map(r => r.id));
  const rigs = cast.map(({ id, body, style, tone, color }) => ({
    id,
    body,
    style: hairStyle({ id, label: style }).label,
    tone,
    hair: color,
  }));
  const templateRows = templates.map(({ id, name, recipe }) => ({
    id,
    name,
    body: cast.find((x) => x.id === recipe.base).body,
    preview: "templates/" + id + "-full.webp",
    ...fromTemplate(id),
  }));
  const placement = {
    position: ["low", "standard", "high"],
    scale: "Integer 80–120 percent",
    usage: "For pins, clips, bows, ribbons and ornaments only. Use headpiecePairFit for the opposite item.",
  };
  const colors = "Optional primary, secondary and tertiary #RRGGBB.";
  return {
    builds,
    tags: tagNames,
    templateIndex: templateRows.map(({ id, body, build, shading, detailed: face, sculpt, preview }) => ({
      id, body, build, preview,
      ...(build === detailed ? { preset: face.preset } : build === "PS2" ? { preset: sculpt.preset } : {}),
      shading: build === "PS2" ? "PS2" : shaderName(shading.preset),
    })),
    detailed: {
      usage:
        "Anime uses build AnimeDetailed with AAA Anime shading by default. See examples/anime-detailed.json. Put preset, absolute values, eye, iris, brow and mouth IDs inside detailed. Pick one styles entry. Use locks.AllHair for AllHair- IDs or Bald. For rig IDs set style and empty locks. Use palette names or #RRGGBB for hair and detailed.tips. detailed.saturation runs from Natural at 0 to Classic at 100. Set detailed.skinColor to #RRGGBB. Keep detailed.hairMotion on auto to follow the cut. Copying styles[].hairMotion selects a fixed strength. detailed.motion controls female body springs separately.",
      designs,
      hairMotions,
      makeup: {
        usage: "Set detailed.makeup to individual controls, or copy a look's makeup and set the top-level lip hex. Colors take #RRGGBB. Use an empty string for original lash or liner ink. Omit options to keep the base appearance.",
        choices: cosmeticChoices,
        colors: Object.keys(cosmeticColors),
        ranges: Object.fromEntries(Object.keys(cosmeticStrengths).map((k) => [k, [0, 100]])),
        defaults: makeupDefaults,
        looks,
      },
      styles: [...fullCuts.values()].filter((c) => !c.alt).map(({ id, label, motion }) => ({ id, label, hairMotion: motion })),
      controls: { saturation: [0, 100], shine: [0, 150], fringe: [0, 100], reach: [0, 1] },
      ...Object.fromEntries(
        Object.entries(detailGroups).map(([body, presets]) => [
          body,
          {
            defaults: detailedDefaults(body),
            presets,
            presetIds: presetIds(detailed, body, presets),
            ranges: Object.fromEntries(Object.keys(presets.Athletic).map((k) => [k, detailedLimits(k)])),
          },
        ]),
      ),
    },
    sculpt: {
      labels: sculptLabels,
      usage:
        "Use for PS2 and older Sculpt projects only. New characters default to Athletic. Choose sculpt.preset and supply optional absolute overrides in sculpt.values from -100 to 100. Standard body sliders remain saved for other builds.",
      ...Object.fromEntries(
        Object.keys(physiques).map((body) => [
          body,
          {
            default: defaultPreset(body),
            presets: physiques[body],
            presetIds: presetIds("Sculpt", body, physiques[body]),
            groups: sculptGroups(body),
          },
        ]),
      ),
    },
    templates: templateRows,
    rigs,
    fabrics,
    patterns: {
      pieces: printCuts.filter(id => current.has(id)),
      hat: printHats,
      choices: Object.fromEntries(Object.entries(prints).map(([k, [label]]) => [k, label])),
      usage:
        'Set patterns by equipped piece ID, e.g. {"Tops-Recon":"tiger","hat":"tiger"}. Omit for the original fabric.',
    },
    preserveFullBody:
      "Optional boolean for fitted characters. Set true to keep all skin beneath clothes in the VRM. This can expose clipping in motion.",
    fittedParts:
      "Start with --find or find_assets. Merge selected set fields by slot. A new wear replaces the whole outfit. For clothing finishes and dye keys use --pieces ID --details or list_pieces. Use that finish's dyes[].key in tints or textures. materials[].key edits a whole surface. Keep textureLayouts and existing artwork when editing. Every native build uses one complete cut or Bald. For mixed pairs and placement see examples/asymmetric.json.",
    shading: {
      presets,
      ranges,
      shadowColors,
      usage:
        'Use shading: { preset: "AAA Anime" } with optional control overrides. Use a Mazat integration kit for the target renderer and check its light against the reference PNG.',
    },
    skinTones: lib.skins.map((s, i) => [i + 1, s.color]),
    fantasySkinTones: fantasyTones.map(({ value, color }) => [value, color]),
    skinColor: "Optional #RRGGBB override for Chibi, PS2 and imported models with skin controls. For Anime use detailed.skinColor. Clear the override to restore tone.",
    eyeColor: "Optional #RRGGBB. Clear to an empty string for the selected iris palette.",
    browColor: 'Use "hair" to follow the hairstyle, #RRGGBB to override, or an empty string for the source color.',
    lip: "Optional top-level #RRGGBB. Use the matching lip when applying a makeup look.",
    tints: "Map a fitted dye or surface key to #RRGGBB. Use --pieces ID --details for the equipped finish.",
    textures: "Map a fitted key or inspected inputVrm material index to a UV-matched base64 PNG without a data URL prefix.",
    textureLayouts: "Keep existing markers on edits. Omit on new briefs to use current panels.",
    eyewearSide: ["left", "right"],
    eyewearColors: colors + " Secondary tints the lenses. Use eyewearSide for patch, medical or monocle.",
    coveringColors: colors,
    hatColors: colors,
    earColors: colors,
    sides: {
      values: ["left", "right", "both"],
      slots: ["AccessoryArm", "AccessoryBand", "AccessoryShoulder", "AccessoryLeg", "AccessorySide", "AccessoryCharm", "Socks", "headpiece", "earrings"],
      headpiece: sidedHeadpieces,
      usage: "Use the wearer's side. Check sideKey from --find or sides from --pieces ID --details. Keep tights with a shared waistband together.",
    },
    pairs: "Set an opposite item with the same slot key. Use a different ID. The first item defaults to left. Example: earrings = cuff, pairs.earrings = stud.",
    headpieceColors: colors + " Use headpiecePairColors for the other item.",
    headpiecePairColors: colors,
    headpieceFit: placement,
    headpiecePairFit: placement,
    earringsColors: colors + " Use earringsPairColors for the other item.",
    earringsPairColors: colors,
    ...Object.fromEntries(Object.entries(traits).map(([k, v]) => [k, ["none", ...Object.keys(v)]])),
    toenails: "none or #RRGGBB",
    hair: hairColors(lib.hair).map((h) => h.label),
    brows: browStyles.map(row => row.mask),
    browStyles: Object.fromEntries(browStyles.map(({ name, mask }) => [name, mask])),
    irises,
    features,
    usage:
      "To edit your own model, supply inputVrm with a VRM 1.0 file path instead of a starter. Set template to a template id and override individual fields. Set body to Female or Male for a plain starter. Plain starters default to AnimeDetailed (Anime) with AAA Anime shading. Templates keep their authored build. Use AnimeDetailed for makeup and detailed face designs. Every native build supports complete cuts with motion. Use --list templateIndex for starters, --list tags for the vocabulary and --find or MCP find_assets for compact matches. For mixed pairs keep the primary item under wear or the relevant trait and put only the opposite ID in pairs. See examples/asymmetric.json. Set build to PS2 for faceted geometry and retro lighting. Set build to Chibi for compact proportions and mobile VRM export. All share the wardrobe. Use rig IDs for base and style (hair mesh). Choose clothing with wear and list_pieces. Use Onepiece for a dress or costume. Use a tone number from skinTones or fantasySkinTones. Set hair to a palette label or #RRGGBB. Use hex for eyeColor, lip and browColor, or set browColor to hair to match. Use values from -100 to 100. For Chibi and PS2 use an iris name and a brow number from browStyles. tints maps material keys to hex. Use hat for headwear and hatColors to override primary, secondary and tertiary colors as #RRGGBB. Use optics with ach, highcut, covered or maritime. Set opticsRaised to true to stow. Choose comms for headset, earpiece or none. Use eyewear and covering separately, with optional eyewearColors and coveringColors as for hats. Set eyewearSide to left or right for patch, medical or monocle. Stow optics with eyewear or gas mask. Set paintStrength from 0 to 100 for camo or grime. With ears, earColors accepts primary (fur), secondary (inner ear) and tertiary (tuft) as #RRGGBB.",
  };
}
// Keep legacy project and bundled outfit defaults when a build is omitted.
function briefBuild(input) {
  if (input.build || input.version || input.inputVrm || input.base === "import")
    return input.build;
  if (input.template !== undefined)
    return templates.find(t => t.id === input.template)?.recipe.build;
  const legacy = (input.sculpt && !input.detailed) ||
    (input.base && !input.outfit && !input.wear) ||
    Object.keys(input.locks ?? {}).some(key => key !== "AllHair") ||
    (input.outfit && input.outfit !== "none" && !input.wear);
  return legacy ? "Sculpt" : detailed;
}

export async function renderCharacter(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Expected a JSON object.");
  const build = briefBuild(input);
  // Short briefs can supply a physique UUID without an explicit rig.
  const starter = input.body === "Male" ? "Rimor" : "Yvette-Proto";
  const initial = input.template === undefined ? null : fromTemplate(input.template);
  const { body, template, inputVrm, ...options } = readProjectIds(input, initial?.base ?? starter);
  // Validate before merging defaults so invalid fields cannot silently disappear.
  if (options.shading !== undefined) shadingFor(options);
  const lib = await index();
  if (inputVrm !== undefined) {
    if (
      typeof inputVrm !== "string" ||
      !inputVrm.toLowerCase().endsWith(".vrm") ||
      body ||
      template !== undefined ||
      options.base ||
      options.source
    )
      throw Error("Supply one VRM file without a starter or another source.");
    options.base = "import";
    options.source = Buffer.from(
      projectSource(await readFile(path.resolve(root, inputVrm))),
    ).toString("base64");
  } else if (options.base === "import" && typeof options.source === "string") {
    options.source = Buffer.from(
      projectSource(Buffer.from(options.source, "base64")),
    ).toString("base64");
  }
  if (
    lib.importOnly &&
    (options.base !== "import" ||
      template !== undefined ||
      body ||
      options.iris ||
      options.brow ||
      options.hair ||
      options.tone ||
      options.skinColor)
  )
    throw Error(
      "The local asset library is unavailable. Supply an inputVrm path to edit a VRM 1.0 file.",
    );
  if (body && !["Female", "Male"].includes(body))
    throw Error("Choose Female or Male.");
  // Full saved projects, old modular hair and bundled outfits use their
  // original build. New briefs and preset templates use the public styles.
  if (!input.version && template === undefined && options.base !== "import") {
    options.build ??= build;
    if (options.build === detailed) options.shading = { preset: "AAA Anime", ...options.shading };
  }
  const useSculptStarter =
    template === undefined &&
    ["PS2", "Sculpt", detailed].includes(options.build ?? "Sculpt") &&
    !options.base &&
    !options.wear &&
    !options.outfit;
  const recipe =
    template !== undefined
      ? initial
      : useSculptStarter
        ? options.build === detailed
          ? detailedStarter(starter)
          : sculptStarter(starter)
        : project(options.base ?? starter, !options.base);
  if (body && cast.find((m) => m.id === recipe.base)?.body !== body)
    throw Error("Base does not match the requested body.");
  for (const key of Object.keys(options))
    if (
      !Object.hasOwn(recipe, key) &&
      key !== "shading" &&
      key !== "skinColor" &&
      key !== "sculpt" &&
      key !== "detailed" &&
      key !== "textureLayouts" &&
      key !== "patterns" &&
      !Object.hasOwn(traits, key) &&
      key !== "earColors" &&
      key !== "hatColors" &&
      !["sides", "pairs", "headpieceColors", "headpiecePairColors", "headpieceFit", "headpiecePairFit", "earringsColors", "earringsPairColors"].includes(key) &&
      key !== "opticsRaised" &&
      key !== "eyewearColors" &&
      key !== "eyewearSide" &&
      key !== "coveringColors" &&
      key !== "paintStrength" &&
      key !== "toenails" &&
      key !== "nipples" &&
      key !== "preserveFullBody" &&
      !(key === "source" && recipe.base === "import")
    )
      throw Error("Unknown field: " + key);
  if (
    template === undefined &&
    options.base &&
    options.base !== "import" &&
    !options.outfit &&
    !options.wear
  )
    recipe.wear = project(options.base, true).wear;
  if (options.outfit && !options.wear) recipe.wear = {};
  if (template !== undefined) {
    if (options.base && options.base !== recipe.base)
      throw Error("Choose a template or a different base.");
    if (options.style && !options.locks) recipe.locks = {};
    if (options.wear || options.outfit) {
      recipe.tints = {};
      recipe.textures = {};
    }
    if (options.detailed && recipe.detailed)
      options.detailed = { ...recipe.detailed, ...options.detailed };
    if (options.shading && recipe.shading)
      options.shading = { ...recipe.shading, ...options.shading };
    if (options.values)
      options.values = { ...recipe.values, ...options.values };
  }
  if (useSculptStarter && options.style && !options.locks) recipe.locks = {};
  // A search result for a shared design contains the Anime selector.
  // Resolve it on short compact-build briefs as well. Explicit brow choices
  // and complete saves always win, including an explicit zero for Base.
  const requested = options.detailed?.brow;
  if (!input.version && ["Chibi", "PS2"].includes(options.build ?? recipe.build) &&
      requested && options.brow === undefined) {
    const mask = requested === "base" ? 0 : browStyles.find(b => b.id === requested)?.mask;
    if (mask === undefined)
      throw Error("That brow is exclusive to Anime. Use --list browStyles for Chibi and PS2.");
    options.brow = mask;
    const { brow, ...rest } = options.detailed;
    if (Object.keys(rest).length) options.detailed = rest;
    else delete options.detailed;
  }
  Object.assign(recipe, options);
  if (recipe.build === detailed) {
    const sex = cast.find((m) => m.id === recipe.base)?.body;
    if (sex && recipe.detailed === undefined) recipe.detailed = detailedDefaults(sex, recipe.sculpt?.preset);
    if (Object.keys(recipe.locks ?? {}).some((k) => k !== "AllHair") && !input.version)
      throw Error("Anime uses complete hairstyles. Use locks.AllHair or style.");
  }
  const cache = new Map();
  function load(file) {
    if (!cache.has(file))
      cache.set(
        file,
        readFile(path.join(library, file)).then((b) => new Uint8Array(b)),
      );
    return cache.get(file);
  }
  const wardrobeChanges = [], hairChanges = [];
  Object.assign(recipe, normalizeHair(await restoreOutfit(recipe, load, wardrobeChanges), hairChanges));
  // New briefs use today's panels, just like selecting a piece in the editor.
  // An unmarked, versioned save may have artwork painted on the original cut.
  const chooseLayout = !input.version && options.textureLayouts === undefined && recipe.base !== "import";
  const chooseDyes = options.wear && !options.tints && !options.textures;
  if (chooseDyes || (chooseLayout && (options.wear || options.textures))) {
    const rows = wardrobeCatalog(
      JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))),
    );
    const selected = wearEntries(recipe).map(([, id]) => rows.find((r) => r.id === id));
    if (chooseDyes) recipe.tints = Object.assign({}, ...selected.map(defaultTints));
    if (chooseLayout)
      for (const row of selected)
        if (row?.previousLayout) (recipe.textureLayouts ??= {})[row.id] = 2;
  }
  const bytes = await compose(recipe, lib, load);
  return { recipe, bytes, ...(wardrobeChanges.length && { wardrobeChanges }), ...(hairChanges.length && { hairChanges }) };
}

export async function createCharacter(input, stem = "avatar") {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(stem))
    throw Error(
      "Output name must contain 1–60 letters, digits, underscores or hyphens.",
    );
  const { recipe, bytes, wardrobeChanges, hairChanges } = await renderCharacter(input);
  const { doc } = readAvatar(bytes);
  const folder = path.join(root, "exports");
  await mkdir(folder, { recursive: true });
  const dest = await mkdtemp(path.join(folder, stem + "-"));
  const projectPath = path.join(dest, stem + ".avatar.json"),
    vrm = path.join(dest, stem + ".vrm");
  try {
    await writeFile(projectPath, JSON.stringify(storedProject(recipe), null, 2) + "\n", {
      flag: "wx",
    });
    await writeFile(vrm, bytes, { flag: "wx" });
    const saved = JSON.parse(await readFile(projectPath, "utf8"));
    const result = readAvatar(await readFile(vrm));
    if (
      saved.name.trim() !== result.doc.extensions.VRMC_vrm.meta.name ||
      !result.doc.extensions.VRMC_vrm.humanoid?.humanBones?.head
    )
      throw Error("Character verification failed.");
    const hair = detailedHairReport(result.doc);
    return {
      project: projectPath,
      ...(wardrobeChanges && { wardrobeChanges }),
      ...(hairChanges && { hairChanges }),
      vrm,
      bytes: bytes.length,
      build: doc.asset.extras?.mazatBuild ?? recipe.build,
      shading: exportShader(doc, recipe),
      ...(hair && { hairMotion: { ...(saved.base !== "import" && { choice: saved.detailed?.hairMotion ?? "auto" }), ...hair } }),
      engineHandoff:
        "File checks only. For engine work use Home → Integrate with agent with this VRM. For Blender select Three.js and run blender_preview.py from the kit. Compare a target render with references/. Read " +
        path.join(root, ".agents/skills/import-mazat/SKILL.md"),
      mtoon: doc.materials.filter((m) => m.extensions?.VRMC_materials_mtoon)
        .length,
    };
  } catch (err) {
    await rm(dest, { recursive: true, force: true });
    throw err;
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const [file, stem] = process.argv.slice(2);
    const usage = [
      'node tools/create.mjs --find "Long layers" "Peach tea" hoodie --body Female',
      "node tools/create.mjs --list [fields...]   e.g. --list templateIndex or --list hair detailed.designs.iris",
      'node tools/create.mjs --find "Fox charm" --slot Belts',
      "node tools/create.mjs --list sides pairs headpieceFit   or --list tags",
      "node tools/create.mjs --pieces [query] [--slot Tops] [--body Male|Female] [--offset 24] [--details]",
      "node tools/create.mjs recipe.json [output-name]",
      "See AGENTS.md and examples/anime-detailed.json, examples/wardrobe.json or examples/asymmetric.json. Use --pieces ID --details for clothing finishes and dye keys.",
    ].join("\n");
    if (!file) throw Error(usage);
    if (file === "--help") {
      console.log(usage);
      process.exit(0);
    }
    const args = process.argv.slice(3);
    let result;
    if (file === "--find") result = await findAssets(findArgs(args));
    else if (file === "--pieces") result = await listPieces(pieceArgs(args));
    else if (file === "--list") result = await availableOptions(args);
    else {
      const json = (await readFile(file, "utf8")).replace(/^\uFEFF/, "");
      result = await createCharacter(JSON.parse(json), stem);
    }
    const compact = file === "--find" || (file === "--list" && stem);
    console.log(JSON.stringify(result, null, compact ? 0 : 2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
