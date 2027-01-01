# VRM 1.0 shader compatibility

For a new import start with the [current kit workflow](../.agents/skills/import-mazat/SKILL.md). The measurements below use the earlier Anime Classic model and predate the updated garment outlines and AAA Anime shading. Use the matching kit PNG to check current results in your target renderer.

## Check a current character

[Asset IDs](asset-identity.md) are available in native export metadata. Use the VRM humanoid, expression and material bindings for animation and rendering. Check any custom importer that matches exact mesh names.

- The browser, desktop editor and Three.js kit share Mazat's loader for self-contained VRM 1.0 characters. The kit installs Three.js r180 and copies the loader with its `vrm/` folder. Start with `previewMazat` for reference lighting or `loadMazat` in your own scene. Existing integrations keep their installed loader until you update them.
- Read `style` and `shading` separately in `manifest.json`. Current Anime uses `AnimeDetailed`. Its default shader is AAA Anime. Use the project or kit for the exact choice. The older test labels below describe those historical builds.
- Check the current 768 × 896 reference, garment perimeters, hair outline masks and eye accessories with the character facing forward. Check the wearer’s left and right from both sides. Keep the fitted items in the supplied mesh.
- For [Anime hair motion](anime-detailed.md#check-an-export), compare the kit’s chain count with the exported VRM, then pose the head and watch it settle. The kit PNG is a still. [Accessory settings](accessories.md) and the Auto choice stay editable in the project.

## Chibi and PS2

Chibi and PS2 use 12 Mazat brow masks on independently generated brow surfaces. Height and angle edits follow the forehead in both the editor and the exported mesh. Older projects select the nearest current shape on load. A previously exported VRM keeps its embedded geometry and images. To use the new brows, reopen the editable project and export again.

For PS2, compare the side of the face receiving light with the reference PNG. Skin, hair and brows each have their own shading. Only metal jewellery should show a gold glint. If the skin looks metallic or the light is reversed in Unreal, generate a fresh kit and check its Studio scene in a new folder. Using an older copy of the importer can recreate the old materials.

We checked Pip (Chibi) and a male PS2 character wearing gold studs in Blender 4.3.2, Unity 6000.3.12f1 URP and Unreal 5.5.4. Both characters rendered and reopened in all three editors. Unity and Unreal also passed blink and brow expression checks. The final Windows previews used software rendering. Texture filtering, dithering and fine outline widths vary by renderer. Packaged games and other platforms need separate checks.

## Historical style checks on 17 December 2026

Read the [agent import skill](../.agents/skills/import-mazat/SKILL.md) for the commands and troubleshooting steps. The Windows check used Akane (Anime), Momo (Chibi) and Nox (PS2). The exported VRMs had identical SHA-256 hashes across the three game kits. Blender read the same files from the Three.js kit. All twelve cases produced a portrait. The comparison used each exported model's Mazat reference in its rest pose. Only Three.js was evaluated for pixel equality.

| Tested configuration | Anime · Akane | Chibi · Momo | PS2 · Nox |
| --- | --- | --- | --- |
| Three.js 0.180.0 (earlier loader) | Exact PNG pixel match, blink passed | Exact match, blink passed | Exact match at 216 × 252, blink passed |
| Blender 4.3.2 EEVEE + VRM format 3.4.2 | 16 MToon materials, slightly lighter contours | 17 MToon materials, white sleeves restored by helper | 21 source materials, editable faceted nodes, softer edges |
| Unity 6000.3.12f1 URP 17.3.0 + UniVRM 0.131.5 | Humanoid, 16/16 MToon slots | Humanoid, 17/17 MToon slots, finer hair lines | Humanoid, 21/21 source slots, generated PS2 materials, grainier hair highlights |
| Unreal 5.5.4 D3D12 + VRM4U v1.2026.12.11 | Studio rig reopened, dress embroidery intact | Studio rig reopened, thicker dark hair accents | Studio rig reopened, faceted lighting and cool rim, different hair glints |

- Keep the generated scene or mesh for PS2. The raw VRM carries geometry, textures, vertex colors and MToon fallback. Only the Three.js loader reproduces the full screen dither. The original PS2 results above used a lower resolution. Current kits use 768 × 896 for all three styles.
- Blender used Standard color management. All three .blend files reopened and rendered with no missing external image files. Each armature had 222 bones. On the strawberry dress the helper clears the unused solid-black 8 × 8 MatCap on the base dress layer only. Clearing every placeholder or changing the outline pass failed to fix the black sleeves.
- Unity's first cold import reported a null Shader. The kit's forced synchronous reimport resolved all three. Check the final per-ID log results and reopen the saved scene. For PS2 retain scene material overrides. Existing scenes are preserved on reinstall.
- Unreal's original VRM4U mesh retains its post-process animation blueprint. The Studio mesh shares its skeleton. For PS2 the custom material uses a fixed portrait-space light and does not respond to game lights.
- Scope covers one template per style in Windows editor or browser renders. The blink test ran in Three.js only. Player builds, other platforms, animation retargeting, moving cameras, custom expressions and other shaders need their own checks.

## Integrate with agent

From Home, choose **Integrate with agent**, pick an engine and select recent characters, templates or local files. **Get integration kit** downloads a ZIP and copies the instructions. Paste them into your agent chat in the target project. Give the agent the ZIP path if your browser saved it outside Downloads.

The kit contains deduplicated VRM 1.0 models, reference PNGs, lighting values, a manifest, an installer and verification scripts. Use a trusted project with a clean working tree or backup and the editor closed. For direct installation extract outside the project and run `python integrate.py "/path/to/project"` with Python 3.10+. Supply `--editor "/path/to/editor-executable"` for a nonstandard installation. For offline desktop setup supply `--dependency "/path/to/archive"`. The installer checks SHA-256 hashes for models and desktop archives. Three.js uses npm.

Original project.godot and .uproject configurations are backed up beside the kit when edited. Existing incompatible files, unsupported versions or an existing Unreal model folder can block setup. The installer can leave partial changes after an error. Inspect logs in the extracted kit before retrying. Keep the kit for Unreal reimport. The generated previews leave the game's startup scene alone. Gameplay controls and retargeting are project-specific.

| Target | Output | Preview |
| --- | --- | --- |
| Godot 4.6.x Forward+ | `res://Mazat/<id>.vrm` | Run `<id>_Preview.tscn` with F6. |
| Unreal 5.5 Windows D3D12 | `/Game/Mazat/<id>/Studio/SK_Studio` | Open the model folder’s MazatPreview map and pilot the CameraActor. |
| Unity 6 URP | `Assets/Mazat/<id>.vrm` | Open the adjacent `<id>_Mazat.unity` scene. |
| Blender 4.3.2 | `<output>/<id>.blend` | Run `blender_preview.py` from the kit, skip `integrate.py` and check garment ink with F12 and Compositing enabled. |
| Three.js r180 npm | `public/mazat`, `src/mazat/loader.mjs` and `src/mazat/vrm/` | Serve public at the site root. Call `const view = await previewMazat(id, canvas)`. After posing, call `view.vrm.update(deltaSeconds)` and `view.render()`. Call `view.dispose()` before reusing a preview canvas. For custom scenes see `studioPass` in the kit. |

## Matching the Mazat reference

**Unity** uses UniVRM's URP MToon10. Install into an active Universal Render Pipeline project using the Universal Renderer. The installer checks the active pipeline, reimports VRMs to avoid stale built-in shader bindings and enables UniVRM's outline feature on the default renderer if absent. It backs up that renderer in the extracted kit before adding the feature. This affects MToon objects in all scenes using that renderer. An explicitly disabled feature is left alone and reported. Other quality tiers with separate renderers need the same feature.

The generated Unity scene has a warm key scaled by 1.85/π, neutral ambient fill, high-quality SMAA and a volume that disables filmic tonemapping. Carry those settings into the destination scene to match the reference. The volume is local to the generated scene and the game’s existing scenes are left intact.

**Unreal** keeps the imported VRM4U skeletal mesh with its original MToon Lit materials for dynamic lighting. The separate Studio/SK_Studio mesh shares its skeleton. The generated materials read the imported base, shade and emission textures and use a fixed studio key with hemisphere fill. Edit the Direction vector and Settings parameters in the material instances to change light direction, shading shift, toon sharpness and key intensity. The camera disables filmic tone mapping, bloom, gamut expansion and vignette. Pilot the preview camera to compare the result.

Studio shading uses a view-dependent contour inside the silhouette. Fine lines can differ from the web outline pass. World lights, cast shadows, normal maps, matcaps and specialized VRM effects are outside this simplified shader. Keep the original for those uses. A fresh kit produces a new preview. Setup stops if the Unreal destination already exists to protect local changes.

## Earlier importer results on 16 December 2026

Tested locally on Windows with an RTX 4090 on 16 December 2026. Each engine loaded the same four self-contained VRMs. Each row below describes an actual render. The results cover editor or browser rendering. Standalone game builds, other operating systems, mobile GPUs, animation retargeting and physics still need separate testing.

**Use a VRM 1.0 importer with MToon support.** Mazat embeds texture maps and MToon material parameters. The target engine provides its own shader implementation, lights, camera and tone mapping. Preview backgrounds, lighting and animation clips stay in Mazat.

| Target and importer | Result across the four fixtures | What to check |
| --- | --- | --- |
| Three.js r180 (earlier loader) | Pass. All 25 skinned material bindings on Akane and 23 on Chibi used MToon, including 9 and 8 outline bindings. Head lookup and an actual blink worked. | Use the supplied kit loader. Plain GLTFLoader drew the same Anime mesh but produced zero MToon bindings, zero outline passes and no VRM expression manager. |
| Unity 6000.3.12f1 + URP 17.3.0 + [UniVRM 0.131.5](https://github.com/vrm-c/UniVRM/releases/tag/v0.131.5) | Pass. Humanoid Animator, 57 blend shapes and supported VRM10/Universal Render Pipeline/MToon10 shaders on 16 of 16 active slots for Akane and 15 of 15 for Chibi. | Use the VRM 1.0 package. The first batch camera readback had a cyan cast. A warm-up render before readback resolved it. Inspect hair lines at game resolution. Check that the MToon outline pass is enabled. |
| Godot 4.6.3 Forward+ Vulkan + [godot-vrm e15199f](https://github.com/V-Sekai/godot-vrm/tree/e15199f) | Pass with stock add-ons and the Mazat companion. Three mesh instances, one skeleton, 57 blend shapes, 16 of 16 and 15 of 15 MToon surfaces. | Keep the companion enabled for reimport. Hair linework is particularly visible on Chibi. |
| Unreal 5.5.4 D3D12 + [VRM4U v1.2026.12.11](https://github.com/ruyo/VRM4U/releases/tag/v1.2026.12.11) | Pass using the editor importer, including save and reopen. Skeletal meshes, skeletons, 29 material instances and 49 textures for Akane, 15 and 19 for Chibi. Lit parents included opaque, translucent and two-sided variants. | Explicitly select **MToon Lit**. Auto selected **MToon Unlit**. Fix capture gamma before grading. The post-process animation blueprint stayed attached. |
