import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Matrix4, Ray, Triangle, Vector3 } from "three";
import { sockFeet } from "../src/atelier-sock-fit.js";
import { fabricKey } from "../src/asset-ids.js";
import { readAvatar } from "../src/avatar.js";
import { detailedStarter } from "../src/catalog.js";
import { compose } from "../src/compose.js";
import { stream } from "../src/fit.js";
import { selectPiece } from "../src/pieces.js";
import { bindMatrices } from "../src/sculpt.js";
import { wardrobeCatalog } from "../src/wardrobe.js";

const load = async name => new Uint8Array(await readFile(new URL("../public/library/" + name, import.meta.url)));
const rows = async name => JSON.parse(new TextDecoder().decode(await load(name)));
const lib = await rows("index.json"), catalog = wardrobeCatalog(await rows("pieces/index.json"));
const row = id => catalog.find(r => r.id === id);

test("only the selected closed socks with exposed toes use the smooth knit", () => {
  const both = ["left", "right"];
  for (const cut of ["Crew", "Knee", "Stripe", "Tabi", "Tights", "Suspender", "High", "Pearl", "Ember", "Warmer", "Lace"]) {
    const sock = row("Socks-" + cut);
    assert.deepEqual(sockFeet([sock]), both);
    assert.deepEqual(sockFeet([sock, row("Shoes-Coast")]), both);
    assert.deepEqual(sockFeet([sock, row("Shoes-Camellia")]), []);
    assert.deepEqual(sockFeet([sock, row("Shoes-Cavalier")]), []);
    assert.deepEqual(sockFeet([sock], { [sock.id + ".layer"]: "custom" }), []);
  }
  assert.deepEqual(sockFeet([row("Socks-Tights")], { "Socks-Tights.layer": "custom" }), []);
  assert.deepEqual(sockFeet([{ ...row("Socks-Tabi"), side: "left" }, { ...row("Socks-Crew"), side: "right" }], { "Socks-Tabi.layer": "custom" }), ["right"]);
  assert.deepEqual(sockFeet([{ ...row("Socks-Crew"), side: "left" }, { ...row("Socks-Stripe"), side: "right" }]), both);
});

function bodyParts(model) {
  const d = model.doc;
  const node = d.nodes.find(n => n.name === "Body");
  const parts = d.meshes[node.mesh].primitives;
  const caps = parts.filter(q => q.extras?.mazatSockToes);
  assert.equal(caps.length, 1);
  const cap = caps[0], body = parts.find(q => q !== cap && q.material === cap.material);
  assert.ok(body);
  return { cap, body, node, parts, skin: d.skins[node.skin] };
}

// Check the fabric against the actual posed skin, including the separate
// nail beds. Foot rotation moves the whole pair of surfaces together.
function checkBend(model, { cap, body, skin, parts }, side, angle) {
  const toe = model.doc.extensions.VRMC_vrm.humanoid.humanBones[side + "Toes"].node;
  const joint = skin.joints.indexOf(toe);
  const inverse = new Matrix4().fromArray(bindMatrices(model, skin), joint * 16);
  const pivot = new Vector3().setFromMatrixPosition(inverse.invert());
  const axis = new Vector3(1, 0, 0);
  function pose(q) {
    const a = q.attributes, points = new Map();
    const p = stream(model, a.POSITION), j = stream(model, a.JOINTS_0), w = stream(model, a.WEIGHTS_0);
    for (const i of new Set(stream(model, q.indices))) {
      let weight = 0;
      for (let k = 4 * i; k < 4 * i + 4; k++) if (j[k] === joint) weight = w[k];
      if ((p[i * 3] > 0) !== (side === "left") || (q === body && weight <= 0.79)) continue;
      const point = new Vector3().fromArray(p, i * 3);
      const bent = point.clone().sub(pivot).applyAxisAngle(axis, angle).add(pivot);
      points.set(i, point.lerp(bent, weight));
    }
    return points;
  }
  const feet = pose(cap), toes = pose(body);
  assert.ok(toes.size > 300 && feet.size > 100);
  function triangles(q, points) {
    const indices = stream(model, q.indices), faces = [];
    for (let i = 0; i < indices.length; i += 3) {
      const a = points.get(indices[i]), b = points.get(indices[i + 1]), c = points.get(indices[i + 2]);
      if (a && b && c) faces.push(new Triangle(a, b, c));
    }
    return faces;
  }
  const faces = triangles(cap, feet);
  const q = new Vector3(), normal = new Vector3();
  for (const [i, point] of toes) {
    let closest = Infinity;
    for (const face of faces) {
      face.closestPointToPoint(point, q);
      const distance = point.distanceTo(q);
      if (distance < Math.abs(closest))
        closest = distance * Math.sign(face.getNormal(normal).dot(q.sub(point))) * -1;
    }
    assert.ok(closest < 0.00005, side + " toe vertex " + i + " outside by " + closest + " m");
  }
  const shoes = parts.filter(prim =>
    model.doc.materials[prim.material].extras?.mazatFabric?.key === fabricKey("Shoes-Coast.0", true));
  if (!shoes.length) return;
  // Shoot upwards from below the strap sandal. The outer sole is the
  // first intersection, then the insole. At rest the knit must touch it.
  const sole = shoes.flatMap(shoe => triangles(shoe, pose(shoe)));
  const ray = new Ray(new Vector3(), new Vector3(0, 1, 0));
  let contact = 0;
  for (const point of feet.values()) {
    ray.origin.set(point.x, -0.2, point.z);
    const hits = [];
    for (const t of sole) if (ray.intersectTriangle(t.a, t.b, t.c, false, q)) hits.push(q.y);
    hits.sort((a, b) => a - b);
    if (!hits.length) continue;
    assert.ok(point.y >= hits[0], "Sock below the outsole");
    if (hits.length > 1 && point.y < hits[1] + 0.0001) contact++;
  }
  if (!angle) assert.ok(contact > 0, "Sock floating above the insole");
}

test("the two native rigs keep smooth sock toes during bends and live fitting", async () => {
  for (const male of [false, true]) {
    const p = detailedStarter(male ? "Rimor" : "Yvette-Proto");
    p.preserveFullBody = !male;
    selectPiece(p, "Shoes", male ? "Shoes-Coast" : null, catalog);
    selectPiece(p, "Socks", male ? "Socks-Tabi" : "Socks-Crew", catalog);
    if (male) p.sides = { Socks: "left" };
    else selectPiece(p, "Socks", "Socks-Stripe", catalog, { other: true });
    let refit;
    const model = readAvatar(await compose(p, lib, load, null, fn => { refit = fn; }));
    const parts = bodyParts(model), { cap, node } = parts;
    const pos = stream(model, cap.attributes.POSITION);
    assert.ok(pos.every(Number.isFinite));
    if (male) assert.ok(pos.every((v, i) => i % 3 || v > 0));
    for (const side of male ? ["left"] : ["left", "right"])
      for (const angle of [-0.5, 0, 0.35]) checkBend(model, parts, side, angle);
    const { patch } = await refit({ settings: p.detailed, ...p.values });
    const live = patch.geometry[node.mesh][parts.parts.indexOf(cap)];
    assert.deepEqual(live.attributes.position, pos);
    assert.deepEqual(live.attributes.skinWeight, stream(model, cap.attributes.WEIGHTS_0));
  }
});

test("the cross strap sandal seats a single sock and retains the full body", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.preserveFullBody = true;
  selectPiece(p, "Shoes", "Shoes-Coast", catalog);
  selectPiece(p, "Socks", null, catalog);
  const original = readAvatar(await compose(p, lib, load));
  const mesh = original.doc.meshes[original.doc.nodes.find(n => n.name === "Body").mesh];
  const skin = mesh.primitives.find(q => /_Body_\d+_SKIN/.test(original.doc.materials[q.material].name));
  assert.ok(!mesh.primitives.some(q => q.extras?.mazatSockToes));
  selectPiece(p, "Socks", "Socks-Tabi", catalog, { side: "left" });
  const model = readAvatar(await compose(p, lib, load)), parts = bodyParts(model);
  assert.deepEqual(stream(model, parts.body.indices), stream(original, skin.indices));
  const a = stream(original, skin.attributes.POSITION), b = stream(model, parts.body.attributes.POSITION);
  assert.deepEqual(b, a);
  assert.ok(stream(model, parts.cap.attributes.POSITION).every((v, i) => i % 3 || v > 0));
  for (const angle of [-0.65, 0, 0.35]) checkBend(model, parts, "left", angle);
});

test("both reduced builds retain the sock toe rig", async () => {
  for (const build of ["Chibi", "PS2"]) {
    const p = detailedStarter("Yvette-Proto");
    p.build = build;
    selectPiece(p, "Shoes", null, catalog);
    selectPiece(p, "Socks", "Socks-Knee", catalog);
    const model = readAvatar(await compose(p, lib, load));
    const { cap } = bodyParts(model);
    const weights = stream(model, cap.attributes.WEIGHTS_0);
    assert.ok(weights.length > 400);
    for (let i = 0; i < weights.length; i += 4)
      assert.ok(Math.abs(weights[i] + weights[i + 1] - 1) < 1e-5);
  }
});
