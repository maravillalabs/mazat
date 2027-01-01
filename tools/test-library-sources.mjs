import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { decode, encode } from "fast-png";
import { Ray, Triangle, Vector3 } from "three";
import { assetId, readProjectIds, storedProject } from "../src/asset-ids.js";
import { readAvatar } from "../src/avatar.js";
import { browStyles, currentBrow, detailedStarter, fittedBrow, irises, project, sculptStarter } from "../src/catalog.js";
import { compose, imageAt } from "../src/compose.js";
import { paintBrow } from "../src/detailed/face/brows.js";
import { inkBrows } from "../src/detailed/face/ink-brows.js";
import { shape, stream } from "../src/fit.js";
import { loadRig, preparedBase } from "../src/rig.js";
import { templates, fromTemplate } from "../src/templates.js";
import { downsample } from "../src/mobile.js";
import { renderCharacter } from "./create.mjs";
import { baseIris, baseLight } from "./iris-art.mjs";
import { drawRibbon } from "./brow-ribbon.mjs";
import { scalpMesh, scalpPaint } from "./scalp.mjs";

const root = new URL("../public/library/", import.meta.url);
const read = path => readFileSync(new URL(path, root));
const load = async path => new Uint8Array(read(path));
const library = JSON.parse(read("index.json"));
const pieces = JSON.parse(read("pieces/index.json"));
const standard = scalpPaint();
const maskFile = n => "features/brow-" + n + ".png";
const image = (model, mat) => Buffer.from(imageAt(model, mat));

test("named Base irises retain their project IDs and use authored art in every rig and preset", async () => {
  const files = readdirSync(new URL("features/", root)).filter(f => f.startsWith("iris-"));
  assert.deepEqual(files.sort(), irises.map(id => "iris-" + id + ".png").sort());
  const art = new Map();
  for (const id of irises) {
    const png = read("features/iris-" + id + ".png");
    assert.ok(png.equals(baseIris(id)), id);
    for (const prev of art.values()) assert.ok(!prev.equals(png), id + " repeats another iris");
    art.set(id, png);
    const uuid = assetId("feature", "iris-" + id);
    assert.ok(uuid);
    assert.equal(readProjectIds({ iris: uuid }).iris, id);
    assert.equal(storedProject({ ...project("Rimor"), iris: id }).assetIds.iris, uuid);
  }
  art.set("Yvette-Proto", art.get("Yvette"));
  art.set("Tio", Buffer.from(baseIris("Tio")));
  const rigs = Object.entries(library.rigs).map(([base, file]) => [base, { base, file }]);
  for (const [id, entry] of [...rigs, ...Object.entries(library.bases)]) {
    const model = await loadRig({ rigs: { [id]: entry.file } }, load, id, "Face");
    const { faceMaps } = JSON.parse(read(entry.file));
    const cache = faceMaps && read(faceMaps.file);
    const layers = [["_EyeIris_", art.get(entry.base)], ["_EyeHighlight_", baseLight(entry.base)]];
    for (const [role, png] of layers) {
      const mat = model.doc.materials.findIndex(m => m.name.includes(role));
      assert.ok(image(model, mat).equals(png), id + " " + role);
      if (cache) assert.ok(cache.subarray(...faceMaps.ranges[mat]).equals(png), id + " cached " + role);
    }
  }
});

test("both corneal reflections stay inside the rig's highlight UVs", async () => {
  for (const id of Object.keys(library.rigs)) {
    const model = await loadRig(library, load, id, "Face");
    const mat = model.doc.materials.findIndex(m => m.name.includes("_EyeHighlight_"));
    const prim = model.doc.meshes.flatMap(m => m.primitives).find(p => p.material === mat);
    const uv = stream(model, prim.attributes.TEXCOORD_0);
    const indices = stream(model, prim.indices);
    const vertex = i => new Vector3(uv[2 * i], uv[2 * i + 1], 0);
    const islands = [];
    for (let i = 0; i < indices.length; i += 3)
      islands.push(new Triangle(vertex(indices[i]), vertex(indices[i + 1]), vertex(indices[i + 2])));
    const { data, width, height } = decode(image(model, mat));
    const point = new Vector3(), lit = [0, 0];
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] < 128) continue;
      point.set((i % width + 0.5) / width, (Math.floor(i / width) + 0.5) / height, 0);
      assert.ok(islands.some(t => t.containsPoint(point)), id + " clipped reflection at pixel " + i);
      lit[point.x < 0.5 ? 0 : 1]++;
    }
    assert.ok(lit[0] && lit[1], id + " missing a catchlight");
  }
});

test("Base iris exports keep the selected map, including its shading under a dark tint", async () => {
  const anime = detailedStarter("Yvette-Proto");
  anime.detailed.iris = "base";
  for (const p of [anime, sculptStarter("Rimor"), fromTemplate("pip"), fromTemplate("nox")]) {
    p.iris = "Samira";
    p.eyeColor = "#18121b";
    const saved = storedProject(p);
    const model = readAvatar(await compose(readProjectIds(saved), library, load));
    const { doc } = model;
    assert.equal(doc.asset.extras.mazat.selection.iris, assetId("feature", "iris-Samira"));
    const mat = doc.materials.findIndex(m => m.name.includes("_EyeIris_"));
    const { width, height, channels, data } = decode(image(model, mat));
    assert.equal(channels, 4);
    const src = decode(downsample(read("features/iris-Samira.png"), width));
    let lo = 255, hi = 0, coverage = true;
    for (let i = 0; i < width * height * channels; i += 4) {
      if (data[i + 3] !== src.data[i + 3]) coverage = false;
      if (data[i + 3] < 250) continue;
      lo = Math.min(lo, data[i + 2]);
      hi = Math.max(hi, data[i + 2]);
    }
    assert.ok(coverage, p.build + " changed the iris boundary");
    assert.ok(hi - lo > 55, p.build + " lost the crescent with a dark dye");
  }
});

test("the library exposes only brows baked from Mazat vector artwork", () => {
  const expected = inkBrows.map(design => {
    const { mask } = browStyles.find(row => row.id === design.id);
    const file = maskFile(mask);
    assert.ok(read(file).equals(encode(paintBrow(design, false, "#49323a"))), file);
    return file;
  });
  const files = readdirSync(new URL("features/", root))
    .filter(name => name.startsWith("brow-")).map(name => "features/" + name);
  assert.deepEqual(files.sort(), expected.sort());
  for (const t of templates) assert.ok(expected.includes(maskFile(t.recipe.brow)), t.id);
});

test("both scalp paints and every compiled head use the authored cap, even with no override", async () => {
  const paint = new Map([["Scalp-Standard.png", standard], ["Scalp-Narrow.png", scalpPaint(true)]]);
  const caps = pieces.filter(row => row.cap);
  assert.deepEqual(new Set(caps.map(row => row.cap)), new Set(paint.keys()));
  for (const [file, bytes] of paint) assert.ok(read("pieces/" + file).equals(bytes), file);
  const rigs = Object.entries(library.rigs).map(([base, file]) => [base, { base, file }]);
  for (const [id, entry] of [...rigs, ...Object.entries(library.bases)]) {
    const model = await loadRig({ rigs: { [id]: entry.file } }, load, id);
    const { doc } = model;
    const body = doc.nodes.find(n => n.name === "Body");
    const parts = doc.meshes[body.mesh].primitives;
    assert.equal(parts.length, 2, id + " includes a bundled garment");
    const [skin, cap] = parts;
    assert.match(doc.materials[skin.material].name, /_Body_\d+_SKIN/);
    assert.match(doc.materials[cap.material].name, /_HairBack_/);
    assert.equal(new Set(stream(model, skin.indices)).size, doc.accessors[skin.attributes.POSITION].count);
    const head = doc.extensions.VRMC_vrm.humanoid.humanBones.head.node;
    const joint = doc.skins[body.skin].joints.indexOf(head);
    assert.ok(joint >= 0);
    const shape = scalpMesh(model.scalp, joint);
    assert.deepEqual(stream(model, cap.indices), shape.indices, id);
    for (const [attr, expected] of Object.entries(shape.attributes)) {
      assert.notEqual(cap.attributes[attr], skin.attributes[attr]);
      assert.deepEqual(stream(model, cap.attributes[attr]), expected, id + " " + attr);
    }
    assert.ok(image(model, cap.material).equals(standard), id);
    const brow = doc.materials.findIndex(m => m.name.includes("_FaceBrow_"));
    const expected = read(maskFile(fittedBrow(entry)));
    assert.ok(image(model, brow).equals(expected), id);
    if (entry.rig) {
      const ready = await preparedBase(library, load, { ...entry, rigPreset: id }, entry.rig);
      if (ready.faceMaps) assert.ok(expected.equals(ready.faceMaps[brow]), id + " cached face");
    }
  }
});

test("all rig and preset brows rebuild from empty vertex slots and the posed forehead", async () => {
  const rigs = Object.entries(library.rigs).map(([rig, file]) => [rig, { rig, file }]);
  for (const [id, entry] of [...rigs, ...Object.entries(library.bases)]) {
    const model = await loadRig({ rigs: { [id]: entry.file } }, load, id, "Face");
    const { doc } = model;
    const face = doc.meshes[doc.nodes.find(n => n.name === "Face").mesh];
    const brow = face.primitives.find(q => doc.materials[q.material].name.includes("_FaceBrow_"));
    assert.equal(brow.extras?.mazatBrowRibbon, 1, id);
    const before = Buffer.from(model.binary);
    const order = stream(model, brow.indices);
    // Keep only the vertex allocation. Destroy connectivity, ink coordinates,
    // bone bindings and the brow portion of every expression.
    const ids = new Set(order);
    order.sort();
    for (const attrs of [brow.attributes, ...brow.targets]) {
      for (const ref of Object.values(attrs)) {
        const values = stream(model, ref);
        const size = values.length / doc.accessors[ref].count;
        for (const i of ids) values.fill(0, i * size, (i + 1) * size);
      }
    }
    const sex = ["Tio", "Rimor"].includes(entry.rig) ? "M" : "F";
    drawRibbon(model, sex);
    assert.ok(before.equals(model.binary), id + " brow did not reproduce exactly");
  }
});

test("raising and tilting brows keeps them above the forehead at rest and through expressions", async () => {
  // Use independent ray intersections so the check cannot repeat an error
  // in the forehead projection used to place the artwork.
  const ray = new Ray(new Vector3(), new Vector3(0, 0, 1));
  const hit = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const id of ["momo", "roan", "pip", "nox"]) {
    const model = await loadRig({ rigs: { [id]: library.bases[id].file } }, load, id);
    const { doc } = model;
    const face = doc.meshes[doc.nodes.find(n => n.name === "Face").mesh];
    const find = re => face.primitives.find(q => re.test(doc.materials[q.material].name));
    const brow = find(/_FaceBrow_/), skin = find(/_Face_\d+_SKIN/);
    const tris = stream(model, skin.indices), points = stream(model, skin.attributes.POSITION);
    const vertices = new Set(stream(model, brow.indices));
    const clean = model.binary.slice();
    for (const browAngle of [-100, 0, 100]) {
      model.binary.set(clean);
      shape(model, { ...fromTemplate(id).values, browHeight: 100, browAngle });
      for (const name of ["rest", "Fcl_ALL_Angry", "Fcl_BRW_Sorrow", "Fcl_ALL_Surprised"]) {
        const index = face.extras.targetNames.indexOf(name);
        if (name !== "rest") assert.ok(index >= 0);
        const delta = index < 0 ? null : stream(model, brow.targets[index].POSITION);
        const xyz = delta ? points.map((v, i) => v + delta[i]) : points;
        for (const j of vertices) {
          ray.origin.fromArray(xyz, 3*j);
          for (let i = 0; i < tris.length; i += 3) {
            a.fromArray(xyz, 3*tris[i]);
            b.fromArray(xyz, 3*tris[i+1]);
            c.fromArray(xyz, 3*tris[i+2]);
            if (ray.intersectTriangle(a, b, c, false, hit))
              assert.fail([id, browAngle, name, "covered brow vertex", j].join(" "));
          }
        }
      }
    }
  }
});

test("Chibi and PS2 map retired eyebrows on load and identify the fitted art in exports", async () => {
  for (const id of [101, 110, 115, 121, 126, 130, 133, 145, 148, 151, 153, 156]) {
    const mask = currentBrow(id);
    assert.ok(browStyles.some(b => b.mask === mask));
    assert.equal(readProjectIds({ brow: id }).brow, mask);
    const uuid = assetId("feature", "brow-" + id);
    if (uuid) assert.equal(readProjectIds({ brow: uuid }).brow, mask);
  }
  for (const [id, old] of [["momo", 110], ["pip", 151], ["nox", 115], ["roan", 153]]) {
    const current = fromTemplate(id);
    assert.equal(current.brow, currentBrow(old), id);
    const older = { ...current, brow: old };
    assert.deepEqual(storedProject(older), storedProject(current));
    const expected = assetId("feature", "brow-" + current.brow);
    const { doc } = readAvatar(await compose(older, library, load));
    assert.equal(doc.asset.extras.mazat.selection.brow, expected);
    const q = doc.meshes.flatMap(m => m.primitives).find(p => doc.materials[p.material].name.includes("_FaceBrow_"));
    assert.equal(q.extras.mazatDesign.assetId, expected);
  }
  for (const base of ["Rimor", "Yvette-Proto"]) {
    const p = sculptStarter(base);
    assert.equal(p.brow, 0);
    assert.equal(storedProject(p).assetIds.brow, assetId("feature", "brow-" + fittedBrow(p)));
  }
  const imported = project("import");
  assert.deepEqual(readProjectIds(imported), imported);
});

test("compact briefs resolve a shared brow and respect an untinted scalp selection", async () => {
  function alpha(bytes) {
    const { data, channels } = decode(bytes);
    assert.equal(channels, 4);
    return Buffer.from(data.filter((_, i) => i % 4 === 3));
  }
  for (const [build, body] of [["Chibi", "Female"], ["PS2", "Male"]]) {
    const { recipe, bytes } = await renderCharacter({
      build, body, hair: "", locks: { Base: "Base-001" }, detailed: { brow: "drop" },
    });
    const avatar = readAvatar(bytes);
    assert.equal(recipe.brow, 209);
    const proof = avatar.doc.asset.extras.mazat.selection;
    assert.equal(proof.brow, assetId("feature", "brow-209"));
    assert.equal(proof["locks.Base"], assetId("cap", "Base-001"));
    for (const [role, expected] of [["_HairBack_", scalpPaint(true)], ["_FaceBrow_", read(maskFile(209))]]) {
      const mat = avatar.doc.materials.findIndex(m => m.name.includes(role));
      const png = image(avatar, mat);
      const limit = decode(png).width;
      assert.ok(alpha(png).equals(alpha(downsample(expected, limit))), build + " " + role);
    }
    await assert.rejects(renderCharacter({ build, body, detailed: { brow: "dawn" } }), /--list browStyles/);
  }
});

test("PS2 metal highlights stay on jewellery after Mazat material naming", async () => {
  const { applyMazatStyle } = await import("../src/integration/loader.mjs");
  const { Mesh, MeshBasicMaterial, Scene, ShaderLib } = await import("three");
  const scene = new Scene();
  const jewelry = ["Mazat · Gold", "Mazat · Small gold hoops", "Mazat · Prism earrings"];
  const organic = ["Mazat_FaceBrow_00_FACE_5", "Mazat_Face_00_SKIN_3", "Mazat_Body_00_SKIN_7",
    "Mazat_HairBack_00_HAIR_8", "Mazat_Hair_00_HAIR_22", "Mazat · Whiskers", "Mazat · cat ears"];
  for (const name of [...jewelry, ...organic])
    scene.add(new Mesh(undefined, new MeshBasicMaterial({ name })));
  applyMazatStyle({ scene }, { asset: { extras: { mazatBuild: "PS2" } } });
  for (const { material } of scene.children) {
    const shader = { ...ShaderLib.basic, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.ok(shader.fragmentShader.includes("float spec="));
    assert.equal(shader.fragmentShader.includes("pow(spec,8.)"), jewelry.includes(material.name), material.name);
  }
});
