import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import { salonStudy, labPath, catalog, cuts, controls, looks, stem } from "./cases.mjs";

export const base = fileURLToPath(new URL("../../", import.meta.url));
export const folder = resolve(base, labPath);
export async function stage(fn) {
  // Offline baking also shares the measurement helpers from this module.
  // Load the browser and native bundler only for an actual render session.
  const { chromium } = await import("playwright-core");
  const { createServer } = await import("vite");
  const server = await createServer({
    root: base,
    configFile: false,
    publicDir: false,
    logLevel: "error",
    server: { host: "127.0.0.1", port: 47601, open: false, hmr: false, watch: null },
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({
      channel: process.env.MAZAT_BROWSER || "chrome",
      headless: true,
      args: ["--enable-webgl", "--disable-background-timer-throttling", "--ignore-gpu-blocklist"],
    });
    const page = await browser.newPage();
    page.on("pageerror", (err) => console.error(err));
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 1000));
    });
    await page.goto(
      server.resolvedUrls.local[0] + "tools/hair-lab/stage.html?collection=" + labPath.split("/")[1],
    );
    await page.waitForFunction(() => !!window.study);
    await fn(async (method, params) => {
      // Transfer large matrix batches as one JSON value instead of hundreds
      // of thousands of individual protocol objects.
      if (method === "motionBasis") {
        const json = await page.evaluate(
          async (p) => JSON.stringify(await window.study.motionBasis(p)),
          params,
        );
        return JSON.parse(json);
      }
      return page.evaluate(async ([k, p]) => window.study[k](p), [method, params]);
    });
  } finally {
    await browser?.close();
    await server.close();
  }
}
const full = (az, pitch = 1) => ({ az, pitch });
const close = (az, pitch = 1) => ({ az, pitch, mode: "head" });
export const detail = [
  close(0),
  close(45),
  close(90),
  close(135),
  close(180),
  close(225),
  close(270),
  close(315),
  { az: 0, pitch: 54, mode: "part" },
  { az: 180, pitch: 85, mode: "top" },
  { az: 180, pitch: 42, mode: "top" },
  { az: 180, pitch: -32, mode: "nape" },
];
// Camera turns from the seven stills in the second reference board.
// Its view matrix rotates the model. Orbit the camera with the inverse
// yaw here. Use the reference pitch, including the *front* crown view.
export const plates = [
  [0, 0],
  [39, 4],
  [89, 1],
  [-89, 1],
  [180, 4],
  [0, 86],
  [144, 26],
];
const matched = (zoom) =>
  plates.map(([az, pitch], i) => (i === 5 ? { az, pitch, mode: "top" } : (zoom ? close : full)(az, pitch)));
export const angles = [
  ...Array.from({ length: 24 }, (_, i) => full(i * 15)),
  ...Array.from({ length: 24 }, (_, i) => close(i * 15)),
  ...detail.slice(8),
  ...(salonStudy ? [...matched(false), ...matched(true)] : []),
];
// The motion test projects the hair through the same camera path as the
// encoder, with the same two spring steps for every frame.
export const timing = { fps: 30, duration: 8 };
export function filmView(i) {
  const { fps, duration } = timing;
  const t = i / fps;
  return {
    az: 153 + (360 * i) / (fps * duration),
    pitch: 4 + 6 * Math.cos((t * Math.PI) / 4),
    file: "png",
    time: t % 4,
    step: i ? 1 / fps : 0,
  };
}
const check = [
  close(0),
  close(43),
  close(90),
  close(138),
  close(180),
  close(229),
  close(274),
  close(318),
  full(0),
  full(90),
  full(146),
  full(180),
  detail[8],
  detail[9],
  detail[10],
  detail[11],
];

export const save = (path, data) => writeFileSync(path, Buffer.from(data, "base64"));
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    test = args.includes("--proof"),
    study = args.includes("--study"),
    stock = args.includes("--stock");
  const names = args.filter((a) => a.startsWith("stock-") || a.startsWith("study-"));
  const ids = study ? [true] : stock ? [false] : [false, true];
  const choose = Object.keys(catalog).filter((k) => args.includes(k));
  const colors = Object.keys(looks).filter((k) => args.includes(k));
  if (!names.length)
    for (const pilot of ids)
      for (const k of pilot ? cuts : controls) {
        if (choose.length && !choose.includes(k)) continue;
        for (const t of colors.length ? colors : test ? ["honey"] : Object.keys(looks))
          names.push(stem(k, pilot, t));
      }
  const dest = resolve(folder, test ? "proof" : "gallery/shots");
  mkdirSync(dest, { recursive: true });
  await stage(async (run) => {
    for (const id of names) {
      const start = performance.now();
      const w = Number(process.env.MAZAT_SIZE || (test ? 336 : 800));
      const info = await run("load", { id, width: w, height: Math.round(w * 1.125), ss: 2 });
      if (test) save(resolve(dest, id + ".png"), await run("proof", { views: check, cols: 4 }));
      else
        for (const [k, view] of angles.entries()) {
          if (salonStudy && args.includes("--plates") && k < 52) continue;
          save(resolve(dest, id + "-" + k + ".webp"), await run("frame", view));
        }
      console.log(
        info.model,
        info.head.map((v) => v.toFixed(3)).join("/"),
        Math.round(performance.now() - start) + "ms",
      );
    }
  });
}
