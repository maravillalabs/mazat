import { gunzipSync } from "fflate";

// The authored width map of each cut is one unsigned byte per vertex.
// A length table (little-endian uint32) precedes the concatenated maps.
// Decompress once, expand to floats only for the selected cut.
let bank;
export function prepareEdges(compressed) {
  if (bank) return;
  const bytes = gunzipSync(compressed);
  const counts = new Uint32Array(bytes.buffer, bytes.byteOffset, 60);
  let offset = counts.byteLength;
  const fields = Array.from(counts, (count) => {
    const view = bytes.subarray(offset, offset + count);
    offset += count;
    return view;
  });
  if (offset !== bytes.length) throw Error("Damaged Detailed hair outlines.");
  bank = fields;
}
export function edges(i) {
  return Float32Array.from(bank[i], (n) => n / 255);
}
