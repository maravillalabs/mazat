import { build } from "vite";
import pkg from "../package.json" with { type: "json" };
import { dirname } from "node:path";
import { zipSync, strToU8 } from "fflate";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  cpSync,
  readdirSync,
} from "node:fs";
import { compose } from "../src/compose.js";
import { fromTemplate } from "../src/templates.js";
import { demoCast } from "./demo-cast.js";
import { sample, presets } from "./samples.mjs";
import { solRecipe } from "./guides.js";
import {
  siGithub,
  siBlender,
  siUnity,
  siUnrealengine,
  siGodotengine,
  siThreedotjs,
} from "simple-icons";

const out = "site/generated/";
mkdirSync(out, { recursive: true });
write(out + "fawn.svg", read("src/marks/fawn.svg"));
write(out + "Harvest.webp", read("docs/media/marigold/Harvest.webp"));
for (const image of ["cast.webp", "editor.jpg"])
  cpSync("docs/media/" + image, out + "web/assets/" + image);

write(
  out + "brands.json",
  JSON.stringify({
    GitHub: siGithub.path,
    Blender: siBlender.path,
    Unity: siUnity.path,
    "Unreal Engine": siUnrealengine.path,
    Godot: siGodotengine.path,
    "Three.js": siThreedotjs.path,
  }),
);

// Build one editor for both the desktop archive and the hosted site.
const editor = await build({
  configFile: false,
  base: "./",
  publicDir: false,
  worker: { format: "es" },
  logLevel: "error",
  build: {
    outDir: out + "web/studio",
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
const zip = {};
for (const file of editor.output) {
  if (/\.vrm$|mazat.*\.png$|library\/|exports\//i.test(file.fileName))
    throw Error("Unexpected editor asset: " + file.fileName);
  const data = file.type === "chunk" ? file.code : file.source;
  zip["dist/" + file.fileName] =
    typeof data === "string" ? strToU8(data) : data;
}
// Start Studio reads dist/ in a checkout too. Keep it on the same worker
// and hair catalog as the ZIP, installing the new entry point last.
for (const name of Object.keys(zip)) {
  if (name === "dist/index.html") continue;
  mkdirSync(dirname(name), { recursive: true });
  write(name, zip[name]);
}
write("dist/index.html", zip["dist/index.html"]);
for (const path of [
  "LICENSE",
  "launch.py",
  "Start Studio.cmd",
  "Start Studio.command",
  "package.json",
  "package-lock.json",
  "AGENTS.md",
  "tools/create.mjs",
  "tools/pieces.mjs",
  "tools/find.mjs",
  "tools/tag-review/schema.mjs",
  "tools/qa-shirts.mjs",
  "tools/qa-skirts.mjs",
  "tools/skirt-poses.mjs",
  "tools/qa-detailed.mjs",
  "tools/qa-hair-motion.mjs",
  "src/integration/vrm/springs.mjs",
  "docs/asset-identity.md",
  "docs/anime-detailed.md",
  "docs/accessories.md",
  "docs/tactical-gear.md",
  "tools/bake-shirt-coverage.mjs",
  "tools/shirt-model.mjs",
  "tools/shirt-poses.mjs",
  "tools/shirt-report.mjs",
  "docs/shirt-qa.md",
  "docs/skirt-qa.md",
  "examples/wardrobe.json",
  "examples/anime-detailed.json",
  "examples/asymmetric.json",
  "docs/wardrobe-authoring.md",
  "tools/mcp.js",
  "examples/anime.json",
  ...[
    "asset-ids",
    "atelier-bottom-fit",
    "atelier-jewel-cuff",
    "atelier-jewel-fit",
    "atelier-sock-fit",
    "atelier-warm-fit",
    "avatar",
    "brow-surface",
    "catalog",
    "cel",
    "chibi",
    "compose",
    "dyes",
    "equipment",
    "fit",
    "footwear",
    "geometry",
    "hair",
    "hats",
    "idle",
    "skirt-fit",
    "field-hats",
    "gear",
    "face-gear",
    "eyewear",
    "export-identity",
    "layers",
    "markings",
    "mobile",
    "ornaments",
    "patterns",
    "pieces",
    "rig",
    "physiques",
    "shape-profiles",
    "ps2",
    "ps2-occlusion",
    "sculpt",
    "shading",
    "shirt-fit",
    "sides",
    "side-fit",
    "limb-fit",
    "signature-gear-fit",
    "signature-head",
    "signature-head-fit",
    "signature-head-data",
    "templates",
    "traits",
    "retired-wardrobe",
    "wardrobe",
  ].map((x) => "src/" + x + ".js"),
  "src/wardrobe.json",
  "src/wardrobe-archive.json",
  "src/asset-ids.json",
  "src/asset-tags.json",
  "src/shirt-coverage.json",
  "src/hairstyles.json",
  ...readdirSync("src/detailed", { recursive: true })
    // The browser bundle already contains the editor panels. Keep the raw
    // modules here limited to the compositor and command-line tools.
    .filter((file) => !["panel.js", "makeup-panel.js"].includes(file) && /\.(js|json)$/.test(file))
    .map((file) => "src/detailed/" + file.replaceAll("\\", "/")),
  ".agents/skills/create-avatar/SKILL.md",
  ".agents/skills/edit-avatar-item/SKILL.md",
  ".agents/skills/import-mazat/SKILL.md",
  "docs/compatibility.md",
])
  zip[path] = new Uint8Array(read(path));
const licenses = [
  "three",
  "lucide",
  "fflate",
  "iobuffer",
  "fast-png",
  "meshoptimizer",
  "@fontsource-variable/inter",
  "@fontsource-variable/cormorant-garamond",
  "@fontsource/cinzel",
  "simple-icons",
];
const notices =
  "Mazat code and generated park samples • MIT. Artwork and marks are separate. Third-party notices follow.\n\n" +
  licenses
    .map(
      (id) =>
        id +
        "\n" +
        read(
          "node_modules/" +
            id +
            "/LICENSE" +
            (["meshoptimizer", "simple-icons"].includes(id) ? ".md" : ""),
          "utf8",
        ),
    )
    .join("\n\n");
write(out + "notices.txt", notices);
zip["NOTICES.txt"] = strToU8(notices);
zip["examples/sol.json"] = strToU8(JSON.stringify(solRecipe, null, 2));
zip["START HERE.txt"] = strToU8(`Mazat ${pkg.version} · desktop
Extract the entire archive. Install Python 3.10+ if needed.
Windows — double-click Start Studio.cmd or run python launch.py in this folder.
macOS — open Terminal here and run python3 launch.py
Use a browser with WebGL 2. The server listens only on your computer.
Choose New character for Chibi, Anime or PS2, or start with a template.
Use Save for an editable .avatar.json and Export VRM for the rigged character.
Use Open character with the project to change clothing, paired items and hair motion.
Importing a VRM or robot from Samples gives you material and shading controls.
Keep public/library with the editor. It contains the complete character and asset catalogs.

For agents, start with AGENTS.md. Install Node 22.12+ and run npm ci --omit=dev.
List the 12 templates with node tools/create.mjs --list templateIndex
Search several names at once with node tools/create.mjs --find hoodie jeans sneakers --body Female
Try node tools/create.mjs examples/wardrobe.json sora to export a dressed character.
For makeup and hair motion run node tools/create.mjs examples/anime-detailed.json lina
For different left and right accessories run node tools/create.mjs examples/asymmetric.json rei
See docs/accessories.md and docs/anime-detailed.md for the corresponding controls.
For engine delivery choose Integrate with agent and read the kit's AGENTS.md.
The agent tools use the local files under src, tools and .agents. This archive includes
the built visual editor. The website and editor build sources are separate.
Keep the original model and its rights information. Only edit and redistribute authorized files.`);
for (const preset of presets) {
  const file = preset[0] + ".vrm",
    bytes = await sample(preset);
  write(out + "web/studio/" + file, bytes);
  zip["Samples/" + file] = bytes;
}
// Bake the same characters as the editor. Leave the standalone CLI samples intact.
const library = JSON.parse(read("public/library/index.json", "utf8"));
const load = async file => new Uint8Array(read("public/library/" + file));
mkdirSync(out + "web/demo", { recursive: true });
for (const { id } of demoCast) {
  const bytes = await compose(fromTemplate(id), library, load);
  write(out + "web/demo/" + id + ".vrm", bytes);
}
// Only the browser edition offers the web samples and skips local workspace discovery.
const entry = out + "web/studio/index.html";
write(
  entry,
  read(entry, "utf8").replace(
    "<html ",
    '<html data-samples="' + presets.map(([name]) => name).join(" ") + '" ',
  ),
);
write(out + "studio-base.zip", zipSync(zip, { level: 6 }));
// Both distributions use the complete fitted library from this checkout.
cpSync("public/library", out + "web/studio/library", { recursive: true });
console.log("Prepared the browser editor, library and desktop package inputs.");
