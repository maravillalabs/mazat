import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { Worker, parentPort, workerData } from "node:worker_threads";
import { detailGroups } from "../src/detailed/settings.js";
import { detailedStarter } from "../src/catalog.js";
import { wardrobeCatalog, fits, cutName } from "../src/wardrobe.js";
import { renderCharacter } from "./create.mjs";
import { load } from "./shirt-model.mjs";
import { limits, needsReview, skirtPoses, scoreSkirt } from "./skirt-poses.mjs";
import { dressPattern } from "../src/skirt-fit.js";

const key = (r) => [r.build, r.body, r.preset, r.id].join("/");
if (parentPort) {
  const poses = await skirtPoses(workerData.sweep);
  for (const row of workerData.rows) {
    const { body, build, preset, id, slot, full } = row;
    const { InnerTop, InnerBottom, Shoes } = detailedStarter(body === "Male" ? "Rimor" : "Yvette-Proto").wear;
    const outfit = slot === "Onepiece" ? { Onepiece: id } : { Tops: "Tops-Apex", Bottoms: id };
    try {
      const { bytes } = await renderCharacter({
        name: "Skirt QA",
        body,
        build,
        ...(build === "AnimeDetailed" ? { detailed: { preset } } : build === "Chibi" ? {} : { sculpt: { preset } }),
        preserveFullBody: full,
        wear: { InnerTop, InnerBottom, ...outfit, Shoes },
      });
      const result = scoreSkirt(bytes, poses, slot === "Onepiece" ? id : null);
      parentPort.postMessage({ ...row, result });
    } catch (e) {
      throw Error(key(row) + ": " + e.message, { cause: e });
    }
  }
} else {
  const text = { type: "string" }, flag = { type: "boolean" };
  const { values: args } = parseArgs({
    options: {
      build: text, body: text, preset: text, item: { ...text, multiple: true },
      jobs: text, out: text, baseline: text, full: flag, dresses: flag, sweep: flag, "report-only": flag,
    },
  });
  const poses = await skirtPoses(args.sweep);
  const build = args.build ?? "AnimeDetailed";
  if (!["AnimeDetailed", "Chibi", "PS2", "Sculpt"].includes(build)) throw Error("Unknown build");
  const jobs = Number(args.jobs ?? 4);
  if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw Error("Use 1–8 workers");
  const catalog = wardrobeCatalog(JSON.parse(new TextDecoder().decode(await load("pieces/index.json"))));
  const rows = [];
  for (const body of Object.keys(detailGroups)) {
    if (args.body && args.body !== body) continue;
    // The picker groups finishes, but some of them carry different skin
    // weights. A long coat can also have a skirt without "dress" in its name.
    const outfits = catalog.filter(p => !p.hidden && fits(p, body) && (
      (p.slot === "Bottoms" && /skirt/i.test(cutName(p))) ||
      (args.dresses && p.slot === "Onepiece" && (p.nativeSkirt || dressPattern.test(cutName(p))))
    ));
    const presets = build === "AnimeDetailed" ? Object.keys(detailGroups[body]) : ["Athletic"];
    for (const preset of presets) {
      if (args.preset && args.preset !== preset) continue;
      for (const p of outfits)
        if (!args.item || args.item.includes(p.id))
          rows.push({ id: p.id, name: cutName(p), slot: p.slot, body, build, preset, full: !!args.full });
    }
  }
  if (!rows.length || args.item?.some((id) => !rows.some((r) => r.id === id)))
    throw Error("Unknown skirt, body or preset. Use --dresses to include one-piece garments.");
  const out = resolve(args.out ?? "exports/skirt-qa");
  const frames = poses.map(({ rotations, ...f }) => f);
  const prior = args.baseline && JSON.parse(await readFile(args.baseline, "utf8"));
  const before = new Map(prior?.results.map((r) => [key(r), r]));
  if (prior && (prior.version !== 1 || JSON.stringify(prior.frames) !== JSON.stringify(frames) ||
    rows.some((r) => before.get(key(r))?.full !== r.full)))
    throw Error("Baseline must include the same builds, presets, coverage mode, items and pose samples.");
  const results = [];
  await Promise.all(Array.from({ length: Math.min(jobs, rows.length) }, (_, i) =>
    new Promise((done, reject) => {
      const w = new Worker(import.meta.filename, {
        workerData: { rows: rows.filter((_, k) => k % jobs === i), sweep: args.sweep },
      });
      w.on("message", (row) => {
        results.push(row);
        if (results.length % 8 === 0 || results.length === rows.length)
          console.log(results.length + "/" + rows.length, key(row));
      });
      w.once("error", reject);
      w.once("exit", (code) => code ? reject(Error("Worker exited " + code)) : done());
    })));
  if (new Set(results.map(key)).size !== rows.length || results.some((r) => r.result.length !== frames.length))
    throw Error("Not all requested garments and frames were measured");
  results.sort((a, b) => key(a).localeCompare(key(b)));
  const alerts = [];
  for (const row of results) {
    for (const [i, score] of row.result.entries()) {
      const { label } = frames[i];
      const old = before.get(key(row))?.result[i];
      const review = needsReview(score);
      const critical = review && ["Breathing", "Relaxed idle", "Standing", "Bind", "Walk"].includes(label);
      const regression = old && (score.contact > old.contact + 10 || score.flipped > old.flipped + 1 ||
        score.crushed > old.crushed + 5 || score.hemFlipped > old.hemFlipped + 1 ||
        score.hemCrushed > old.hemCrushed + 5);
      if (review || regression)
        alerts.push({ case: key(row), ...frames[i], ...score, critical, ...(regression ? { previous: old } : {}) });
    }
  }
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, "report.json"), JSON.stringify({ version: 1, frames, results, alerts }, null, 2) + "\n");
  console.log("Each row counts affected outfits in at least one sampled frame out of", results.length);
  console.table([...new Set(frames.map((r) => r.label))].map((label) => {
    const counts = { label };
    for (const metric of Object.keys(limits)) {
      const count = (r) => r.result.some((s, i) => frames[i].label === label &&
        s[metric] > limits[metric]);
      if (prior) counts[metric + " before"] = results.filter((r) => count(before.get(key(r)))).length;
      counts[metric] = results.filter(count).length;
    }
    return counts;
  }));
  const critical = alerts.filter((a) => a.critical);
  console.log(results.length * poses.length, "poses,", critical.length, "idle, rest or walk warnings.", resolve(out, "report.json"));
  if (critical.length && !args["report-only"]) process.exitCode = 1;
}
