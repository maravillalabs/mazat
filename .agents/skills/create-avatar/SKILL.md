---
name: create-avatar
description: Build or revise a rigged Mazat character from a brief, reference image or saved project. Choose fitted assets, face designs, makeup, hair motion and paired accessories. Export an editable project and a VRM 1.0 with MToon.
---

# Build a character

Read [AGENTS.md](../../../AGENTS.md). Honor explicit choices first. Infer sensible defaults from the brief and keep photos local. Focus on silhouette, palette, face, haircut and recognizable outfit details. Use the installed catalog. Only [author a reusable garment](../../../docs/wardrobe-authoring.md) if the user requests it.

## Choose a starting point

- **New** — Set `name` and `body` (`Female` or `Male`), or use a template ID, e.g. `{"name":"Aya","template":"akane","hair":"White"}`. Choose the build before styling. Use `templateIndex` to see the starters and `templates` only if you need the full recipes.
- **Saved project** — Programmatically copy the full `.avatar.json`. Change the requested fields on the copy. Keep `version`, `base`, build, custom maps, side choices, motion and unrequested colors. Avoid sending embedded images or source bytes into chat.
- **VRM only** — [Inspect the materials](../edit-avatar-item/SKILL.md) and use `inputVrm`. If the user just needs an engine import, [use the kit](../import-mazat/SKILL.md).

## Search once for several choices

Run from the folder containing `AGENTS.md` with Node 22.12+. Install missing dependencies with `npm ci` in a checkout or `npm ci --omit=dev` in the desktop download. In PowerShell use `npm.cmd` if needed. Pick one interface.

| Need | CLI after `node tools/create.mjs` | MCP |
| --- | --- | --- |
| Templates | `--list templateIndex` | `avatar_options({"fields":["templateIndex"]})` |
| Names | `--find "Loose waves" "Rose petal" hoodie watch --body Female` | `find_assets({"terms":["Loose waves","Rose petal","hoodie","watch"],"body":"Female"})` |
| Both [tags](../../../AGENTS.md#tags) | `--find "Cozy Casual" --slot Tops --body Male` | `find_assets({"terms":["Cozy Casual"],"slot":"Tops","body":"Male"})` |
| Specific fields | `--list hair detailed.designs.iris` | `avatar_options({"fields":["hair","detailed.designs.iris"]})` |
| Clothing finishes and dyes | `--pieces Tops-Crew --details` | `list_pieces({"query":"Tops-Crew"})` |

Check the previews. For “navy hoodie” a result may say `matched: "hoodie"`. Apply navy separately. Merge only the chosen `set` fields by key into one recipe. Combine iris and makeup in a single `detailed` object. Keep metadata such as `autoMotion` out of the recipe. Filtered options use the requested paths as literal keys, e.g. `options["detailed.designs.iris"]`.

## Build and face

- **Anime** — Use `build: "AnimeDetailed"`. [Lina](../../../examples/anime-detailed.json) shows the defaults and overrides. Choose `detailed.preset` and apply absolute overrides in `detailed.values`. See `--list detailed.Female.ranges` or `detailed.Male.ranges`. Optional female body springs use `detailed.motion`.
- **Chibi and PS2 eyebrows** — Use the top-level `brow` number from `--list browStyles` or MCP `avatar_options` with the field `browStyles`. For example, `"brow":209` selects Teardrop. Check `wardrobeChanges` when reopening a saved character with retired clothes.
- **Anime face and makeup** — Set `head`, `eye`, `iris`, `brow` and `mouth` IDs inside `detailed`. Use `base` for an original feature. Look up `--list detailed.designs.head` for the available head shapes. Preserve existing [asset selections](../../../docs/asset-identity.md) on unrelated edits. Clear top-level `eyeColor` to restore the design palette. A look replaces `detailed.makeup` and top-level `lip`. Use `--find "Soft arch" --slot Eyebrows --body Female` to narrow a face search. For one change edit just that field. Custom skin uses `detailed.skinColor`. Keep `facePaint` separate.
- **Hair** — Choose one of 60 complete styles on any native build. Replace all `locks` with the chosen `set.locks` and also set `style` if supplied. Bald uses `{"locks":{"AllHair":"Bald"}}`. Choose a palette label in `hair`. Use `browColor: "hair"` to follow it. Keep `detailed.hairMotion` on `auto` to follow the cut. Preserve manual strengths. See [hair, tips and makeup controls](../../../docs/anime-detailed.md).
- **Chibi and PS2** — Try `{"template":"pip"}` or `{"template":"nox"}`. For PS2 use `sculpt.preset`, optional `sculpt.values` and its dedicated shader. Use a listed `iris` and numeric `brow` on these builds and on Anime Classic (`Sculpt`). Keep existing Classic builds. If `hairChanges` reports an older mix of hair pieces, review the replacement and save a copy.
- **Shading** — `shading.preset` accepts `AAA Anime` (Anime default), `Simple`, `Toon` or `Manga`. Keep old shader IDs in saved files.

## Dress and accessorize

1. **Outfit** — A supplied `wear` replaces all fitted slots and resets template tints and textures. For a new outfit use the returned `baseLayers`, footwear and separates or `Onepiece`. On a saved project edit the existing `wear` object. Keep `textureLayouts` and artwork for unchanged garments. Set `preserveFullBody: true` when all skin under clothing is needed. Check clipping in motion.
2. **Color** — Use `primary` from the chosen result as a key in `tints`. For another finish choose its `finishes[].id` and its own `dyes[].key`. Whole surfaces use `materials[].key`. See [Sora](../../../examples/wardrobe.json) and [material edits](../edit-avatar-item/SKILL.md).
3. **Left and right** — Use the wearer's side. For two different pieces in one slot keep the first in place. Put just the opposite ID in `pairs[sideKey]` and choose `sides[sideKey]` for the first. Headpieces and earrings are top-level fields. Single-eye pieces use `eyewearSide` separately. See [Ember](../../../examples/anime.json), [Rei](../../../examples/asymmetric.json) and [accessory fit and conflicts](../../../docs/accessories.md).
4. **Other controls** — Search by editor tab such as `--find "Fox charm" --slot Belts`. Use `--list hat ears facePaint facialHair` for exact choices. See [tactical gear](../../../docs/tactical-gear.md) for helmets, optics, armor, packs and camouflage.

## Export and verify

Save UTF-8 JSON and run `node tools/create.mjs recipe.json hero` or call `create_avatar` with `recipe` and `stem`. Each run creates a new folder under `exports/`.

Reopen the project and VRM. Confirm the build, shader, MToon count and requested edits. Compare the project diff on revisions. Check both sides, sleeves and hems, blink and smile, turn the head and stop. Check the [hair report](../../../docs/anime-detailed.md#check-an-export) separately from playback. For engine work [match the kit reference](../import-mazat/SKILL.md) in the destination scene. Return both paths, visible compromises and any untested checks.
