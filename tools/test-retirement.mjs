import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assetId, readProjectIds, storedProject } from "../src/asset-ids.js";
import { cast, project } from "../src/catalog.js";
import { normalizeOutfit, restoreOutfit, wardrobeCatalog } from "../src/wardrobe.js";
import removed from "../src/wardrobe-archive.json" with { type: "json" };

const rows = JSON.parse(readFileSync(new URL("../public/library/pieces/index.json", import.meta.url)));
const current = new Map(rows.filter(r => r.parts).map(r => [r.id, r]));
const keys = Object.keys(removed);
const index = new TextEncoder().encode(JSON.stringify(rows));

test("every retired selector and issued design ID resolves without any retired assets", () => {
  assert.equal(new Set(rows.map(x => x.id)).size, rows.length);
  assert.ok(rows.every(row => (!row.hidden || row.cap) && !Object.hasOwn(removed, row.id)));
  assert.deepEqual(wardrobeCatalog([...rows, ...keys.map(id => ({ id }))]), rows);
  for (const id of keys) {
    const [to, count] = removed[id];
    assert.ok(Number.isInteger(count) && count >= 0);
    const slot = id.split("-")[0];
    const expected = to ? current.get(to)?.slot : undefined;
    if (to) assert.ok(expected, id + " invalid target " + to);
    for (const value of new Set([id, assetId("wear", id)].filter(Boolean))) {
      const input = readProjectIds({ wear: { [slot]: value } });
      const changes = [];
      const saved = normalizeOutfit(input, rows, changes);
      assert.deepEqual(input.wear, { [slot]: id });
      assert.equal(changes.length, 1);
      assert.equal(changes[0].from, id);
      if (to) {
        assert.ok(Object.values(saved.wear).includes(changes[0].to));
        if (to !== "InnerTop-Band" || !saved.wear.Onepiece)
          assert.deepEqual(saved.wear, { [expected]: to });
        else assert.deepEqual(saved.wear, { Onepiece: "Onepiece-School" });
      } else {
        assert.equal(saved.outfit, "none");
        assert.deepEqual(saved.wear, {});
      }
      assert.equal(normalizeOutfit(saved, rows), saved);
      const again = storedProject(saved);
      assert.deepEqual(readProjectIds(again).wear, saved.wear);
      for (const [slot, choice] of Object.entries(saved.wear))
        assert.equal(again.assetIds["wear." + slot], assetId("wear", choice));
    }
  }
});

test("material remapping preserves independent custom art and valid dyes in each rig", async () => {
  for (const [base, first] of [["Astrid", 23], ["Rimor", 16]]) {
    const shirt = "Tops-023", pants = "Bottoms-140";
    const old = {
      ...project(base, true),
      wear: { Tops: shirt, Bottoms: pants, Shoes: "Shoes-Coast" },
      tints: {
        [shirt + ".0.primary"]: "#928657",
        [pants + ".0"]: "#232325",
        [first]: "#ff00ff",
        [first + 7]: "#222266",
        "Shoes-Coast.0.secondary": "#abcdef",
      },
      textures: {
        3: "face", [first + 1]: "old-collar", [first + 7]: "retained-map",
        [pants + ".0"]: "old-pants", "Shoes-Coast.0.tertiary": "retained-patch",
      },
      textureLayouts: { [shirt]: 2 },
    };
    const pristine = structuredClone(old);
    const result = await restoreOutfit(old, async file => {
      assert.equal(file, "pieces/index.json");
      return index;
    });
    assert.deepEqual(old, pristine);
    assert.deepEqual(result.wear, { Tops: "Tops-Prefect", Bottoms: "Bottoms-Field", Shoes: "Shoes-Coast" });
    assert.deepEqual(result.textures, {
      3: "face", [first + 2]: "retained-map", "Shoes-Coast.0.tertiary": "retained-patch",
    });
    assert.deepEqual(result.tints, {
      "Tops-Prefect.0.primary": "#928657", "Bottoms-Field.0.primary": "#232325",
      [first + 2]: "#222266", "Shoes-Coast.0.secondary": "#abcdef",
    });
    assert.deepEqual(result.textureLayouts, {});
  }
});

test("retired dresses remain whole, school sets can still be layered and socks respect laterality", () => {
  const migrate = (wear, extra = {}) => normalizeOutfit({ wear, ...extra }, rows);
  const dress = "Tops-26c1db2e2c035ca5";
  assert.deepEqual(migrate({ Tops: dress, Bottoms: "Bottoms-Denim" }).wear, { Onepiece: "Onepiece-Pathfinder" });
  assert.deepEqual(migrate({ Onepiece: dress }).wear, { Onepiece: "Onepiece-Pathfinder" });
  assert.deepEqual(migrate({ Tops: "Tops-Crew", Bottoms: "Bottoms-a51cc1ab976aeefe" }).wear, { Onepiece: "Onepiece-Riviera" });
  const InnerTop = "InnerTop-580d85ee055628fe";
  assert.deepEqual(migrate({ InnerTop }).wear, { Onepiece: "Onepiece-School" });
  assert.deepEqual(migrate({ InnerTop, Tops: "Tops-Crew" }).wear, { InnerTop: "InnerTop-Band", Tops: "Tops-Crew" });
  const pair = Socks => ({ sides: { Socks: "right", earrings: "left" }, pairs: { Socks, earrings: "stud" } });
  const joined = migrate({ Socks: "Socks-001" }, pair("Socks-114"));
  assert.deepEqual(joined.wear, { Socks: "Socks-Tights" });
  assert.deepEqual(joined.pairs, { earrings: "stud" });
  assert.deepEqual(joined.sides, { earrings: "left" });
  const same = migrate({ Socks: "Socks-100" }, pair("Socks-114"));
  assert.deepEqual(same.wear, { Socks: "Socks-Knee" });
  assert.equal(same.sides.Socks, "both");
  assert.equal(same.pairs.Socks, undefined);
  const split = migrate({ Socks: "Socks-100" }, pair("Socks-102"));
  assert.equal(split.sides.Socks, "right");
  assert.equal(split.pairs.Socks, "Socks-Lace");
});

test("bundled outfits resolve locally and imported avatars keep their own artwork", async () => {
  const noFetch = async () => assert.fail("unexpected asset lookup");
  for (const { id } of cast) {
    const p = { ...project(id), textures: { 3: "face", 10: "retired outfit" } };
    const next = await restoreOutfit(p, noFetch);
    assert.ok(next.wear.Onepiece || (next.wear.Tops && next.wear.Bottoms), id);
    assert.deepEqual(next.textures, { 3: "face" });
    for (const [slot, item] of Object.entries(next.wear)) assert.equal(current.get(item)?.slot, slot);
    assert.equal(await restoreOutfit(next, noFetch), next);
  }
  const input = { ...project("import"), textures: { 10: "sample", "Tops-009.0": "custom" } };
  assert.equal(await restoreOutfit(input, noFetch), input);
  const currentOnly = { wear: { Tops: "Tops-Crew" }, textures: { 23: "my print", "Tops-009.1": "stale" } };
  assert.deepEqual((await restoreOutfit(currentOnly, noFetch)).textures, { 23: "my print" });
});
