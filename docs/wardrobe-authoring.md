# Add a reusable fitted garment

Use this workflow for a requested library addition. For ordinary character styling, use [the creation workflow](../.agents/skills/create-avatar/SKILL.md). The desktop ZIP supports styling and export. Use a full Mazat source checkout for generators and catalog updates.

The editor accepts saved `.avatar.json` projects, complete VRM 1.0 avatars and PNGs for editable materials. A standalone garment mesh must be fitted and added to the library before it can appear in the clothing picker. Keep the original VRM if you need the exact look of a retired outfit.

## Find a pattern to work from

Start with the fitted designs in `public/library/pieces`. Use `find_assets` or `list_pieces` for the IDs and controls that work in editable `.avatar.json` projects.

- Run `node tools/create.mjs --pieces --slot Tops` with the intended slot. Use `--offset` to page and `--pieces ID --details` for finishes and controls. Inspect previews and the garments on a model. Choose a close cut and a second example with similar closures, layers or dye zones.
- Trace their IDs through `public/library/pieces/index.json`, `src/wardrobe.js`, `src/wardrobe.json` and the corresponding generator. Check which slot the editor exposes. A filename can predate a category change.
- Try the existing finish, pattern or UV-matched texture controls first. For a reusable alternate fabric on an identical cut, follow its finish family. Reserve new geometry for a different silhouette.

## Build in the library

1. Use a new stable ID. Keep older IDs, masks and files usable by saved projects. Record which pieces informed the new design. Work in a separate staging directory under `exports/` and review generated differences before replacing anything.
2. For new cuts, start with `tools/atelier-tee.mjs` for the two fitted tees, `tools/atelier-tops.mjs` for tailored tops, `tools/atelier-bottoms.mjs` for trousers or `tools/atelier-shoes.mjs` for footwear. Use `node tools/atelier-tee.mjs --stage` to build the tees under `exports/` and omit the flag to verify installed files. Check the flags on each generator. Some art generators use the optional SVG rasterizer installed with `npm install --prefix exports/shirt-tools --no-save @resvg/resvg-js`.
3. Preserve the fitted streams, UVs, normals, joint weights and index order. For each supported rig follow the reference part's file, vertex count (`n`) and index count (`count`). Check both Astrid and Rimor for a shared cut. Keep rigid hardware attached appropriately. Avoid attaching props to a single exported character.
4. Follow the example's catalog row, part maps, masks, layers, fit and sleeve rules. Register required shaded maps in the library index as in the source generator. Keep fabric keys stable and match dye controls to the actual zone map. Check the runtime slot and grouping in the wardrobe. Generate a matching preview with `node tools/wardrobe-thumbnails.mjs <id>` using the repo's browser test setup.

## Accessories and custom panels

- For arms, shoulders and legs, compare `tools/bake-limb-accessories.mjs` with `src/side-fit.js`. For belts, charms and neck pieces see `tools/bake-signature-gear.mjs` and `src/signature-gear-fit.js`. Headpiece and earring options live in `src/signature-head-data.js`. Check `src/sides.js` for one-sided defaults, opposite IDs and connected garments. See [accessory controls](accessories.md).
- Preserve existing UVs and panel keys when improving a garment. When a panel must move, follow `garmentLayout` in `src/wardrobe.js` and test both an unmarked project with artwork and a new `textureLayouts` marker. Keep old paints on their original panels.
- Check the user-facing name, agent search, English labels and translations. Review tags in `src/asset-tags.json` with `npm run review:tags`. For a new option include thumbnails for each applicable body or trait.

## Prove the item works

- Search by ID again. Equip it with the same recipe API as any stock piece. Reopen the saved project, switch colors independently, remove and re-equip. Check front, back and side in T-pose and idle, including overlaps at shoulders, waist and wrists. Test the builds and bodies the item supports.
- Export and reopen a VRM. Verify the actual material, alpha, outline and movement. Follow [import-mazat](../.agents/skills/import-mazat/SKILL.md) for a requested destination.
- Test current Anime in the editor on both starters. For tops, [compare the shirt fit across poses](shirt-qa.md). Check the worst frames and any increases with the intended bottoms.
- For skirts and dresses, [check the exported skin weights across poses](skirt-qa.md) with `npm run qa:skirts -- --dresses`. Include both the relaxed and crossed idles.
- Review catalog and asset diffs. For intentional changes, [record and check the asset IDs](asset-identity.md#maintain-the-library-in-a-source-checkout). For additions record compatibility via `npm run compatibility:record` and refresh the reviewed inventory with `node tools/library-lock.mjs --update`. Investigate unexpected removals or changes before accepting a new inventory. Run `npm run library:check`, `npm test` and `npm run build`. Keep personal character exports out of the library.
