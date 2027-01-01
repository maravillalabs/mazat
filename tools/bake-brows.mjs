// The same vector strokes as Anime, with the neutral pitch of the
// compact UV layout used by Chibi, PS2 and modular characters.
import { writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { paintBrow } from "../src/detailed/face/brows.js";
import { inkBrows } from "../src/detailed/face/ink-brows.js";
import { browStyles } from "../src/catalog.js";

const write = process.argv.includes("--write");
assert.equal(browStyles.length, inkBrows.length);
for (const { id, mask } of browStyles) {
  const art = inkBrows.find(b => b.id === id);
  const path = "public/library/features/brow-" + mask + ".png";
  const png = Buffer.from(encode(paintBrow(art, false, "#49323a")));
  if (write) writeFileSync(path, png);
  else assert(png.equals(readFileSync(path)), path);
}
console.log(write ? "Baked" : "Checked", browStyles.length, "brow masks.");
