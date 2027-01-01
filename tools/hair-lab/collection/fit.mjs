// Smoke-test stored projects, the regular wardrobe contact and the final
// hair position. This does not claim collision-free motion in every pose.
import { character, library, load, out, exportCut, metrics } from "../export.mjs";
import { instance, fit } from "../mount.mjs";
import { prepare, compile } from "./build.mjs";
import { catalog, all, selection } from "./list.mjs";
import { refine } from "./bind.mjs";
import { readAvatar } from "../../../src/avatar.js";
import { stream } from "../../../src/fit.js";
import { mesh as exportedHair } from "../finish/export.mjs";
import { rigAudit } from "./audit.mjs";
import { round } from "../cases.mjs";
import { validate } from "../../../src/catalog.js";
import { selectPiece } from "../../../src/pieces.js";
import { wardrobeCatalog, rackEntries } from "../../../src/wardrobe.js";
import { scalpFrame } from "../../../src/detailed/hair/wear.js";
import { dressMode } from "../../../src/detailed/hair/base/drape.js";
import { shell, sampleSuit } from "../../../src/detailed/hair/base/shell.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
assert.equal(round, "05", "Set MAZAT_HAIR_STUDY=05");
const lib = library();
const args = process.argv.slice(2);
const keys = args.includes("--all") ? all : selection(args);
const items = wardrobeCatalog(JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))));
const packed = keys.map(prepare);
const sizes = [
  [0, 0],
  [-100, -100],
  [100, 100],
  [-100, 100],
  [100, -100],
];
const looks = args.filter((a) => a.startsWith("look=")).map((a) => a.slice(5));
const name = [keys[0], keys.at(-1), ...looks].join("-");
const record = { keys, projects: 0, outfits: 0, fits: 0, enclosed: 0, intersections: [], exports: [] };
const dst = resolve(out, "validation");
mkdirSync(dst, { recursive: true });
function save() {
  writeFileSync(
    resolve(
      dst,
      (args.includes("--gear") ? "gear" : args.includes("--full") ? "fit" : "sample") + "-" + name + ".json",
    ),
    JSON.stringify(record, null, 2),
  );
}
function project(key, male, id, large = false) {
  const p = character(key, "honey", male);
  if (large) {
    p.detailed.preset = male ? "Muscular" : "Hourglass";
    if (!male) p.detailed.values.bust = 650;
  }
  if (id !== "starter") {
    const slot = id.split("-")[0];
    if (slot === "InnerTop") selectPiece(p, "Tops", "", items);
    selectPiece(p, slot, id, items);
    assert.equal(p.wear[slot], id, "unavailable item " + id);
  }
  const project = validate(JSON.parse(JSON.stringify(p)), lib);
  assert.equal(project.locks.AllHair, catalog[key].base);
  record.projects++;
  return project;
}
function measure(frame, surface, rest, mesh, piece, geo, hairLength, hairVolume, count) {
  const { position, normal, skinIndex, skinWeight } = geo;
  const { scale, delta, layer } = frame;
  let hits = 0,
    peak = 3,
    lock,
    point;
  for (let i = 0, j = 0; i < position.length; i += 3, j += 4) {
    const x = ((position[i] - delta[0]) * 1000) / scale,
      y = ((position[i + 1] - delta[1]) * 1000) / scale,
      z = ((position[i + 2] - delta[2]) * 1000) / scale;
    if (!Number.isFinite(x + y + z + normal[i] + normal[i + 1] + normal[i + 2]))
      throw Error("Nonfinite vertex " + mesh);
    let sum = 0;
    for (let k = j; k < j + 4; k++) {
      if (skinIndex[k] >= count || skinWeight[k] < 0) throw Error("Invalid skin joint " + mesh);
      sum += skinWeight[k];
    }
    if (!(Math.abs(sum - 1) < 0.0001)) throw Error("Unnormalized weight " + mesh);
    if (y > 1390 || layer) continue;
    const cell = surface.index(x, y);
    if (cell < 0) continue;
    const depth = Math.min(z - surface.aft[cell], surface.fore[cell] - z);
    if (depth > 3) {
      hits++;
      if (depth > peak) {
        peak = depth;
        point = { x, y, z, restZ: 1000 * rest.pos[i + 2], fore: surface.fore[cell], aft: surface.aft[cell] };
        lock = rest.parts.find((a) => a.start <= i && i < a.start + a.length * a.stride)?.name;
      }
    }
  }
  record.fits++;
  if (layer) record.enclosed++;
  // Use the same two-vertex threshold as the wardrobe QA suite.
  if (hits > 1)
    record.intersections.push({ piece, mesh, hairLength, hairVolume, hits, peak: +peak.toFixed(2), lock, point });
}
if (!args.includes("--gear")) {
  // Cache just the size adjustment. All body and garment fitting is fresh.
  const sized = packed.flatMap(({ guide, key, plan }) =>
    sizes.map(([hairLength, hairVolume]) => ({
      key,
      meta: plan.meta,
      hairLength,
      hairVolume,
      rest: instance(guide, { hairLength, hairVolume }),
    })),
  );
  for (const male of [false, true]) {
    if ((args.includes("--male") && !male) || (args.includes("--female") && male)) continue;
    const body = male ? "Male" : "Female";
    const wardrobe = args.includes("--full")
      ? [
          "Tops",
          "InnerTop",
          "Outerwear",
          "Onepiece",
          "AccessoryNeck",
          "AccessoryShoulder",
          "AccessoryBack",
          "AccessorySide",
        ].flatMap((s) => rackEntries(items, s, body).map((o) => o.id))
      : [
          "Tops-Cloud",
          "Tops-Scout",
          "Tops-Rally",
          "Outerwear-LoadedCarrier",
          "AccessoryBack-Rucksack",
          "Outerwear-Ghillie",
          "Outerwear-Rain",
          "Onepiece-Cafe",
          "AccessoryNeck-Gorget",
        ];
    const pieces = args.filter((a) => a.startsWith("only=")).map((a) => a.slice(5));
    for (const id of pieces.length ? pieces : ["starter", ...new Set(wardrobe)]) {
      const p = project(keys[0], male, id, id !== "starter");
      const rig = readAvatar(await exportCut(p));
      const frame = scalpFrame(rig);
      frame.layer = dressMode(p.wear) || frame.layer;
      const n = rig.doc.skins[frame.node.skin].joints.length,
        surface = shell(2);
      if (!frame.layer) sampleSuit(rig, frame, surface.add);
      for (const { key, rest, meta, hairLength, hairVolume } of sized) {
        const geo = fit({ ...rest, pos: rest.pos.slice(), normal: rest.normal.slice() }, frame);
        try {
          if (!frame.layer) refine(key, rig, rest, meta, geo.position, geo.normal);
        } catch (error) {
          console.error(key, body, id, hairLength, hairVolume);
          throw error;
        }
        measure(frame, surface, rest, key, body + " " + id, geo, hairLength, hairVolume, n);
      }
      if (++record.outfits % 5 === 0) {
        save();
        console.log(record.outfits, body, id, record.fits, "fits", record.intersections.length, "flags");
      }
    }
  }
} else {
  for (const draft of packed) {
    const { key } = draft;
    for (const [group, hat, id, male, len, vol] of [
      ["cap", "cap", "Tops-Scout", false, 100, 100],
      ["gear", "ach", "Outerwear-LoadedCarrier", true, -100, -100],
      ["pack", "", "AccessoryBack-Rucksack", false, 100, -100],
      ["hood", "", "Outerwear-Ghillie", true, -100, 100],
    ]) {
      if (looks.length && !looks.includes(group)) continue;
      const p = project(key, male, id);
      if (hat) p.hat = hat;
      Object.assign(p.values, { hairLength: len, hairVolume: vol });
      const data = await compile(draft, validate(JSON.parse(JSON.stringify(p)), lib));
      const report = metrics(data);
      assert.equal(report.id, "HairLab-" + key);
      const audit = rigAudit(data);
      assert.equal(audit.info.profile, catalog[key].base);
      const vrm = readAvatar(data),
        frame = scalpFrame(vrm);
      if (hat) {
        // A covered crown must not acquire motion from the free lengths.
        const a = exportedHair(vrm.doc).attributes;
        const pos = stream(vrm, a.POSITION),
          joint = stream(vrm, a.JOINTS_0),
          w = stream(vrm, a.WEIGHTS_0);
        let pinned = 0;
        for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) {
          if ((pos[i + 1] - frame.delta[1]) / frame.scale < 1.532) continue;
          for (let c = j; c < j + 4; c++)
            assert.ok(w[c] < 1e-5 || joint[c] === frame.joint, key + " loose crown under " + hat);
          pinned++;
        }
        assert.ok(pinned > 100, key + " has no covered crown");
        report.pinned = pinned;
      } else {
        assert.equal(frame.layer, group === "pack" ? "ruck" : "mantle", "Gear not fitted on " + key);
      }
      record.exports.push({ key, group, ...report });
      if (args.includes("--keep")) writeFileSync(resolve(dst, key + "-" + group + ".vrm"), data);
    }
    save();
    console.log(key, record.exports.length, "gear exports");
  }
}
save();
console.log(
  record.projects,
  "projects",
  record.fits,
  "fits",
  record.enclosed,
  "enclosed",
  record.intersections.length,
  "flags",
  record.exports.length,
  "gear",
);
console.log(record.intersections.slice(0, 4));
if (record.intersections.length) process.exitCode = 1;
