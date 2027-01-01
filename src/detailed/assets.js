import { gunzipSync } from "fflate";

// Each file is a gzip stream with a little-endian manifest length, UTF-8
// JSON, then 4-byte-aligned typed arrays. Views share the decoded buffer.
// Keep the surface data immutable. Edits operate on per-build copies.
const types = { Float32Array, Uint8Array, Uint16Array, Uint32Array, Int16Array };
export function unpack(input) {
  const raw = gunzipSync(input);
  const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  const data = raw.byteOffset + 4 + ((n + 3) & ~3);
  return JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)), (_, obj) => {
    if (!obj?.$t) return obj;
    if (!Object.hasOwn(types, obj.$t)) throw Error("Unknown Detailed array type.");
    return new types[obj.$t](raw.buffer, data + obj.p, obj.l);
  });
}

// Keep only the working figure and a few eye variants resident. Deduplicate
// in-flight requests, but allow a retry if the network was interrupted.
const libraries = new WeakMap();
function get(load, key) {
  // Eye offsets address the vertex layout in their own library. Keep a
  // second library in this process from reusing another revision's data.
  let parsed = libraries.get(load);
  if (!parsed) libraries.set(load, (parsed = new Map()));
  if (parsed.has(key)) {
    const value = parsed.get(key);
    parsed.delete(key);
    parsed.set(key, value);
    return value;
  }
  if (parsed.size >= 7) parsed.delete(parsed.keys().next().value);
  const pending = load("detailed/" + key + ".bin")
    .then(unpack)
    .catch((e) => {
      if (parsed.get(key) === pending) parsed.delete(key);
      throw e;
    });
  parsed.set(key, pending);
  return pending;
}

export async function assets(load, recipe) {
  const { sex, eye } = recipe;
  const file = (name) => get(load, sex + "-" + name);
  const [body, grid, art, eyes] = await Promise.all([
    file("body"),
    file("fit"),
    recipe.values.tone && file("detail"),
    eye !== "base" && file(eye),
  ]);
  return { body, grid: { ...grid, pos: body.prev.POSITION }, ink: art?.ink, eyes };
}
