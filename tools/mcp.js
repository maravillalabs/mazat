import pkg from "../package.json" with { type: "json" };
import { listPieces } from "./pieces.mjs";
import { findAssets } from "./find.mjs";
import {
  readFile,
  mkdir,
  mkdtemp,
  writeFile,
  link,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readAvatar, replaceTextures } from "../src/avatar.js";
import { offsetSurface } from "../src/geometry.js";

import { availableOptions, createCharacter } from "./create.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const server = new McpServer({ name: "anime-avatar-api", title: "Mazat", version: pkg.version });
const reply = (value, compact = false) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, compact ? 0 : 2) }],
});
const base = z
  .string()
  .describe("Absolute VRM 1.0 input path, or relative to the repository");
const output = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+\.vrm$/)
  .describe("New filename under exports/");
async function save(name, data) {
  const dir = path.join(root, "exports");
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(path.join(dir, ".pending-"));
  const file = path.join(tmp, "model.vrm"),
    destination = path.join(dir, name);
  try {
    await writeFile(file, data);
    await link(file, destination);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  return reply({ file: destination });
}
server.tool(
  "find_assets",
  "Start here for a brief. Search several names at once for complete cuts, Anime face designs, makeup, ears, facial hair, hats, optics, eyewear, hair accessories or fitted clothes. Editor tabs like Belts include their companion slots. Pass terms like ['Long layers','Peach tea','hoodie'] or a tag like ['Cozy'] with slot Tops. Merge the chosen set fields. For a mixed pair, use sides[sideKey] for the wearer’s side and pairs[sideKey] for the opposite ID.",
  {
    terms: z.array(z.string().trim().min(1)).min(1),
    body: z.enum(["Female", "Male"]).optional(),
    slot: z.string().optional(),
  },
  async options => reply(await findAssets(options), true),
);
server.tool(
  "list_pieces",
  "Inspect a fitted ID for alternate finishes, textures and dyes. Set compact=true to browse names. Use the finish ID in wear and that finish’s dye keys in tints. Use find_assets for hairstyles.",
  {
    slot: z.string().default(""),
    compact: z.boolean().default(false),
    body: z.enum(["Female", "Male"]).optional(),
    query: z.string().default(""),
    offset: z.number().int().nonnegative().default(0),
  },
  async options => reply(await listPieces(options)),
);
server.tool(
  "inspect_avatar",
  "List editable material indices and the meshes that use them",
  { base },
  async ({ base }) => {
    const { doc } = readAvatar(await readFile(path.resolve(root, base)));
    return reply(
      doc.materials.map((m, index) => ({
        index,
        name: m.name,
        fabric: m.extras?.mazatFabric,
        meshes: doc.meshes
          .filter((mesh) => mesh.primitives.some((p) => p.material === index))
          .map((mesh) => mesh.name),
      })),
    );
  },
);
server.tool(
  "replace_item_texture",
  "Apply a PNG to one exported material",
  { base, material: z.number().int().nonnegative(), png: z.string(), output },
  async (args) => {
    const [model, image] = await Promise.all(
      [args.base, args.png].map((file) => readFile(path.resolve(root, file))),
    );
    return save(
      args.output,
      replaceTextures(model, new Map([[args.material, image]])),
    );
  },
);
server.tool(
  "offset_item_surface",
  "Move vertices on one material along their normals in local mesh units",
  {
    base,
    material: z.number().int().nonnegative(),
    distance: z.number().finite(),
    output,
  },
  async (args) => {
    const bytes = await readFile(path.resolve(root, args.base));
    return save(
      args.output,
      offsetSurface(bytes, args.material, args.distance),
    );
  },
);
server.tool(
  "avatar_options",
  "Look up exact options. Use ['templateIndex'] for starters, ['hair','detailed.designs.iris'] for colors and faces, or ['sides','pairs','headpieceFit'] for accessories. Omit fields only for the full catalog.",
  { fields: z.array(z.string()).optional() },
  async ({ fields }) => reply(await availableOptions(fields), !!fields?.length),
);
server.tool(
  "create_avatar",
  "Export a new editable .avatar.json and VRM from a recipe or saved project. Default build AnimeDetailed. See examples/anime-detailed.json or examples/asymmetric.json. A new wear replaces the outfit. Retain untouched fields on edits. Verify engine playback separately using the kit.",
  {
    recipe: z.record(z.string(), z.unknown()),
    stem: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .default("avatar"),
  },
  async ({ recipe, stem }) => reply(await createCharacter(recipe, stem)),
);
await server.connect(new StdioServerTransport());
