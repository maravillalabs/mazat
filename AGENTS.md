# Mazat agent guide

Mazat builds rigged 3D characters from a fitted library. Deliver a new **editable `.avatar.json` and self-contained VRM 1.0**. If the user asks for a game or scene, also [integrate the chosen shader and verify playback](#engine-delivery).

## Start with the user's input

- **Brief or reference** — Honor explicit choices, infer the rest and keep reference photos local. Use the installed assets. Search by name or [tag](#tags), then choose the nearest fitted design. Explain any visible compromise. Only [author a reusable library item](docs/wardrobe-authoring.md) if requested. Skip custom meshes, painted stand-ins and Hair Studio for ordinary styling.
- **Saved project** — Copy the entire `.avatar.json` and patch only the requested fields. Keep `version`, `base`, existing build, shader, motion, `sides`, `pairs`, `textureLayouts` and custom maps. For “only recolor the hoodie” change its equipped primary key in `tints` and compare the JSON diff. Match `base` to a rig in `--list rigs` if you need its body. [Export the copy](#export-and-check).
- **VRM only** — For import, skip to [engine delivery](#engine-delivery). For [material edits](.agents/skills/edit-avatar-item/SKILL.md), inspect this file first. Use `inputVrm` and omit `shading` to keep its materials. A VRM cannot restore the fitted recipe.

Work in the Mazat root with Node 22.12+. If dependencies are missing, run `npm ci` in a checkout or `npm ci --omit=dev` in a desktop ZIP. Use either CLI or MCP. Read only the relevant guides.

## Choose a build

| User intent | Recipe `build` | Main controls |
| --- | --- | --- |
| Anime, detailed PC or console characters | `AnimeDetailed` (default) | `detailed.preset`, full cuts with springs, face designs, makeup, AAA Anime shading |
| Mobile, cartoon or distant gameplay | `Chibi` | Compact proportions, readable expressions, complete hairstyles |
| Early 2000s retro | `PS2` | `sculpt.preset`, faceted geometry, low-res textures and dedicated shader |

For a new character, set `name` and choose `body` or a `template` ID. The output filename is separate. Templates keep their authored settings unless overridden. Use `--list templateIndex` to see their IDs. New Anime and PS2 characters without a template start at Athletic.

- **Female** — Slim, Athletic, Curvy, Hourglass
- **Male** — Slim, Athletic, Muscular, Heavyweight

Keep legacy builds such as `Sculpt` (Anime Classic) on existing projects. Check `hairChanges` when an older mix of hair pieces is matched to a complete cut. Save a copy and show the replacement. `Anime` is the editor label for `AnimeDetailed`. Old shader IDs `Anime` and `Flat` mean Simple and Toon. Preserve Hoyo and Illustrated when reopening older files.

## Find and combine assets

```sh
node tools/create.mjs --find "Long layers" "Peach tea" "Opal" hoodie jeans sneakers "ear cuffs" --body Female
```

MCP equivalent · `find_assets({"terms":["Long layers","Peach tea","Opal","hoodie","jeans","sneakers","ear cuffs"],"body":"Female"})`. A `matched` field signals a partial match. Check the preview under `public/library/` and apply colors separately.

**Copy only the chosen `set` fields.** Merge nested keys into one `detailed` and one `wear`. On saved characters, edit the selectors directly. The exporter refreshes the [asset ID snapshot](docs/asset-identity.md). If `wardrobeChanges` lists retired clothes, save a new copy and review the replacement fit and colors. Keep the old VRM for its exact outfit.

- **Clothes** — Supplying `wear` replaces the outfit. Start with the returned `baseLayers` for a new outfit, add shoes and use separates or `Onepiece`. On edits, keep other slots. Use `primary` as a key in `tints`. For a particular finish use `--pieces Tops-Crew --details` or `list_pieces` and that finish’s dye keys. See [Sora](examples/wardrobe.json).
- **Accessories** — Put fitted pieces in `wear`. Put `headpiece`, `earrings` and `eyewear` at the top level. When a result has `sideKey` use `sides[sideKey]` for the wearer’s `left`, `right` or `both`. For two different items use `left` or `right` for the first and put the opposite ID in `pairs[sideKey]`. Example · `{"earrings":"cuff","sides":{"earrings":"left"},"pairs":{"earrings":"stud"}}`. See [Rei](examples/asymmetric.json) and [placement, dyes and conflicts](docs/accessories.md).
- **Eyewear** — Find `round glasses`, `aviators` or `eyepatch`. Use `eyewearColors` with `primary`, `secondary` and `tertiary` hex values. For `patch`, `medical` or `monocle` use `eyewearSide` (`left` by default or `right`). Stow mounted optics with `opticsRaised: true`. Avoid gas masks and closed visors.
- **Hair** — All three templates use the same 60 complete cuts and Bald. Choose one. Replace all of `locks` with the result. For a rig cut set **both** `style` and `locks: {}`. Bald uses `{"locks":{"AllHair":"Bald"}}`. Set `hair` to a palette label or `#RRGGBB` and use `"browColor":"hair"` to match. Anime `detailed.tips` accepts either format too. Keep the tip color and `detailed.reach` on haircut changes.
- **Colors** — Use six-digit hex for custom `eyeColor`, `lip`, `toenails`, `shading.color`, clothing `tints` and accessory channels. Set `detailed.skinColor` for Anime or top-level `skinColor` for Chibi and PS2. Remove the override to use `tone` again.
- **Motion** — Set `detailed.hairMotion` to `auto` for new characters. The search field `autoMotion` shows the resolved strength. Copying it would fix the strength across cuts. Preserve manual choices. Female body springs use `detailed.motion` independently.
- **Chibi and PS2 brows** — Use `node tools/create.mjs --list browStyles` for the 12 available designs. Set a top-level number such as `"brow":209` for Teardrop. Set `"browColor":"hair"` to match the hair.
- **Anime face** — Use IDs inside `detailed` for `head`, `eye`, `iris`, `brow` and `mouth`. Look up `--list detailed.designs.head`. Choose `refined` for a subtle change or `base` for the original head. A makeup look supplies both `detailed.makeup` and top-level `lip`. See [Lina](examples/anime-detailed.json) and [Anime controls](docs/anime-detailed.md).

Search a whole editor tab with `--find "Fox charm" --slot Belts` or narrow it to `--slot Charms`. Look up only needed fields with `node tools/create.mjs --list hair detailed.designs.iris` or `avatar_options` with `fields`. For more examples see [creation](.agents/skills/create-avatar/SKILL.md) or [tactical gear](docs/tactical-gear.md).

## Export and check

Use `shading.preset` for **AAA Anime** (Anime default, warm skin, shaped cheek shadows, hair highlights, cool rim and garment edges), **Simple** (crisp cel shadows), **Toon** (flat colors) or **Manga** (black-and-white ink). PS2 applies its own shader. Preserve old shader IDs on edits.

Save UTF-8 JSON and run `node tools/create.mjs recipe.json hero` or use `create_avatar` with `recipe` and `stem`. To test a complete example run `node tools/create.mjs examples/asymmetric.json rei`. Each run creates a fresh folder under `exports/`.

1. Check build, shading and MToon count. For native cuts check `hairMotion.choice`, `resolved` and `chains`. Bald and Off have zero hair chains.
2. Reopen both outputs. Check the requested sides from the wearer’s view, glasses, hair against gear, armpits, cuffs and hems. Test expressions and a head turn followed by a stop.
3. Return both absolute paths, build, physique, shader and visible compromises. Distinguish file checks from actual renders and playback. Report unverified steps.

## Engine delivery

Follow [import-mazat](.agents/skills/import-mazat/SKILL.md). Use **Home → Integrate with agent** with the final VRM. Read the matching kit’s AGENTS.md and manifest. Keep the full ID, MToon materials, expressions and `VRMC_springBone`. Compare a real render with `references/<id>.png` before changing lights. Test motion separately. Bring the verified shader and render passes into the delivered scene.

| Target | First check |
| --- | --- |
| Three.js | Keep `loader.mjs` and its `vrm/` folder together. The kit only requires Three.js r180. Use `const view = await previewMazat(id, canvas)`. After posing call `view.vrm.update(deltaSeconds)` once per frame then `view.render()`. |
| Blender | Any kit, VRM extension and `blender_preview.py`. Use Blender 4.3.2 and F12 with compositing for garment ink. |
| Unity | `<id>_Mazat.unity` with URP MToon and kit overrides |
| Unreal | `MazatPreview` with post process and `Studio/SK_Studio` |
| Godot | `<id>_Preview.tscn` with godot-vrm and MToon |

For AAA Anime, preserve face normals, shift maps, rim masks, matcaps and hair outline maps. New Anime exports use `mazatStyle: "Anime"` for the clothing pass and `mazatHybrid` to distinguish AAA Anime from Simple. Three.js is the reference. Other engines can differ. If the target is unavailable, deliver the kit and next command or scene path and mark verification pending.

## Tags

Use one or two tags per slot. List the installed vocabulary with `--list tags`. Quote a pair together to require both. Try `node tools/create.mjs --find "Tactical Rugged" --slot Tops --body Male`. Presentation describes style. Use `--body` for fit.

- **Vibe** — Cool, Cute, Sexy, Handsome, Elegant, Nerdy, Frumpy, Cozy, Rugged, Edgy, Playful, Serious
- **Aesthetic** — Casual, Streetwear, Formal, School, Sporty, Tactical, Workwear, Fantasy, Traditional, Futuristic, Alternative, Loungewear
- **Presentation** — Masculine, Feminine, Neutral, Minimal, Detailed, Statement

## Repository maintenance

- Keep the reviewed `public/library` tree complete. Keep personal projects, source VRMs, credentials and exports out of Git and the published build.
- In a source checkout run `npm ci`, `npm run ids:check`, `npm test` and `npm run build` before sharing. The Pages artifact is `site/dist`. The desktop ZIP contains the built editor and agent tools.
- For bug reports from a source checkout read `CONTRIBUTING.md`. Search open and closed issues first. Only file with permission. Do not open pull requests.
