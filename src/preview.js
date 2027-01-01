import { liveSculpt, liveDetailed } from "./live-sculpt.js";
import { applyMazatStyle, studioPass } from "./integration/loader.mjs";
import { setLight, surface, celPreset } from "./shading.js";
import { playback } from "./playback.js";
import { still } from "./motion.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MazatPlugin, disposeAvatar } from "./integration/vrm/avatar.mjs";
import { stageTextures, trimFaceBuffers } from "./preview-resources.js";

export function preview(canvas, onRecovery) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const gl = renderer.getContext();
  const size = new T.Vector2();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(27, 1, 0.015, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.29;
  controls.maxDistance = 7;
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.8;
  const loader = new GLTFLoader().register(
    (parser) => new MazatPlugin(parser),
  );
  const light = new T.DirectionalLight(0xfffaf4, 1.85);
  const sky = new T.HemisphereLight(0xffffff, 0xe4e2f0, 1.35);
  const ground = new T.Mesh(
    new T.PlaneGeometry(14, 14),
    new T.ShadowMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.visible = false;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -2,
    right: 2,
    bottom: -2,
    top: 2,
    near: 0.1,
    far: 16,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.00025;
  light.shadow.radius = 3;
  scene.add(light, sky, ground);
  // Scenery changes only the backdrop and ground shadow. Keep all avatar
  // lighting and material uniforms under the user's Shading controls.
  const shadows = { day: 0x243451, golden: 0x49253f, night: 0x071244 };
  let settings, environment, model, reshape, refit, pass;
  let uploads = [], nextUpload = -Infinity, reduced = false, current;
  function relight() {
    model?.userData?.setPS2Light?.(settings);
    const source = settings ?? pass?.settings.light;
    setLight(light, source);
    light.position.multiplyScalar(6);
    const intensity = source?.intensity ?? 100;
    light.castShadow =
      ground.visible =
      renderer.shadowMap.enabled =
        Object.hasOwn(shadows, environment) &&
        light.position.y > 0.05 &&
        intensity > 0;
    pass?.update(settings, light.position);
    if (ground.visible) {
      ground.material.color.setHex(shadows[environment]);
      ground.material.opacity = Math.min(0.45, 0.004 * intensity);
    }
  }
  relight();
  const motion = playback();
  let height = 1.65,
    chibi = false,
    frame = "full",
    revision = 0;
  const clock = new T.Clock();
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || gl.isContextLost()) return;
    // Assigning canvas.width, even to the same value, resets the buffer.
    const ratio = Math.min(devicePixelRatio, 2);
    renderer.getSize(size);
    if (w !== size.x || h !== size.y || ratio !== renderer.getPixelRatio())
      renderer.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  let move;
  controls.addEventListener("start", () => (move = null));
  // Center tall ears with the face in both the live crop and saved portraits.
  const earRoom = () => (chibi ? Math.max(0, height - 1.265) : 0);
  function cameraView(type = frame, instant = false) {
    frame = type;
    resize();
    const pack = type === "pack";
    const y = pack ? height * (chibi ? 0.568 : 0.685) :
      type === "face"
        ? chibi
          ? 1.035 + earRoom() * 0.5
          : height - 0.183
        : type === "torso"
          ? height * 0.68
          : height * 0.485;
    const distance = pack ? height * 1.51 / Math.min(1, camera.aspect) :
      type === "face"
        ? chibi
          ? (1.2 + earRoom() * 2.4) / Math.min(1, camera.aspect / 0.8)
          : 1.13
        : type === "torso"
          ? height * 1.39
          : height *
            Math.max(2.52, (motion.tpose() ? 2.02 : 1.01) / camera.aspect);
    const target = new T.Vector3(0, y, 0);
    const to = pack
      ? new T.Vector3(distance * 0.42, y + 0.14, -distance * 0.91)
      : new T.Vector3(0, y + 0.025, distance);
    if (instant || still()) {
      move = null;
      controls.target.copy(target);
      camera.position.copy(to);
      controls.update();
    } else {
      const start = performance.now();
      const origin = controls.target.clone();
      const angle = new T.Spherical().setFromVector3(
        camera.position.clone().sub(origin),
      );
      const end = new T.Spherical().setFromVector3(to.sub(target));
      const delta = end.theta - angle.theta;
      const arc = Math.atan2(Math.sin(delta), Math.cos(delta));
      move = () => {
        const t = still() ? 1 : Math.min(1, (performance.now() - start) / 620);
        const u = t * t * t * (10 + t * (-15 + 6 * t));
        controls.target.lerpVectors(origin, target, u);
        camera.position
          .setFromSphericalCoords(
            T.MathUtils.lerp(angle.radius, end.radius, u),
            T.MathUtils.lerp(angle.phi, end.phi, u),
            angle.theta + arc * u,
          )
          .add(controls.target);
        if (t >= 1) move = null;
      };
    }
    document
      .querySelectorAll("[data-camera]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.camera === type),
      );
  }
  function render(view) {
    if (pass) pass.render(view);
    else renderer.render(scene, view);
  }
  function draw() {
    if (gl.isContextLost()) return;
    // Stop spending upload time on clothes the user has already replaced.
    if (uploads.length && current() && performance.now() >= nextUpload) {
      uploads.shift()();
      nextUpload = performance.now() + 150;
    }
    const dt = Math.min(clock.getDelta(), 0.25);
    if (move) move();
    controls.update();
    motion.frame(dt);
    render(camera);
  }
  function releasePass() {
    // Restore pending images without drawing so disposal can close them
    // even if the user changes clothes again before the last map arrives.
    for (const restore of uploads) restore();
    uploads = [];
    pass?.dispose();
    pass = undefined;
  }
  // Three resets its renderer on restore. Detach the old render targets and
  // GPU disposal listeners while their context is still lost, retaining the
  // decoded images, rig, camera and edits for the next frame.
  canvas.addEventListener("webglcontextlost", () => {
    // A tab put to sleep should come back at full quality. If the device
    // dropped out during an upload, avoid retrying the same peak allocation.
    if (model && !document.hidden && (uploads.length || performance.now() - nextUpload < 1000))
      reduced = true;
    releasePass();
    light.shadow.dispose();
    light.shadow.map = null;
    disposeAvatar(scene, { keepImages: true });
  });
  function startPass() {
    if (!gl.isContextLost()) {
      if (refit || reduced) uploads = stageTextures(model.scene, reduced);
      pass = studioPass(renderer, scene, model, light);
      nextUpload = performance.now() + 350;
    }
    relight();
  }
  canvas.addEventListener("webglcontextrestored", () => {
    if (!model) return;
    resize();
    startPass();
    if (reduced) onRecovery?.();
  });
  function dispose() {
    if (model) {
      releasePass();
      reshape = refit = current = undefined;
      motion.setModel(null);
      scene.remove(model.scene);
      disposeAvatar(model.scene);
      model = null;
    }
  }
  return {
    background(name) {
      environment = name;
      relight();
    },
    shade(next, lightOnly = false) {
      settings = next;
      relight();
      // Detailed hair has cut-specific shade and outline factors. Moving a
      // light must keep these in sync with the authored values in the VRM.
      if (lightOnly) return;
      // Preview continuous edits directly on the loaded MToon uniforms. The
      // worker also bakes the matching settings into the next export.
      for (const m of model?.materials ?? []) {
        if (!m.isMToonMaterial) continue;
        const values = surface(m.name, settings, celPreset(settings?.preset) && pass?.isFabric(m));
        if (!values) continue;
        m.shadeColorFactor.fromArray(values.shadeColorFactor);
        m.shadingShiftFactor = values.shadingShiftFactor;
        m.shadingToonyFactor = values.shadingToonyFactor;
        if (m.outlineWidthMode === "worldCoordinates")
          m.outlineWidthFactor = values.outlineWidthFactor;
      }
    },
    refit(patch) {
      return refit?.(patch);
    },
    reshape(body, settings) {
      return reshape?.(body, settings);
    },
    async show(bytes, first, isCurrent, editable, source) {
      const ticket = ++revision;
      const gltf = await loader.parseAsync(bytes.buffer, "");
      if (ticket !== revision || !isCurrent()) {
        disposeAvatar(gltf.scene);
        return;
      }
      if (!gltf.userData.vrm)
        throw Error("The selected file has no VRM avatar.");
      dispose();
      current = isCurrent;
      model = gltf.userData.vrm;
      if (gltf.parser.json.asset.extras?.mazatBuild === "AnimeDetailed") {
        const { json, associations } = gltf.parser;
        const face = json.nodes.find(n => n.name === "Face")?.mesh;
        if (face != null) model.scene.traverse(o => {
          if (o.isSkinnedMesh && associations.get(o)?.meshes === face) trimFaceBuffers(o.geometry);
        });
        refit = liveDetailed(gltf);
      }
      if (source) reshape = liveSculpt(gltf, editable, source);
      chibi = gltf.parser.json.asset.extras?.mazatBuild === "Chibi";
      applyMazatStyle(model, gltf.parser.json);
      model.userData?.setPS2Light?.(settings);
      resize();
      scene.add(model.scene);
      motion.setModel(model, chibi);
      // Initialize MToon texture transforms and alpha cutouts even when paused.
      model.update(0);
      model.scene.traverse((mesh) => {
        if (mesh.isMesh) mesh.castShadow = true;
      });
      startPass();
      const bounds = new T.Box3().setFromObject(model.scene, true);
      ground.position.y = Math.max(-0.075, Math.min(0, bounds.min.y)) - 0.001;
      const oldHeight = height;
      height = new T.Box3().setFromObject(model.scene).max.y;
      if (first || Math.abs(oldHeight - height) > 0.07)
        cameraView(first ? "full" : frame, first);
      draw();
      renderer.setAnimationLoop(draw);
    },
    portrait(square = false) {
      const { width, height: h } = canvas;
      if (gl.isContextLost() || !width || !h) return null;
      // Crop the existing framebuffer. Resizing it for each thumbnail also
      // reallocates all multisample, depth and garment outline attachments.
      const aspect = square ? 1 : 0.9;
      const cropH = Math.min(h, width / aspect), cropW = cropH * aspect;
      const cam = new T.PerspectiveCamera(26, width / h, 0.01, 50);
      cam.zoom = cropH / h;
      cam.updateProjectionMatrix();
      const focus = chibi ? 1.03 + earRoom() * 0.5 : height - 0.23;
      cam.position.set(0.17, focus + 0.02, 1.25 + earRoom() * 2.4);
      cam.lookAt(0, focus, 0);
      const thumb = document.createElement("canvas");
      thumb.width = Math.round(360 * aspect);
      thumb.height = 360;
      const ctx = thumb.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      try {
        render(cam);
        ctx.drawImage(canvas, (width - cropW) / 2, (h - cropH) / 2, cropW, cropH,
          0, 0, thumb.width, thumb.height);
        return thumb.toDataURL(square ? "image/png" : "image/webp", 0.9);
      } finally {
        render(camera);
      }
    },
    cameraView,
    ...motion,
    pose() {
      motion.pose();
      cameraView();
    },
    toggle() {
      motion.toggle();
      cameraView();
    },
    rotate() {
      return (controls.autoRotate = !controls.autoRotate);
    },
    close() {
      move = null;
      reduced = false;
      revision++;
      renderer.setAnimationLoop(null);
      dispose();

      controls.autoRotate = false;
    },
  };
}
