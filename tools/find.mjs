// Small, read-only suggestions for a brief. Keep IDs and dye keys tied to the
// actual fitted catalog. Only the fields in "set" belong to a character.
import tags from "../src/asset-tags.json" with { type: "json" };
import { assetId, guideFile } from "../src/asset-ids.js";
import { neckWrap, singleEyewear, traits } from "../src/traits.js";
import { canSeparate, defaultSide } from "../src/sides.js";
import { project } from "../src/catalog.js";
import { clothes as tabNames, companions } from "../src/pieces.js";
import { designs, fullCuts } from "../src/detailed/settings.js";
import { looks } from "../src/detailed/cosmetics.js";
import { dyeOptions } from "../src/wardrobe.js";
import { catalogRows, labelFor, matchingRows, normalize, pieceArgs, previewPath } from "./pieces.mjs";

import { vocabulary as tagVocabulary } from "./tag-review/schema.mjs";

// Keep the vocabulary stable even when no current style has a given tag.
export const tagNames = [...tagVocabulary].sort();
const vocabulary = new Set(tagNames.map(normalize));

// The editor groups some independent recipe fields under the same tab.
// Search the tab label to include companion items, or target a subcategory.
const traitTabs = {
  eyewear: ["facegear", "face gear"],
  headpiece: ["headpieces", "hair accessories"],
  hat: ["hats"],
  optics: ["hats"],
  comms: ["hats"],
  facialHair: ["facial hair"],
  facePaint: ["face paint"],
};
function tabsFor(kind, value) {
  if (kind === "covering") return neckWrap({ covering: value }) ? ["neck"] : ["facegear", "face gear", "face coverings"];
  return traitTabs[kind] ?? [];
}

const designTabs = {
  head: ["head shapes", "head shape", "face shape", "heads"],
  eye: ["eye shape", "eyes"], iris: ["iris style", "irises", "eyes"],
  brow: ["eyebrows", "brows"], mouth: ["mouth shape"],
};
const suffixes = new Map([
  ["hair", ["hair"]], ["hairstyle", ["hair"]], ["makeup", ["makeup"]],
  ["head", ["head"]], ["heads", ["head"]], ["head shape", ["head"]],
  ["eyes", ["eye", "iris"]], ["irises", ["iris"]], ["iris", ["iris"]],
  ["glasses", ["eyewear"]], ["sunglasses", ["eyewear"]], ["eyewear", ["eyewear"]],
  ["ears", ["ears"]], ["earrings", ["earrings"]], ["headpiece", ["headpiece"]],
  ["eyebrows", ["brow"]], ["brows", ["brow"]], ["mouth", ["mouth"]],
]);
const aliases = {
  crossedPins: ["hair pins", "hairpins", "hair clip", "hair clips", "bobby pins"],
  orbitClip: ["hair clip", "hair clips", "hairclip", "hairclips", "barrette"],
  ribbonBow: ["hair bow", "hair bows", "hair ribbon"],
  laceRibbons: ["hair ribbons", "ribbon ties", "hair bows"],
  sunwing: ["hair ornament", "hair pin"],
  workshopGoggles: ["raised goggles", "pilot goggles"],
  headphones: ["headset", "head phones"],
  stud: ["stud earrings", "ear studs"], hoop: ["hoop earrings", "small hoops"],
  large: ["hoop earrings", "large hoops"], cuff: ["ear cuff", "earcuffs"],
  constellation: ["ear studs", "piercing"],
};
const sideInfo = (key, id) => canSeparate(key, id) ? { sideKey: key, defaultSide: defaultSide(id) } : {};

// On a miss, try the item name in a phrase such as "navy hoodie" or
// "long brown hair". Never relax tag intersections or guess the requested color.
function closestName(words, rows, garments) {
  const kinds = suffixes.get(words.at(-1));
  const terms = kinds ? words.slice(0, -1) : words;
  const options = kinds ? rows.filter(row => kinds.includes(row.kind)) : garments;
  for (let end = terms.length; end > 0; end--) {
    for (let start = Math.max(0, end - 5); start < end; start++) {
      const matched = terms.slice(start, end).join(" ");
      const choices = options.filter(x => (" " + normalize(x.label) + " ").includes(" " + matched + " "));
      if (choices.length) return { matched, choices };
    }
    if (!kinds) break;
  }
  return { choices: [] };
}

export function findArgs(args) {
  const terms = [];
  while (args.length && !args[0].startsWith("--")) terms.push(args.shift());
  if (args.some(a => a.startsWith("--") && !["--body", "--slot"].includes(a)))
    throw Error('Use --find hoodie "Long layers" [--body Female|Male] [--slot Tops]');
  const { body, slot } = pieceArgs(args);
  return { terms, body, slot };
}

export async function findAssets({ terms, body, slot = "" }) {
  if (!terms.length || terms.some(t => !normalize(t)))
    throw Error('Give one or more names or tags, e.g. --find "Peach tea" "Long layers" jeans --body Female');
  const clothes = (await catalogRows()).filter(x => x.parts);
  const category = normalize(slot);
  const parent = Object.keys(companions).find(k => normalize(tabNames[k]) === category);
  const slots = parent ? [parent, companions[parent]] : [slot];
  const hair = [...fullCuts.values()].filter(c => !c.alt);
  const face = body?.[0];
  const rows = [];
  if (!slot || ["allhair", "hair", "styles"].includes(category)) {
    for (const { id, label, motion } of hair) {
      const set = id.startsWith("AllHair-") ? { locks: { AllHair: id } } : { style: id, locks: {} };
      rows.push({ kind: "hair", id, assetId: assetId("hair", id), label, set, autoMotion: motion, preview: guideFile(id, "webp") });
    }
    rows.push({ kind: "hair", id: "Bald", label: "Bald", set: { locks: { AllHair: "Bald" } } });
  }
  for (const [key, variants] of Object.entries(designs)) {
    if (slot && !["face", "features", key, ...designTabs[key]].includes(category)) continue;
    for (const { id, name } of variants)
      rows.push({ kind: key, id, assetId: assetId("detail", key+"."+id), label: name, set: { detailed: { [key]: id } },
        preview: face && `detailed/face/${face}-${key}-${id}.webp` });
    if (slot && !variants.some(x => x.id === "base"))
      rows.push({ kind: key, id: "base", label: "Base", set: { detailed: { [key]: "base" } } });
  }
  if (!slot || ["face", "makeup", "looks"].includes(category)) {
    for (const [id, { name, makeup, lip }] of Object.entries(looks))
      rows.push({ kind: "makeup", id, label: name, set: { detailed: { makeup }, lip },
        preview: face && `detailed/makeup/${face}-looks-${id}.webp` });
  }
  for (const [kind, variants] of Object.entries(traits)) {
    for (const [value, label] of Object.entries(variants)) {
      const faceTab = category === "face" && ["facialHair", "facePaint", "ears"].includes(kind);
      if (slot && !faceTab && category !== normalize(kind) && !tabsFor(kind, value).includes(category)) continue;
      const id = kind + "-" + value;
      rows.push({ kind, id, assetId: assetId("trait", kind + "." + value), label, set: { [kind]: value }, ...sideInfo(kind, value),
        ...(kind === "eyewear" && singleEyewear(value) && { eyewearSide: "Wearer's left (default) or right." }),
        ...(kind === "optics" && { requires: "A mounted helmet (ach, highcut, covered or maritime). Set opticsRaised to true with eyewear." }),
        preview: "pieces/" + id + ".webp" });
    }
  }
  const garment = x => ({
    assetId: assetId("wear", x.id),
    label: labelFor(x, body), set: { wear: { [x.slot]: x.id } },
    ...sideInfo(x.slot, x.id),
    primary: dyeOptions(x)[0]?.key,
    preview: previewPath(x.id, body),
  });
  const wardrobe = (entries, query) =>
    slots.flatMap(key => matchingRows(entries, { slot: key, query, body }).map(garment));
  let byName;
  const results = terms.map(query => {
    const term = normalize(query)
      .replace(/\beye ?patch(?:es)?\b/g, "eyepatch")
      .replace(/\beye ?glasses\b/g, "glasses")
      .replace(/\bsun glasses\b/g, "sunglasses");
    const words = term.split(" ");
    const byTag = words.every(w => vocabulary.has(w));
    const tagged = id => words.every(w => tags[id]?.some(t => normalize(t) === w));
    const candidates = byTag ? clothes.filter(x => tagged(x.id)) : clothes;
    let choices = rows.filter(r => byTag ? tagged(r.id) : r.assetId === query || normalize(r.label).includes(term) || normalize(r.id) === term ||
      (Object.hasOwn(traits, r.kind) && (normalize(r.set[r.kind]) === term ||
        aliases[r.set[r.kind]]?.includes(term) || term === r.kind ||
        tabsFor(r.kind, r.set[r.kind]).includes(term))));
    choices.push(...wardrobe(candidates, byTag ? "" : query));
    let matched;
    if (!choices.length && !byTag && words.length > 1 && !query.startsWith("mz-")) {
      byName ??= wardrobe(clothes, "");
      ({ choices, matched } = closestName(words, rows, byName));
    }
    const name = matched ?? term;
    choices.sort((a, b) =>
      Number(normalize(b.label) === name) - Number(normalize(a.label) === name) ||
      // Prefer fitted clothes for a broad tag or an ambiguous name like
      // "watch" (chronograph vs. knit watch cap). Exact titles still win.
      Number(Object.hasOwn(traits, a.kind)) - Number(Object.hasOwn(traits, b.kind)));
    return {
      query, total: choices.length,
      choices: choices.slice(0, 5).map(({ id, kind, ...choice }) => choice),
      ...(matched && { matched, hint: "Partial name match. Check the preview and set colors separately." }),
      ...(!choices.length && { hint: "Try a shorter name or another slot. Use --list for exact control values." }),
    };
  });
  const wear = body && project(body === "Male" ? "Rimor" : "Yvette-Proto", true).wear;
  return {
    ...(results.some(r => r.choices.some(c => c.sideKey)) && {
      sides: "Use sides[sideKey] = left, right or both from the wearer's view. For a mixed pair, put just the opposite ID in pairs[sideKey] and keep the first item in place. Choose left or right for the first item.",
    }),
    use: "Merge chosen set fields by key. Supplying wear replaces the outfit. Include baseLayers in new outfits. Use primary as a tints key. On all templates keep detailed.hairMotion on auto to follow the cut. Previews are under public/library/. Narrow by slot for more matches.",
    ...(wear && { baseLayers: { InnerTop: wear.InnerTop, InnerBottom: wear.InnerBottom } }),
    results,
  };
}
