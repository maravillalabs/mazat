export const solRecipe = {
  inputVrm: "Samples/Sol.vrm",
  name: "Lagoon",
  shading: { preset: "Simple" },
  tints: { 0: "#159591" },
};
const code = (text) => "<pre><code>" + text + "</code></pre>";
const integrate =
  '<p>Start by <a href="#docs/engines">creating an integration kit</a> for this engine. Keep the original kit for verification.</p>';
export const guides = {
  intro: [
    "Introduction",
    `<p>Mazat is a free editor for rigged, anime style 3D characters. It’s built for quick prototypes in game and media productions. Pick a template or start from scratch. Change the look, then try the exported VRM model in a 3D scene.</p>
 <figure class="guide-photo">
   <a href="./assets/cast.webp" aria-label="View the character lineup at full size"><img src="./assets/cast.webp" width="2080" height="800" alt="Momo waves beside Zephyr, Rei salutes in her Solar racing jersey, and Lumi and Nox stand on the right."></a>
   <figcaption>
     <span><b>Chibi</b> Momo</span>
     <span><b>Anime</b> Zephyr, <a href="#docs/agents">Rei</a> and Lumi</span>
     <span><b>PS2</b> Nox</span>
   </figcaption>
 </figure>
 <h3>What Mazat is best for</h3>
 <p>Choose <b>Chibi</b> for mobile games and cartoon proportions, <b>Anime</b> for detailed faces, hair and shading or <b>PS2</b> for a retro 3D look. Start from one of 12 templates, combine fitted pieces and check the silhouette in motion. An <a href="#docs/agents">agent</a> can use the same library to make variations from your saved project.</p>
 <h3>When to use another tool</h3>
 <p>For photorealistic humans, we recommend <a href="https://www.metahuman.com/">Epic’s MetaHuman</a>. For custom sculpting or rigging, export a copy to <a href="#docs/blender">Blender</a>. Keep the original Mazat project for wardrobe and body changes. To add reusable pieces to the library, <a href="https://github.com/maravillalabs/mazat/blob/main/docs/wardrobe-authoring.md">follow the authoring guide</a>.</p>`,
  ],
  start: [
    "Getting started",
    `<p><a href="./studio/">Launch the editor in your browser</a> with WebGL 2. Choose a template or select <b>New character</b> to choose a style and body. You can also import a self-contained VRM 1.0. Your edits stay on this device. Save a project file to move between browsers.</p><p>Generate an integration kit directly in the browser. For offline use and local agent tools, download Mazat for Windows or macOS. The desktop launcher requires Python 3.10 or newer. Local <a href="#docs/agents">agent tools</a> use Node.js 22.12 or newer.</p>
 <button class="btn gold" data-get>Download Mazat</button>
 <h3>1. Start the desktop editor</h3><p>Extract the ZIP into a writable folder. On Windows, double-click <b>Start Studio.cmd</b>. On macOS, open Terminal in the extracted folder and run</p>${code("python3 launch.py")}
 <p>Keep the terminal open while you work. If a browser tab doesn’t open, visit <a href="http://127.0.0.1:46127/" target="_blank" rel="noopener">127.0.0.1:46127</a>. Press Ctrl+C in the terminal to stop the local server.</p>
 <h3>2. Open a character</h3><p>Choose Akane under <b>Templates</b>. Select <b>Face</b> below the preview to frame her face, then open <b>Shading → AAA Anime</b>. Try changing <b>Outline thickness</b> and watch the edges of her braids.</p>
 <figure class="guide-photo">
   <a href="./assets/editor.jpg" aria-label="View the editor screenshot at full size"><img src="./assets/editor.jpg" width="2880" height="1728" loading="lazy" alt="Akane in the Face view with AAA Anime selected and Outline thickness at 100%."></a>
 </figure>
 <h3>3. Save your first change</h3><p>Choose <b>Save</b> to keep an editable project, then select <b>Export VRM</b>. You can try the exported model in Canopy Walk using the file button. To resume editing, use <b>Open character</b> with your <code>.avatar.json</code>. An exported VRM reopens with limited controls.</p><button data-play class="btn">Play demo</button>`,
  ],
  edit: [
    "Editing a model",
    `<p>Try the highlighted controls below to see each change. In Mazat, drag the preview to orbit and choose <b>Face</b>, <b>Torso</b> or <b>Full body</b> to frame the area you’re editing.</p>
    <p class="guide-note">Start from a template or new character to use the complete wardrobe, hairstyles and body controls. With an imported VRM, start with <b>Shading</b> and <b>Clothes → Material</b>. Available edits depend on the model.</p>

    <h3>Customize the face</h3>
    <p>In <b>Anime</b>, choose <b>Face → Features</b> to mix eye shapes, irises, brows and mouths. Select <b>Base</b> under Eye shape for the original eyes. Choose an iris before tinting it, since changing the design restores its palette. Use <b>Match hair</b> to keep brows in sync. Start with a look in <b>Face → Makeup</b>, then adjust the lashes, eyeshadow, cheeks or lips.</p>
    <figure data-example="look"></figure>
    <h3>Change the hair</h3>
    <p>Open <b>Hair → Styles</b> and choose one of 60 complete cuts or <b>Bald</b>. Pick a <b>Hair color</b>, then try the same shade on two cuts. Turn the head to check the fringe and ears.</p>
    <figure data-example="hair"></figure>
    <p>In Anime, move <b>Color strength</b> from Natural toward Classic for more saturation. Try <b>Dyed tips</b> and adjust <b>Color reach</b>. On all three templates, leave <b>Hair motion</b> on Auto to match the cut or choose a fixed strength. Try a turn and stop in <b>Motion</b>.</p>
    <p>Older projects that mixed separate hair pieces open with the closest available complete cut. Review the replacement, then save a separate copy.</p>

    <h3>Choose a body type</h3>
    <p>In <b>Body → Style</b>, pick <b>Anime</b> for full-size proportions, <b>Chibi</b> for a compact silhouette or <b>PS2</b> for a retro look. For Anime and PS2, choose a <b>Physique</b> before adjusting the sliders. Changing the preset resets those adjustments.</p>
    <figure data-example="body"></figure>
    <p>In Anime, open <b>Blend presets</b> to mix two shapes, then refine individual sliders. Check sleeves and waistbands from the side. The female Anime body has a separate <b>Secondary motion</b> switch.</p>

    <h3>Compare shader styles</h3>
    <p>Open <b>Shading</b> and switch presets under the same light. Compare the highlights in Zephyr’s hair, the outline of his jaw and the shadows on his jacket.</p>
    <figure data-example="shade"></figure>
    <p><b>Toon</b> gives flat color. <b>Simple</b> gives crisp cel shading. <b>AAA Anime</b> is the default for Anime, with warmer skin, shaped cheek shadows, hair highlights and a cool rim light. <b>Manga</b> uses black and white with heavier outlines. The PS2 style has its own shading controls.</p>
    <p>Adjust <b>Cel threshold</b> to move the shadow boundary. Double-click a slider to reset it. On an imported character, choose <b>Restore imported materials</b> to return to the original look.</p>

    <h3>Dress and recolor</h3>
    <p>Choose a swatch from any color palette, or select <b>Custom</b> to adjust hue, saturation and brightness. For an exact color, enter a six-digit hex code such as <b>#327C99</b>. Pick a swatch to return to the palette. The preview background stays in the editor.</p>
    <p>Under <b>Clothes</b>, choose <b>Tops</b> and <b>Bottoms</b> separately, or use <b>Outfits</b> for a one-piece look. The first tile, <b>None</b>, clears that slot. Try changing the fabric on Rei’s Solar racing jersey while keeping the black trim.</p>
    <figure data-example="cloth"></figure>
    <p>A count on a tile indicates alternate finishes. Choose a finish, then a material or dye area and a <b>Fabric color</b>. Use <b>All</b> where available to tint the entire garment. For your own artwork, choose <b>Apply PNG texture</b> on a panel. Use <b>Restore original texture</b> to remove it. For an imported VRM, select a material by name and check which part changes.</p>

    <h3>Mix accessories</h3>
    <p>In <b>Clothes → Hair Accessories</b>, choose <b>Satin bow</b>. Under <b>Wear on</b>, choose <b>Left</b>. In a front view, the character’s left is on your right.</p>
    <figure data-example="gear"></figure>
    <p>To recreate the mixed pair, expand the <b>Right</b> row and choose <b>Sunwing ornament</b>. Use <b>Edit side</b> to adjust each color and placement. Here both items use Standard placement and 120% size. Choosing <b>Both</b> replaces the second item with a matching bow.</p>
    <p>Look for <b>Wear on</b> on earrings, gloves, socks and other paired pieces. For different garments on each side, choose the side under <b>Material</b> before recoloring. Find charms under <b>Belts</b>, armbands under <b>Arms</b> and side armor under <b>Outerwear</b>.</p>
    <p>For glasses, open <b>Clothes → Face Gear → Eyewear</b>. Eyepatches and the chain monocle have an <b>Eye side</b> control. Some gear shares space. For example, putting on a hat removes a hair accessory.</p>`,
  ],
  export: [
    "Exporting a model",
    `<p>Choose <b>Save</b> to keep an editable <code>.avatar.json</code> project. Select <b>Export VRM</b> to download a rigged <code>.vrm</code> character with its textures, materials and supported facial expressions.</p>
    <p>By default Mazat hides covered skin on fitted characters to reduce clipping. If your game removes clothing, turn on <b>Body → VRM export → Preserve full body</b> and check several poses. This changes the preview and the export.</p>
    <p>Anime hair motion exports as VRM spring bones at the chosen strength. The editable project remembers Auto when you change cuts. Use a spring-aware loader in your game. The motion library, automatic blinks and expression timing are editor previews. Create that timing in your game or animation timeline.</p>

    <h3>Animate the face</h3>
    <p>In <b>Motion → Expression</b>, try a blink, a smile and a speech sound. Choose <b>Face</b> for a close-up. The list comes from the loaded character. The sample robots have no face expressions.</p>
    <figure data-example="face"></figure>
    <p>After import, use your VRM loader’s expression controls. Keyframe the weight of <code>blink</code> from 0 to 1 and back to 0 over about 0.2 seconds. Fade in <code>happy</code> for a smile. For dialogue, match the available <code>aa</code>, <code>ih</code>, <code>ou</code>, <code>ee</code> and <code>oh</code> mouth shapes to the audio. Return each weight to 0 as the sound ends.</p>
    <p>With the <a href="#docs/web">Three.js kit</a>, use the <code>vrm</code> returned by <code>loadMazat</code>. Call this once per frame with elapsed time and frame delta in seconds. It plays a single blink at the start of the shot.</p>
    ${code(`function updateFace(vrm, elapsed, delta) {
  const face = vrm.expressionManager
  if (face?.getExpression("blink")) {
    const t = Math.min(1, Math.max(0, elapsed / 0.2))
    face.setValue("blink", 1 - Math.abs(2 * t - 1))
  }
  vrm.update(delta)
}`)}
    <p>If the importer exposes only blend shapes, inspect their names and animate the matching shapes directly. Test the face while the body moves. <a href="https://vrm.dev/en/vrm/vrm_features/">VRM expression guide</a></p>

    <h3>Add a walk from Mixamo</h3>
    <ol>
      <li>Import the character with the <a href="#docs/engines">integration kit</a>. Keep its VRM rig and materials.</li>
      <li>Pick a humanoid and a walk on <a href="https://www.mixamo.com/">Mixamo</a>. Choose <b>In Place</b> if your controller moves the character. Download the animation as <b>FBX</b> with <b>Without Skin</b> when available.</li>
      <li>Import the FBX separately. Retarget the clip by matching the source skeleton’s hips, spine, arms and legs to the corresponding bones on your character. Align their rest poses first.</li>
      <li>Loop the walk and watch the feet and hands. If the character moves twice as far as expected, check whether both the clip and controller move the root. Adjust foot contacts for shorter Chibi legs.</li>
    </ol>
    <p>In Unity, configure both rigs as Humanoid and play the clip through an Animator. In Unreal, use an <a href="https://dev.epicgames.com/documentation/en-us/unreal-engine/ik-rig-animation-retargeting-in-unreal-engine">IK Retargeter</a>. In Godot, map both skeletons to a <a href="https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html">humanoid bone profile</a>. For Three.js, you can retarget in Blender and bake the motion onto a matching rig before loading the clip.</p>

    <h3>Find or create animations</h3>
    <p>Buy a pack that fits your character, use free clips licensed for your project, or create original movement with an AI agent and animation tools.</p>
    <ul>
      <li><a href="https://www.mixamo.com/">Adobe Mixamo</a> offers ready-made humanoid actions. Try an idle, a walk and a run to test your rig.</li>
      <li><a href="https://research.nvidia.com/labs/sil/projects/kimodo/">NVIDIA Kimodo</a> generates motion from text and constraints such as target poses.</li>
      <li><a href="https://github.com/NVlabs/motionbricks">NVIDIA MotionBricks</a> generates movement between poses. An agent can help you set up the tools and adapt the results to your skeleton.</li>
    </ul>
    <p>Browse animation packs on the <a href="https://assetstore.unity.com/3d/animations">Unity Asset Store</a>, <a href="https://booth.pm/en/browse/3D%20Motion%20%26%20Animation">BOOTH</a> and <a href="https://www.fab.com/category/animation">Fab</a>. Check the file format, target skeleton and engine requirements before buying.</p>

    <h3>Sharing animation files</h3>
    <p>A license can allow a clip in a finished game or film while restricting distribution of the original file. Before sharing an editable project or publishing a repository, check the terms for each clip, including free downloads. For generated motion, check the model and input licenses too.</p>
    <p>When redistribution is restricted, link to the source so each creator can obtain their own license. Keep the license and any required credits with your production records. See <a href="https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html">Adobe’s Mixamo FAQ</a>, <a href="https://support.unity.com/hc/en-us/articles/205623589-Can-I-use-assets-from-the-Asset-Store-in-my-commercial-game">Unity’s licensing guide</a> and the <a href="https://www.fab.com/eula">Fab Standard License</a>.</p>`,
  ],
  optimize: [
    "Model optimization",
    `<p>Start with the exported VRM in a typical scene. Measure frame time on your target device with the expected number of characters. A crowd seen from above can use simpler meshes than a lead character in a close-up.</p>
    <h3>Choose what to reduce</h3>
    <p>For a high triangle count, inspect dense hair, accessories and clothing first. If texture memory is the issue, check oversized maps. If draw calls are high, inspect material slots. Compare the result at the camera distance players will use.</p>
    <h3>Give an agent access to Blender</h3>
    <p>Give your agent a copy of the <code>.vrm</code> file and access to Blender with the <a href="https://vrm-addon-for-blender.info/en-us/">VRM Add-on</a>. Replace the bracketed details in this prompt. If you have no triangle budget yet, enter “suggest one after inspection.”</p>
    <pre class="agent-prompt"><code>Optimize [character.vrm] in Blender for [engine and device]. The camera shows [distance or shot type], with [number] characters on screen. Target [triangle budget] per character.

Work locally on a duplicate. Keep the source intact. Import with the VRM Add-on and record the triangle count by mesh, material slots, texture sizes and file size. Save front and side reference renders.

Reduce dense geometry in hair, clothing and accessories first. Protect the silhouette, joints, fingers, UV seams, custom normals and skin weights. Avoid changing topology on meshes with expression shape keys. Preserve the humanoid bone hierarchy, facial expressions, spring bones, colliders, MToon materials, outlines and usage metadata. If the target would break these, keep the best safe result and explain the tradeoff.

Export a separate optimized VRM 1.0 and save the working .blend file. Reimport the VRM in a clean scene. Compare the same views and test a blink, smile, mouth shape, bent elbows and knees, and a walk if available. Check for clipping, sliding, missing textures and broken outlines.

Report before and after counts, file sizes, output paths, comparison renders and any checks you could not run.</code></pre>
    <h3>Check the result in your engine</h3>
    <p>Load the optimized VRM beside the original under the same light. Compare the face in close-up, the outline at gameplay distance and frame time on the target device. Keep the higher-detail version for close shots if needed.</p>
    <p><a href="#docs/engines">Create an integration kit</a> for the optimized file when you’re ready to test it.</p>`,
  ],
  agents: [
    "Working with agents",
    `<h3>Describe your character</h3>
 <p>Choose <b>Build with agent</b> on the editor home screen. Paste the instructions into a coding agent that can open your local Mazat folder. Add a description or reference photo. Mention what matters to you and where you’ll use the character. Let your agent choose the rest.</p>
 ${code("Make an athletic Anime courier with long brown hair, peach makeup, a navy hoodie, jeans and sneakers. Give her a watch on her right wrist and a bell sleeve on her left. Keep her editable for later and prepare her for Three.js.")}
 <h3>Change one thing</h3>
 <p>Keep the editable <code>.avatar.json</code> alongside the exported <code>.vrm</code>. Give your agent the project file when you want to make a change.</p>
 ${code("Use my saved project. Change only the hoodie fabric to red, keep the trim and everything else the same, and export a new copy.")}
 <h3>Run a local example</h3>
 <p>For local agent tools, install Node.js 22.12+ and run these commands in the extracted desktop folder. The visual editor itself does not need Node. The first lookup lists all 12 starters. The next search finds fitted items.</p>
 ${code('npm ci --omit=dev\nnode tools/create.mjs --list templateIndex\nnode tools/create.mjs --find "watch" "bell sleeves" --body Female')}
 <p>Preview the three examples below, then run the command for the character you want to try.</p>
 <figure data-example="example"></figure>
 ${code('node tools/create.mjs examples/anime.json ember\nnode tools/create.mjs examples/anime-detailed.json lina\nnode tools/create.mjs examples/asymmetric.json rei')}
 <p>Each export writes a project and a VRM to a fresh folder under <code>exports/</code>. Open the project in Mazat to keep editing. For <a href="#docs/engines">engine integration</a>, compare a render with the kit reference and test movement in the destination.</p>
 <h3>Connect over MCP</h3><p>In a trusted MCP client, configure a local stdio server with command <code>node</code> and the absolute path to <code>tools/mcp.js</code> as its argument. Start with <code>AGENTS.md</code> and <code>find_assets</code>. For extra options use <code>avatar_options</code> or <code>list_pieces</code>. Export with <code>create_avatar</code>. For an existing VRM use <code>inspect_avatar</code> first. Review file access and data sharing before using private models.</p>`,
  ],
  engines: [
    "Engine integrations",
    `<p>On the home screen choose <b>Integrate with agent</b>. Select your engine, add VRMs or recent characters, then choose <b>Get integration kit</b>. Use the final VRM and regenerate the kit after changes. Read the included <code>AGENTS.md</code> and compare your first render with the matching PNG in <code>references/</code>. Check outlines, eyewear and the sides of asymmetric gear. Test blinking and hair motion separately. For <a href="#docs/blender">Blender</a> use the Three.js kit and skip the game installer.</p>
 <h3>Install in a test project</h3><p>Back up the project and close the engine editor. Extract the ZIP outside the project. Paste the copied instructions into a coding agent with project access, or run the installer from the extracted kit with Python 3.10+.</p>
 ${code('python integrate.py "/absolute/path/to/project"')}<p>Use <code>python3</code> on macOS. Installation can download dependencies and change project settings. Keep the kit and check the log for changes if installation stops.</p>
 <h3>Check the preview</h3><p>Select your target for scene paths and shader setup. These are <b>integration kits</b>. The tested configurations cover Windows editor or browser previews. Test builds, physics, animation retargeting and target hardware separately.</p>
 <p><a href="#docs/unity">Unity</a> · <a href="#docs/unreal">Unreal Engine</a> · <a href="#docs/godot">Godot</a> · <a href="#docs/web">Three.js</a> · <a href="#docs/blender">Blender</a></p>`,
  ],
  unity: [
    "Unity",
    integrate +
      `<h3>Unity 6 · URP</h3><p>Use a project with an active Universal Render Pipeline asset and Universal Renderer. The kit uses UniVRM’s MToon10. Open the generated scene ending in <code>_Mazat.unity</code> in <code>Assets/Mazat/</code>.</p>
 <h3>Missing outlines</h3><p>Verify that the active renderer includes UniVRM’s outline feature. The installer backs up the default renderer before adding the feature. It affects MToon objects across all scenes using that renderer. An explicitly disabled feature stays disabled.</p>`,
  ],
  unreal: [
    "Unreal Engine",
    integrate +
      `<h3>Unreal 5.5 · Windows D3D12</h3><p>Open the generated <code>MazatPreview</code> map in the model folder under <code>/Game/Mazat/</code>. Pilot the preview camera for the studio view.</p>
 <h3>Choose the lighting</h3><p>Use the VRM4U mesh with MToon Lit for moving world lights. The separate <code>Studio/SK_Studio</code> variant uses a fixed key and fill, with a view-dependent contour. World shadows and special VRM effects can differ from the editor.</p>`,
  ],
  godot: [
    "Godot",
    integrate +
      `<h3>Godot 4.6 · Forward+</h3><p>Allow the Godot VRM importer to finish. Find the model in <code>res://Mazat/</code>, open the scene whose name ends in <code>_Preview.tscn</code>, and press F6.</p><p>Keep the preview as a reference for lighting and test your own character controller in a separate scene.</p>`,
  ],
  web: [
    "Three.js",
    integrate +
      `<h3>Three.js r180 · npm</h3><p>Serve your project’s <code>public/</code> from the site root. The kit installs models in <code>public/mazat/</code> and the helper in <code>src/mazat/loader.mjs</code>.</p>
 ${code('import { previewMazat } from "./mazat/loader.mjs"\nconst view = await previewMazat(id, canvas)')}<p>Supply the model ID from the kit manifest and a canvas element. In an animation loop apply the pose, call <code>view.vrm.update(deltaSeconds)</code> once and then <code>view.render()</code>. Pass the time since the previous frame in seconds. For custom scenes <code>loadMazat</code> loads the model. Follow the kit’s <code>studioPass</code> example to retain Anime garment outlines and shadows. The playable example uses its own controller and animation.</p><button class="btn" data-play>Play Canopy Walk</button>`,
  ],
  blender: [
    "Blender",
    `<p>Get a <a href="#docs/engines">Three.js integration kit</a> with your character and extract it. Enable the <a href="https://vrm-addon-for-blender.info/en/">VRM Add-on for Blender</a>. Skip the game installer. Run the Blender command in the kit’s <code>AGENTS.md</code> from the extracted folder, choosing a new output directory.</p>
    <h3>Check the character</h3>
    <p><code>blender_preview.py</code> prepares an editable scene with camera, lighting and materials, including the faceted PS2 look. Compare its EEVEE render with the matching kit PNG. For Anime garment outlines, use Blender 4.3.2 with Compositing enabled and render with F12. Material Preview skips this pass. Check face, sleeves and outlines. Test the armature in Pose Mode.</p>
    <p>For a plain rig import use <b>File → Import → VRM</b>. This skips the prepared lighting and PS2 materials.</p>
    <p>Check <a href="https://github.com/maravillalabs/mazat/blob/main/docs/compatibility.md">tested versions and rendering differences</a> before production.</p>`,
  ],
  inspiration: [
    "Inspiration",
    `<p>Pablo Stanley, KenneyNL, and the Civitai and ComfyUI communities inspired me to build Mazat. I’ve always admired how generously they share tools that help other people create.</p>
    <p>I’ve worked in game development for a number of years. It has been frustrating how much time in development was lost on time-consuming tedious tasks, repetitive tasks and more. The game space prides itself on game jams and prototyping, but in my experience these creative exercises were rarely done because of how expensive the production overhead was to make a demo of anything. Tools like Mazat can help people execute on creative vision more quickly.</p>
    <p>I hope that one day anyone can make whatever website, app, game, movie, or video they dream of, with their own imagination as the only limit.</p>`,
  ],
  license: [
    "License & credits",
    `<p>Mazat is free and open source under the <a href="https://github.com/maravillalabs/mazat/blob/main/LICENSE">MIT License</a>.</p>
    <p><strong>You can use characters created with Mazat in personal and commercial projects</strong>, including games, films, animations, videos and other creative works. Maravilla Labs requires no royalties, attribution or additional purchases to use your exported characters.</p>
    <p>You are welcome to fork Mazat, modify the editor, extend its asset library and build your own character creation tools.</p>
    <p>Third-party assets featured in the Canopy Walk demo are subject to their respective licenses. Assets you import yourself remain subject to their original terms.</p>
    <p>See <a id="notices">credits and notices</a>.</p>
    <p>Copyright © 2026 Maravilla Labs LLC.</p>
    <h2>Credits</h2>
    <p>Canopy Walk uses the procedural park from GameFeelings Test. The original radio, reference materials and animation packs are excluded.</p>
    <pre id="legal"></pre>`,
  ],
};
