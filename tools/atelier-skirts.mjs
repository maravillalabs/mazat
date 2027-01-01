// node tools/atelier-skirts.mjs [--write]
// Rebuild the two pattern blocks from dimensions, then print the three
// independent dye channels. No existing skirt meshes or textures are inputs.
import fs from "node:fs";
import { encode } from "fast-png";
import { launch } from "./shirt-review/batch.mjs";
import { plot, rasterize } from "./atelier-print.mjs";
import { styles, overlap, cut, scaleY, v } from "./atelier-skirt-cut.mjs";

import { circuit, rose, tartan, tennis } from "./atelier-skirt-art.mjs";
import { trimInk } from "./atelier-skirt-trim.mjs";

function box(style, { fade, seam, panel, band, place }) {
  const { band: y, depth: h } = style;
  for (let cx = 32; cx <= 992; cx += 60) {
    for (const sign of [-1, 1]) place(cx, 0, sign, 1, () => {
      fade("M15 14H31V320H15Z", 1,
        [[0, 1], [0.29, 1.028], [0.46, 1.056], [0.51, 0.81], [0.75, 0.68], [1, 0.62]]);
      // The fold starts as a stitched-down section. Thin the line where
      // it turns towards the side so it reads as cloth at game distance.
      panel("M22 " + y + "Q22.7 84 22.9 131L24 300L25 300L23.6 84Z", 1, 0.57);
      seam("M20 32V74Q20 78 24 79", 0.81, 1, 1.14, "1.8 1.7");
      seam("M6 32H16", 0.85, 1, 0.74);
      for (const [start, len, tone] of [[-0.1, 22.95, 1], [22.85, 3.85, 0.8], [26.7, 3.5, 0.64]]) {
        band(start, h - 27, len, 2, 2, tone);
        band(start, h - 20.3, len, 8.5, 2, tone);
        band(start, h - 11.8, len, 1.2, 1, tone * 0.63);
      }
    });
  }
  for (const x of [158, 405, 619, 866]) {
    panel("M" + x + " 4l18 0l0 39l-9 9l-9 -9Z", 1, 0.8);
  }
}

function scarf(style, { fade, seam, panel, place }) {
  const { depth: h, band: b } = style;
  const pts = [];
  for (let d = b; d < h + 10; d += 4) pts.push(overlap(d, style) + " " + d);
  const line = "M" + pts.join("L");
  fade(line + "H-3V" + b + "Z", 1, [[0, 1], [0.43, 1], [0.64, 0.89], [1, 0.94]]);
  for (const [x, w, zone, tone] of [
    [7, 12, 1, 0.75], [3, 6, 1, 0.58], [0, 1.7, 2, 0.73], [-5.7, 10, 2, 1.11],
    [-1.6, 1.8, 3, 1], [-11.9, 1.5, 1, 0.62],
  ]) place(x, 0, 1, 1, () => seam(line, w, zone, tone));
  place(-16, 0, 1, 1, () => seam(line, 0.85, 1, 1.23, "2.1 1.6"));
  // Interlocking kite embroidery near the turned end of the panel.
  place(527.2, h - 37, 1, 1, () => {
    panel("M-13 10L-2 -10L18 -10L6 10Z", 2, 1.05);
    panel("M-8 7L0 -7H13L5 7Z", 3, 1);
    panel("M-4 5L2 -5H9L3 5Z", 2, 0.88);
    seam("M-29 10H-18L-6 -10M10 10L21 -10H29", 1.35, 3, 1.15);
    seam("M0 -14L6 -25H14L8 -14M-5 13L-11 24H-18L-12 13", 1.9, 3, 1.1);
  });
  seam("M751 35V320M273 35V320", 1.4, 1, 0.62);
  seam("M754 35V320M270 35V320", 0.9, 1, 1.17, "2 2");
  seam("M0 300H1024", 2.2, 2, 0.81);
  seam("M0 304H1024", 1.7, 3, 1.03);
}

function pencil(style, { fade, seam, panel, band, place }) {
  const { band: b, depth: h } = style;
  for (const s of [1, -1]) place(512, b, s, 1, () => {
    // Two pressed darts, tapering to nothing. Position the hip pockets
    // behind them so the front stays plain under a long blouse.
    for (const x of [108, 364]) {
      panel("M" + (x - 6) + " 0l6 85l6 -85Z", 1, 0.87);
      seam("M" + (x - 6) + " 0l6 84", 0.81, 1, 0.62);
      seam("M" + (x - 9) + " 0l9 84", 0.72, 1, 1.145);
    }
    seam("M240 0Q238 168 240 440", 1.3, 1, 0.63);
    seam("M224 4Q214 63 177 102", 4.8, 1, 0.75);
    seam("M222 4Q212 63 175 102", 1.6, 1, 0.48);
    seam("M218 4Q208 63 171 102", 0.91, 1, 1.19, "2.1 1.5");
    seam("M171 102L180 104", 2, 1, 0.52);
    band(146, 99, 28, 2.5, 1, 0.93);
  });
  // Walking vent at the back. Split the print at the true back seam.
  for (const x of [32, 992]) place(x, 0, 1, 1, () => {
    seam("M0 37V455", 1.5, 1, 0.62);
    seam("M4 39V270L20 282V453", 0.92, 1, 1.16, "2 1.8");
    panel("M0 267L16 280V455H0Z", 1, 0.8);
    fade("M-6 264L9 275V453H-6Z", 1, [[0, 0.94], [0.35, 0.53], [1, 0.89]]);
  });
  band(0, h - 20, 1024, 1.45, 1, 0.83);
  seam("M0 352H1024", 0.9, 1, 1.11, "2.25 1.72");
}

function belt(name, style, { band, fade, seam, panel, place, dot }) {
  const { band: b } = style;
  const pleat = name === "BoxPleat", wrap = name === "Wrap";
  const zone = pleat ? 1 : 2, cy = b / 2, k = wrap ? 620 : 512;
  band(0, -9, 1024, 13 + b, 1, 0.69);
  band(0, -4, 1024, b + 6, 1, 0.8);
  fade("M0 -4H1024V" + b + "H0Z", 1, [[0, 0.78], [0.28, 1.035], [0.89, 1], [1, 0.8]], true);
  if (!pleat) {
    band(0, 5, 1024, b - 8, 1, 0.62);
    fade("M0 4H1024V" + (b - 5) + "H0Z", 2, [[0, 1.18], [0.19, 1.03], [0.81, 1], [1, 0.72]], true);
  }
  for (const y of [pleat ? 4 : 7, b - (pleat ? 4 : 8)]) {
    seam("M0 " + y + "h1024", 0.8, zone, 1.133, "2.6 1.6");
  }
  const loops = pleat ? [166, 414, 628, 876] : wrap ? [169, 370, 732, 860] : [113, 367, 647, 911];
  for (const x of loops) place(x, cy, 1, 1, () => {
    const len = 2 * cy + (pleat ? 9 : 0);
    band(-12, -cy + 2, 26, len, 1, 0.58, 1.5);
    fade("M-11 -" + cy + "h22v" + len + "h-22Z", 1, [[0, 0.71], [0.22, 1.08], [0.88, 1], [1, 0.84]]);
    seam("M-7 -" + (cy - 1) + "v" + (len - 4) + "M7 -" + (cy - 1) + "v" + (len - 4), 0.95, 1, 1.16, "2 1.2");
    if (pleat) {
      band(-9, cy + 2.8, 18, 1.6, 3, 1.03);
      band(-6, cy + 6.4, 12, 1.3, 3, 0.84);
    }
  });
  place(k, cy, 1, 1, () => {
    if (pleat) {
      panel("M-74 -15H27L39 0L27 15H-74Z", 1, 0.85);
      seam("M-73 -11H25L34 0L25 11H-73", 0.9, 1, 1.13, "2.4 1.6");
      band(-15, -1.6, 41, 3, 1, 0.46, 1.5);
      for (const [r, a] of [[10.55, 0.43], [9.25, 1.13], [7.67, 0.8], [5.6, 1.02]]) dot(4, 0, r, 3, a);
      seam("M-2 -4L2 -7L6 -7", 1.3, 3, 1.85);
      return;
    }
    if (style.tabs) {
      for (const x of [53, 80, 107]) dot(x, 0, 2.7, 2, 0.46);
      return;
    }
    const L = wrap ? 36 : 32, h = cy - 6;
    band(-L - 4, -h - 4, 2 * L + 9, h * 2 + 9, 2, 0.53, 7);
    band(-L, -h - 3, 2 * L, 2 * h + 6, 3, 0.7, 5);
    band(-L, -h - 3, 2 * L - 2, 2 * h + 4, 3, 1.12, 5);
    band(-L + 5, -h, 2 * L - 11, 2 * h - 3, 3, 0.72, 2.2);
    band(-L + 6, -h + 1.5, 2 * L - 13, 2 * h - 5, 2, 0.92, 2.2);
    seam("M-29 -12H-10M-31 7V-1M16 10H26", 1.2, 3, 1.9);
    if (wrap) {
      panel("M-24 0L0 -11L24 0L0 11Z", 3, 0.75);
      panel("M-24 0L0 -11L24 0H-24Z", 3, 1.23);
      panel("M-13 0L0 -6L13 0L0 6Z", 1, 1);
      panel("M-13 0L0 -6L13 0Z", 1, 1.41);
    } else {
      seam("M-4 -14V14M-29 0H-3", 4.7, 3, 0.75);
      seam("M-5 -14V10M-28 -1H-6", 2.7, 3, 1.35);
      for (const x of [53, 80, 107]) dot(x, 0, 2.7, 2, 0.46);
    }
  });
}

function design(name, style, ink) {
  const art = plot(ink, style);
  art.band(0, 0, 1024, 1024, 1, 1);
  const draft = style.draft ?? name;
  art.place(0, v(0, style), 1, scaleY(style), () => {
    if (style.race) circuit(style, art);
    else {
      ({ BoxPleat: box, Wrap: scarf, Pencil: pencil, Midi: tartan, Camellia: rose })[draft](style, art);
      if (name === "Club") tennis(style, art);
      else if (draft !== "Camellia") belt(name, style, art);
    }
    art.band(0, style.depth - 1.7, 1024, 32, draft === "Camellia" ? 2 : 1, 0.61);
    art.seam("M0 " + (style.depth - 3.1) + "H1024", 0.88, 1, 1.115, "2.5 1.3");
  });
  if (style.tabs) trimInk(style.race, art);
  return art.svg();
}

function inside(name) {
  // One inset under the band, deliberately ending above the visible hem.
  const start = { BoxPleat: 451, Wrap: 440, Pencil: 428, Midi: 430, Camellia: 443 }[name];
  const end = { BoxPleat: 571, Wrap: 579, Pencil: 611, Midi: 616, Camellia: 572 }[name];
  const data = new Uint8Array(1024 * 1024).fill(255);
  for (let y = start; y < 647 || y < end; ++y)
    for (let x = 0; x < 1024; ++x) {
      const inside = x < 246 || x >= 778 ? y >= 523 && y < end :
        y < 578 || (y < 646 && Math.abs(x - 511.5) < 10.7);
      if (inside) data[1024 * y + x] = 0;
    }
  return encode({ width: 1024, height: 1024, channels: 1, data }, { zlib: { level: 9 } });
}

const base = new URL("../exports/atelier-skirt/", import.meta.url);
const files = [new URL("pieces/", base)];
if (process.argv.includes("--write")) files.push(new URL("../public/library/pieces/", import.meta.url));
for (const folder of files) fs.mkdirSync(new URL("zones/", folder), { recursive: true });
function save(file, data) {
  for (const folder of files) fs.writeFileSync(new URL(file, folder), data);
}
const catalog = { pieces: [], tags: {}, wardrobe: {}, solar: {} };
const browser = await launch();
try {
  const page = await browser.newPage();
  for (const [name, style] of Object.entries(styles)) {
    const id = "Bottoms-" + name, key = id + ".0", map = id + ".png";
    const cover = "Bottoms-" + (style.draft ?? name) + "-cover.png", part = { map };
    const mesh = style.race ? name : style.draft ?? name;
    for (const body of ["Astrid", "Rimor"]) {
      const { bytes, ...stats } = cut(name, body), file = "Bottoms-" + mesh + "-0" + body + ".bin";
      save(file, bytes);
      part[body] = { file, ...stats };
    }
    const { color, zone } = await rasterize(page, ink => design(name, style, ink));
    save(map, color);
    save("zones/" + map, zone);
    save(cover, inside(style.draft ?? name));
    const dyes = ["primary", "secondary", "tertiary"].map((d, i) => ({ key: key + "." + d, color: style.colors[i] }));
    const family = style.draft || name === "BoxPleat" ? { family: "Bottoms-BoxPleat" } : {};
    catalog.pieces.push({ id, slot: "Bottoms", ...family, label: style.label, nativeCut: style.fall ?? true, flared: name !== "Pencil", layers: [], mask: [cover],
      parts: [part], dyes, zone: { key, file: "zones/" + map } });
    catalog.wardrobe[id] = [style.label];
    catalog.tags[id] = style.tags;
    catalog.solar[map] = "pieces/" + map;
    console.log(id, part.Astrid.n, "vertices", part.Astrid.count / 3, "triangles");
  }
} finally {
  await browser.close();
}
for (const [key, data] of Object.entries(catalog))
  fs.writeFileSync(new URL(key + ".json", base), JSON.stringify(data, null, 2) + "\n");
