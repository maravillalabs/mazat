import assert from "node:assert/strict";
import { assetId, guideFile } from "../src/asset-ids.js";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { decode } from "fast-png";
import { compose } from "../src/compose.js";
import { readAvatar, detailedHairReport } from "../src/avatar.js";
import { stream } from "../src/fit.js";
import { normalizeHair } from "../src/hair.js";
import { assets } from "../src/detailed/assets.js";
import { loadGuide } from "../src/detailed/hair/guide.js";
import { fromTemplate, templates } from "../src/templates.js";
import { exportShader, shaderChoices, shadingFor } from "../src/shading.js";
import { builds, buildLabel } from "../src/physiques.js";
import { detailedStarter, sculptStarter, validate } from "../src/catalog.js";
import {
  detailed,
  detailedRender,
  detailedSettings,
  detailGroups,
  designs,
  fullCuts,
  hairMotionFor,
} from "../src/detailed/settings.js";
import { cosmeticChoices, looks, makeupDefaults, makeupInk, makeupSettings } from "../src/detailed/cosmetics.js";
import { image } from "../src/detailed/hair/base/ink.js";
import { image as faceImage, pixel } from "../src/detailed/face/paint.js";
import { applyMakeup } from "../src/detailed/face/makeup.js";
import { scalpFrame } from "../src/detailed/hair/wear.js";
import { menus, surface } from "../src/detailed/face/index.js";

const load = (path) => new Uint8Array(readFileSync("public/library/" + path));
const lib = JSON.parse(new TextDecoder().decode(load("index.json")));
const exportModel = async (p, refit) => readAvatar(await compose(p, lib, async (path) => load(path), null, refit));

test("Anime starters and eight templates use the detailed rig and retain Classic file support", () => {
  assert.deepEqual(builds, ["Chibi", detailed, "PS2"]);
  assert.equal(buildLabel("Sculpt"), "Anime Classic");
  assert.equal(buildLabel(detailed), "Anime");
  const anime = [];
  for (const t of templates) {
    const p = fromTemplate(t.id);
    assert.ok(builds.includes(p.build));
    validate(p, lib);
    if (p.build === detailed) {
      assert.equal(p.shading.preset, "AAA Anime");
      assert.ok(fullCuts.has(p.locks.AllHair));
      anime.push(p.detailed);
    } else assert.equal(p.detailed, undefined);
  }
  assert.equal(anime.length, 8);
  for (const key of ["eye", "iris", "brow", "mouth", "makeup"])
    assert.ok(new Set(anime.map(d => JSON.stringify(d[key]))).size >= 5, key);
  for (const [id, body] of [
    ["Rimor", "Male"],
    ["Yvette-Proto", "Female"],
  ]) {
    const original = sculptStarter(id);
    validate(original, lib);
    assert.equal(original.build, "Sculpt");
    assert.equal(original.detailed, undefined);
    const p = detailedStarter(id);
    validate(p, lib);
    assert.equal(p.shading.preset, "AAA Anime");
    validate({ ...p, detailed: { eye: "base" } }, lib);
    assert.equal(p.detailed.preset, "Athletic");
    assert.ok(fullCuts.has(p.locks.AllHair));
    assert.equal(p.detailed.motion, body === "Female");
    const modular = { ...original, build: detailed, locks: { Back: "Back-325" } };
    const render = detailedRender(modular, body);
    assert.deepEqual(render.locks, {});
    assert.equal(render.style, original.style);
    assert.deepEqual(modular.locks, { Back: "Back-325" });
    for (const [preset, values] of Object.entries(detailGroups[body])) {
      assert.deepEqual(detailedSettings(body, { preset, values }).values, values);
      assert.ok(existsSync("public/library/models/animedetailed-" + body + "-" + preset + ".webp"));
    }
  }
});

test("Detailed hair follows the cut unless a project explicitly selects a strength", () => {
  for (const body of ["Female", "Male"]) assert.equal(detailedSettings(body, {}).hairMotion, "auto");
  for (const row of fullCuts.values()) {
    const motion = hairMotionFor(row.id);
    assert.ok(["natural", "expressive", "dynamic"].includes(motion), row.id);
    assert.equal(motion, fullCuts.get(row.parent).motion);
    for (const fixed of ["off", "subtle", "natural", "expressive", "dynamic"])
      assert.equal(hairMotionFor(row.id, fixed), fixed);
  }
  assert.equal(hairMotionFor("Rimor"), "dynamic");
  assert.equal(hairMotionFor("Ella"), "expressive");
  assert.equal(hairMotionFor("Yvette-Proto"), "natural");
  assert.equal(hairMotionFor("AllHair-217"), "natural"); // Braided crop has a free tail.
  assert.equal(hairMotionFor("Bald"), "off");
});

test("Retired Anime cuts resolve on open without altering Classic or losing manual settings", () => {
  for (const [old, id] of [
    ["AllHair-9ea8c7a9062d1391", "AllHair-a5e131cedde06917"],
    ["AllHair-6663486c46780d87", "AllHair-9d94523aea539770"],
    ["AllHair-7bd28acb70063242", "AllHair-9d94523aea539770"],
    ["AllHair-99d0f2bc1a95ccf2", "AllHair-9d94523aea539770"],
    ["AllHair-a521431fa87c7624", "AllHair-d8ef7bb1655122d1"],
  ]) {
    const p = detailedStarter("Yvette-Proto");
    p.locks = { AllHair: old };
    Object.assign(p.detailed, { hairMotion: "subtle", tips: "Pink", saturation: 76 });
    assert.ok(!fullCuts.has(old) && fullCuts.has(id));
    assert.equal(hairMotionFor(old), hairMotionFor(id));
    assert.equal(detailedRender(p, "Female").locks.AllHair, id);
    const next = normalizeHair(p);
    validate(next, lib);
    assert.deepEqual(next, { ...p, locks: { AllHair: id } });
    assert.equal(p.locks.AllHair, old);
    assert.equal(normalizeHair(next), next);
    const classic = { ...p, build: "Sculpt" };
    for (const build of ["Sculpt", "PS2", "Chibi"])
      assert.deepEqual(normalizeHair({ ...classic, build }), { ...next, build });
  }
});

test("Anime loads just the selected guide, retries a failed read and shares the in-flight request", async () => {
  let reads = 0;
  const read = async (path) => {
    assert.equal(path, guideFile("Ella"));
    if (!reads++) throw Error("Interrupted load");
    return load(path);
  };
  await assert.rejects(loadGuide("Ella", read), /Interrupted load/);
  const [a, b] = await Promise.all([loadGuide("Ella", read), loadGuide("Ella", read)]);
  assert.equal(a, b);
  assert.equal(reads, 2);
  assert.ok(a.paint.reflection && a.paint.depth.some((n) => n >= 72), "Missing reflected light palette");
  assert.ok(a.paint.line.data.some((n) => n > 0));
  assert.equal(a.reflection[0], 137);
  await assert.rejects(loadGuide("Rimor", () => load(guideFile("Ella"))), /Mismatched Anime/);
});

test("eye displacement caches are shared within a library and isolated between revisions", async () => {
  const recipe = { sex: "F", eye: "round", values: {} };
  const first = async file => load(file);
  const other = async file => load(file);
  const [a, b, c] = await Promise.all([assets(first, recipe), assets(first, recipe), assets(other, recipe)]);
  assert.ok(a.eyes.shapes.base.length);
  assert.equal(a.eyes, b.eyes);
  assert.notEqual(a.eyes.shapes.base.buffer, c.eyes.shapes.base.buffer);
});

test("Detailed designs resolve to the same menus and previews used by the fitting worker", () => {
  for (const [key, rows] of Object.entries(designs)) {
    if (key !== "eye")
      assert.deepEqual(
        rows.map((r) => r.id),
        menus[key].map((r) => r.id),
      );
    for (const row of rows)
      for (const sex of ["F", "M"]) {
        const name = sex + "-" + key + "-" + row.id;
        assert.ok(existsSync("public/library/detailed/face/" + name + ".webp"), name);
        if (key === "eye" && row.id !== "base") assert.ok(existsSync("public/library/detailed/" + sex + "-" + row.id + ".bin"));
      }
  }
  const main = [...fullCuts.values()];
  assert.ok(main.length >= 60);
  assert.equal(new Set(main.map((c) => c.label)).size, main.length);
  for (const cut of main) {
    assert.equal(cut.id, cut.parent);
    for (const ext of ["webp", "bin"]) assert.ok(existsSync("public/library/" + guideFile(cut.id, ext)), cut.id);
  }
  for (const options of [
    { values: { bust: 701 } },
    { values: { tone: 51 } },
    { iris: "unknown" },
    { mouth: "parted" },
    { tips: "unknown" },
    { reach: 1.1 },
    { saturation: -1 },
    { hairMotion: "unsafe" },
    { skinColor: "#dd22" },
    { skinColor: 52 },
    { makeup: null },
    { makeup: { lashes: "unknown" } },
    { makeup: { lower: "constructor" } },
    { makeup: { liner: [] } },
    { makeup: { blushColor: "pink" } },
    { makeup: { lipstick: "gloss" } },
    { makeup: { shadowStrength: 101 } },
    { makeup: { underEye: 2.5 } },
  ])
    assert.throws(() => detailedSettings("Female", options, lib.hair));
  assert.throws(() => detailedSettings("Male", { values: { bust: 100 } }));
});

function inspect(model, motion) {
  const { doc } = model;
  const vrm = doc.extensions.VRMC_vrm;
  assert.equal(doc.asset.extras.mazatBuild, detailed);
  assert.equal(doc.asset.extras.mazatStyle, "Anime");
  assert.ok(doc.asset.extras.mazatAnime);
  assert.ok(vrm.expressions.preset.blink.morphTargetBinds.length);
  const springs = doc.extensions.VRMC_springBone.springs;
  assert.equal(
    springs.some((s) => s.name === "Mazat_L_Thigh"),
    motion,
  );
  assert.equal(
    springs.some((s) => s.name === "Mazat_R_Seat"),
    motion,
  );
  for (const s of springs) for (const j of s.joints) assert.ok(doc.nodes[j.node]);
  for (const s of doc.skins) assert.equal(doc.accessors[s.inverseBindMatrices].count, s.joints.length);
  for (const m of doc.meshes)
    for (const q of m.primitives) {
      const a = q.attributes;
      assert.ok(doc.materials[q.material]);
      for (const id of Object.values(a)) assert.equal(doc.accessors[id].count, doc.accessors[a.POSITION].count);
      for (const id of [a.NORMAL, a.POSITION]) {
        if (id == null) continue;
        const data = stream(model, id),
          bounds = doc.accessors[id];
        let valid = true;
        for (let i = 0; i < data.length; i++)
          if (
            !Number.isFinite(data[i]) ||
            (bounds.min && (data[i] < bounds.min[i % 3] || data[i] > bounds.max[i % 3]))
          )
            valid = false;
        assert.ok(valid, "invalid vertex or bounds at accessor " + id);
      }
    }
}

// Long Layers used to leave a row of nearly rigid vertices between moving
// rows. The four joint slots were filled by tiny shoulder and spine shares.
// Check the weights actually serialized, both on initial fit and after edits.
function assertFreeLengths(model) {
  const { node, delta, scale } = scalpFrame(model);
  const { nodes, skins, meshes } = model.doc;
  const joints = skins[node.skin].joints.map((i) => nodes[i].name.startsWith("Mazat_Hair_Fall"));
  const attrs = meshes[node.mesh].primitives[0].attributes;
  const pos = stream(model, attrs.POSITION);
  const ids = stream(model, attrs.JOINTS_0), weights = stream(model, attrs.WEIGHTS_0);
  let tips = 0;
  for (let i = 0; i < pos.length / 3; i++) {
    if (pos[i * 3 + 1] > delta[1] + 1.15 * scale || pos[i * 3 + 2] > delta[2] - 0.045 * scale) continue;
    let moving = 0;
    for (let k = 4 * i; k < 4 * i + 4; k++) if (joints[ids[k]]) moving += weights[k];
    assert.ok(moving > 0.1, "Pinned hair tip at vertex " + i);
    tips++;
  }
  assert.ok(tips > 100, "Missing free lengths");
}

test("Detailed wardrobe, custom face and dye survive save and live fitting matches the VRM", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.locks = { AllHair: "AllHair-246" };
  p.wear.Tops = "Tops-009";
  delete p.tints["Tops-028.0"];
  p.hair = "Blue";
  Object.assign(p.detailed, {
    eye: "feline",
    iris: "opal",
    mouth: "smile",
    brow: "dawn",
    saturation: 97,
    tips: "Red",
    reach: 0.37,
    preset: "Hourglass",
  });
  const snapshot = structuredClone(p);
  let preview;
  const start = await exportModel(p, (fn) => {
    preview = fn;
  });
  assert.deepEqual(p, snapshot);
  inspect(start, true);
  assertFreeLengths(start);
  Object.assign(p.detailed.values, { bust: 700, lift: 24, waist: -23, hips: 60 });
  p.values.hairLength = 79;
  p.values.hairVolume = 32;
  const { patch } = await preview({ settings: p.detailed, ...p.values });
  const rebuilt = await exportModel(JSON.parse(JSON.stringify(p)));
  inspect(rebuilt, true);
  assertFreeLengths(rebuilt);
  const tag = rebuilt.doc.asset.extras.mazatHair;
  assert.equal(tag.style, assetId("hair", "AllHair-246"));
  assert.equal(tag.motion, "expressive");
  assert.equal(p.detailed.hairMotion, "auto");
  assert.equal(await preview({ settings: { ...p.detailed, hairMotion: "off" }, ...p.values }), undefined);
  const roots = (m) => m.doc.nodes.filter((n) => n.name?.startsWith("Mazat_Hair_"));
  assert.ok(roots(start).length);
  assert.deepEqual(roots(start), roots(rebuilt));
  assert.equal(tag.saturation, 97);
  assert.equal(tag.tips, "Red");
  assert.equal(tag.reach, 0.37);
  const hair = rebuilt.doc.nodes.find((n) => n.name === "Hair");
  const mat = rebuilt.doc.materials[rebuilt.doc.meshes[hair.mesh].primitives[0].material];
  assert.ok(mat.extensions.VRMC_materials_mtoon.outlineWidthFactor > 0);
  const attrs = { position: "POSITION", normal: "NORMAL", skinWeight: "WEIGHTS_0", skinIndex: "JOINTS_0" };
  for (const [mesh, pieces] of Object.entries(patch.geometry)) {
    const prims = rebuilt.doc.meshes[mesh].primitives;
    assert.equal(pieces.length, prims.length);
    for (const [i, piece] of pieces.entries()) {
      assert.equal(piece.material, prims[i].material);
      for (const [key, attr] of Object.entries(attrs)) {
        if (prims[i].attributes[attr] == null) continue;
        const expected = stream(rebuilt, prims[i].attributes[attr]);
        const actual = piece.attributes[key];
        assert.equal(actual.length, expected.length);
        assert.equal(
          actual.findIndex((v, j) => v !== expected[j]),
          -1,
          key,
        );
      }
    }
  }
});

test("Detailed supports a bald full-body export and does not add secondary body motion on Male", async () => {
  const p = detailedStarter("Rimor");
  p.preserveFullBody = true;
  p.detailed.preset = "Muscular";
  p.locks = { AllHair: "Bald" };
  const m = await exportModel(p);
  inspect(m, false);
  assert.equal(m.doc.asset.extras.mazatHair, undefined);
  assert.ok(!m.doc.extensions.VRMC_springBone.springs.some((s) => /Hair/.test(s.name)));
  const visible = m.doc.meshes.flatMap((o) => o.primitives.map((q) => m.doc.materials[q.material].name));
  assert.ok(visible.every((name) => !/_HairBack_|_HAIR\b/.test(name)));
});

test("Detailed closed hoods tuck long locks and follow both the skull and shoulders", async () => {
  for (const [base, outerwear] of [
    ["Yvette-Proto", "Outerwear-Ghillie"],
    ["Rimor", "Outerwear-Rain"],
  ]) {
    const p = detailedStarter(base);
    p.locks = { AllHair: "AllHair-246" };
    p.wear.Outerwear = outerwear;
    p.detailed.motion = false;
    p.values.hairLength = 100;
    p.values.hairVolume = 100;
    const model = await exportModel(p);
    inspect(model, false);
    const { doc } = model;
    assert.ok(!doc.extensions.VRMC_springBone.springs.some((s) => s.name === "Bust"));
    const body = doc.nodes.find((n) => n.name === "Body");
    const fabric = doc.meshes[body.mesh].primitives.find(
      (q) => doc.materials[q.material].extras?.mazatFabric?.key === outerwear + ".0",
    );
    const joints = stream(model, fabric.attributes.JOINTS_0);
    const weight = stream(model, fabric.attributes.WEIGHTS_0);
    const bones = doc.extensions.VRMC_vrm.humanoid.humanBones;
    const joint = (key) => doc.skins[body.skin].joints.indexOf(bones[key].node);
    const head = joint("head"),
      chest = joint("upperChest");
    let blend = false,
      rigid = false;
    for (const i of new Set(stream(model, fabric.indices))) {
      const w = (k) => {
        for (let j = 4 * i; j < 4 * i + 4; j++) if (joints[j] === k) return weight[j];
        return 0;
      };
      if (w(head) === 1) rigid = true;
      if (w(head) > 0.1 && w(chest) > 0.3) blend = true;
    }
    assert.ok(rigid && blend, outerwear + " needs a rigid crown and a blended neck");
    const hair = doc.nodes.find((n) => n.name === "Hair");
    const q = doc.meshes[hair.mesh].primitives[0];
    const positions = stream(model, q.attributes.POSITION);
    const heights = [...new Set(stream(model, q.indices))].map((i) => positions[3 * i + 1]);
    // The full-length curtain normally extends well past the shoulders.
    // In a sealed hood it has to stay entirely inside the upper garment.
    assert.ok(Math.min(...heights) > (base === "Rimor" ? 1.4 : 1.22));
  }
});

test("Anime retains Base eyes and exports the AAA lighting data separately from Simple", async () => {
  assert.deepEqual(Object.keys(shaderChoices), ["Toon", "Simple", "AAA Anime", "Manga"]);
  assert.equal(shadingFor({ shading: { preset: "Toon" } }).preset, "Flat");
  assert.deepEqual(shadingFor({ shading: { preset: "Simple" } }), shadingFor({ shading: { preset: "Anime" } }));
  assert.ok(designs.eye.some(e => e.id === "base"));
  const p = fromTemplate("mika");
  p.detailed.eye = "base";
  const aaaModel = await exportModel(p);
  const simpleModel = await exportModel({ ...p, shading: { preset: "Simple" } });
  const { doc } = aaaModel, simple = simpleModel.doc;
  assert.equal(exportShader(doc), "AAA Anime");
  assert.equal(exportShader(simple), "Simple");
  assert.equal(doc.asset.extras.mazatHybrid.version, 1);
  assert.equal(simple.asset.extras.mazatHybrid, undefined);
  assert.deepEqual(doc.asset.extras.mazatAnime, simple.asset.extras.mazatAnime);
  assert.deepEqual(doc.extensions.VRMC_springBone, simple.extensions.VRMC_springBone);
  const materials = doc.meshes.flatMap(m => m.primitives.map(p => doc.materials[p.material]));
  const toon = re => materials.find(m => re.test(m.name)).extensions.VRMC_materials_mtoon;
  const face = toon(/_Face_\d+_SKIN/);
  const hair = toon(/_Hair_.*_HAIR/i);
  const body = toon(/_Body_\d+_SKIN/);
  const cloth = materials.find(m => m.extras?.mazatFabric?.slot === "Tops").extensions.VRMC_materials_mtoon;
  const imageName = t => doc.images[doc.textures[t.index].source].name;
  assert.match(imageName(face.shadingShiftTexture), /facial accents/);
  assert.match(imageName(hair.matcapTexture), /hair light/);
  assert.match(imageName(hair.rimMultiplyTexture), /lock reflectance/);
  // Compaction can renumber textures. Compare the actual line weights, not the indices.
  const mask = hairMask(aaaModel);
  assert.equal(Buffer.compare(mask, hairMask(simpleModel)), 0, "AAA Anime lost the cut's line weights");
  const { data, channels } = decode(mask);
  // MToon samples green. A grayscale image supplies the same value to RGB.
  const channel = channels < 3 ? 0 : 1;
  assert.ok(data.some((v, i) => i % channels === channel && v < 32), "Missing suppressed edges");
  assert.ok(data.some((v, i) => i % channels === channel && v > 192), "Missing strong outlines");
  assert.match(imageName(body.matcapTexture), /skin edge/);
  assert.match(imageName(cloth.matcapTexture), /textile edge/);
  assert.ok(body.outlineWidthFactor > 0);
  assert.ok(!simple.images.some(img => img.name?.startsWith("AAA Anime")));
  const head = doc.meshes.find(m => m.primitives.some(p => /_Face_\d+_SKIN/.test(doc.materials[p.material].name)));
  const skin = head.primitives.find(p => /_Face_\d+_SKIN/.test(doc.materials[p.material].name));
  assert.ok(head.primitives.every(p => p === skin || p.attributes.NORMAL !== skin.attributes.NORMAL));
});

test("Detailed alternate shading presets keep their export labels without the Anime lighting pass", async () => {
  const p = detailedStarter("Yvette-Proto");
  for (const preset of ["Flat", "Hoyo", "Manga"]) {
    p.shading = { preset };
    const { doc } = await exportModel(p);
    assert.equal(doc.asset.extras.mazatBuild, detailed);
    assert.equal(doc.asset.extras.mazatStyle, preset);
    assert.equal(doc.asset.extras.mazatAnime, undefined);
    assert.equal(doc.asset.extras.mazatHair.fringe, undefined);
    assert.ok(doc.materials.some((m) => m.extensions?.VRMC_materials_mtoon));
  }
});

test("Detailed makeup presets are editable, sparse and independent of skin tone", () => {
  assert.deepEqual(makeupSettings(), makeupDefaults);
  assert.deepEqual(makeupInk(makeupDefaults, "F"), { lashColor: "#301820", linerColor: "#1b0d12" });
  assert.deepEqual(makeupInk({ lashColor: "#ff0088" }, "M"), { lashColor: "#ff0088", linerColor: "#8f004c" });
  assert.equal(makeupInk({ linerColor: "#274b70" }, "M").linerColor, "#274b70");
  for (const look of Object.values(looks)) {
    const m = makeupSettings(look.makeup);
    const p = detailedStarter("Yvette-Proto");
    Object.assign(p.detailed, { skinColor: "#82AcBF", makeup: look.makeup });
    p.lip = look.lip;
    validate(p, lib);
    const saved = JSON.parse(JSON.stringify(p));
    assert.deepEqual(detailedSettings("Female", saved.detailed).makeup, m);
    assert.equal(saved.detailed.skinColor, "#82AcBF");
    assert.ok(!Object.hasOwn(look.makeup, "skinColor"));
  }
});

test("Detailed shadow follows both outer corners and fades completely at zero strength", () => {
  // Isolate the painted shape from asymmetry already present on a character.
  const skin = faceImage(1024, 1024);
  const rig = {
    sex: "F", prim: { skin: { material: 0 } }, changed: new Map(),
    get: () => skin,
    assign: (name, texture) => assert.equal(texture, skin),
  };
  for (const shadow of Object.keys(cosmeticChoices.shadow)) {
    if (shadow === "none") continue;
    skin.data.fill(220);
    const makeup = makeupSettings({ shadow, shadowStrength: 0, shadowColor: "#8d304b" });
    applyMakeup(rig, { makeup });
    assert.ok(skin.data.every((v) => v === 220), shadow + " at zero");
    applyMakeup(rig, { makeup: { ...makeup, shadowStrength: 75 } });
    for (const [x, y] of [[729, 531], [758, 537], [704, 593]]) {
      assert.deepEqual(pixel(skin, x, y), pixel(skin, 1023 - x, y), shadow);
      assert.ok(pixel(skin, x, y)[1] < pixel(skin, 610, 550)[1] - 20, shadow);
    }
    assert.deepEqual(pixel(skin, 699, 630), [220, 220, 220], shadow + " on cheek");
  }
});

function textureBytes({ doc: d, binary }, ref) {
  const texture = d.textures[ref.index];
  const view = d.bufferViews[d.images[texture.source].bufferView];
  const at = view.byteOffset ?? 0;
  return binary.subarray(at, at + view.byteLength);
}
function materialImage(model, material) {
  return image(textureBytes(model, material.pbrMetallicRoughness.baseColorTexture));
}
function hairMask(model) {
  const { doc } = model;
  const node = doc.nodes.find(n => n.name === "Hair" && n.mesh != null);
  const prim = doc.meshes[node.mesh].primitives[0];
  const t = doc.materials[prim.material].extensions.VRMC_materials_mtoon;
  assert.equal(t.outlineWidthMode, "worldCoordinates");
  assert.ok(t.outlineWidthFactor > 0);
  assert.ok(t.outlineWidthMultiplyTexture, "Missing selective hair outlines in " + exportShader(doc));
  return textureBytes(model, t.outlineWidthMultiplyTexture);
}
function hairSprings(model) {
  const { doc: d } = model;
  const ext = d.extensions.VRMC_springBone;
  const active = ext.springs.filter((s) => s.name.startsWith("Mazat_Hair_"));
  const node = d.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  const skin = d.skins[node.skin];
  const attrs = d.meshes[node.mesh].primitives[0].attributes;
  const indices = stream(model, attrs.JOINTS_0);
  const weights = stream(model, attrs.WEIGHTS_0);
  const bound = new Set();
  for (let i = 0; i < indices.length; i++) {
    assert.ok(indices[i] < skin.joints.length);
    if (weights[i]) bound.add(skin.joints[indices[i]]);
  }
  for (const s of active) {
    assert.ok(s.joints.length >= 2);
    assert.ok(s.joints.slice(0,-1).some((j) => bound.has(j.node)), s.name);
    assert.ok(!s.colliderGroups || s.colliderGroups.length);
    for (const i of s.colliderGroups ?? []) assert.ok(ext.colliderGroups[i]);
  }
  assert.ok(!ext.springs.some((s) => s.name === "Hair"));
  return active;
}

test("Anime ponytails keep the crown under a cap and the same silhouette with motion off", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.locks = { AllHair: "AllHair-218" };
  p.hat = "cap";
  Object.assign(p.values, { hairLength: 100, hairVolume: 100 });
  const auto = await exportModel(p);
  const { node, joint, delta, scale } = scalpFrame(auto);
  const attrs = auto.doc.meshes[node.mesh].primitives[0].attributes;
  const pos = stream(auto, attrs.POSITION);
  const joints = stream(auto, attrs.JOINTS_0), weights = stream(auto, attrs.WEIGHTS_0);
  const skin = auto.doc.skins[node.skin];
  const tails = skin.joints.map((n) => /^Mazat_Hair_.*Tail/.test(auto.doc.nodes[n].name));
  let covered = 0, free = 0;
  for (let i = 0, k = 0; i < pos.length; i += 3, k += 4) {
    const insideCap = pos[i + 1] >= delta[1] + 1.532 * scale;
    if (insideCap) covered++;
    for (let j = k; j < k + 4; j++) {
      if (weights[j] < 1e-5) continue;
      if (insideCap) assert.equal(joints[j], joint);
      else if (tails[joints[j]]) free++;
    }
  }
  assert.ok(covered > 100 && free > 100);
  p.detailed.hairMotion = "off";
  const still = await exportModel(p);
  assert.equal(hairSprings(still).length, 0);
  const hair = scalpFrame(still).node;
  assert.deepEqual(pos, stream(still, still.doc.meshes[hair.mesh].primitives[0].attributes.POSITION));
});

test("the agent example exports its documented resolved motion and keeps auto editable", async () => {
  const { body, ...recipe } = JSON.parse(readFileSync("examples/anime-detailed.json"));
  assert.equal(body, "Female");
  const p = Object.assign(detailedStarter("Yvette-Proto"), recipe);
  validate(p, lib);
  const model = await exportModel(p);
  assert.equal(p.detailed.hairMotion, "auto");
  assert.equal(model.doc.asset.extras.mazatStyle, "Anime");
  assert.equal(hairSprings(model).length, 9);
  assert.deepEqual(detailedHairReport(model.doc), { resolved: "expressive", chains: 9 });
  assert.equal(detailedHairReport({ asset: { extras: { mazatBuild: "Sculpt" } } }), null);
  const external = {
    asset: { extras: { mazatBuild: "AnimeDetailed", mazatHair: { motion: "untrusted metadata" } } },
    extensions: { VRMC_springBone: { springs: [{ name: "Body" }, { name: 123 }] } },
  };
  assert.deepEqual(detailedHairReport(external), { resolved: null, chains: 0 });
});

test("Detailed Auto bakes the same spring joints and weights as a fixed strength in the VRM", async () => {
  const p = detailedStarter("Rimor");
  const cut = p.locks.AllHair;
  const auto = await exportModel(p);
  assert.equal(p.detailed.hairMotion, "auto");
  assert.equal(auto.doc.asset.extras.mazatHair.motion, "dynamic");
  const fixed = JSON.parse(JSON.stringify(p));
  fixed.detailed.hairMotion = "dynamic";
  const explicit = await exportModel(fixed);
  const springs = hairSprings(auto);
  assert.ok(springs.length);
  assert.deepEqual(springs, hairSprings(explicit));
  function weights(m) {
    const node = m.doc.nodes.find((n) => n.name === "Hair" && n.mesh != null);
    return stream(m, m.doc.meshes[node.mesh].primitives[0].attributes.WEIGHTS_0);
  }
  assert.deepEqual(weights(auto), weights(explicit));
  fixed.detailed.hairMotion = "natural";
  const saved = await exportModel(fixed);
  assert.equal(saved.doc.asset.extras.mazatHair.motion, "natural");
  assert.notDeepEqual(hairSprings(saved), springs);
  assert.notDeepEqual(weights(saved), weights(auto));
  p.locks.AllHair = "AllHair-239";
  const tied = await exportModel(p);
  assert.equal(tied.doc.asset.extras.mazatHair.motion, "natural");
  assert.equal(hairSprings(tied).filter((s) => s.name.includes("_Tail")).length, 2);
  assert.equal(p.detailed.hairMotion, "auto");
  assert.equal(fixed.locks.AllHair, cut);
});

test("Anime bakes complexion and skin detail into VRM maps independently of shape IDs and custom art", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.shading = { preset: "Simple" }; // Check the base maps independently of AAA lighting.
  p.preserveFullBody = true;
  p.detailed.skinColor = "#d8946f";
  p.detailed.values.tone = 0;
  const plain = await exportModel(p);
  const index = (part) => plain.doc.materials.findIndex(m => m.name.includes("_" + part + "_00_SKIN"));
  const face = index("Face"), body = index("Body");
  const bytes = (model, i) => textureBytes(model, model.doc.materials[i].pbrMetallicRoughness.baseColorTexture);
  const skin = image(bytes(plain, face));
  // The small cheek highlight and the plane under the lower lip survive at zero body detail.
  const neutral = pixel(skin, 512, 512);
  assert.ok(pixel(skin, 675, 623)[0] > neutral[0] + 15);
  assert.ok(pixel(skin, 512, 790)[1] < neutral[1] - 10);

  p.detailed.values.tone = 100;
  const painted = await exportModel(p);
  const a = image(bytes(plain, body)), b = image(bytes(painted, body));
  assert.deepEqual(painted.doc.asset.extras.mazat.shape, plain.doc.asset.extras.mazat.shape);
  assert.deepEqual(bytes(painted, face), bytes(plain, face));
  for (const [x, y] of [[335, 1428], [92, 1476], [109, 560], [348, 563], [934, 316], [691, 187]]) {
    assert.notDeepEqual(pixel(a, x, y), pixel(b, x, y), "missing detail at " + x + "," + y);
    assert.deepEqual(pixel(a, x, y), pixel(a, 359, 822));
  }
  for (let i = 3; i < a.data.length; i += 4)
    if (a.data[i] !== b.data[i]) assert.fail("Skin detail changed the coverage mask at " + i);

  // Use an already-finished texture as an override. Neither pass should paint it again.
  for (const i of [face, body]) p.textures[i] = Buffer.from(bytes(painted, i)).toString("base64");
  p.detailed.skinColor = "#82baba";
  const custom = await exportModel(p);
  for (const i of [face, body]) assert.deepEqual(bytes(custom, i), bytes(painted, i));
  assert.deepEqual(custom.doc.asset.extras.mazat.shape, plain.doc.asset.extras.mazat.shape);
});

test("Detailed VRM carries the skin, lid ink and cosmetics without changing expressions or drape", async () => {
  const p = detailedStarter("Rimor");
  p.shading = { preset: "Simple" }; // Inspect the raw skin swatch before AAA warmth.
  p.detailed.skinColor = "#b57459";
  p.detailed.hairMotion = "off";
  p.locks = { AllHair: "AllHair-239" };
  p.facePaint = "freckles";
  const before = await exportModel(p);
  assert.equal(hairSprings(before).length, 0);
  const base = surface(before, "M", "Sharp", new Map());
  const b = before.doc.materials.find((m) => m.name.includes("_Body_00_SKIN"));
  assert.deepEqual(pixel(materialImage(before, b), 359, 822), [181,116,89]);
  assert.deepEqual(pixel(base.get("skin"), 512, 512), [181,116,89]);
  p.detailed.makeup = { ...looks.flash.makeup, markSide: "right" };
  p.detailed.hairMotion = "expressive";
  p.lip = looks.flash.lip;
  const after = await exportModel(p);
  inspect(after, false);
  const springs = hairSprings(after);
  assert.equal(springs.filter((s) => s.name.includes("_Tail")).length, 2);
  const face = surface(after, "M", "Sharp", new Map());
  assert.deepEqual(face.pos, base.pos);
  assert.deepEqual(face.targets.Fcl_EYE_Close, base.targets.Fcl_EYE_Close);
  assert.deepEqual(face.get("iris").data, base.get("iris").data);
  assert.ok(!Buffer.from(face.get("lash").data).equals(base.get("lash").data));
  const a = face.get("skin"), old = base.get("skin");
  for (const [x, y] of [[700, 510], [700, 647], [310, 624], [508, 781]])
    assert.notDeepEqual(pixel(a,x,y), pixel(old,x,y), "missing pigment at " + x + "," + y);
  assert.deepEqual(pixel(a, 512, 512), pixel(old, 512, 512));
  const pos = (m) => {
    const hair = m.doc.nodes.find((n) => n.name === "Hair");
    return stream(m, m.doc.meshes[hair.mesh].primitives[0].attributes.POSITION);
  };
  assert.deepEqual(pos(after), pos(before));
});
