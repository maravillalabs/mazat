import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { printCuts, prints, printFile } from "../src/patterns.js";
import { cast, brows, irises } from "../src/catalog.js";
import { templates, fromTemplate } from "../src/templates.js";
import { cosmeticChoices, looks } from "../src/detailed/cosmetics.js";
import { designs, detailGroups, fullCuts } from "../src/detailed/settings.js";
import { builds, physiques } from "../src/physiques.js";
import { traits } from "../src/traits.js";
import { wardrobeCatalog } from "../src/wardrobe.js";
import { guideFile } from "../src/asset-ids.js";

// Check exact case even on Windows. The target may be a Linux static server.
export function checkLibrary(directory) {
  const root = resolve(directory),
    inventory = new Set(),
    errors = [];
  function walk(dir) {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, d.name),
        key = relative(root, path).split(sep).join("/");
      if (
        d.isSymbolicLink() ||
        d.name.startsWith(".") ||
        /^(stock|items|thumbnails|hair)$/i.test(key) || /\.mazatitem$/i.test(key) ||
        /\.avatar\.json$|\.vrm$|\.zip$|^recent(s|[-_ ]characters)?(\.json)?$/i.test(
          d.name,
        )
      )
        throw Error("Unexpected personal or linked file in library: " + key);
      if (d.isDirectory()) walk(path);
      else if (d.isFile()) inventory.add(key);
    }
  }
  if (!existsSync(resolve(root, "index.json")))
    throw Error(
      "Shared editor requires public/library/index.json. Use a complete checkout of the team repository.",
    );
  walk(root);
  const claimed = new Set();
  function requireFile(key, bytes) {
    claimed.add(key);
    if (!inventory.has(key)) errors.push("Missing " + key);
    else if (bytes != null && statSync(resolve(root, key)).size !== bytes)
      errors.push("Wrong size " + key);
  }
  function json(file) {
    requireFile(file);
    return JSON.parse(readFileSync(resolve(root, file), "utf8"));
  }
  const lib = json("index.json");
  if ("items" in lib || lib.hair.some(h => h.file || !h.label || !/^#[0-9a-f]{6}$/i.test(h.color)))
    errors.push("Use a color palette without source assets.");
  const raw = json("pieces/index.json");
  const pieces = wardrobeCatalog(raw);
  if (pieces.length !== raw.length) errors.push("Retired wardrobe entry in pieces/index.json");
  const ids = new Set(pieces.map((p) => p.id));
  requireFile("patterns/hat/patrol.png");
  requireFile("patterns/hat/fawn.png");
  for (const pattern of Object.keys(prints)) {
    requireFile("patterns/" + pattern + ".png");
    requireFile(printFile("hat", pattern));
    for (const id of printCuts) requireFile(printFile(id, pattern));
  }
  for (const r of pieces) {
    const files = [
      r.zone?.file,
      r.previousLayout?.zone?.file,
      r.cap,
      ...(r.mask ?? []),
      ...(r.layers ?? []),
    ];
    if (r.previousLayout && r.previousLayout.parts.length !== r.parts.length)
      errors.push("Mismatched material count for " + r.id);
    for (const p of [...(r.parts ?? []), ...(r.previousLayout?.parts ?? [])]) {
      files.push(p.map, p.Astrid.file, p.Rimor.file);
      for (const mesh of [p.Astrid, p.Rimor])
        for (const [start, end] of mesh.mounts ?? [])
          if (!Number.isInteger(start) || !Number.isInteger(end) ||
              start < 0 || start >= end || end > mesh.n)
            errors.push("Invalid rigid mount in " + mesh.file);
    }
    for (const file of files.filter(Boolean)) requireFile("pieces/" + file);
    if (r.shape || (!r.parts && !r.cap && (!r.guide || !fullCuts.has(r.id) || r.slot !== "AllHair")))
      errors.push("Unexpected piece " + r.id);
    if (r.parts && !r.hidden) requireFile("pieces/" + r.id + ".webp");
  }
  for (const { face, body } of lib.skins) {
    requireFile(face);
    requireFile(body);
  }
  const fabric = new Set(pieces.flatMap(r => [...r.layers ?? [], ...r.parts?.map(p => p.map) ?? []]));
  for (const [map, path] of Object.entries(lib.solar)) {
    if (!fabric.has(map)) errors.push("Unused fabric " + map);
    requireFile(path);
  }
  for (const { id } of json("motion/index.json"))
    requireFile("motion/" + id + ".bin");
  for (const id of brows) requireFile("features/brow-" + id + ".png");
  for (const id of irises) requireFile("features/iris-" + id + ".png");
  if (lib.traitPreviews)
    for (const [k, options] of Object.entries(traits))
      for (const v of Object.keys(options))
        requireFile("pieces/" + k + "-" + v + ".webp");
  for (const id of [
    ...cast.map((m) => m.id),
    "starter-male",
    "starter-female",
    ...templates.map((t) => t.id),
  ]) {
    const file = lib.rigs?.[id] ?? lib.bases?.[id]?.file;
    if (!file) {
      errors.push("Missing rig " + id);
      continue;
    }
    const d = json(file);
    const body = d.doc.meshes.find(m => m.name === "Mazat · Body");
    if (body?.primitives.length !== 2 ||
        !body.primitives.some(p => /_HairBack_/.test(d.doc.materials[p.material].name)) ||
        d.doc.materials.some(m => /_CLOTH/.test(m.name)))
      errors.push("Unexpected starter layers in " + file);
    if (d.parts.length !== 2 || d.parts.some(p => p.roles.includes("Hair")) ||
        d.doc.meshes.some(m => m.name === "Mazat · Hair" && m.primitives.length) ||
        d.doc.nodes.some(n => /^J_Sec_Hair/.test(n.name)) ||
        d.doc.extensions.VRMC_springBone?.springs?.some(s => s.name === "Hair"))
      errors.push("Rig contains obsolete hair " + file);
    for (const part of d.parts) requireFile(part.file, part.size);
    if (d.faceMaps) requireFile(d.faceMaps.file, d.faceMaps.ranges.at(-1)[1]);
  }
  for (const { id } of templates) {
    const recipe = fromTemplate(id);
    for (const slot of [
      ...Object.values(recipe.locks),
      ...Object.values(recipe.wear),
    ])
      if (!ids.has(slot)) errors.push(id + " references missing " + slot);
    for (const suffix of [".webp", "-full.webp", "-icon.png"])
      requireFile("templates/" + id + suffix);
  }
  for (const b of [...builds, "Sculpt"])
    for (const view of ["portrait", "Rimor-full", "Yvette-Proto-full"])
      requireFile("models/" + b.toLowerCase() + "-" + view + ".webp");
  for (const [body, options] of Object.entries(physiques))
    for (const v of Object.keys(options))
      requireFile("models/sculpt-" + body + "-" + v + ".webp");
  for (const sex of ["F", "M"]) {
    for (const id of ["base", ...Object.keys(looks)]) requireFile(`detailed/makeup/${sex}-looks-${id}.webp`);
    for (const [name, values] of Object.entries(cosmeticChoices))
      if (name !== "markSide")
        for (const id of Object.keys(values).slice(1)) requireFile(`detailed/makeup/${sex}-${name}-${id}.webp`);
  }
  for (const {id} of fullCuts.values()) {
    if (pieces.filter(r => r.guide && r.id === id).length !== 1) errors.push("Expected one style for " + id);
    requireFile(guideFile(id, "webp"));
    requireFile(guideFile(id));
  }
  for (const [body, group] of Object.entries(detailGroups)) {
    const sex = body[0];
    for (const k of ["fit","body","detail",...designs.eye.map(o => o.id).filter(id => id !== "base")])
      requireFile(`detailed/${sex}-${k}.bin`);
    for (const key of Object.keys(group))
      requireFile(`models/animedetailed-${body}-${key}.webp`);
    for (const [key, options] of Object.entries(designs))
      for (const {id} of options)requireFile(`detailed/face/${sex}-${key}-${id}.webp`);
  }
  for (const f of inventory)
    if (!claimed.has(f))
      errors.push("Unlisted library file " + f);
  if (errors.length)
    throw Error(
      errors.length + " library errors\n" + errors.slice(0, 25).join("\n"),
    );
  console.log(
    "Verified",
    inventory.size,
    "library files,",
    templates.length,
    "templates and",
    pieces.length,
    "catalog entries",
  );
  return inventory;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  checkLibrary(process.argv[2] || "public/library");
