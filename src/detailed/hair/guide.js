import { unpack } from "../assets.js";
import { assetId, guideFile } from "../../asset-ids.js";
import { byId } from "./base/catalog.js";

// Restore the indices and the vertical differences of the four paint
// channels once. All fitted copies share the same UVs and original dye.
function restore(data, stride) {
  for (let i = stride; i < data.length; i++) data[i] += data[i - stride];
}

export function decodeGuide(id, bytes) {
  const g = unpack(bytes);
  if (g.format !== 1 || g.id !== assetId("hair", id) || g.flow !== "silk")
    throw Error("Mismatched Anime hairstyle " + id);
  const { width, height, tone, depth, gradient, line } = g.paint;
  const count = g.pos.length / 3;
  if (
    !count ||
    g.normal.length !== g.pos.length ||
    g.uv.length !== count * 2 ||
    !(g.index instanceof Uint16Array) ||
    !g.index.length ||
    g.index.length % 3 ||
    !g.parts.length ||
    g.parts.some((p) => p.start < 0 || p.stride * p.length + p.start > g.pos.length)
  )
    throw Error("Invalid Anime hair mesh " + id);
  restore(g.index, 1);
  if (g.index.some((i) => i >= count)) throw Error("Invalid Anime hair index " + id);
  for (const channel of [tone, depth, gradient, line.data]) {
    if (!(channel instanceof Uint8Array) || channel.length !== width * height || !width || !height)
      throw Error("Invalid Anime hair texture " + id);
    restore(channel, width);
  }
  // Runtime fitting and motion presets use the short catalog selector.
  // Keep the persistent identity separate from the selector.
  return { ...g, assetId: g.id, id };
}

// Keep just the active 2K guide decoded. Coalesce slider requests without
// pinning dozens of decoded atlases or caching a failed network response.
let active;
export function loadGuide(id, load) {
  byId(id);
  if (active?.id === id && active.load === load) return active.pending;
  const pending = Promise.resolve(load(guideFile(id)))
    .then((bytes) => decodeGuide(id, bytes))
    .catch((error) => {
      if (active?.pending === pending) active = undefined;
      throw error;
    });
  active = { id, load, pending };
  return pending;
}
