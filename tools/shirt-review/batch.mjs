import { chromium } from "playwright-core";
import { build } from "vite";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

export async function launch(headless = true) {
  for (const channel of ["chrome", "msedge", undefined]) {
    try {
      // Keep batch WebGL offscreen. Forcing the compositor onto SwiftShader
      // too can break the multisample resolve during a garment change.
      const args = headless ? ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader"] : [];
      return await chromium.launch({ channel, headless, args });
    } catch (e) {
      if (!channel) throw Error("Install Chrome or Edge, or run npx playwright-core install chromium.", { cause: e });
    }
  }
}

export async function render(items, done) {
  const [bundle] = await build({
    configFile: false, logLevel: "error", publicDir: false,
    build: {
      write: false, target: "esnext",
      lib: { entry: fileURLToPath(new URL("render.mjs", import.meta.url)), name: "Review", formats: ["iife"] },
    },
  });
  const browser = await launch();
  const workers = [];
  try {
    let index = 0;
    // Bound memory to one VRM per worker. Serialize renders on one GL context.
    let queue = Promise.resolve();
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.output[0].code });
    if (!await page.evaluate(() => !!window.capture)) throw Error("Could not start the WebGL 2 renderer");
    async function runWorker() {
      const worker = new Worker(new URL("worker.mjs", import.meta.url));
      workers.push(worker);
      while (index < items.length) {
        const i = index++;
        worker.postMessage(items[i]);
        const [result] = await once(worker, "message");
        if (result.error) {
          done(i, null, result.error);
          continue;
        }
        queue = queue.then(async () => {
          const model = Buffer.from(result.vrm.buffer, result.vrm.byteOffset, result.vrm.byteLength);
          let images;
          try {
            images = await capture(page, model, items[i]);
          } catch (e) {
            done(i, null, e.message);
            return;
          }
          done(i, images.map(image => Buffer.from(image, "base64")));
        });
        await queue;
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), items.length) }, runWorker));
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
    await browser.close();
  }
}

// Dressed avatars can exceed the limit for a single browser automation
// pipe write on Windows. Transfer bounded chunks and keep the model in RAM.
async function capture(page, model, item) {
  const target = await page.evaluateHandle(size => new Uint8Array(size), model.length);
  try {
    const step = 384 * 1024;
    for (let i = 0; i < model.length; i += step) {
      await target.evaluate((out, [offset, encoded]) => {
        const bytes = atob(encoded);
        for (let j = 0; j < bytes.length; j++) out[offset + j] = bytes.charCodeAt(j);
      }, [i, model.toString("base64", i, i + step)]);
    }
    return await target.evaluate((out, input) => window.capture(input, out.buffer), item);
  } finally {
    await target.dispose();
  }
}
