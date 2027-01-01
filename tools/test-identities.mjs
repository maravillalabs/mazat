import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assetId, assetKey, readProjectIds, storedProject, selectionIds } from "../src/asset-ids.js";
import { generator, readAvatar } from "../src/avatar.js";
import { resculpt, sculptSource } from "../src/sculpt.js";
import { detailedStarter, sculptStarter } from "../src/catalog.js";
import { compose } from "../src/compose.js";
import { identifyBuild } from "../src/export-identity.js";
import { detailGroups, detailedRender, fullCuts, canonicalCut } from "../src/detailed/settings.js";
import { normalizeHair } from "../src/hair.js";
import { wardrobeCatalog } from "../src/wardrobe.js";

const read = path => readFileSync(new URL("../" + path, import.meta.url));
const json = file => JSON.parse(read(file));
const library = json("public/library/index.json");
const clothes = wardrobeCatalog(json("public/library/pieces/index.json"));
const byId = new Map(clothes.map(row => [row.id, row]));
const registry = json("src/asset-ids.json");

test("design IDs and component IDs are distinct and round-trip", () => {
  const ids = new Set(), files = json("tools/asset-files.json");
  const check = (kind, id) => {
    assert.ok(id.startsWith("mz-" + kind + "-"), id);
    assert.match(id, /-[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
    assert.ok(!ids.has(id), id);
    ids.add(id);
  };
  for (const [id] of Object.values(files)) check("component", id);
  const components = new Set(ids);
  for (const [kind, table] of Object.entries(registry)) {
    for (const [key, [id, revision, links]] of Object.entries(table)) {
      check(kind, id);
      assert.ok(Number.isInteger(revision) && revision > 0);
      assert.equal(assetId(kind, key), id);
      assert.equal(assetKey(kind, id), key);
      for (const link of Object.values(links || {})) assert.ok(components.has(link), key);
    }
  }
  assert(!("items" in library));
  for (const file of Object.keys(files))
    assert.doesNotMatch(file, /^(?:stock|items|thumbnails|hair)\/|\.mazatitem$/);
  for (const record of Object.values(registry.modular)) assert(!record[2], "Retired piece has live geometry");
});

test("saved locks, clothing, side overrides and material keys keep their original meaning", () => {
  for (const row of clothes) {
    if (row.cap || (row.guide && !row.id.startsWith("AllHair-"))) continue;
    const kind = row.parts ? "wear" : "hair";
    const recipe = id => ({ build: "Sculpt", ...(row.parts ? {
      wear: { [row.slot]: id }, pairs: { [row.slot]: id },
      textures: { [id + ".0"]: "raw" }, tints: { [id + ".0.primary"]: "#191924" },
      textureLayouts: { [id]: 2 }, patterns: { [id]: "pinstripe" },
    } : { locks: { [row.slot]: id } }) });
    const raw = recipe(row.id), saved = storedProject(raw);
    const uuid = assetId(kind, row.id);
    assert.ok(uuid, row.id);
    assert.deepEqual(readProjectIds(saved), raw);
    assert.deepEqual(readProjectIds(recipe(uuid)), raw);
    if (/-[a-f\d]{16}$/.test(row.id)) assert.ok(!JSON.stringify(saved).includes(row.id));
  }
  for (const [old, [next, count]] of Object.entries(json("src/wardrobe-archive.json"))) {
    assert.ok(!byId.has(old), old);
    assert.ok(next === null || byId.get(next)?.parts, next);
    assert.ok(Number.isInteger(count) && count >= 0);
    const id = assetId("wear", old);
    if (id) assert.equal(assetKey("wear", id), old);
  }
});

test("all native builds use one hair identity and recognize pre-guide UUIDs", () => {
  for (const id of fullCuts.keys()) {
    for (const build of ["AnimeDetailed", "Chibi", "PS2", "Sculpt"]) {
      const preset = { build, locks: { AllHair: assetId("hair", id) } };
      const p = normalizeHair(readProjectIds(preset));
      assert.equal(p.locks.AllHair ?? p.style, id);
      assert.equal(selectionIds(p).hair, assetId("hair", id));
      const saved = storedProject(p);
      assert.deepEqual(readProjectIds(saved), p);
      const old = assetId("modular", id);
      if (old) {
        assert.notEqual(old, preset.locks.AllHair);
        const decoded = normalizeHair(readProjectIds({ build, locks: { AllHair: old } }));
        assert.deepEqual(decoded, p);
      }
    }
  }
  const old = "AllHair-9ea8c7a9062d1391";
  const saved = storedProject({ build: "AnimeDetailed", locks: { AllHair:old } });
  assert.equal(saved.locks.AllHair, assetId("hair", canonicalCut(old)));
});

test("older projects record implicit face selections without rewriting the recipe", () => {
  for (const rig of ["Yvette-Proto", "Rimor"]) {
    const current = detailedStarter(rig);
    const old = structuredClone(current);
    delete old.detailed.head;
    delete old.detailed.iris;
    const saved = storedProject(old);
    assert.equal(saved.assetIds["detailed.head"], assetId("detail", "head.base"));
    assert.deepEqual(saved.assetIds, selectionIds(current));
    assert.deepEqual(readProjectIds(saved), old);
  }
});

test("an edited selector wins over the snapshot and a wrong-kind ID cannot select another asset", () => {
  const p = storedProject(detailedStarter("Rimor"));
  p.detailed.head = assetId("detail", "head.soft");
  assert.equal(readProjectIds(p).detailed.head, "soft");
  p.detailed.head = assetId("detail", "eye.feline");
  assert.throws(() => readProjectIds(p), /Mismatched head/);
  const id = assetId("wear", "Tops-Iris");
  assert.throws(() => readProjectIds({ base: id }), /Unknown Mazat rig/);
  assert.throws(() => readProjectIds({ tints: { [id + ".0"]: "#112233", "Tops-Iris.0": "#334455" } }), /Duplicate material/);
  assert.throws(() => readProjectIds({ wear: { Tops: "mz-wear-missing" } }), /Unknown Mazat wear/);
  assert.equal(assetId("wear", "__proto__"), undefined);
});

test("physique selectors round-trip by family and body, including older saves without snapshots", () => {
  for (const [key, [id]] of Object.entries(registry.physique)) {
    const [family, body, preset] = key.split(".");
    const base = body === "Male" ? "Rimor" : "Yvette-Proto";
    const field = family === "AnimeDetailed" ? "detailed" : "sculpt";
    for (const build of family === "Sculpt" ? [family, "PS2"] : [family]) {
      const p = { base, build, [field]: { preset } };
      assert.equal(selectionIds(p).physique, id);
      assert.equal(readProjectIds(storedProject(p))[field].preset, preset);
      const byId = readProjectIds({ ...p, [field]: { preset: id }, assetIds: { physique: "stale" } });
      assert.equal(byId[field].preset, preset);
      assert.equal(selectionIds(byId).physique, id);
    }
  }
  const p = detailedStarter("Rimor");
  for (const key of ["AnimeDetailed.Female.Athletic", "Sculpt.Male.Athletic"]) {
    p.detailed.preset = assetId("physique", key);
    assert.throws(() => readProjectIds(p), /Mismatched/);
  }
  assert.equal(selectionIds({base: "Ella", build: "Chibi"}).physique, undefined);
});

test("short briefs resolve physique IDs against the selected starter or template", async () => {
  const { availableOptions, renderCharacter } = await import("./create.mjs");
  const { detailed, sculpt } = await availableOptions(["detailed", "sculpt"]);
  for (const [brief, field, preset, id] of [
    [{ body: "Male" }, "detailed", "Muscular", detailed.Male.presetIds.Muscular],
    [{ template: "ren" }, "detailed", "Slim", detailed.Male.presetIds.Slim],
    [{ build: "PS2" }, "sculpt", "Curvy", sculpt.Female.presetIds.Curvy],
  ]) {
    assert.match(id, /^mz-physique-/);
    const { recipe, bytes } = await renderCharacter({ ...brief, [field]: { preset: id } });
    assert.equal(recipe[field].preset, preset);
    const { doc } = readAvatar(bytes);
    assert.equal(doc.asset.extras.mazat.shape.body.assetId, id);
    assert.equal(doc.asset.extras.mazat.selection.physique, id);
  }
  await assert.rejects(renderCharacter({ template: "ren", detailed: { preset: detailed.Female.presetIds.Slim } }), /Mismatched/);
});

function shapeOf(p) {
  const doc = { asset: {}, nodes: [], materials: [], meshes: [] };
  const resolved = p.build === "AnimeDetailed" ? detailedRender(p, "Female") : p;
  identifyBuild(doc, resolved, resolved.base);
  return doc.asset.extras?.mazat.shape;
}

test("head and body variants track effective shape only, independently of paint and clothes", () => {
  const p = detailedStarter("Yvette-Proto");
  p.detailed = {};
  p.values = {};
  const start = shapeOf(p);
  assert.equal(start.head.customized, false);
  assert.equal(start.body.customized, false);
  assert.match(start.head.variantId, /^mz-head-v1-[0-9a-f]{32}$/);
  assert.match(start.body.variantId, /^mz-body-v1-[0-9a-f]{32}$/);
  const defaults = detailGroups.Female.Athletic;
  p.values = { jaw: 0, chin: 0, bust: -10, hairVolume: 30 };
  p.wear = {};
  p.detailed = { values: { waist: defaults.waist, tone: 0 }, motion: false, skinColor: "#CC9988", iris: "base" };
  assert.deepEqual(shapeOf(p), start);
  p.detailed.values = { hips: -2, waist: 17 };
  const body = shapeOf(p);
  assert.deepEqual(body.head, start.head);
  assert.equal(body.body.assetId, start.body.assetId);
  assert.notEqual(body.body.variantId, start.body.variantId);
  assert.equal(body.body.customized, true);
  p.detailed.values = { waist: 17, hips: -2 };
  assert.deepEqual(shapeOf(p), body);
  p.values.jaw = 4;
  const both = shapeOf(p);
  assert.deepEqual(both.body, body.body);
  assert.notEqual(both.head.variantId, body.head.variantId);
  assert.equal(both.head.customized, true);
  p.detailed = { preset: "Slim", values: { ...defaults } };
  const same = shapeOf(p);
  assert.equal(same.body.variantId, start.body.variantId);
  assert.notEqual(same.body.assetId, start.body.assetId);
  assert.equal(same.body.customized, true);
});

test("compact builds keep independent variants and imports retain their own provenance", () => {
  const p = { base: "Ella", build: "Chibi", values: {} };
  const plain = shapeOf(p);
  p.values.hips = 5;
  const hips = shapeOf(p);
  assert.notEqual(plain.body.variantId, hips.body.variantId);
  assert.equal(plain.head.variantId, hips.head.variantId);
  const a = shapeOf({ ...p, build: "PS2" }), b = shapeOf({ ...p, build: "Sculpt" });
  assert.equal(a.body.assetId, b.body.assetId);
  assert.notEqual(a.body.variantId, b.body.variantId);
  const doc = { asset: { extras: { source: "artist" } }, meshes: [{ name: "Custom" }] };
  const unchanged = structuredClone(doc);
  identifyBuild(doc, {base: "import"});
  assert.deepEqual(doc, unchanged);
});

test("live Classic resculpt refreshes the same identifiers as a full export", async () => {
  const p = sculptStarter("Rimor");
  const load = async path => new Uint8Array(read("public/library/" + path));
  let source;
  const model = readAvatar(await compose(p, library, load, m => { source = sculptSource(m); }));
  const { doc } = model;
  const info = doc.asset.extras.mazat;
  const initial = structuredClone(info);
  const mesh = doc.meshes[doc.nodes.find(n => n.name === "Body").mesh].extras.mazatDesign;
  const meshId = mesh.assetId;
  p.sculpt = { preset: "Muscular", values: { arms: 18 } };
  resculpt(model, source, "Male", p.sculpt);
  const fresh = readAvatar(await compose(p, library, load)).doc;
  assert.deepEqual(info, fresh.asset.extras.mazat);
  assert.deepEqual(info.shape.head, initial.shape.head);
  assert.notEqual(info.shape.body.variantId, initial.shape.body.variantId);
  assert.notEqual(info.selection.physique, initial.selection.physique);
  assert.equal(mesh.assetId, meshId);
  assert.equal(mesh.variantId, info.shape.body.variantId);
  assert.match(mesh.label, /Muscular · Custom/);
  resculpt(model, source, "Male", { preset: "Athletic" });
  assert.deepEqual(info, initial);
  assert.equal(mesh.variantId, initial.shape.body.variantId);
});

test("native VRMs identify actual surfaces, dyes and head options with the active generator", async () => {
  const p = detailedStarter("Yvette-Proto");
  Object.assign(p.detailed, { head: "refined", brow: "block", eye: "feline" });
  const bytes = await compose(readProjectIds(storedProject(p)), library,
    async path => new Uint8Array(read("public/library/" + path)));
  const { doc } = readAvatar(bytes);
  assert.equal(doc.asset.generator, generator);
  assert.deepEqual(doc.extensions.VRMC_vrm.meta.authors, ["Mazat"]);
  const ids = doc.asset.extras.mazat.selection;
  assert.deepEqual(ids, { ...selectionIds(p), anatomy: assetId("sculpt", "F-body") });
  const shape = doc.asset.extras.mazat.shape;
  assert.equal(shape.head.label, "Refined");
  assert.equal(shape.head.assetId, ids["detailed.head"]);
  assert.equal(shape.body.assetId, ids.physique);
  assert.ok(shape.head.revision >= 1 && shape.body.revision >= 1);
  for (const [nodeName, part] of [["Face", shape.head], ["Body", shape.body]]) {
    const mesh = doc.meshes[doc.nodes.find(n => n.name === nodeName).mesh];
    assert.equal(mesh.extras.mazatDesign.variantId, part.variantId);
    assert.ok(mesh.extras.mazatDesign.label.includes(part.label));
    assert.ok(mesh.primitives.some(pr => pr.extras?.mazatDesign?.variantId === part.variantId));
  }
  const found = new Map();
  for (const mesh of doc.meshes) {
    assert.match(mesh.extras.mazatDesign.assetId, /^mz-mesh-/);
    for (const pr of mesh.primitives) {
      const design = pr.extras?.mazatDesign;
      if (design) found.set(design.role, design.assetId);
    }
  }
  for (const key of ["head", "brow", "eye", "mouth", "iris"])
    assert.equal(found.get(key), ids["detailed." + key], key);
  assert.equal(found.get("anatomy"), ids.anatomy);
  assert.equal(found.get("scalp"), assetId("mesh", "F-scalp"));
  assert.equal(found.get("hair"), ids.hair);
  assert.equal(doc.asset.extras.mazatHair.style, ids.hair);
  const garments = doc.materials.map(m => m.extras?.mazatDesign).filter(d => d?.role === "garment");
  assert.ok(garments.length);
  for (const {assetId, componentId} of garments) {
    assert.ok(Object.values(ids).includes(assetId));
    assert.match(componentId, /^mz-component-/);
  }
});
