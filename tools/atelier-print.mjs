// Author a 1024-unit fabric square twice, for the painted surface and the
// three-color dye mask. A swatch is [1-based color index, relative tone].
import { decode, encode } from "fast-png";

const rgb = s => s.slice(1).match(/../g).map(v => parseInt(v, 16));
export function plot(ink, style) {
  const shapes = [];
  function swatch([index, tone = 1]) {
    if (![1, 2, 3].includes(index)) throw Error("Expected a fabric dye region from 1 to 3.");
    const color = rgb(style.colors[index - 1]).map((x, k) => {
      if (ink) return k === index - 1 ? 255 : 0;
      return Math.round(tone < 1 ? x * tone : x + (255 - x) * Math.min(1, (tone - 1) * 0.59));
    });
    return "rgb(" + color.join(",") + ")";
  }
  function panel(d, ...dye) {
    shapes.push('<path d="' + d + '" fill="' + swatch(dye) + '"/>');
  }
  function seam(d, w, zone, tone, dash = "") {
    const mark = dash ? ' stroke-dasharray="' + dash + '"' : "";
    shapes.push('<path d="' + d + '" stroke="' + swatch([zone,tone]) + '" stroke-width="' + w +
      '" fill="none" stroke-linecap="round" stroke-linejoin="round"' + mark + '/>');
  }
  function band(x, y, w, h, zone, tone, r = 0) {
    shapes.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r +
      '" fill="' + swatch([zone,tone]) + '"/>');
  }
  function fade(path, zone, stops, vertical = false) {
    if (ink) return panel(path, zone);
    const key = "g" + shapes.length;
    const axis = vertical ? ' x2="0" y2="1"' : "";
    shapes.push('<defs><linearGradient id="' + key + '"' + axis + '>');
    for (const [offset, value] of stops)
      shapes.push('<stop offset="' + offset + '" stop-color="' + swatch([zone, value]) + '"/>');
    shapes.push('</linearGradient></defs><path d="' + path + '" fill="url(#' + key + ')"/>');
  }
  function dot(x, y, radius, zone, tone) {
    band(x - radius, y - radius, radius * 2, radius * 2, zone, tone, radius);
  }
  function place(x, y, sx, sy, draw) {
    shapes.push('<g transform="translate(' + x + ' ' + y + ') scale(' + sx + ' ' + sy + ')">');
    draw();
    shapes.push("</g>");
  }
  function svg() {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 1024 1024">' +
      shapes.join("") + "</svg>";
  }
  return { panel, seam, band, place, dot, fade, svg };
}

// draw(ink) returns an SVG from plot(ink, { colors: ["#rrggbb", ...] }).
// Paint a base swatch over the square before drawing the seams and panels.
export async function rasterize(page, draw, resolution = 2048, software = false) {
  const outputs = await page.evaluate(async ({ images, size, software }) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    // Chrome's accelerated canvas can round individual color channels
    // inconsistently where fine stitching overlaps a gradient.
    const ctx = canvas.getContext("2d", { alpha: false, ...(software && { willReadFrequently: true }) });
    const result = [];
    for (const svg of images) {
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await img.decode();
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      result.push(canvas.toDataURL("image/png").split(",")[1]);
    }
    return result;
  }, { images: [false, true].map(ink => draw(ink)), size: resolution, software });
  const [art, zones] = outputs.map(base => decode(Buffer.from(base, "base64")));
  const w = resolution, rgb = new Uint8Array(w * w * 3), map = new Uint8Array(w * w);
  for (let i = 0, a = 0, b = 0; i < map.length; i++, a += art.channels, b += zones.channels) {
    const r = zones.data[b], g = zones.data[b + 1], blue = zones.data[b + 2];
    map[i] = r >= g && r >= blue ? 1 : g >= blue ? 2 : 3;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = art.data[a + k];
  }
  // Browser gradients dither on an eight-pixel tile. Collapse only a
  // one-code-point variation within a column. This keeps the full tonal
  // ramp and all antialiased edges without shipping the ordered noise.
  const stride = w * 3;
  for (let y = 0; y + 8 <= w; y += 8)
    for (let i = y * stride; i < (y + 1) * stride; i++) {
      let lo = rgb[i], hi = lo, sum = lo;
      for (let j = 1; j < 8 && hi - lo < 2; j++) {
        const value = rgb[i + j * stride];
        sum += value;
        lo = Math.min(lo, value);
        hi = Math.max(hi, value);
      }
      if (hi - lo === 1) for (let j = 0; j < 8; j++) rgb[i + j * stride] = Math.round(sum / 8);
    }
  const png = (data, channels) => encode({ width: w, height: w, data, channels }, { zlib: { level: 9 } });
  return { color: png(rgb, 3), zone: png(map, 1) };
}
