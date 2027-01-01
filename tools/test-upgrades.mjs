import { libraryBytes, libraryImage, libraryUrl } from "../src/library-url.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { decode, encode } from "fast-png";
import { animeSettings } from "../src/integration/loader.mjs";
import recorded from "./compatibility.json" with { type: "json" };
import saved from "./projects-v1.json" with { type: "json" };
import { assetId, fabricKey, guideFile, storedProject, readProjectIds } from "../src/asset-ids.js";
import { readAvatar, detailedHairReport } from "../src/avatar.js";
import { stream } from "../src/fit.js";
import { compose, imageAt } from "../src/compose.js";
import { wardrobeCatalog, normalizeOutfit, fits, rackEntries, finishes } from "../src/wardrobe.js";
import { bald, normalizeHair, hairStyle } from "../src/hair.js";
import { clothes, styles, selectPiece } from "../src/pieces.js";
import { setPrint } from "../src/patterns.js";
import { cast, project, sculptStarter, detailedStarter, validate } from "../src/catalog.js";
import { traits } from "../src/traits.js";
import { presets, shadingFor, ranges } from "../src/shading.js";
import { templates, fromTemplate } from "../src/templates.js";
import { fullCuts, fullCut } from "../src/detailed/settings.js";
import { decodeGuide } from "../src/detailed/hair/guide.js";
import { listPieces, pieceArgs, labelFor } from "./pieces.mjs";
import { findArgs, findAssets } from "./find.mjs";
import { availableOptions, renderCharacter } from "./create.mjs";
import tags from "../src/asset-tags.json" with { type: "json" };

const load = (file) => new Uint8Array(readFileSync("public/library/" + file));
const json = (file) => JSON.parse(new TextDecoder().decode(load(file)));
const lib = json("index.json");
const rows = wardrobeCatalog(json("pieces/index.json"));
const pieces = new Map(rows.map(r => [r.id, r]));
const record = " is new. Review it and run npm run compatibility:record.";

test("the shared library ships ready-to-use cuts without raw source packs", () => {
  for (const key of ["items", "stock", "thumbnails", "hair", "detailed/outlines.bin"])
    assert.equal(existsSync("public/library/" + key), false, key);
  assert(!("items" in lib));
  assert(lib.hair.every(x => x.label && /^#[a-f0-9]{6}$/i.test(x.color) && !x.file));
  assert.deepEqual(rows.filter(x => x.guide).map(x => x.id), [...fullCuts.keys()]);
  assert(rows.every(x => !x.shape && (x.parts || x.guide || (x.cap && x.hidden))));
  for (const file of [...Object.values(lib.rigs), ...Object.values(lib.bases).map(x => x.file)]) {
    const { doc, parts } = json(file);
    assert.deepEqual(parts.map(p => p.roles), [["Face"], ["Body"]]);
    assert.equal(doc.meshes.find(m => m.name === "Mazat · Hair").primitives.length, 0);
    assert(doc.nodes.every(n => !/^J_Sec_Hair/.test(n.name)));
    assert(doc.extensions.VRMC_springBone.springs.every(s => s.name !== "Hair"));
  }
});

test("old hair pieces choose one cut, report the change once and preserve manual motion", async () => {
  const locks = { Front: "Front-005", Back: "Back-144", Tied: "Tied-638" };
  const old = { ...project("Yvette-Proto", true), locks, detailed: { hairMotion: "off" } };
  const { recipe, hairChanges, bytes } = await renderCharacter(old);
  const cut = fullCut(recipe);
  assert.equal(fullCuts.get(cut).label, "Coiled bun");
  assert.deepEqual(hairChanges, [{ replaced: locks, selected: cut, label: "Coiled bun" }]);
  assert.deepEqual(detailedHairReport(readAvatar(bytes).doc), { resolved: "off", chains: 0 });
  const changes = [];
  const saved = storedProject(recipe);
  assert.equal(saved.assetIds.hair, assetId("hair", cut));
  const again = normalizeHair(readProjectIds(saved), changes);
  assert.deepEqual(changes, []);
  assert.deepEqual(again.locks, { AllHair: cut });
  assert.equal(again.detailed.hairMotion, "off");
  assert.throws(() => normalizeHair({ ...old, locks: { Back: locks.Front } }), /Unknown part/);
  assert.throws(() => normalizeHair({ ...old, locks: { ...locks, AllHair: bald } }), /Bald/);
  assert.equal(fullCut(normalizeHair({ ...old, locks: { AllHair: "AllHair-high-medium" } })), "AllHair-high-short");
});

test("compact builds keep the selected guide, moving joints, and a clean Bald export", async () => {
  for (const name of ["momo", "roan"]) {
    const p = fromTemplate(name);
    const id = fullCut(p);
    const paths = new Set();
    const read = async file => { paths.add(file); return load(file); };
    const model = readAvatar(await compose(p, lib, read));
    const { doc } = model;
    const { resolved, chains } = detailedHairReport(doc);
    assert.equal(resolved, fullCuts.get(id).motion);
    assert(chains > 0);
    const head = doc.nodes.find(n => n.name === "Hair");
    const bones = doc.skins[head.skin].joints.map(j => doc.nodes[j].name);
    const cut = doc.meshes[head.mesh].primitives.find(q => q.extras?.mazatDesign?.role === "hair");
    assert.equal(cut.extras.mazatDesign.assetId, assetId("hair", id));
    const w = stream(model, cut.attributes.WEIGHTS_0);
    const j = stream(model, cut.attributes.JOINTS_0);
    assert(j.some((joint, i) => w[i] > 0 && bones[joint].startsWith("Mazat_Hair_")));
    assert(paths.has(guideFile(id)));
    paths.clear();
    const shaved = readAvatar(await compose({ ...p, locks: { AllHair: bald } }, lib, read));
    assert.deepEqual(detailedHairReport(shaved.doc), { resolved: "off", chains: 0 });
    assert(![...paths].some(file => file.startsWith("detailed/hair/")));
    // The cut is installed between the seam lookup and the Chibi warp.
    // The attachment must not leave neck edits pointing at a stale buffer.
    const skin = m => {
      const q = m.doc.meshes.flatMap(x => x.primitives)
        .find(t => /_Body_\d+_SKIN/.test(m.doc.materials[t.material].name));
      const v = stream(m, q.attributes.POSITION);
      const indices = stream(m, q.indices);
      return Float32Array.from({ length: indices.length * 3 }, (_, i) =>
        v[indices[Math.floor(i / 3)] * 3 + i % 3]);
    };
    assert.deepEqual(skin(model), skin(shaved));
  }
});

test("retiring hair bones keeps jeans and poncho on the intended limbs of both rigs", async () => {
  for (const base of ["Yvette-Proto", "Rimor"]) {
    const wear = { Bottoms: "Bottoms-Denim", Outerwear: "Outerwear-Harbor" };
    const model = readAvatar(await compose({ ...detailedStarter(base), wear, tints: {} }, lib, async file => load(file)));
    const { doc } = model;
    const body = doc.nodes.find(n => n.name === "Body");
    const bones = doc.skins[body.skin].joints.map(i => doc.nodes[i].name);
    const jointNames = { Outerwear: new Set(), Bottoms: new Set() };
    for (const q of doc.meshes[body.mesh].primitives) {
      const used = jointNames[doc.materials[q.material].extras?.mazatFabric?.slot];
      if (!used) continue;
      const w = stream(model, q.attributes.WEIGHTS_0);
      const j = stream(model, q.attributes.JOINTS_0);
      for (const v of new Set(stream(model, q.indices)))
        for (let k = v * 4; k < v * 4 + 4; k++)
          if (w[k] > 0.04) used.add(bones[j[k]]);
    }
    for (const side of ["L", "R"]) {
      assert(jointNames.Outerwear.has("J_Bip_" + side + "_UpperArm"));
      for (const bone of ["UpperLeg", "LowerLeg"]) assert(jointNames.Bottoms.has("J_Bip_" + side + "_" + bone));
    }
    for (const bone of jointNames.Bottoms) assert.doesNotMatch(bone, /Arm|Hand|Finger|Hair|Head/);
  }
});

test("compact agent lookups match the installed starters, categories and tags", async () => {
  const opt = await availableOptions(["templateIndex", "tags", "headpiecePairFit", "headpieceFit",
    "eyewearColors", "headpiecePairColors", "earringsPairColors", "browColor", "eyeColor", "lip"]);
  assert.deepEqual(opt.templateIndex.map(t => t.id), templates.map(t => t.id));
  for (const t of opt.templateIndex) {
    const p = fromTemplate(t.id);
    assert.equal(t.build, p.build);
    assert.equal(t.preset, p.build === "AnimeDetailed" ? p.detailed.preset : p.build === "PS2" ? p.sculpt.preset : undefined);
    assert.equal(t.shading, { Chibi: "Simple", AnimeDetailed: "AAA Anime", PS2: "PS2" }[p.build]);
    assert(!("wear" in t));
    assert(load(t.preview).length > 0);
  }
  assert.deepEqual(opt.headpiecePairFit, opt.headpieceFit);
  const guide = readFileSync("AGENTS.md", "utf8");
  const documentedTags = guide.split("## Tags")[1].split("## ")[0].split(/\r?\n/)
    .filter(line => line.startsWith("- **")).flatMap(line => line.split(" — ")[1].split(", "));
  assert.deepEqual(documentedTags.sort(), opt.tags);
  for (const [slot, term, prop, value] of [
    ["Styles", "Long layers", "locks", { AllHair: "AllHair-246" }],
    ["Eye shape", "Base", "detailed", { eye: "base" }],
    ["Eyebrows", "Base", "detailed", { brow: "base" }],
    ["Iris style", "Opal", "detailed", { iris: "opal" }],
    ["Mouth shape", "Soft smile", "detailed", { mouth: "smile" }],
    ["Makeup", "Peach tea", "lip", "#df5a45"],
    ["Hair Accessories", "Satin bow", "headpiece", "ribbonBow"],
    ["Face Gear", "Chain monocle", "eyewear", "monocle"],
  ]) {
    const { results: [{ choices: [item] }] } = await findAssets({ slot, terms: [term] });
    assert.deepEqual(item.set[prop], value);
    if (value === "monocle") assert.match(item.eyewearSide, /left.*right/);
  }
});

test("the guide's two accessory examples keep both sides and the shader on export", async () => {
  for (const [file, first, other] of [
    ["anime", "Satin bow", "Sunwing ornament"],
    ["asymmetric", "Sunwing ornament", "Orbit barrette"],
  ]) {
    const example = JSON.parse(readFileSync("examples/" + file + ".json"));
    const { recipe, bytes } = await renderCharacter(example);
    assert.deepEqual(recipe.pairs, example.pairs);
    assert.deepEqual(recipe.sides, example.sides);
    assert.deepEqual(recipe.headpiecePairFit, example.headpiecePairFit);
    if (example.template) assert.deepEqual(recipe.wear, fromTemplate(example.template).wear);
    const { doc } = readAvatar(bytes);
    for (const name of [first, other]) assert(doc.materials.some(m => m.name === "Mazat · " + name), name);
    assert.equal(doc.asset.extras.mazatHybrid.name, "AAA Anime");
    assert.equal(doc.extensions.VRMC_vrm.meta.name, example.name);
  }
});

test("the agent wardrobe walkthrough resolves fitted pieces, previews and finish-specific keys", async () => {
  const example = JSON.parse(readFileSync("examples/wardrobe.json"));
  const opts = pieceArgs(["hoodie", "--body", "Female", "--slot", "Tops"]);
  const result = await listPieces(opts);
  assert(result.items.some(r => r.id === example.wear.Tops));
  assert(result.items.every(r => r.field === "wear" && r.slot === "Tops" && !r.finishes));
  for (const [slot, id] of Object.entries(example.wear)) {
    const { items } = await listPieces(pieceArgs([id, "--details", "--body", "Female"]));
    assert.equal(items[0].id, id);
    assert.equal(items[0].slot, slot);
    assert(readFileSync(items[0].preview).length);
    if (slot === "Tops")
      assert(items[0].dyes.some(d => d.key in example.tints));
  }
  const hair = await listPieces({ slot: "AllHair", query: "bob" });
  assert.equal(hair.items[0].field, "locks");
  assert((await listPieces({query: "t shirt"})).total > 0);
  assert((await listPieces({query: "missing-garment-xyz"})).hint);
  assert.throws(() => pieceArgs(["--offset", "-1"]));
});

test("agent exports keep current artwork and patterns while replacing retired layouts", async () => {
  const id = "Tops-Point", key = id + ".0";
  const p = detailedStarter("Yvette-Proto");
  selectPiece(p, "Tops", id, rows);
  selectPiece(p, "Bottoms", "Bottoms-Recon", rows);
  setPrint(p, p.wear.Bottoms, "arctic");
  p.textures[key] = Buffer.from(encode({
    width: 1, height: 1, data: Uint8Array.of(31, 90, 83, 255), channels: 4,
  })).toString("base64");
  async function check(input, expected) {
    const { recipe, bytes } = await renderCharacter(JSON.parse(JSON.stringify(input)));
    assert.deepEqual(recipe.patterns, p.patterns);
    assert.equal(recipe.textureLayouts?.[id], expected);
    const model = readAvatar(bytes);
    const i = model.doc.materials.findIndex(m => m.extras?.mazatFabric?.key === fabricKey(key, true));
    assert.ok(i >= 0);
    assert.ok(model.doc.materials[i].extras.mazatFabric.label);
    assert.equal(decode(imageAt(model, i)).width, 1);
  }
  await check(p, undefined);
  await check({ wear: p.wear, patterns: p.patterns, textures: p.textures }, undefined);
  await check({ ...p, textureLayouts: { [id]: 2 } }, 2);
  const { recipe, wardrobeChanges } = await renderCharacter({
    ...p,
    wear: { ...p.wear, Bottoms: "Bottoms-Bloused" },
    patterns: { "Bottoms-Bloused": "arctic" },
    textures: { ...p.textures, "Bottoms-Bloused.0": p.textures[key] },
  });
  assert.deepEqual(wardrobeChanges, [{ from: "Bottoms-Bloused", to: "Bottoms-Recon" }]);
  assert.deepEqual(recipe.patterns, p.patterns);
  assert.deepEqual(recipe.textures, p.textures);
  await assert.rejects(renderCharacter({ ...p, textureLayouts: { [id]: 9 } }), /textureLayouts/);
  await assert.rejects(renderCharacter({ ...p, patterns: { [id]: "unknown" } }), /fabric pattern/);
});

test("a short agent search produces usable fields, previews and wardrobe keys", async () => {
  const terms = ["Long layers", "Peach tea", "Opal", "hoodie", "jeans", "sneakers"];
  const query = findArgs([...terms, "--body", "Female"]);
  const found = await findAssets(query);
  const example = JSON.parse(readFileSync("examples/anime-detailed.json"));
  assert.deepEqual(found.results.map(r => r.query), terms);
  for (const { choices } of found.results) {
    assert(choices.length > 0 && choices.length <= 5);
    for (const x of choices) assert(load(x.preview).length > 0);
  }
  const [hair, look, iris, ...clothes] = found.results.map(r => r.choices[0]);
  assert.deepEqual(hair.set.locks, example.locks);
  assert.equal(hair.autoMotion, "expressive");
  assert.equal(example.detailed.hairMotion, "auto");
  assert.equal(iris.set.detailed.iris, example.detailed.iris);
  assert.deepEqual(look.set.detailed.makeup, example.detailed.makeup);
  assert.equal(look.set.lip, example.lip);
  assert.equal(found.baseLayers.InnerBottom, "InnerBottom-Brief");
  for (const item of clothes) {
    const [[slot, id]] = Object.entries(item.set.wear);
    assert.equal(pieces.get(id).slot, slot);
    assert(pieces.get(id).dyes.some(d => d.key === item.primary));
  }
  const scoped = await availableOptions(["hair", "detailed.designs.iris"]);
  assert.deepEqual(Object.keys(scoped), ["hair", "detailed.designs.iris"]);
  assert(scoped.hair.includes(example.hair));
  assert(scoped["detailed.designs.iris"].some(x => x.id === example.detailed.iris));
  await assert.rejects(availableOptions(["detailed.unknown"]), /Unknown option/);
  await assert.rejects(availableOptions(["constructor"]), /Unknown option/);
});

test("new characters, patterns and restored selections use current garments", async () => {
  const { patterns } = await availableOptions(["patterns"]);
  const current = id => assert.ok(pieces.get(id)?.parts && !pieces.get(id).hidden, id);
  for (const id of patterns.pieces) current(id);
  for (const recipe of [
    ...templates.map(t => fromTemplate(t.id)),
    ...cast.flatMap(({ id }) => [project(id, true), sculptStarter(id), detailedStarter(id)]),
  ]) {
    for (const id of Object.values(recipe.wear)) current(id);
  }
  for (const body of ["Female", "Male"]) {
    const visible = Object.keys(clothes).flatMap(slot => rackEntries(rows, slot, body))
      .flatMap(tile => finishes(rows, tile, body));
    const expected = rows.filter(x => x.parts && !x.hidden && fits(x, body));
    assert.deepEqual(new Set(visible.map(x => x.id)), new Set(expected.map(x => x.id)));
    for (const row of visible) {
      assert.doesNotMatch(row.id, /-(?:Initial_|Default$|\d+$|[a-f0-9]{16}$)/, row.id);
      if (row.family) current(row.family);
    }
    for (const id of ["Shoes-Initial_1001", "Bottoms-1de3aa8c6c60f86f", "Tops-f48bcbc5e79b2f0e", "Bottoms-e36e41bb8563581c"]) {
      const slot = id.split("-")[0];
      assert.ok(!pieces.has(id), id);
      assert.ok(!rackEntries(rows, slot, body, id).some(x => x.id === id), id);
      const restored = normalizeOutfit({ wear: { [slot]: id } }, rows);
      for (const next of Object.values(restored.wear)) current(next);
    }
  }
});

test("shirt reviews use every current finish on the matching Anime starter", async () => {
  const { lineup, outfit } = await import("./shirt-review/catalog.mjs");
  const entries = lineup();
  assert.equal(entries.length, new Set(entries.map(item => item.key)).size);
  for (const body of ["Female", "Male"]) {
    const slots = ["InnerTop", "Tops", "Outerwear", "AccessorySide"];
    const expected = rows.filter(x => slots.includes(x.slot) && !x.hidden && fits(x, body));
    const items = entries.filter(item => item.body === body);
    assert.deepEqual(new Set(items.map(x => x.id)), new Set(expected.map(x => x.id)));
    for (const item of items) {
      const p = outfit(item);
      assert.equal(p.build, "AnimeDetailed");
      assert.equal(p.detailed.preset, "Athletic");
      assert.equal(p.wear[item.slot], item.id);
      assert.equal(p.wear.Bottoms, "Bottoms-Denim");
      if (item.category === "Outerwear") assert.equal(p.wear.Tops, "Tops-Crew");
      for (const id of Object.values(p.wear)) assert.ok(pieces.has(id) && !pieces.get(id).hidden, id);
    }
  }
});

test("every visible clothing name and Detailed design finds its own preview first", async () => {
  const { detailed } = await availableOptions(["detailed"]);
  const designs = [
    ...detailed.styles.map(x => x.label),
    ...Object.values(detailed.designs).flat().map(x => x.name),
    ...Object.values(detailed.makeup.looks).map(x => x.name),
  ];
  for (const body of ["Male", "Female"]) {
    const clothing = rows.filter(x => x.parts && !x.hidden && fits(x, body));
    const terms = [...new Set([...designs, ...clothing.map(x => labelFor(x, body))])];
    const { results } = await findAssets({ body, terms });
    assert.equal(results.length, terms.length);
    for (const { query, choices } of results) {
      assert.equal(choices[0]?.label, query, body + " " + query);
      assert(load(choices[0].preview).length > 0, query);
    }
  }
});

test("descriptive searches mark partial matches without changing colors or relaxing filters", async () => {
  const terms = ["long brown hair", "soft peach makeup", "navy hoodie", "Opal eyes", "Soft arch brows"];
  const { results } = await findAssets({ terms, body: "Female" });
  assert.deepEqual(results.map(r => r.matched), ["long", "peach", "hoodie", "opal", "soft arch"]);
  for (const result of results) {
    assert.match(result.hint, /Partial/);
    assert(result.choices.every(x => !x.kind && !x.id && !x.set.tints && !x.set.hair));
  }
  assert(results[0].choices.every(x => x.set.locks || x.set.style));
  assert.equal(results[1].choices[0].label, "Peach tea");
  assert.equal(results[2].choices[0].set.wear.Tops, "Tops-Cloud");
  assert.equal(results[3].choices[0].set.detailed.iris, "opal");
  assert.equal(results[4].choices[0].set.detailed.brow, "dawn");
  const { results: filtered } = await findAssets({ terms: ["navy hoodie", "short hair"], slot: "Shoes" });
  assert(filtered.every(r => !r.total));
  const opts = await availableOptions(["detailed.makeup.looks.peach"]);
  assert.deepEqual(results[1].choices[0].set.detailed.makeup, opts["detailed.makeup.looks.peach"].makeup);
});

test("eyewear searches return trait fields and thumbnails without displacing clothing", async () => {
  const terms = Object.values(traits.eyewear);
  const { results } = await findAssets({ terms, slot: "Eyewear" });
  for (const [i, id] of Object.keys(traits.eyewear).entries()) {
    const first = results[i].choices[0];
    assert.deepEqual(first.set, { eyewear: id });
    assert(load(first.preview).length > 0);
  }
  const { results: [round, patch] } = await findAssets({ terms: ["round glasses", "eyepatch"] });
  assert.equal(round.choices[0].set.eyewear, "round");
  assert.deepEqual(patch.choices.map(c => c.set.eyewear).sort(), ["medical", "patch"]);
  const { results: [medical, wire, sun] } = await findAssets({ terms: ["medical eye patch", "round eyeglasses", "aviator sun glasses"] });
  assert.equal(medical.choices[0].set.eyewear, "medical");
  assert.equal(wire.choices[0].set.eyewear, "round");
  assert.equal(sun.choices[0].set.eyewear, "aviators");
  assert.equal((await findAssets({ terms: ["round glasses"], slot: "Tops" })).results[0].total, 0);
});

test("agent searches respect tag intersections, full cuts and body-specific previews", async () => {
  const { results: [match] } = await findAssets(findArgs(["Tactical Rugged", "--slot", "Tops", "--body", "Male"]));
  assert(match.total > 0);
  for (const { set } of match.choices)
    for (const tag of ["Tactical", "Rugged"]) assert(tags[set.wear.Tops].includes(tag));
  const { results: [rig, brow, tank, miss] } = await findAssets({
    terms: ["Loose waves", "Soft arch", "Ribbed tank", "unknown-asset-xyz"], body: "Male",
  });
  assert.deepEqual(rig.choices[0].set, { style: "Ella", locks: {} });
  assert.equal(brow.choices[0].set.detailed.brow, "dawn");
  assert.equal(tank.choices[0].set.wear.InnerTop, "InnerTop-Rib");
  assert.equal(tank.choices[0].preview, "pieces/InnerTop-Rib.webp");
  const legacy = await listPieces(pieceArgs(["InnerTop-003", "--body", "Male"]));
  assert.equal(legacy.total, 0);
  assert(readFileSync("public/library/" + tank.choices[0].preview).length > 0);
  assert.equal(miss.total, 0);
  assert(miss.hint);
  assert.throws(() => findArgs(["foo", "--bogus"]));
});

test("app and lockfile versions agree", () => {
  assert.equal(JSON.parse(readFileSync("package.json")).version,
    JSON.parse(readFileSync("package-lock.json")).packages[""].version,
    "Bump the app with npm version so the lockfile agrees");
});

test("saved hats, headpieces and earrings are still available", () => {
  assert.deepEqual(Object.keys(traits.hat).sort(), recorded.hats);
  for (const slot of ["headpiece", "earrings"])
    assert.deepEqual(Object.keys(traits[slot]).sort(), recorded[slot]);
});

test("every released item still resolves in its saved slot or has a migration", () => {
  assert.equal(rows.length, pieces.size, "Duplicate piece ID");
  assert.ok(!pieces.has(bald));
  for (const r of rows) {
    if (r.cap) { assert(r.hidden); continue; }
    const slots = r.parts ? clothes : styles;
    assert.ok(Object.hasOwn(slots, r.slot), r.id);
    const known = r.parts ? recorded.wear : recorded.locks;
    assert.ok(known[r.slot]?.includes(r.id) || (r.guide && cast.some(m => m.id === r.id)), r.id + record);
    if (r.family) assert.ok(pieces.has(r.family), r.id + " needs its base cut");
    if (r.guide) assert.notEqual(hairStyle(r).order, Infinity, r.id + " needs a style label");
  }
  for (const key of ["wear", "locks"]) {
    for (const [slot, ids] of Object.entries(recorded[key])) {
      for (const id of ids) {
        const old = { [key]: { [slot]: id }, ...(key === "locks" && { style: "Rimor" }) };
        const next = normalizeHair(normalizeOutfit(old));
        assert.deepEqual(normalizeHair(normalizeOutfit(next)), next, id);
        if (key === "wear" && slot === "Socks" && ["Socks-110", "Socks-111"].includes(id)) {
          assert.deepEqual(next, { wear: {}, outfit: "none" });
          const combo = normalizeOutfit({
            wear: { Socks: id, Tops: "Tops-Crew" },
            tints: { [id + ".0.primary"]: "#aa2211", "Tops-Crew.0": "#222222" },
            textures: { [id + ".0"]: "retired" },
          });
          assert.deepEqual(combo.wear, { Tops: "Tops-Crew" });
          assert.deepEqual(combo.tints, { "Tops-Crew.0": "#222222" });
          assert.deepEqual(combo.textures, {});
          continue;
        }
        if (key === "locks") {
          const selected = fullCut(next);
          assert(selected === bald || fullCuts.has(selected), id);
          assert(Object.keys(next.locks).every(k => k === "AllHair" || k === "Base" && next.locks.Base === "Base-001"));
          continue;
        }
        assert.ok(Object.keys(next[key]).length, id + " lost its replacement");
        for (const [target, item] of Object.entries(next[key])) {
          const row = pieces.get(item);
          assert.ok(row && (row.slot === target || row.legacySlot === target) &&
            (key === "wear") === Boolean(row.parts), id + " no longer loads in " + slot);
        }
      }
    }
  }
});

test("all hair and both body fits have valid buffers, triangles and skin weights", () => {
  for (const row of rows) {
    if (row.guide) {
      const mesh = decodeGuide(row.id, load(guideFile(row.id)));
      assert(mesh.pos.every(Number.isFinite) && mesh.normal.every(Number.isFinite) &&
        mesh.uv.every(Number.isFinite) && mesh.index.every(i => i * 3 < mesh.pos.length), row.label);
      assert(existsSync("public/library/" + guideFile(row.id, "webp")));
      continue;
    }
    const meshes = row.parts?.flatMap(part => [part.Astrid, part.Rimor]) ?? [];
    for (const { file, n, count } of meshes) {
      const bytes = load("pieces/" + file);
      const offset = n * 56;
      assert.ok(n > 0 && count > 0 && count % 3 === 0, file);
      assert.equal(bytes.length, offset + 2 * count, file);
      const triangles = new Uint16Array(bytes.buffer, offset, count);
      assert.ok(triangles.every(i => i < n), file);
      const attributes = new Float32Array(bytes.buffer, 0, n * 8);
      assert.ok(attributes.every(Number.isFinite), file);
      const w = new Float32Array(bytes.buffer, n * 40, n * 4);
      for (let i = 0; i < w.length; i += 4) {
        const sum = w[i] + w[i + 1] + w[i + 2] + w[i + 3];
        assert.ok(Math.abs(sum - 1) < 0.001, file + " invalid skin weights");
      }
    }
  }
});

async function roundTrip(project) {
  const recipe = JSON.parse(JSON.stringify(project));
  const { doc } = readAvatar(await compose(recipe, lib, async file => load(file)));
  const vrm = doc.extensions.VRMC_vrm;
  assert.ok(vrm.humanoid.humanBones.head, project.name);
  assert.equal(vrm.meta.name, project.name);
  assert.ok(doc.meshes.every(m => m.primitives.length), project.name);
  assert.ok(doc.materials.some(m => m.extensions?.VRMC_materials_mtoon), project.name);
  if (["Chibi", "PS2"].includes(project.build))
    assert.equal(doc.asset.extras.mazatBuild, project.build);
  if (["Chibi", "PS2"].includes(project.build)) assert.equal(animeSettings(doc), undefined);
  return doc;
}

test("Anime exports keep cel parameters, light-touch face art and a hardware mask", async () => {
  const p = { ...fromTemplate("mika"), build: "Sculpt", wear: {
    Tops: "Tops-Uniform", Bottoms: "Bottoms-Combat", Outerwear: "Outerwear-LoadedCarrier",
  } };
  const render = async shading => readAvatar(await compose({ ...p, shading }, lib, async f => load(f)));
  const model = await render({ preset: "Anime", azimuth: -42 });
  const { doc, binary } = model;
  assert.equal(animeSettings(doc).light.azimuth, -42);
  const carrier = m => m.doc.materials.find(x =>
    x.extras?.mazatFabric?.slot === "Outerwear").extensions.VRMC_materials_mtoon;
  const toon = carrier(model);
  assert.deepEqual(toon.shadeColorFactor, [0.175, 0.207, 0.294]);
  assert.equal(toon.shadingToonyFactor, 0.984);
  assert.ok(Math.abs(toon.shadingShiftFactor + 0.245) < 1e-6);
  const texture = doc.textures[toon.outlineWidthMultiplyTexture.index];
  const view = doc.bufferViews[doc.images[texture.source].bufferView];
  const mask = decode(binary.subarray(view.byteOffset, view.byteOffset + view.byteLength));
  assert.equal(mask.data[2 * mask.width + 66], 0);
  assert.equal(mask.data[40 * mask.width + 24], 255);
  const face = m => decode(imageAt(m, m.doc.materials.findIndex(x => /_Face_\d+_SKIN/.test(x.name))));
  const light = face(model);
  const flat = await render({ preset: "Flat", skin: 36 });
  assert.equal(animeSettings(flat.doc), undefined);
  assert.equal(carrier(flat).outlineWidthMultiplyTexture, undefined);
  const original = face(flat);
  const texel = (x, y) => (y * light.width + x) * light.channels + 1;
  assert.ok(light.data[texel(512, 669)] > original.data[texel(512, 669)]);
  assert.ok(light.data[texel(522, 684)] < original.data[texel(522, 684)]);
  assert.equal(light.data[texel(512, 650)], original.data[texel(512, 650)]);
  const off = await render({ preset: "Anime", outline: 0, clothing: 0 });
  assert.equal(animeSettings(off.doc).outline, 0);
  assert.equal(carrier(off).outlineWidthFactor, 0);
  assert.deepEqual(carrier(off).shadeColorFactor, [1, 1, 1]);
  assert.deepEqual(face(off).data, light.data);
});

test("custom colors keep the recipe format and reject malformed overrides", () => {
  const p = detailedStarter("Yvette-Proto");
  for (const invalid of ["#abc", "blue", "AAFF00", "#12345678", "#fffxyz", 864]) {
    assert.throws(() => validate({ ...p, hair: invalid }, lib));
    assert.throws(() => validate({ ...p, skinColor: invalid }, lib));
    assert.throws(() => validate({ ...p, detailed: { tips: invalid } }, lib));
  }
  for (const hair of ["", "Black", "#ff84CD", "#000000", "#ffffff"]) {
    const saved = storedProject({ ...p, hair, detailed: { ...p.detailed, tips: hair } });
    const restored = validate(readProjectIds(JSON.parse(JSON.stringify(saved))), lib);
    assert.equal(restored.hair, hair);
    assert.equal(restored.detailed.tips, hair);
    assert.equal(restored.browColor, "hair");
  }
});

test("palette and hex dyes produce the same hair, scalp and matched brows on export", async () => {
  const p = detailedStarter("Rimor");
  p.hair = "Blue";
  p.detailed.tips = "Aqua";
  const hex = (label) => lib.hair.find(h => h.label === label).color;
  const render = async () => readAvatar(await compose(storedProject(p), lib, async file => load(file)));
  const material = (model, name) => {
    const index = model.doc.materials.findIndex(m => m.name.includes(name));
    assert(index >= 0, name);
    return Buffer.from(imageAt(model, index));
  };
  const palette = await render();
  p.hair = hex(p.hair);
  p.detailed.tips = hex(p.detailed.tips);
  const equivalent = await render();
  const hair = equivalent.doc.asset.extras.mazatHair;
  assert.equal(hair.color, p.hair);
  assert.equal(hair.tips, p.detailed.tips);
  const maps = ["_Hair_", "_HairBack_", "_FaceBrow_"];
  for (const name of maps)
    assert(material(palette, name).equals(material(equivalent, name)), name);
  p.detailed.tips = "#16db83";
  const tips = await render();
  for (const name of maps)
    assert.equal(material(tips, name).equals(material(equivalent, name)), name !== "_Hair_", name);
  p.hair = "#ca3461";
  const changed = await render();
  for (const name of maps)
    assert(!material(tips, name).equals(material(changed, name)), name);
});

test("Chibi and PS2 custom colors survive the CLI, save and export", async () => {
  for (const build of ["Chibi", "PS2"]) {
    const input = { build, body: "Female", hair: "#0d9abc", skinColor: "#f9a75d", browColor: "hair" };
    const { recipe, bytes } = await renderCharacter(input);
    const saved = storedProject(recipe);
    const avatar = readAvatar(bytes);
    assert.equal(saved.skinColor, input.skinColor);
    assert.equal(saved.hair, input.hair);
    assert.equal(avatar.doc.asset.extras.mazatHair.color, input.hair);
    delete saved.skinColor;
    const cleared = readAvatar((await renderCharacter(saved)).bytes);
    for (const part of ["_Face_00_SKIN", "_Body_00_SKIN"]) {
      const tex = model => imageAt(model, model.doc.materials.findIndex(m => m.name.includes(part)));
      assert(!Buffer.from(tex(avatar)).equals(tex(cleared)), build + " " + part);
    }
  }
});

test("coiled cuts use their own guide and palette across all native rigs", async () => {
  for (const build of ["Sculpt", "Chibi", "PS2"]) {
    for (const AllHair of ["AllHair-high-short", "AllHair-afro-short"]) {
      const paths = new Set();
      const model = readAvatar(await compose({
        ...fromTemplate("mika"), build, locks: { AllHair }, hair: "Medium Brown",
        values: { hairLength: 40, hairVolume: -35 },
      }, lib, async file => { paths.add(file); return load(file); }));
      const { doc } = model;
      const node = doc.nodes.find(n => n.name === "Hair");
      const cuts = doc.meshes[node.mesh].primitives.filter(q => q.extras?.mazatDesign?.role === "hair");
      assert.equal(cuts.length, 1);
      const [shell] = cuts;
      assert.deepEqual([...paths].filter(f => f.startsWith("detailed/hair/")), [guideFile(AllHair)]);
      assert.equal(shell.extras.mazatDesign.assetId, assetId("hair", AllHair));
      assert.equal(doc.asset.extras.mazatHair.style, assetId("hair", AllHair));
      assert.equal(doc.asset.extras.mazatHair.color, lib.hair.find(h => h.label === "Medium Brown").color);
      assert.ok(doc.accessors[shell.attributes.WEIGHTS_0].count > 0);
      const { width, height } = decode(imageAt(model, shell.material));
      assert(width >= 256 && height >= 256);
    }
  }
});

test("v1 projects from the original release and current templates export rigged VRMs", async () => {
  const seen = new Set();
  for (const p of [...saved, ...templates.map(t => fromTemplate(t.id))]) {
    const key = JSON.stringify(p);
    if (seen.has(key)) continue;
    seen.add(key);
    await roundTrip(p);
  }
});

test("old shading IDs load and every Anime preset exports with a custom override", async () => {
  for (const preset of recorded.shaders)
    assert.ok(Object.hasOwn(presets, shadingFor({ shading: { preset } }).preset));
  for (const [preset, defaults] of Object.entries(presets)) {
    assert.ok(recorded.shaders.includes(preset), preset + record);
    for (const key of Object.keys(ranges)) assert.ok(Number.isFinite(defaults[key]), preset + " " + key);
    shadingFor({ shading: { ...defaults, preset } });
    const p = { ...fromTemplate("mika"), shading: { preset, outline: 83 } };
    assert.equal(shadingFor(p).outline, 83);
    const doc = await roundTrip(p);
    if (["Hoyo", "Manga"].includes(preset)) assert.equal(doc.asset.extras.mazatStyle, preset);
  }
});

test("a dropped thumbnail retries once, unless its rack has already changed", t => {
  const pending = [];
  t.mock.method(globalThis, "setTimeout", fn => pending.push(fn));
  class Thumbnail extends EventTarget {
    isConnected = true;
    requests = [];
    set src(url) { this.requests.push(url); }
    getAttribute(name) { return name === "src" ? this.requests.at(-1) : null; }
  }
  const selected = new Thumbnail(), removed = new Thumbnail(), changed = new Thumbnail();
  const file = "models/sculpt-Male-Slim.webp";
  let missing = 0;
  for (const image of [selected, removed, changed]) {
    libraryImage(image, file, () => missing++);
    image.dispatchEvent(new Event("error"));
  }
  removed.isConnected = false;
  changed.src = "new.webp";
  for (const retry of pending.splice(0)) retry();
  assert.equal(missing, 0);
  assert.deepEqual(selected.requests, [libraryUrl(file), libraryUrl(file)]);
  assert.deepEqual(removed.requests, [libraryUrl(file)]);
  assert.equal(changed.getAttribute("src"), "new.webp");
  selected.dispatchEvent(new Event("error"));
  assert.equal(missing, 1);
  assert.equal(pending.length, 0);
});

test("a lost wardrobe request retries the same revision once, without retrying a 404", async t => {
  const requests = [];
  const path = "pieces/Socks-Knee.png";
  const url = libraryUrl(path, "../library/");
  t.mock.method(globalThis, "fetch", async (src, options) => {
    requests.push([src, options.cache]);
    if (requests.length === 1) throw new TypeError("Failed to fetch");
    if (requests.length === 2) return new Response(Uint8Array.of(13, 9));
    return new Response(null, { status: 404 });
  });
  assert.deepEqual(await libraryBytes(path, "../library/", true), Uint8Array.of(13, 9));
  assert.deepEqual(requests, [[url, "reload"], [url, "reload"]]);
  await assert.rejects(libraryBytes(path), /Missing local asset/);
  assert.equal(requests.length, 3);
});

test("editor and worker resolve revised clothing files under the same library root", () => {
  const folders = JSON.parse(readFileSync("tools/library-lock.json"));
  const root = new URL("https://example.com/studio/");
  for (const file of ["index.json", "pieces/index.json", "pieces/Bottoms-Denim.webp",
    "pieces/zones/Bottoms-Denim.png", lib.solar[pieces.get("Bottoms-Denim").parts[0].map]]) {
    const group = file.includes("/") ? file.split("/")[0] : ".";
    const expected = new URL("library/" + file, root);
    expected.searchParams.set("rev", folders[group].sha256.slice(0, 16));
    assert.equal(new URL(libraryUrl(file), root).href, expected.href);
    const worker = new URL("assets/worker.js", root);
    assert.equal(new URL(libraryUrl(file, "../library/"), worker).href, expected.href);
  }
});
