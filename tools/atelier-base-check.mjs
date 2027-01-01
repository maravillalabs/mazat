import assert from "node:assert/strict";
import { decode, encode } from "fast-png";
import { dress } from "../src/pieces.js";
import { fitFor } from "../src/wardrobe.js";
import { polish } from "../src/footwear.js";
import { downsample } from "../src/mobile.js";
import { canSeparate } from "../src/sides.js";
import { sideMask } from "../src/side-fit.js";
import { extent, load } from "./atelier-base-chart.mjs";

const polishPixels = [];
{
  const pixels = new Uint8Array(extent * extent * 4);
  polish(pixels, extent, extent, "#ff00ff");
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i]) polishPixels.push(i + 3);
  assert.ok(polishPixels.length > 10000);
}

function seamCheck(id, alpha, points) {
  const positions = new Map();
  let seams = 0;
  for (const p of points) {
    if (!p) continue;
    const key = [p.x, p.y, p.z].map(x => Math.round(100 * x)).join("/");
    const index = extent * Math.floor(p.v) + Math.floor(p.u);
    const value = alpha(index);
    if (positions.has(key)) {
      assert.ok(Math.abs(value - positions.get(key)) <= 12, id + " split on a UV seam " + key);
      seams++;
    }
    positions.set(key, value);
  }
  assert.ok(seams > 100);
}

// Run the real layer compositor with four solid test inks. Socks and
// gloves cover only their own pixels. Selecting a footed suit before the
// briefs must be equivalent to putting it on afterwards.
async function suitOrder(suit) {
  assert.equal(fitFor(suit), "Both");
  const card = (r, mask = [1, 1, 1]) => encode({ width: 3, height: 1, channels: 4,
    data: new Uint8Array(mask.flatMap(a => [r, 0, 0, 255 * a])) });
  const piece = slot => ({ id: slot + "-Sample", slot, layers: [slot], mask: [] });
  const base = piece("InnerBottom"), sock = piece("Socks"), glove = piece("AccessoryArm");
  const inks = { [suit.layers[0]]: card(2), InnerBottom: card(1), Socks: card(3, [0, 1, 0]),
    AccessoryArm: card(4, [0, 0, 1]) };
  async function compose(rows, expected) {
    const result = decode(await dress(card(0), rows, null, file => inks[file]));
    assert.deepEqual([0, 4, 8].map(i => result.data[i]), expected);
  }
  await compose([suit, sock, glove, base], [2, 3, 4]);
  await compose([glove, base, sock, suit], [2, 3, 4]);
  // No suit means the original selection order is significant.
  await compose([glove, sock, base], [1, 1, 1]);
}

export async function validate(row, art, { points }, { occupied, Y }) {
  const { id, slot } = row, bytes = await load("pieces/" + row.layers[0]);
  const installed = decode(bytes);
  assert.deepEqual([installed.width, installed.height, installed.channels, installed.depth],
    [extent, extent, 4, 8], id);
  assert.ok(Buffer.from(art.data.buffer).equals(Buffer.from(installed.data.buffer)),
    id + " differs from the drawing");
  const alpha = i => installed.data[4 * i + 3];
  const socks = slot === "Socks", suit = id === "InnerTop-Unitard";
  if (suit) await suitOrder(row);
  const left = sideMask("left"), right = sideMask("right");
  const paired = socks && !["Socks-Tights", "Socks-Suspender"].includes(id);
  assert.equal(canSeparate(slot, id), paired, id);
  const yMin = { Socks: 0, InnerTop: 1107, InnerBottom: 854 }[slot];
  const yMax = { Socks: 151, InnerTop: 1127, InnerBottom: 873 }[slot];
  const halves = [0, 0];
  for (let i = 0; i < occupied.length; i++) {
    const a = alpha(i);
    if (occupied[i] === 2 && a) throw Error(id + " marked an unrelated skin island at " + i);
    if (occupied[i] !== 1) continue;
    if (suit && ((Y[i] < 1287 && a !== 255) || (Y[i] > 1301 && a)))
      throw Error(id + " neck or sleeve coverage at " + i);
    if (Y[i] >= yMin && Y[i] < yMax && a !== 255)
      throw Error(id + " lost coverage at " + i);
    if (a === 255) {
      const u = (i % extent + 0.5) / extent;
      if (left(u)) halves[0]++;
      if (right(u)) halves[1]++;
    }
  }
  assert.ok(Math.min(...halves) > 40000, id + " missing a side");
  seamCheck(id, alpha, points);
  if (slot === "InnerTop") {
    // Keep the optional chest details covered, including their outer fade.
    for (const u of [0.45, 0.55])
      for (let y = Math.floor(0.252 * extent); y < 0.272 * extent; y++)
        for (let x = Math.floor((u - 0.01) * extent); x < (u + 0.01) * extent; x++)
          assert.equal(alpha(y * extent + x), 255, id + " coverage");
  }
  if (socks || suit) {
    for (const j of polishPixels)
      if (installed.data[j] !== 255) throw Error(id + " exposed toe polish at " + j);
    // PS2 and mobile sample a much smaller skin. Verify every toe and
    // heel vertex, plus the adjacent finger and neck patches.
    for (const width of [256, 512]) {
      const { data } = decode(downsample(bytes, width));
      for (const p of points) {
        if (!p || !(p.y < 140 || p.y > 1340 || Math.abs(p.x) > 200)) continue;
        const index = Math.floor(width * p.u / extent) + width * Math.floor(width * p.v / extent);
        const covered = p.y < 140 || (suit && Math.abs(p.x) > 200);
        assert.equal(data[4 * index + 3], covered ? 255 : 0, id + " at " + width + "px");
      }
    }
  }
}
