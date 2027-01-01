import { buildDescriptions } from "../src/physiques.js";
import { shaderChoices } from "../src/shading.js";
import { cosmeticChoices, looks } from "../src/detailed/cosmetics.js";
import { hairMotions } from "../src/detailed/settings.js";
import hairstyles from "../src/hairstyles.json" with { type: "json" };
import { fabrics } from "../src/wardrobe.js";
import { headpieceNames, earringNames } from "../src/signature-head-data.js";
import wardrobe from "../src/wardrobe.json" with { type: "json" };
import { languages, resolveLanguage } from "../src/languages.js";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

test("every supported translation has matching keys and placeholders", async () => {
  const names = Object.keys(languages).filter((tag) => tag !== "en");
  const files = await readdir(new URL("../src/locales/", import.meta.url));
  assert.deepEqual(files.filter((s) => s.endsWith(".json")).sort(), names.map((id) => id + ".json").sort());
  const tokens = (s) => (s.match(/\{\w+\}/g) || []).sort();
  let keys;
  for (const locale of names) {
    const file = new URL("../src/locales/" + locale + ".json", import.meta.url);
    const table = JSON.parse(await readFile(file, "utf8"));
    keys ??= Object.keys(table).sort();
    assert.deepEqual(Object.keys(table).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(table[key].trim(), locale + " missing " + key);
      assert.deepEqual(tokens(table[key]), tokens(key), locale + " " + key);
    }
    for (const key of [
      ...Object.keys(fabrics),
      ...Object.values(headpieceNames),
      ...Object.values(earringNames),
      ...Object.entries(wardrobe)
        .filter(([id]) => /^Accessory(Arm|Band|Shoulder|Leg|Waist|Charm|Neck)-[A-Za-z]+$/.test(id))
        .map(([, [label]]) => label),
      "Hair accessories", "Charms", "Wear on", "Edit side", "Placement",
      "Accessory size", "Low", "Standard", "High", "Both", "Left", "Right",
      ...Object.values(hairstyles.AllHair).flatMap(Object.keys),
      "Settings",
      "Primary",
      "Secondary",
      "Tertiary",
      "All",
      "Surface",
      "Skin palette",
      ...Object.values(buildDescriptions),
      ...Object.keys(shaderChoices),
      "Anime Classic",
      "Eye shape",
      "Mouth shape",
      "Blend presets",
      "Cup size",
      "Secondary motion",
      "Color strength",
      "Hair shine",
      "Hair motion",
      "Relaxed idle",
      ...Object.values(hairMotions),
      ...Object.values(cosmeticChoices).flatMap(Object.values),
      ...Object.values(looks).map((x) => x.name),
      "Makeup",
      "Custom skin color",
      "Hue", "Saturation", "Brightness", "Apply", "System color picker",
      "Makeup looks",
      "Lash color",
      "Eyeliner",
      "Eyeshadow",
      "Eyeshadow strength",
      "Under-eye shading",
      "Blush strength",
      "Beauty mark",
      "Lip finish",
      "Fringe shadow",
      "Dyed tips",
      "Human",
      "Fantasy",
      "Coming soon",
      "Home carousel",
      "New character",
      "Export VRM",
      "Preserve full body",
      "VRM export",
      "Keep all skin under clothing in preview and export. Some poses may show clipping.",
      "Integrate with agent",
      "Get integration kit",
    ])
      assert.ok(Object.hasOwn(table, key), key);
  }
});

test("browser language order, legacy codes, fallback and regional variants", () => {
  for (const tag of Object.keys(languages)) assert.equal(resolveLanguage([tag]), tag);
  for (const [tag, expected] of Object.entries({
    "pt": "pt-BR", "PT_br": "pt-BR", "pt-PT": "pt-BR", "id-ID": "id",
    "in-ID": "id", "hi-IN": "hi", "ar-EG": "ar", "ar-SA": "ar",
    "zh-TW": "zh-Hant", "zh-HK": "zh-Hant", "zh-MO": "zh-Hant",
    "zh-Hant-CN": "zh-Hant", "zh-Hans-TW": "zh-Hans", "zh": "zh-Hans",
    "zh-CN": "zh-Hans", "zh-SG": "zh-Hans", "zh-hant-hk-u-nu-latn": "zh-Hant"
  })) assert.equal(resolveLanguage([tag]), expected, tag);
  assert.equal(resolveLanguage(["", null, "?", "fr-FR", "pt-BR", "en-US"]), "pt-BR");
  assert.equal(resolveLanguage(["en-GB", "id"]), "en");
  assert.equal(resolveLanguage([], "pt-BR"), "pt-BR");
  assert.equal(resolveLanguage(undefined, "ar-MA"), "ar");
  assert.equal(resolveLanguage(["fr", "de"]), "en");
});
