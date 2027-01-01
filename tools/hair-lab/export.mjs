import { study } from "./session.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compose } from "../../src/compose.js";
import { detailedStarter } from "../../src/catalog.js";
import { detailedHairReport, packAvatar, readAvatar } from "../../src/avatar.js";
import { salonStudy, accents, labPath, catalog, looks, cuts, controls, stem } from "./cases.mjs";
import { stream } from "../../src/fit.js";

export const base = fileURLToPath(new URL("../../", import.meta.url));
export const out = resolve(base, labPath);
export const load = async (path) => new Uint8Array(readFileSync(resolve(base, "public/library", path)));
// Only avatar composition and fit checks need the installed library.
let catalogIndex;
export function library() {
  return (catalogIndex ??= JSON.parse(readFileSync(resolve(base, "public/library/index.json"), "utf8")));
}
export function character(key, tone = "honey", male = catalog[key].male || false) {
  const c = catalog[key],
    dye = looks[tone];
  const p = detailedStarter(male ? "Rimor" : "Yvette-Proto");
  p.name = "Hair study";
  p.locks = { AllHair: c.base };
  p.hair = dye.hair;
  p.browColor = "hair";
  Object.assign(p.detailed, {
    tips: dye.tips || "",
    reach: dye.reach ?? 0.6,
    saturation: dye.saturation ?? 0,
  });
  // Wardrobe probes can put any haircut on either rig. Only the male
  // starter actually wears this tank.
  if (salonStudy && male && c.male) p.tints["InnerTop-Rib.layer"] = "#273147";
  // Dye the base material of the two fixed probe rigs. Stock and
  // experimental renders share the same settings, including tips.
  if (salonStudy && (tone === "studio" || tone === "inlay")) {
    if (tone === "inlay") Object.assign(p.detailed, { tips: accents[key], reach: 0.46 });
    p.tints[male ? 15 : 22] = c.pigment;
    // "hair" follows the base swatch, even if a material override
    // changes the visible pigment. Pair it with an explicit brow tint.
    p.browColor = c.brows;
  }
  if (!male) {
    Object.assign(p.detailed, {
      eye: "almond",
      iris: "opal",
      brow: "dawn",
      mouth: "smile",
      makeup: {
        lashes: "silk",
        lashColor: "#361b26",
        lower: "fine",
        shadow: "wash",
        shadowColor: "#ee6841",
        shadowStrength: 46,
        blush: "cheek",
        blushColor: "#f36050",
        blushStrength: 34,
        finish: "stain",
        lipStrength: 51,
      },
    });
    p.lip = "#d45862";
    p.tints["Tops-Iris.0.primary"] = "#443953";
  }
  return p;
}
export async function exportCut(p, pilot) {
  const lib = library();
  if (!pilot) return compose(p, lib, load);
  const session = { ...pilot, base: p.locks.AllHair };
  const raw = await study.run(session, () => compose(p, lib, load));
  if (!session.installed) throw Error("Hair study was not mounted");
  const { doc, binary } = readAvatar(raw);
  const info = doc.asset.extras.mazatHair;
  info.style = "HairLab-" + session.name;
  info.profile = session.base;
  info.recipe = session.guide.recipe;
  return packAvatar(doc, [binary], binary.byteLength);
}
export function metrics(bytes) {
  const m = readAvatar(bytes),
    d = m.doc,
    extras = d.asset.extras;
  const node = d.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  const q = d.meshes[node.mesh].primitives[0],
    a = q.attributes;
  const hair = d.materials[q.material],
    mt = hair.extensions.VRMC_materials_mtoon;
  const image = (tex) => d.images[d.textures[tex.index].source];
  if (!extras.mazatHybrid || !mt.outlineWidthMultiplyTexture || !image(mt.outlineWidthMultiplyTexture))
    throw Error("Lost AAA Anime material");
  const { chains, resolved } = detailedHairReport(d);
  if (!chains) throw Error("No hair springs");
  const pos = stream(m, a.POSITION),
    idx = stream(m, q.indices),
    uv = stream(m, a.TEXCOORD_0);
  const joints = stream(m, a.JOINTS_0),
    weights = stream(m, a.WEIGHTS_0);
  const skin = d.skins[node.skin];
  if (
    !pos.every(Number.isFinite) ||
    !idx.every((i) => i < pos.length / 3) ||
    !uv.every((x) => x >= 0 && x <= 1) ||
    !joints.every((x) => x < skin.joints.length) ||
    !weights.every((w) => w >= 0 && w <= 1)
  )
    throw Error("Invalid hair buffer");
  for (let i = 0; i < weights.length; i += 4)
    if (Math.abs(weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] - 1) > 1e-4)
      throw Error("Unnormalized skin");
  return {
    id: extras.mazatHair.style,
    vertices: pos.length / 3,
    triangles: idx.length / 3,
    chains,
    motion: resolved,
    bytes: bytes.byteLength,
    lineBytes: d.bufferViews[image(mt.outlineWidthMultiplyTexture).bufferView].byteLength,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const stock = argv.includes("--stock"),
    lab = argv.includes("--study");
  const mode = stock ? [false] : lab ? [true] : [false, true];
  const tones = Object.keys(looks).filter((t) => argv.includes(t));
  const select = Object.keys(catalog).filter((k) => argv.includes(k));
  const path = resolve(out, "vrm");
  mkdirSync(path, { recursive: true });
  for (const testing of mode) {
    for (const key of testing ? cuts : controls) {
      if (select.length && !select.includes(key)) continue;
      const t = performance.now();
      const pilot = testing ? { name: key, guide: (await import("./groom.mjs")).groom(key) } : null;
      for (const tone of tones.length ? tones : Object.keys(looks)) {
        const name = stem(key, testing, tone);
        const bytes = await exportCut(character(key, tone), pilot);
        const result = metrics(bytes);
        writeFileSync(resolve(path, name + ".vrm"), bytes);
        writeFileSync(resolve(path, name + ".json"), JSON.stringify(result));
        console.log(
          name,
          result.triangles,
          "tris",
          result.chains,
          "chains",
          Math.round(performance.now() - t) + "ms",
        );
      }
    }
  }
}
