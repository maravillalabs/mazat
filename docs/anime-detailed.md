# Anime

Use **New character → Anime** for the detailed model with **AAA Anime** shading. The recipe build ID is `AnimeDetailed`. Under **Face → Features → Eye shape**, select **Base** for the original shape. Saved Anime Classic (`Sculpt`) characters retain their body and face settings. To try Anime on a Classic character, switch in **Body → Style** and save a separate copy. Check your wardrobe and hair before saving. See [paired accessories and headwear](accessories.md) for fit, sides and eyewear.

## Editing

- Both new starters open in Athletic. Female also offers Slim, Curvy and Hourglass. Male also offers Slim, Muscular and Heavyweight. Named templates can open with other physiques. Choose a physique, move individual sliders, or open **Blend presets**. The blend saves absolute slider values so the result survives reopening. A–H are visual landmarks on a continuous slider. They are not clothing measurements.
- Under **Face → Features → Head shape**, choose **Base** for the original, **Refined** for a close alternative, **Soft round** for fuller cheeks, **Long oval** for a longer face, **Heart** or **Angular** for a pointed chin, or **Strong jaw** for a broader lower face. Soft round, Long oval and Strong jaw set the eyes slightly farther apart. All six alternatives use a lighter nose accent. All seven shapes work on both bodies and carry through to facial expressions and facial hair. An older recipe without `detailed.head` opens on Base.
- Choose an eye shape, iris, brow and mouth independently. In addition to Base, Anime has six eye shapes, twelve iris designs, twelve brows and eleven mouths. **Base** restores that feature's original controls. Set `"eye": "base"` inside `detailed` for the original eye shape. Selecting a new iris restores its own palette. A subsequent color choice tints that design.
- Open **Face → Makeup** and start with a look, or edit **Lashes**, **Eyes**, **Cheeks** and **Lips** individually. A look fills those controls and the lip color. Choosing **Base** under **Looks** clears those changes. Skin color, facial features and **Face paint** stay independent.
- Choose a human or fantasy skin tone under **Body** or **Makeup → Looks**. Use the color chip or enter a six-digit hex value to override it on the face and body together. Select a swatch or the **Base** button beside the hex field to go back to a palette tone.
- **Body → Skin detail** controls the definition of the collarbones, elbows, knees and knuckles along with muscle shading. Set `detailed.values.tone` from 0 to 100 in a recipe. Facial shading stays independent of this slider. Mazat bakes both treatments into the VRM’s color textures and respects custom texture overrides. Changing skin detail or color preserves the [head and body shape IDs](asset-identity.md#inspect-an-export).
- Choose one of 60 complete cuts or Bald under **Hair → Styles**. Move **Color strength** from Natural toward Classic for a more vivid palette. Select a second color under **Dyed tips** and adjust **Color reach**. **Fringe shadow** is available with Simple and AAA Anime shading.
- **Hair motion** defaults to **Auto**. The heading shows the strength for the current cut. Short cuts and bobs use **Dynamic**, loose lengths use **Expressive**, and tied styles use **Natural**. Braided crop uses Natural for its ponytail. Choose a strength manually to keep it when switching cuts, including **Subtle** for less movement or **Off** for none. Saved choices still apply. Hats and hoods limit motion underneath. Body motion is independent.
- Each full hairstyle has one entry. Older Anime projects that used a variant of Braided bun, Coiled bun or Twisted bun open with the corresponding current cut. Your dye, length, volume and motion settings carry over.
- All native builds use the same full cuts. Older projects with separate hair pieces open with a matching full cut where possible. Old bundled costumes open with current fitted pieces. Review the hair and clothing before saving a new copy.
- **Body → VRM export → Preserve full body** keeps covered skin in preview and export. Leave it off for ordinary dressed characters. If clothing will be removed in a game, enable it and check contact at the armpits, waist and footwear during animation.
- New anatomy, fits, material maps and expression shapes are baked into the VRM. Makeup is painted onto the moving eyelids and face texture. Hair motion and the optional female body motion use VRM 1.0 spring bones. A loader that skips springs will still have the fitted mesh and makeup. Use the integration kit to preserve shading and inspect the result in the target renderer.

## Agent quick start

Run from the Mazat root with the local library installed. For a new character, copy [Lina's recipe](../examples/anime-detailed.json) or send its JSON as the `recipe` argument to MCP `create_avatar` with `stem` set to `lina`. To use the CLI, run the example directly.

```sh
node tools/create.mjs examples/anime-detailed.json lina
```

Open the resulting `.avatar.json` in the editor. Expect Athletic, Long layers, almond eyes, Opal irises, Soft arch brows, Soft smile, Peach tea makeup and AAA Anime shading. In **Hair → Hair motion**, Auto is selected and the heading reads Expressive. Switching to Swept fade should change the heading to Dynamic. Undo restores the previous cut and strength.

### Look up only what you need

Search several labels together. MCP `find_assets` accepts a `terms` array and `body`. Combine the chosen `set` fields inside a single recipe. For exact controls request `fields` from `avatar_options`. The unfiltered catalog is large.

```sh
node tools/create.mjs --find "Long layers" Opal "Soft arch" "Peach tea" --body Female
node tools/create.mjs --find "Soft arch" Base --slot Eyebrows --body Female
node tools/create.mjs --list detailed.designs.head
node tools/create.mjs --list detailed.styles
node tools/create.mjs --list detailed.makeup.looks.peach
```

| Options path | How to use it in the recipe |
| --- | --- |
| `detailed.Female` or `detailed.Male` | Pick a key from `presets` for `detailed.preset`. Apply only requested absolute overrides in `detailed.values`. Each `ranges` entry gives minimum, maximum and step. `detailed.motion` controls female body springs independently of hair. |
| `detailed.designs` | Set the `head`, `eye`, `iris`, `brow` and `mouth` keys inside `detailed` using IDs. For example, Soft arch is `"brow": "dawn"`. Choose `base` for original controls, including numeric `brow` and the top-level `iris` name. Clear `eyeColor` to restore an iris's own palette. Set `browColor` to `"hair"` to match the hair. |
| `detailed.styles` | For Long layers use `"locks": {"AllHair": "AllHair-246"}`. For Loose waves use `"style": "Ella", "locks": {}`. For bald use `"locks": {"AllHair": "Bald"}`. Preview a cut at `public/library/detailed/hair/<id>.webp`. |
| `detailed.hairMotions` | Use `"hairMotion": "auto"` inside `detailed` to follow the cut. The strength on the catalog row is the **result** of Auto. Only store a fixed key when requested. Preserve an existing override on unrelated edits. |
| `detailed.controls` | Use top-level `hair` for the palette label. Inside `detailed`, set `saturation` from 0 (Natural color) to 100 (Classic color), `shine` from 0–150 and `fringe` from 0–100. `tips` takes a palette label and `reach` ranges from 0–1. Hair length and volume belong in top-level `values`. |
| `detailed.makeup` | Choose from `looks` or combine `choices`, color fields and strength ranges. Set custom skin in `detailed.skinColor` using `#RRGGBB`. Keep `facePaint` and `lip` at the top level. |

### Change only a saved haircut

A saved project uses `base` to identify the rig. Match it to `id` in `node tools/create.mjs --list rigs` when you need the body. A haircut search works without a body filter.

For example, run `node tools/create.mjs --find "Loose waves"`. On a copy of the project, assign the chosen `set` at the top level. For this rig cut the changes are `"style":"Ella"` and `"locks":{}`. Clearing the old full cut lets the rig haircut take effect. Both types of complete cut support dyed tips. `hair` and `detailed.tips` accept a palette name or a six-digit hex color such as `#9466bc`. Set `detailed.tips` to `""` to clear the dye. Keep `detailed.tips`, `detailed.reach`, any fixed `detailed.hairMotion` and shading intact. For an `AllHair-…` cut, use the returned `locks` object instead. Compare the saved JSON before and after.

### Revise makeup without losing other edits

Work on a copy of the complete saved project. For a single adjustment, update only that property. For a whole look, replace the makeup object and set its matching lip color. The following assumes `project` is the copied Anime recipe and `options` is the parsed result of `--list detailed.makeup.looks.peach`. Each requested path is a literal key in the result.

```js
const look = options["detailed.makeup.looks.peach"];
project.detailed ??= {};
project.detailed.makeup = { ...look.makeup };
project.lip = look.lip;
// Optional individual adjustment after applying the look.
project.detailed.makeup.shadowStrength = 55;
```

The five look keys are `peach` (Peach tea), `petal` (Rose petal), `dusk` (Plum smoke), `umber` (Soft umber) and `flash` (After dark). The recipe stores the controls themselves. For a custom combination, a sparse recipe works too.

```json
{
  "name": "Rei",
  "body": "Female",
  "build": "AnimeDetailed",
  "locks": { "AllHair": "AllHair-239" },
  "lip": "#ad4154",
  "detailed": {
    "skinColor": "#d99a74",
    "hairMotion": "auto",
    "makeup": {
      "lashes": "wisp",
      "liner": "wing",
      "shadow": "sweep",
      "shadowColor": "#793958",
      "shadowStrength": 60,
      "finish": "gloss"
    }
  }
}
```

Makeup strengths are integers from 0 to 100. The lash and liner color fields can be left empty to use automatic ink. A supplied custom face or eyelash texture takes precedence over painting on that surface. Keep the project to edit the layers later.

## Check an export

The CLI and MCP `create_avatar` read back the exported VRM. For Lina expect a positive MToon count and these fields in the result.

```json
{
  "build": "AnimeDetailed",
  "shading": "AAA Anime",
  "hairMotion": { "choice": "auto", "resolved": "expressive", "chains": 9 }
}
```

The project keeps `auto`. The VRM stores the resolved response in its joint settings and skin weights. The label comes from `asset.extras.mazatHair.motion`. The count includes only `Mazat_Hair_` chains from `VRMC_springBone`. Both Bald (no label) and Off should have zero, even when body or clothing springs are present. An imported VRM cannot tell you the original choice. A chain count alone cannot establish playback.

1. Reopen the VRM with its MToon materials. Check the silhouette and the hair above the ears. If stray lines cross the painted locks, verify that the renderer uses the green channel of the hair material’s `outlineWidthMultiplyTexture` for line width. Blink and smile to check eyelids, lashes and lip alignment.
2. Turn the head, stop, then walk or jog. Check that tips follow and settle, roots stay anchored and hair clears gear. A quiet idle can show little movement.
3. In the target engine, retain `VRMC_springBone` and run one solver after the pose updates. With Three.js, apply the normalized pose, call `view.vrm.update(deltaSeconds)` once, then `view.render()` on the kit preview. Reset springs after a teleport. Plain glTF playback can keep the fitted silhouette while losing inertia.
4. Report file checks, rendered appearance and actual motion separately. See [engine-specific instructions](../.agents/skills/import-mazat/SKILL.md).

## Asset and fit checks

The editor, worker and agent tools use the same compositor. Geometry and fit data under `public/library/detailed/` are loaded on demand. Keep their paths and the donor topology stable when changing assets. Body and eye files contain indexed arrays for the matching starter, including expression deltas. Hair Studio is an authoring tool in the source checkout. The editor and agent tools use the same approved meshes, motion profiles and per-lock outline masks. The outline atlas uses full haircut IDs. Update the library lock for intentional content changes. The package build checks dependency paths.

Run these from the project root with the Node dependencies installed. To check the Hair Studio bakes in a source checkout, run `node tools/bake-hair.mjs . --check`.

| Command | Coverage |
| --- | --- |
| `npm run qa:hair` | All 60 current cuts on both starters. Check normalized skin weights, a head turn and a step in the VRM solver, settling and the fallback without springs. |
| `npm run qa:hair -- --full` | Compare Auto with its matching manual strength and check all four enabled strengths. Check that peak travel for Auto and Natural stays within 3 mm across 30, 60 and 120 fps. Test the shortest and longest settings. |
| `npm run qa:detailed` | Every full cut on a small set of high-contact garments |
| `npm run qa:detailed -- --full` | All full haircuts with each compatible finish of the relevant garments on Hourglass and Muscular |
| `npm run qa:detailed -- --full --extremes` | Adds all four extremes of hair length and volume |

The fit check reports garment IDs, style names, slider values, affected vertices and maximum depth. It verifies finite hair vertices, valid joints and normalized weights. A separate 2 mm depth map flags two or more free-end samples over 3 mm inside the dressed body in the bind pose. It skips that depth test for hoods and packs because those intentionally enclose hair. No generated models or images are written.

Review new cuts in motion too. Turn and nod the head, inspect both profiles and the nape, then try an idle and a run. Check long hair over a loose hoodie and scarf, short ends on the shoulders, the opening of a closed hood and the gap between a pack and the spine. Repeat with the exported VRM. Extreme poses and custom animation rigs may still introduce contact. This is a fitted skinned mesh with no runtime cloth simulation.
