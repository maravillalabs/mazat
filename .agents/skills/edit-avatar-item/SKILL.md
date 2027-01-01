---
name: edit-avatar-item
description: Change one Mazat garment, accessory, hair or face material while preserving the rest of a saved character. Also use for texture replacement or geometry fitting on an exported VRM.
---

## Prefer an editable project

When the project is available, copy the .avatar.json and follow [create-avatar](../create-avatar/SKILL.md). Use `list_pieces` or `node tools/create.mjs --pieces` to match fitted items, finishes and dye regions. Preserve the other slots and style. For a requested custom silhouette, follow [wardrobe authoring](../../../docs/wardrobe-authoring.md) and equip the new library ID.

For Anime (`AnimeDetailed`), edit [the source controls](../../../docs/anime-detailed.md) when available. Keep the loaded build and shading, including `Sculpt` and older shader names in existing projects. Preserve untouched makeup, `lip`, `detailed.hairMotion` and `detailed.motion`. The saved `auto` choice can resolve to different strengths on different cuts. A finished VRM carries the resulting textures and spring rig without those editable selections.

## Change one item

- **Color** — Inspect the exact equipped ID with `node tools/create.mjs --pieces ID --details`. Use the matching `dyes[].key` in `tints` for one zone or `materials[].key` for the whole surface. A `.layer` key controls a painted layer. Use `#RRGGBB`. Compare the saved JSON to confirm the change stayed on that item.
- **Opposite item** — Read `sides` and `pairs` before applying a color. A second sleeve has its own fitted ID and dye keys. A second earring uses `earringsPairColors`. A second hair clip uses `headpiecePairColors` and `headpiecePairFit`. Check the [side controls](../../../docs/accessories.md). To keep an item and change its placement, edit only the relevant fit.
- **Fabric artwork** — Put the UV-matched base64 PNG without its data URL prefix in `textures` under the selected key. Preserve `textureLayouts`. If `wardrobeChanges` reports a retired garment, inspect the new cut and repaint against its UV map. Keep the previous project and VRM intact.

## Direct VRM edits

Use this route for edits to a flattened file. Importing an arbitrary VRM cannot restore the template's fitted slots. Start with `inspect_avatar` on the requested VRM. Identify the item by material name and mesh usage. Several items can share a mesh and a single vertex buffer. Select the material index from this exact model.

Use `replace_item_texture` with a PNG matching the item's UV layout. It rebinds base color and a linked MToon shade texture while preserving other material settings. For a small fit adjustment, use `offset_item_surface` on that material. Positive values expand along local vertex normals. Inspect a bent-limb pose for clipping. Each tool writes a new VRM in exports. Use that output as input for the next edit.

For an explicit external mesh repair, work on a duplicate, preserve UVs, joint weights, shape keys and VRMC_springBone bindings, and check neutral and bent poses after export. Test a blink and a head turn in a spring-capable player. Keep new clothing design in the Mazat library.

Use Open character on the edited VRM 1.0 to review the actual maps. Imported models open with their existing textures. Select a tile only to replace them. A material edit to a VRM leaves the source recipe unchanged. For a reusable edit on the imported model, supply `inputVrm` with the original file path and use that exact file’s inspected material index in `textures` or `tints`. Omit `shading` to retain its original materials. Export with `create_avatar`. Keep fitted recipe keys separate from exported material indices, especially after Chibi compaction. For a geometry change, open the modified VRM and save it as an imported project. This embeds the new mesh and retains its own outfit.

For Three.js, Blender, Unity, Godot or Unreal handoff, follow [Import a Mazat character](../import-mazat/SKILL.md). Use the matching kit preview to check the chosen style, particularly PS2.
