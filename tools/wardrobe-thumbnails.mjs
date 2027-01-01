// Run from the project root with Playwright + Chrome available. Pass the
// piece IDs to render, e.g. node tools/wardrobe-thumbnails.mjs Tops-Bardot hat-patrol
import { chromium } from "playwright-core";
import fs from "node:fs";
import { createServer } from "vite";
import { detailedStarter, sculptStarter } from "../src/catalog.js";
import { canSeparate } from "../src/sides.js";
import { traits } from "../src/traits.js";
import { compose } from "../src/compose.js";
import { fabricKey } from "../src/asset-ids.js";
import { selectPiece } from "../src/pieces.js";
const load = (file) =>
  new Uint8Array(fs.readFileSync("public/library/" + file));
const read = (file) =>
  JSON.parse(fs.readFileSync("public/library/" + file, "utf8"));
const lib = read("index.json"),
  catalog = read("pieces/index.json");
const ids = process.argv.slice(2);
if (!ids.length) throw Error("Choose one or more garment or equipment IDs");
let data;
const app = await createServer({
  configFile: false,
  appType: "custom",
  publicDir: false,
  server: { host: "127.0.0.1", watch: null, hmr: false },
  optimizeDeps: { entries: [] },
  logLevel: "error",
});
app.middlewares.use("/model.vrm", (_, res) => {
  res.writeHead(200, { "Content-Type": "model/gltf-binary" });
  res.end(data);
});
app.middlewares.use("/tile", (_, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><title>Wardrobe</title>");
});
await app.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(app.resolvedUrls.local[0] + "tile");
  await page.evaluate(async () => {
    const T = await import("/node_modules/three/build/three.module.js"),
      { GLTFLoader } = await import(
        "/node_modules/three/examples/jsm/loaders/GLTFLoader.js"
      ),
      { MazatPlugin, disposeAvatar } = await import(
        "/src/integration/vrm/avatar.mjs"
      ),
      { studioLights, applyMazatStyle } = await import(
        "/src/integration/loader.mjs"
      );
    const loader = new GLTFLoader().register((p) => new MazatPlugin(p));
    const r = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
    r.setSize(800, 800);
    window.render = async ({ id, key, label, layer, portrait, fabric }) => {
      const gloves = /^AccessoryArm-(Combat|Sprint|Opera|Mochi)$/.test(id);
      const neck = [
        "AccessoryNeck-Gorget",
        "covering-gaiter",
        "covering-scarf",
      ].includes(id);
      const pair = ["AccessoryShoulder", "AccessorySide"].includes(key);
      const belt = key === "AccessoryWaist";
      const ear = key === "earrings";
      const heroAngle = {
        "AccessoryArm-Velocity": 1.32, "AccessoryArm-Tempo": 1.32,
        "AccessoryArm-Orbit": 1.32, "AccessoryArm-Kite": 1.28,
        "AccessoryBand-Regent": 1.32, "AccessoryBand-Beacon": 1.32,
        "AccessoryLeg-Relay": .75, "AccessoryLeg-Drop": 1, "AccessoryLeg-Aster": .98,
        "AccessoryLeg-Pulse": .38, "AccessoryWaist-Jacket": .29,
        "AccessoryCharm-Fox": -.62, "AccessoryCharm-Star": -.62, "AccessoryCharm-Token": -.62,
        "AccessoryNeck-Lanyard": .3, "AccessoryNeck-Bass": .59, "AccessoryNeck-Velvet": .22,
        "AccessoryNeck-Compass": .16,
        "headpiece-workshopGoggles": .45, "headpiece-headphones": .48, "headpiece-headband": .42,
      }[id] ?? (ear ? .92 : key === "headpiece" ? .84 : undefined);
      const gltf = await loader.loadAsync("/model.vrm?id=" + id),
        v = gltf.userData.vrm;
      applyMazatStyle(v, gltf.parser.json);
      const scene = new T.Scene();
      scene.add(...studioLights(), v.scene);
      for (const side of ["left", "right"]) {
        const arm = v.humanoid.getNormalizedBoneNode(side + "UpperArm");
        arm.rotation.z = gloves
          ? 0
          : (side === "left" ? -1 : 1) * (key === "AccessoryArm" && heroAngle == null ? 0.26 : 1.18);
      }
      v.update(0);
      v.scene.updateMatrixWorld(true);
      const targets = [],
        face = [];
      // Only include primitives belonging to this catalog entry. A second
      // material may carry outlines, visor glass or tinted lenses.
      v.scene.traverse((o) => {
        if (!o.isMesh) return;
        const { meshes, primitives } = gltf.parser.associations.get(o) || {};
        const doc = gltf.parser.json;
        const index = doc.meshes[meshes]?.primitives[primitives]?.material;
        const mat = doc.materials[index],
          name = mat?.name ?? "";
        o.visible = layer
          ? name.includes("_Body_00_SKIN")
          : !!mat?.extras?.mazatFabric?.key?.startsWith(fabric + ".") ||
            (!!label &&
              (name.startsWith("Mazat · " + label) ||
                (id === "hat-riot" && name.includes("Riot visor")) ||
                (id === "optics-goggles" && name.includes("Goggle lens"))));
        if (o.visible) targets.push(o);
        if (portrait) {
          if (
            /_Face_\d+_SKIN/.test(name) ||
            (key === "optics" && name.endsWith("High-cut tactical helmet"))
          )
            face.push(o);
          o.visible = true;
        }
        if (gloves && name.includes("_Body_00_SKIN")) o.visible = true;
      });
      if (!targets.length)
        throw Error(
          id + ": no geometry " + gltf.parser.json.materials.map((m) => m.name),
        );
      if (!ear) targets.push(...face);
      if (layer) {
        const map = await new T.TextureLoader().loadAsync(layer);
        map.flipY = false;
        map.colorSpace = T.SRGBColorSpace;
        for (const o of targets)
          o.material = new T.MeshBasicMaterial({
            map,
            alphaTest: 0.5,
            side: T.DoubleSide,
          });
      }
      const angle = heroAngle ?? (portrait
        ? key === "comms"
          ? 1.18
          : 0.53
        : gloves
          ? 0
          : pair
            ? 1.18
            : belt
              ? 0.48
              : neck
                ? 0.62
                : key === "AccessoryBand"
                  ? 1.32
                  : key === "AccessoryBack"
                  ? 2.64
                  : key === "Shoes"
                    ? 1.05
                    : key === "AccessoryArm"
                      ? 0.84
                      : key === "covering" || key === "eyewear"
                        ? 0.32
                        : key.startsWith("Accessory") || key === "Outerwear"
                          ? 0.36
                          : 0.08);
      const tilt = heroAngle != null
        ? belt ? .33 : key === "AccessoryNeck" && id !== "AccessoryNeck-Lanyard" ? .28 : .08
        : portrait
        ? 0.12
        : gloves
          ? 50
          : pair
            ? 0.26
            : belt
              ? 0.68
              : neck
                ? 0.46
                : key === "AccessoryArm"
                  ? 1.45
                  : key === "Shoes" || key === "eyewear"
                    ? 0.19
                    : 0.09;
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
      cam.position
        .set(Math.sin(angle), tilt, Math.cos(angle))
        .normalize()
        .multiplyScalar(5);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const halves = [new T.Box3(), new T.Box3()];
      const cropFloor = {
        "Tops-115126bfcfd4b272": 1.215,
        "Tops-49d69e9e862956a6": 1.215,
        "Tops-148": 1.07,
        "Tops-152": 1.14,
        "Tops-0e27d05e7afe4cfb": 1.14,
        "Tops-029": 1.09,
      }[id] ?? -Infinity;
      const box = new T.Box3(),
        pt = new T.Vector3();
      for (const o of targets) {
        for (const i of new Set(o.geometry.index.array)) {
          // Ignore the transparent lower leg on the cropped trouser block.
          if (id === "Bottoms-153" && o.geometry.attributes.uv.getY(i) > 0.8) continue;
          // Cropped textures can extend over a much longer, invisible mesh.
          if (o.geometry.attributes.position.getY(i) < cropFloor) continue;
          o.getVertexPosition(i, pt).applyMatrix4(o.matrixWorld);
          if (gloves || pair) {
            const side = Number(pt.x > 0);
            const point = pt.clone();
            if (pair && !side) point.x *= -1;
            halves[side].expandByPoint(
              point.applyMatrix4(cam.matrixWorldInverse),
            );
          } else if (key === "AccessoryArm" && pt.x < 0) continue;
          if (layer && (pt.y < 1 || pt.y > 1.55 || Math.abs(pt.x) > 0.27))
            continue;
          box.expandByPoint(pt.applyMatrix4(cam.matrixWorldInverse));
        }
      }
      const size = box.getSize(pt),
        w = ear ? Math.max(.048, Math.max(size.x, size.y) * .7) :
          Math.max(size.x, size.y) * (portrait ? 0.535 : 0.56),
        center = box.getCenter(new T.Vector3());
      cam.left = center.x - w;
      cam.right = center.x + w;
      cam.top = center.y + w;
      cam.bottom = center.y - w;
      cam.updateProjectionMatrix();
      r.render(scene, cam);
      // Some cuts use only a small part of a transparent atlas. Find the
      // visible garment in a first pass, then re-render at full resolution.
      if (!portrait && !pair && !gloves && !layer) {
        const gl = r.getContext(), edge = r.domElement.width;
        const rgba = new Uint8Array(edge * edge * 4);
        gl.readPixels(0, 0, edge, edge, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        const ink = new T.Box2(), pixel = new T.Vector2();
        for (let i = 0; i < edge * edge; i++)
          if (rgba[i * 4 + 3] > 128)
            ink.expandByPoint(pixel.set(i % edge, Math.floor(i / edge)));
        const extent = ink.getSize(pixel);
        const crop = 1.12 * (1 + Math.max(extent.x, extent.y)) / edge;
        if (crop > 0 && crop < 0.96) {
          const mid = ink.getCenter(pixel),
            x = center.x + w * (2 * (mid.x + 0.5) / edge - 1),
            y = center.y + w * (2 * (mid.y + 0.5) / edge - 1);
          cam.left = x - w * crop;
          cam.right = x + w * crop;
          cam.top = y + w * crop;
          cam.bottom = y - w * crop;
          cam.updateProjectionMatrix();
          r.render(scene, cam);
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      if (gloves || pair) {
        // Photograph left and right separately at the same scale. Turn
        // toward the outside of each pad, and put both glove thumbs out.
        const half = Math.max(
          ...halves.map((b) => {
            const d = b.getSize(pt);
            return gloves
              ? Math.max(d.x * 0.71, d.y * 1.13)
              : Math.max(d.x * 1.17, d.y * 0.55);
          }),
        );
        for (let j = 0; j < 2; j++) {
          const sign = j ? 1 : -1;
          const center = halves[j].getCenter(pt);
          if (pair) {
            // Stop just behind the near pad to exclude the opposite arm.
            cam.far = -halves[j].min.z + 0.001;
            cam.position.x = sign * Math.abs(cam.position.x);
            cam.lookAt(0, 0, 0);
          }
          const x = pair ? sign * center.x : center.x - sign * half * 0.15;
          cam.left = x - half;
          cam.right = x + half;
          cam.top = center.y + half;
          cam.bottom = center.y - half;
          cam.updateProjectionMatrix();
          r.render(scene, cam);
          ctx.save();
          ctx.beginPath();
          ctx.rect(160 * (1 - j), 0, 160, 320);
          ctx.clip();
          ctx.translate(240 - 160 * j, 160);
          if (gloves) ctx.rotate((sign * Math.PI) / 2);
          ctx.drawImage(r.domElement, -160, -160, 320, 320);
          ctx.restore();
        }
      } else ctx.drawImage(r.domElement, 0, 0, 320, 320);
      const pixels = ctx.getImageData(0, 0, 320, 320).data;
      if (!pixels.some((a, i) => i % 4 === 3 && a > 120))
        throw Error("Empty tile " + id);
      const out = canvas.toDataURL("image/webp", 0.97).split(",")[1];
      disposeAvatar(v.scene);
      return out;
    };
  });
  for (const id of ids) {
    const [key, ...parts] = id.split("-"),
      style = parts.join("-");
    const item = catalog.find((row) => row.id === id),
      label = traits[key]?.[style];
    if (!label && !item) throw Error(id);
    const ornament = key === "headpiece" || key === "earrings";
    const q = ornament ? detailedStarter("Yvette-Proto") : sculptStarter(
      ["Tops-Baby", "Tops-Bardot"].includes(id)
        ? "Astrid"
        : "Rimor",
    );
    const portrait = ornament || ["hat", "optics", "comms"].includes(key);
    if (!ornament || key === "earrings") q.locks = { AllHair: portrait ? "AllHair-caesar" : "Bald" };
    q.wear = portrait ? { Tops: "Tops-Crew" } : {};
    q.outfit = "none";
    q.tints = {};
    if (item) selectPiece(q, key, id, catalog);
    else {
      q[key] = style;
      if (key === "optics") q.hat = "highcut";
    }
    if (key === "earrings" || (["AccessoryBand","AccessoryArm","AccessoryLeg"].includes(key) &&
        item?.zone && canSeparate(key,id) && !/^Accessory(Arm-(Combat|Sprint|Opera|Mochi)|Leg-Knee)$/.test(id)))
      q.sides = { [key]: "left" };
    const layer =
      item && !item.parts.length
        ? "data:image/png;base64," +
          Buffer.from(load(lib.solar[item.layers[0]])).toString("base64")
        : null;
    data = await compose(q, lib, async file => load(file));
    const tile = await page.evaluate((arg) => window.render(arg), {
      id,
      fabric: fabricKey(id, true),
      key,
      label,
      layer,
      portrait,
    });
    fs.writeFileSync(
      "public/library/pieces/" + id + ".webp",
      Buffer.from(tile, "base64"),
    );
    console.log(id);
  }
} finally {
  await browser.close();
  await app.close();
}
