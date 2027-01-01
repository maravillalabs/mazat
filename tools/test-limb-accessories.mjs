import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Ray, Vector3 } from "three";
import { readAvatar } from "../src/avatar.js";
import { fabricKey } from "../src/asset-ids.js";
import { detailedStarter, sculptStarter } from "../src/catalog.js";
import { compose } from "../src/compose.js";
import { stream } from "../src/fit.js";

const load = async (name) =>
  new Uint8Array(await readFile(new URL("../public/library/" + name, import.meta.url)));
const lib = JSON.parse(new TextDecoder().decode(await load("index.json")));

function fabric(model, id) {
  const { doc } = model;
  const part = doc.meshes.flatMap((mesh) => mesh.primitives).find((q) =>
    doc.materials[q.material].extras?.mazatFabric?.key === fabricKey(id + ".0", true));
  assert.ok(part, id);
  return {
    p: stream(model, part.attributes.POSITION),
    uv: stream(model, part.attributes.TEXCOORD_0),
    t: stream(model, part.indices),
  };
}

function front({ p, t }, x, y, side = 1) {
  const ray = new Ray(new Vector3(x, y, side), new Vector3(0, 0, -side));
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), hit = new Vector3();
  let z = -Infinity;
  for (let i = 0; i < t.length; i += 3) {
    a.fromArray(p, 3 * t[i]);
    b.fromArray(p, 3 * t[i + 1]);
    c.fromArray(p, 3 * t[i + 2]);
    if (ray.intersectTriangle(a, b, c, false, hit)) z = Math.max(z, side * hit.z);
  }
  return z;
}

test("the wrist wrap gathers the loose Solar sleeve on its own side and clears both faces", async () => {
  const p = detailedStarter("Yvette-Proto");
  p.wear.Tops = "Tops-Apex";
  p.wear.Bottoms = "Bottoms-Circuit";
  p.tints = {};
  const plain = fabric(readAvatar(await compose(p, lib, load)), p.wear.Tops);
  p.wear.AccessoryArm = "AccessoryArm-Tempo";
  p.sides = { AccessoryArm: "left" };
  const model = readAvatar(await compose(p, lib, load));
  const top = fabric(model, p.wear.Tops);
  const wrap = fabric(model, p.wear.AccessoryArm);
  for (const side of [1, -1]) {
    // The Solar sleeve ends at 482 mm, before the end of the wrap.
    for (let x = 424; x <= 480; x += 4) {
      for (let y = 1215; y <= 1250; y += 7) {
        const sleeve = front(top, x / 1000, y / 1000, side);
        const cover = front(wrap, x / 1000, y / 1000, side);
        assert.ok(Number.isFinite(sleeve) && cover > sleeve, "Sleeve exposed at " + [x,y,side]);
      }
      assert.equal(front(top, -x / 1000, 1.23, side), front(plain, -x / 1000, 1.23, side));
    }
  }
});

test("both thigh straps clear the jeans even when hidden body faces are culled", async () => {
  for (const base of ["Rimor", "Astrid"]) {
    const p = detailedStarter(base);
    p.detailed.preset = base === "Rimor" ? "Muscular" : "Hourglass";
    p.wear.Tops = "Tops-Crew";
    if (base === "Astrid") p.wear.InnerTop = "InnerTop-Unitard";
    p.wear.Bottoms = "Bottoms-Denim";
    p.wear.AccessoryLeg = "AccessoryLeg-Relay";
    p.sides = { AccessoryLeg: base === "Rimor" ? "left" : "right" };
    p.pairs = { AccessoryLeg: "AccessoryLeg-Drop" };
    p.tints = {};
    const model = readAvatar(await compose(p, lib, load));
    const jeans = fabric(model, p.wear.Bottoms);
    const side = p.sides.AccessoryLeg === "left" ? 1 : -1;
    for (const [id, sign] of [[p.wear.AccessoryLeg, side], [p.pairs.AccessoryLeg, -side]]) {
      const { p: xyz, uv, t } = fabric(model, id);
      const samples = [0, 0];
      for (const i of new Set(t)) {
        const [x, y, z] = xyz.subarray(3 * i, 3 * i + 3);
        assert.ok(sign * x > 0, id);
        // Hardware shares the thin strip at the far right of the texture.
        // Probe the fabric itself at the front of the thigh, on both straps.
        if (uv[2 * i] > 0.93 || z < 0.04 || Math.abs(sign * x - 0.087) > 0.02) continue;
        const under = front(jeans, x, y);
        assert.ok(Number.isFinite(under) && z > under, base + " " + id + " at " + y);
        const middle = id === "AccessoryLeg-Relay" ? 0.5 : 0.22;
        samples[Number(uv[2 * i + 1] > middle)]++;
      }
      assert.ok(samples.every((n) => n > 1), id + " did not sample both straps");
    }
  }
});

test("the Chibi wrist keeps a round dial on either side after mesh reduction", async () => {
  const p = sculptStarter("Astrid");
  p.build = "Chibi";
  p.wear.AccessoryArm = "AccessoryArm-Orbit";
  p.sides = { AccessoryArm: "both" };
  const model = readAvatar(await compose(p, lib, load));
  const { p: xyz, uv, t } = fabric(model, p.wear.AccessoryArm);
  for (const side of [1, -1]) {
    const rim = [...new Set(t)].filter((i) => side * xyz[3 * i] > 0 && uv[2 * i] < 0.93);
    assert.ok(rim.length > 8);
    const span = (axis) => {
      const points = rim.map((i) => xyz[3 * i + axis]);
      return Math.max(...points) - Math.min(...points);
    };
    assert.ok(span(0) > 0.02);
    assert.ok(Math.abs(span(0) - span(2)) < 0.0005, "Watch case distorted on side " + side);
  }
});
