import assert from "node:assert/strict";
import { test } from "node:test";
import { readAvatar } from "../src/avatar.js";
import { detailedStarter } from "../src/catalog.js";
import { compose } from "../src/compose.js";
import { stream } from "../src/fit.js";
import { load } from "./shirt-model.mjs";
import { contactLength, matrices, sampleMotions, surface } from "./shirt-poses.mjs";
import { skirtRig } from "./skirt-poses.mjs";

const library = JSON.parse(new TextDecoder().decode(await load("index.json")));

// The back seam has duplicate vertices on opposite edges of the UV map.
// A difference in shin weights opens it during a stride even when a
// contact test finds no intersections with either leg. Equal joint
// weights keep it closed under any combination of bone rotations.
function checkSeam(bytes, name) {
  const model = readAvatar(bytes);
  const { parts, hip } = skirtRig(model);
  let pairs = 0;
  for (const q of parts) {
    if (!model.doc.materials[q.material].extras?.mazatFabric?.skirt) continue;
    const a = q.attributes, p = stream(model, a.POSITION), uv = stream(model, a.TEXCOORD_0);
    const j = stream(model, a.JOINTS_0), w = stream(model, a.WEIGHTS_0);
    const seen = new Map();
    const weights = (i) => {
      const result = {};
      for (let k = 4 * i; k < 4 * i + 4; k++) if (w[k]) result[j[k]] = w[k];
      return result;
    };
    for (const i of new Set(stream(model, q.indices))) {
      const [x, y, z] = p.subarray(3 * i, 3 * i + 3);
      if (Math.abs(x) > 1e-7 || y >= hip.y || z >= hip.z) continue;
      const key = [y, z].join(",");
      const other = seen.get(key);
      if (other === undefined) seen.set(key, i);
      else if (Math.abs(uv[2 * i] - uv[2 * other]) > 0.5) {
        assert.deepEqual(weights(i), weights(other), name + " split seam at height " + y);
        pairs++;
      }
    }
  }
  assert.ok(pairs >= 5, name + " missing back seam");
}

test("Exported skirt panels share a continuous back seam on both rigs", async () => {
  for (const body of ["Yvette-Proto", "Rimor"]) {
    for (const id of ["Bottoms-Midi", "Bottoms-Wrap", "Bottoms-Camellia", "Onepiece-Riviera", "Onepiece-Lyric"]) {
      const p = detailedStarter(body);
      p.tints = {};
      if (id.startsWith("Onepiece-")) {
        delete p.wear.Tops;
        delete p.wear.Bottoms;
        delete p.wear.InnerTop;
        p.wear.Onepiece = id;
      } else p.wear.Bottoms = id;
      checkSeam(await compose(p, library, load), body + " " + id);
    }
  }
});

test("Full-body coveralls clear the raised thigh and the swinging arm", async () => {
  const run = await sampleMotions([["studio-208", "Run"]]);
  const kicks = await sampleMotions([["studio-203", "Kick", 6]]);
  for (const [body, id] of [
    ["Yvette-Proto", "Onepiece-Relay"],
    ["Rimor", "Onepiece-Flier"],
    ["Yvette-Proto", "Onepiece-Overalls"],
    ["Rimor", "Onepiece-Overalls"],
  ]) {
    const p = detailedStarter(body);
    p.preserveFullBody = true;
    p.tints = {};
    p.wear = { Onepiece: id, Shoes: "Shoes-Duty" };
    const model = readAvatar(await compose(p, library, load));
    const rig = skirtRig(model);
    function panelOf(q, front) {
      const a = q.attributes;
      const part = {
        pos: stream(model, a.POSITION), uv: stream(model, a.TEXCOORD_0),
        tri: stream(model, q.indices), indices: stream(model, a.JOINTS_0),
        weights: stream(model, a.WEIGHTS_0),
      };
      const h = rig.hip.y;
      const panel = surface(part, {
        include: ids => ids.every(i => front(
          Math.abs(part.pos[3*i])/h, part.pos[3*i+1]/h, part.pos[3*i+2]/h,
        )),
      });
      assert.ok(panel([]).length > 10, id + " missing front panel");
      return panel;
    }
    const material = q => model.doc.materials[q.material];
    function check(frames, include) {
      const cloth = panelOf(rig.parts.find(q => material(q).extras?.mazatFabric?.slot === "Onepiece"), include);
      const skin = panelOf(rig.parts.find(q => /_Body_\d+_SKIN/.test(material(q).name)), include);
      for (const frame of frames) {
        const bones = matrices(rig, frame.rotations);
        assert.equal(contactLength(cloth(bones), skin(bones)), 0, body + " " + id + " " + frame.label + " " + frame.frame);
      }
    }
    // Isolate the front of each trouser leg between the knee and hip
    // folds. A bent calf can touch the rear panel during the stride.
    check(run, (_, y, z) => y > 0.66 && y < 0.865 && z > 0.022);
    // The back swing in a kick pulls the short sleeve across the armhole.
    if (id === "Onepiece-Overalls")
      check(kicks, (x, y, z) => y > 1.334 && y < 1.49 && x > 0.08 && x < 0.184 && z > 0.022);
  }
});
