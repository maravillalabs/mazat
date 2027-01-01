import { libraryBytes } from "./library-url.js";
import { sculptSource } from "./sculpt.js";
import { compose } from "./compose.js";
import { PieceMeshError } from "./pieces.js";
const cache = new Map();
const download = (file, refresh) => libraryBytes(file, "../library/", refresh);
function load(file, refresh = false) {
  // loadGuide shares the current cut across edits. Let the browser cache
  // other cuts on disk instead of keeping a second library in worker RAM.
  if (file.startsWith("detailed/hair/")) return download(file, refresh);
  if (refresh) cache.delete(file);
  if (!cache.has(file) && cache.size >= 56) cache.delete(cache.keys().next().value);
  if (!cache.has(file))
    cache.set(
      file,
      download(file, refresh).catch((e) => {
        cache.delete(file);
        throw e;
      }),
    );
  return cache.get(file);
}
let activeFit;
async function build({ ticket, recipe }, retry = true) {
  activeFit = undefined;
  try {
    const lib =
      recipe.base === "import" && !recipe.tone && !recipe.skinColor && !recipe.hair
        ? { skins: [], hair: [] }
        : JSON.parse(new TextDecoder().decode(await load("index.json")));
    let source;
    const bytes = await compose(
      recipe,
      lib,
      load,
      (model) => {
        source = sculptSource(model);
      },
      (fit) => {
        activeFit = { ticket, fit };
      },
    );
    self.postMessage({ ticket, bytes, source }, [bytes.buffer]);
  } catch (e) {
    // Retry the same selection once before the editor rolls back the edit.
    // Keep unrelated textures, motion and rig data in the warm cache.
    if (retry && e instanceof PieceMeshError && !next) {
      try {
        await Promise.all([load("pieces/index.json", true), load(e.file, true)]);
        if (!next) return build({ ticket, recipe }, false);
        return;
      } catch (err) {
        e = err;
      }
    }
    self.postMessage({ ticket, error: e.message });
  }
}
// Keep at most one outstanding build. A final export always takes
// precedence over dragging, including when a different style was picked.
let active = false,
  next,
  drag;
self.onmessage = async ({ data }) => {
  if (data.refit) {
    if (next || activeFit?.ticket !== data.refit) return;
    drag = data;
  } else {
    drag = undefined;
    next = data;
  }
  if (active) return;
  active = true;
  try {
    while (next || drag) {
      if (next) {
        const pending = next;
        next = undefined;
        await build(pending);
      } else {
        const pending = drag;
        drag = undefined;
        if (pending.refit !== activeFit?.ticket) continue;
        try {
          const result = await activeFit.fit(pending);
          if (result && !next) self.postMessage({ refit: pending.refit, patch: result.patch }, result.transfer);
        } catch (e) {
          // A full build is scheduled at the end of every gesture.
          activeFit = undefined;
          console.warn("Detailed preview", e);
        }
      }
    }
  } finally {
    active = false;
  }
};
