// node tools/atelier-base-tiles.mjs [--unitard | --detail] [InnerTop-Rib ...]
// Photograph only the new fabric on its drafting surface. The studio tile
// uses the same transparent 320px canvas and 12% crop allowance as the rack.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { decode, encode } from "fast-png";
import { launch } from "./shirt-review/batch.mjs";
import { extent, measure } from "./atelier-base-chart.mjs";
import { collection } from "./atelier-base-cuts.mjs";

const { unitard, styles, stage, ids } = collection(process.argv.slice(2));
const mesh = await measure();
const edge = 1280;
const clamp = v => Math.min(1, Math.max(0, v));

function tile(id, art) {
  const sock = id.startsWith("Socks-") || unitard, brief = id.startsWith("InnerBottom-");
  const yaw = sock ? 0.16 : 0.072, tilt = sock ? 0.18 : brief ? 0.15 : 0.09;
  const { points, tri } = mesh;
  const [bottom, top] = styles[id].range;
  const floor = bottom - 10, ceiling = top + 10;
  const local = points.map(({ x, y, z, u, v }) => {
    // Remove the foreshortening of an instep in a front view. This folds
    // each foot down like a laid-out sock while retaining the toe seam.
    const toe = sock ? Math.max(0, z + 18) * clamp((112 - y) / 80) : 0;
    let px = x * Math.cos(yaw) - z * Math.sin(yaw);
    let py = y - tilt * z - 0.46 * toe;
    if (unitard && y > 1110 && Math.abs(x) > 107) {
      // Fold the sleeves down at the shoulder for a relaxed flat lay.
      const dx = Math.abs(x) - 130, dy = y - 1213;
      const bend = 1.24 * clamp((Math.abs(x) - 107) / 68) * clamp((y - 1110) / 65);
      const spread = 130 + dx * Math.cos(bend) + dy * Math.sin(bend);
      px = Math.sign(x) * spread * Math.cos(yaw) - z * Math.sin(yaw);
      py = 1213 - dx * Math.sin(bend) + dy * Math.cos(bend) - tilt * z;
    }
    if (sock && y < 185) {
      // A flat sock has a gently rounded toe box, independent of the
      // separate little toe surfaces used by the dressing atlas.
      const sign = Math.sign(x), t = clamp((179 - y) / 85);
      const flat = sign * (76 + (Math.abs(x) - 75) * 0.94);
      px += (flat - px) * t;
      const instep = 0.18 * Math.exp(-(((py - 111) / 18) ** 2)) +
        0.11 * Math.exp(-(((py - 65) / 17) ** 2));
      px -= (px - sign * 76) * instep;
      const tip = -32 + 0.014 * (Math.abs(px) - 76) ** 2;
      if (py < tip) py += 0.98 * (tip - py);
    }
    if (id === "InnerBottom-Brief" && y < 820) {
      const t = clamp((820 - y) / 20) * clamp((29 - Math.abs(x)) / 16);
      py += (781 - py) * t;
    }
    return { x: px, y: py, z: z + x * yaw + y * tilt, u, v, level: y, lateral: Math.abs(x) };
  });
  // Fit the camera to opaque texels only, including the turned hem and
  // scallops. Bounding the skin itself leaves ankle socks a few pixels high.
  function triangles(fn) {
    for (let k = 0; k < tri.length; k += 3) {
      const a = local[tri[k]], b = local[tri[k + 1]], c = local[tri[k + 2]];
      if (Math.max(a.level, b.level, c.level) < floor ||
        Math.min(a.level, b.level, c.level) > ceiling) continue;
      if (!unitard && Math.min(a.lateral, b.lateral, c.lateral) > 220) continue;
      fn(a, b, c);
    }
  }
  let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
  function include(x, y) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  triangles((a, b, c) => {
    for (let i = 0; i <= 8; i++)
      for (let j = 0; j <= 8 - i; j++) {
        const r = i / 8, s = j / 8, t = 1 - r - s;
        const u = a.u * r + b.u * s + c.u * t, v = a.v * r + b.v * s + c.v * t;
        if (art[(Math.floor(v) * extent + Math.floor(u)) * 4 + 3] > 127)
          include(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t);
      }
  });
  const scale = edge / (1.12 * Math.max(right - left, high - low));
  assert.ok(scale > 0 && Number.isFinite(scale), id);
  for (const p of local) {
    if (!p) continue;
    p.x = edge / 2 + scale * (p.x - (left + right) / 2);
    p.y = edge / 2 - scale * (p.y - (high + low) / 2);
  }
  const depth = new Float32Array(edge * edge).fill(-1000);
  const data = new Uint8Array(edge * edge * 4);
  triangles((a, b, c) => {
    const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
    const det = bx * cy - by * cx;
    if (!det) return;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const x1 = Math.min(edge - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const y1 = Math.min(edge - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - a.x, dy = y + 0.5 - a.y;
      const s = (dx * cy - dy * cx) / det, t = (dy * bx - dx * by) / det;
      const r = 1 - s - t, index = y * edge + x;
      if (s < 0 || t < 0 || r < 0) continue;
      const z = a.z * r + b.z * s + c.z * t;
      if (z <= depth[index]) continue;
      const u = r * a.u + s * b.u + t * c.u, v = r * a.v + s * b.v + t * c.v;
      const k = 4 * (Math.floor(v) * extent + Math.floor(u));
      if (art[k + 3] < 128) continue;
      depth[index] = z;
      const side = Math.abs(x / edge - 0.5);
      const tone = det > 0 ? 0.61 : 1.025 - 0.04 * y / edge - 0.04 * side;
      for (let q = 0; q < 3; q++)
        data[index * 4 + q] = Math.min(255, Math.round(art[k + q] * tone));
      data[index * 4 + 3] = 255;
    }
  });

  // A thin key line reads on both the light and dark rack backgrounds.
  // Catch overhanging edges but avoid a line on the internal UV seams.
  for (let j = 2 * edge; j < depth.length - 2 * edge; j++) {
    const z = depth[j];
    if (z === -1000) continue;
    if (z - Math.min(depth[j - 2], depth[j + 2], depth[j - 2 * edge], depth[j + 2 * edge]) > 36)
      for (let k = 4 * j; k < 4 * j + 3; k++) data[k] *= 0.51;
  }
  return encode({ width: edge, height: edge, data, channels: 4 }, { zlib: { level: 1 } });
}

await mkdir(stage("thumbs/"), { recursive: true });
const browser = await launch();
try {
  const page = await browser.newPage();
  for (const id of ids) {
    const art = decode(await readFile(stage("pieces/" + id + ".png")));
    const source = Buffer.from(tile(id, art.data)).toString("base64");
    const encoded = await page.evaluate(async source => {
      const image = new Image();
      image.src = "data:image/png;base64," + source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, 320, 320);
      const rgba = ctx.getImageData(0, 0, 320, 320).data;
      let cover = 0;
      for (let i = 0; i < 320 ** 2; i++) if (rgba[4 * i + 3] > 127) {
        const x = i % 320, y = Math.floor(i / 320);
        if (Math.min(x, y, 319 - x, 319 - y) < 9) throw Error("Clipped thumbnail");
        cover++;
      }
      if (cover < 5800) throw Error("Small thumbnail");
      return canvas.toDataURL("image/webp", 0.97).split(",")[1];
    }, source);
    const image = Buffer.from(encoded, "base64");
    await writeFile(stage("thumbs/" + id + ".webp"), image);
    console.log(id, image.length, "bytes");
  }
} finally {
  await browser.close();
}
