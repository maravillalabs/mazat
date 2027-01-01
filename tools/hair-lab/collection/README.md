# Lab 11 · Mixed collection

Anime, Chibi and PS2 share these 60 styles. The editor and desktop ZIP load the approved guides. Hair Lab renders drafts in a separate export session under the ignored `exports/hair-lab-05/` directory.

## Rebuild the guides

The baker uses the cut recipes, the procedural curl foundations in [coiled-hair.mjs](../../coiled-hair.mjs), and the authored outline weights in `outlines.bin` beside this file. The outline weights follow the fixed cut order in [cuts.json](../../../src/detailed/hair/cuts.json). Keep that order stable.

From the repository root with Node 24 and the project dependencies installed, run any of the following.

- `node tools/bake-hair.mjs --hashes` prints the SHA-256 digest of each rebuilt guide without reading or writing the installed library.
- `node tools/bake-hair.mjs --check` compares each rebuilt guide byte for byte with the installed copy. Append a haircut ID to check just that style.
- `node tools/bake-hair.mjs . AllHair-curtains` writes the approved change for Curtain Part. Use this only after reviewing a change. Omitting the IDs in write mode replaces every guide.

Avatar exports, fitting and visual comparisons still require the installed library.

## Check motion

Run `npm run qa:hair` for Anime and `npm run qa:hair -- --compact` for Chibi and PS2. Both checks exercise each hairstyle on both bodies. The compact check reloads each exported VRM to include the final proportions, mesh reduction, joint weights and colliders. Append `--full` after the npm argument separator to check for differences at 30, 60 and 120 fps. Use `--verbose` to print each result in millimetres.

## Review a cut

Open the batch name to jump to **To review**, **Updated** or **Revisions**. The original four pilot cuts start approved. Each style has a single current ID. Older bun variants resolve to their current cut in the editor. A changed render keeps the earlier notes and marks the cut **Updated** until it is reviewed again.

- Compare **Editor** with **Mixed** at the same angle and color. For cuts with a **Previous** tab, hold Mixed to see the earlier pass or use the split button. Selecting Editor or Previous sets the baseline for the split. **Reference** uses separate stills with their own framing. **Motion** compares both VRMs in Honey through the same four actions.
- Open **Changes** to browse only the cuts revised since the archived gallery. Each opens at its suggested review angle. **Next change** skips decisions made on the current version. A link ending in `&pass=1` stays in this sequence. Earlier notes stay labeled after a new decision.
- Drag to turn. Use **Forehead** for the fringe, **Details** for the crown and nape and **Full** for the whole silhouette. Pin an issue on Mixed to capture the lock, view and tone.
- **Review** exports the decisions and pins as JSON. Import them on another device to continue. Notes are local to this browser and origin. Export before switching browsers or clearing storage.
- A link like `#cut=curtain&view=full&angle=12&tone=honey&show=mixed` opens the Curtain Part nape. The link carries the view only.

## Change a recipe

1. Find the key in [list.mjs](list.mjs). Its base is the editor's stable hair ID. `b0` holds the four pilot cuts and `b1` through `b14` group the other 56 by family. Review the primary cut once per style.
2. Follow `design()` in [build.mjs](build.mjs) to the family recipe. Use [studio.mjs](studio.mjs) to trace an existing guide, draw a lock in millimeters or preserve the three rails of an angled panel. Reserve surfaces for liners, plaits, ties and other structures with their own topology.
3. Give each stroke a unique name. Start with the automatic fit. Use a `lead` profile for the silhouettes that define the style, including at least one fringe. Check the crown, both temples, back, underside and forehead. When a lower strand shows through, adjust its depth and taper under the upper strand.
4. For gathered hair, use `fastening()` in [sweep.mjs](sweep.mjs) to aim the painted crown strokes at the actual tie. Inspect the top and rear with a light dye. Above a single knot the strokes converge at the tie. For twin ties, keep the part clear and sweep out toward each band. The nape has its own shading.
5. Review the fixed and moving portions separately. A pinned braid still has to resize with the hair beneath it. Each spring should influence real vertices. Check the slider extremes with a hat and the long ends with shoulder gear.

## Reproduce the study

Run from the repository root with the project dependencies installed, Node 24, Chrome, a Playwright WebKit build compatible with the installed `playwright-core`, FFmpeg and ffprobe. The tests and recipe builds need no external references. Use a local reference gallery only when packing the site. For each lowercase muse key in [list.mjs](list.mjs), supply seven regular and seven close stills in `Phone/refs/`, e.g. `belle-0.webp` through `belle-6.webp` and `belle-c0.webp` through `belle-c6.webp`.

```powershell
$env:MAZAT_HAIR_STUDY = "05"
node --test tools/hair-lab/collection/test.mjs
node tools/hair-lab/collection/stock.mjs b6 honey
node tools/hair-lab/collection/build.mjs b6 honey
node tools/hair-lab/collection/proof.mjs b6 --both
```

Inspect the contact sheets in `proof/`. For a faster geometry pass, `build.mjs b6 --design` writes only diagnostics. Replace `b6` with a single key to iterate on one cut. Rebuild all tones before packaging that cut.

```powershell
node tools/hair-lab/collection/stock.mjs --all
node tools/hair-lab/collection/build.mjs --all
node tools/hair-lab/collection/audit.mjs --all --colors
node tools/hair-lab/collection/audit.mjs --all --rebuild
node tools/hair-lab/collection/proof.mjs --all --both
node tools/hair-lab/collection/fit.mjs --all --full
node tools/hair-lab/collection/fit.mjs --all --gear --keep
node tools/hair-lab/collection/gear.mjs --all
node tools/hair-lab/collection/frames.mjs --all
node tools/hair-lab/collection/overlap.mjs --all --gaps
node tools/hair-lab/collection/motion.mjs --all
$env:MAZAT_HAIR_REFS = "D:/path/to/reference-gallery"
node tools/hair-lab/collection/pack.mjs --all --strict
node tools/hair-lab/collection/qa-web.mjs
python -m http.server 8091 --bind 127.0.0.1 --directory exports/hair-lab-05/site
```

- `audit` checks the geometry, weights, spring identities and live joint influences of the exported VRMs. `--colors` compares six dyes per version. `--rebuild` compares Honey exports byte for byte with a fresh build. If a stock editor control differs after a long batch, it also checks a fresh isolated editor process and reports the discrepancy.
- `fit --full` tests both rigs at the default size and four slider extremes with the upper wardrobe. For open garments, it flags two or more vertices over 3 mm inside the sampled garment below the head. Closed layers get mesh and skinning checks. Use the gear sheets in `validation/` for the cap, helmet, hood and rucksack. Review the motion clips for pose-dependent intersections.
- `overlap` flags possible visual gaps in the lock masks. Inspect them before editing, since an opening in a braid can be intentional.
- `frames` and `motion` accept `--reuse` for unchanged inputs. Rebuild without it after changing render code. `pack` requires full batches and rejects stale inputs and unexpected files. Use a fresh output directory when reducing the batch set. Only `site/` is intended for a preview. Keep all VRMs, rig measurements, source models and reference meshes private.
- To compare with a previous pass, archive the rendered Lab 11 `site/` outside the current output folder. Set `$env:MAZAT_HAIR_PRIOR = "D:/path/to/archive/site"` before running `pack`. The archived asset IDs and camera views must match. [previous.mjs](previous.mjs) includes only the changed cuts' earlier Mixed stills and lets you choose a starting angle for each. Motion keeps the Editor comparison. Use a fresh output folder when removing or switching an archive to avoid stale files.
- `qa-web` serves the local bundle automatically. Set `LAB_REVIEW_URL` to check an existing preview instead. It tests touch layouts, comparisons, pins, previous revisions, note transfer and playback.
