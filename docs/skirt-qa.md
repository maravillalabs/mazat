# Skirt fit and motion checks

**Relaxed idle** is the female preview default. It keeps Breathing's upper body and timing and brings the leg chain two thirds of the way back to neutral. Choose **Motion → Kawaii → Breathing** to test the original inward rotation on Anime. Chibi already relaxed the legs in that motion. The male default is unchanged.

The preview motion is a way to inspect the garment. An exported character uses the animation supplied by the destination. The skirt fit travels in the mesh positions, normals and standard four-influence skin weights on the hips and legs. Re-export a saved project to update an older VRM.

## Run the checks

From a checkout with dependencies installed, run `npm run qa:skirts`. This generates VRMs in memory and measures every selectable skirt finish on every current Anime body preset. Add `--dresses` for one-piece garments with skirt panels, including long coats. The scan evaluates exported weights and visible geometry without a browser, cloth solver, pose correction or VRM constraint support. Results go to `exports/skirt-qa/report.json`.

`npm test` also checks representative exports with one knee turned inward on each side and both knees turned inward together. These rotations are independent of the editor's animation clips.

```sh
# Focus on a single garment
npm run qa:skirts -- --item Bottoms-Circuit --body Female --preset Athletic

# Include one-piece dresses and test the unmasked body separately
npm run qa:skirts -- --dresses --out exports/dresses
npm run qa:skirts -- --full --dresses --out exports/full

# Capture a baseline before a change, then compare after the change
npm run qa:skirts -- --sweep --out exports/before
npm run qa:skirts -- --sweep --baseline exports/before/report.json --out exports/after
```

- `--sweep` evaluates every frame of Breathing, Relaxed idle, walk and run. The shorter scan samples each idle and the walk. Both modes include the full run loop, bind, standing, sitting, crouching and a high knee on each side.
- `--build Chibi`, `--build PS2` and `--build Sculpt` test both starters for those styles. The default is `AnimeDetailed`.
- Repeat `--item` for multiple wardrobe IDs. Include `--dresses` for one-piece IDs. Use `--jobs 1` on machines with limited memory. The default is four workers.
- Run the same scan with `--full` to keep the entire body under the garment. On Anime, fitted skirts and pleats use extra thigh clearance in this mode. The setting applies to both live fitting and export.
- Use matching builds, body coverage and frame sampling for comparisons. A baseline can include more items and presets than a focused rerun.

## Interpret the report

Each console cell counts outfits that cross a threshold in at least one tested frame. Inspect the corresponding entries in `alerts`. The `frame` is a zero-based source frame. The two high-knee tests use `side` instead. A baseline comparison includes the previous scores for material increases in a metric.

| Metric | Review threshold | What it measures |
| --- | --- | --- |
| `flipped` | Above 1% | Share of the central front and back panel area that faces backwards relative to the expected joint rotation |
| `crushed` | Above 15% | Share of that area compressed below 35% of its original oriented area, including flips |
| `hemFlipped` | Above 1% | Share of the long front panel below the knees that folds backwards |
| `hemCrushed` | Diagnostic only | Share of that lower panel compressed below 35% of its original oriented area. Inspect tight robes separately from wide gowns. |
| `contact` | Above 5 mm | Estimated total length of visible skin and garment intersections from the waistband toward the ankle. A longer crossing can still be shallow. |

A warning in bind, either idle, standing or walking fails the command unless `--report-only` is set. Run, crouch, sit and high knees remain visible as stress tests. Export errors, invalid weights and missing panels always fail. The scanner cannot detect every crease, layer overlap or texture artifact. Check the worst frames from several angles in the editor and the destination engine.

## Add a new cut

Keep a continuous skirt panel separate from legs, belts, straps and boots. Check the panel metadata in `src/pieces.js` and one-piece recognition in `src/skirt-fit.js`. Test the fitted shape after changing the hip slider and compare it with a fresh export. The fitter uses proportions from the exported skeleton. Keep clearance and weight changes in the shared fitter so the editor and the exported character stay in sync.
