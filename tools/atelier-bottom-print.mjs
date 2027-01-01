// All tailoring artwork is drafted against the new unwrapped front and back.
import { plot, rasterize } from "./atelier-print.mjs";
import { atlas, patterns } from "./atelier-bottom-cut.mjs";
import { recon } from "./atelier-bottom-camo.mjs";
import { track, breeches, puff } from "./atelier-bottom-detail.mjs";
import { field, cargoPocket, patrol } from "./atelier-bottom-field.mjs";

function print(name, pat, ink) {
  const art = plot(ink, pat);
  const { band, place } = art;
  const length = pat.top - pat.hem;
  const cut = pat.base ?? name;
  const design = {
    Denim: denim, Tailored: formal, Turnup: turnup, Sport: sport, Flex: flex, Wide: palazzo, Pedal: cycling,
    Track: track, Breeches: breeches, Puff: puff, Field: field,
  }[cut];
  band(0, 0, 1024, 1024, 1, 1);
  for (const front of [true, false]) {
    const cx = front ? atlas.front : atlas.rear;
    for (const side of [-1, 1])
      place(cx, atlas.top, side, 1, () => {
        const block = { ...art, name: cut, finish: name, front, side, length, waist: pat.band, hem: length - pat.roll };
        if (!pat.stretch && cut !== "Breeches" && cut !== "Puff") woven(block);
        if (name === "TailoredCheck") windowpane(block);
        design(block);
        if (name === "Patrol") patrol(block);
      });
    if (front) place(cx, atlas.top, 1, 1, () => closure(cut, art));
  }
  fittings(cut, art);
  if (cut === "Field") cargoPocket(art);
  return art.svg();
}

export async function fabric(page, name, pat) {
  if (name === "Recon")
    return recon(await rasterize(page, ink => print("Field", patterns.Field, ink)));
  return rasterize(page, ink => print(name, pat, ink));
}

// The selvedge, waistband and hem use continuous lines on both panels.
// Highlights are short and local. Larger light and shade bands come from
// the toon material and the actual folds of each garment.
function woven({ name, front, band, seam, fade, panel, waist, length, hem }) {
  const blue = name === "Denim", wide = name === "Wide", pressed = name === "Tailored";
  const x = blue ? 1.12 : 1.04;
  const stops = front
    ? [[0, 0.874], [0.215, 0.99], [0.426, x], [0.59, x], [0.8, 1], [1, 0.89]]
    : [[0, 0.84], [0.25, 0.97], [0.54, 1.01], [0.8, 0.97], [1, 0.88]];
  fade("M0 -8H252V" + (length + 9) + "H0Z", 1, stops);
  if (pressed || wide) {
    const start = front ? (wide ? 132 : 54) : 248;
    const pleat = "M109 " + start + "L" + (wide ? 150 : 135) + " " + (length + 4) + "H109Z";
    fade(pleat, 1, [[0, wide ? 0.925 : 0.899], [0.38, 0.964], [1, 1]]);
    fade("M109 " + start + "L109 " + (length + 4) + "H91Z", 1, [[0, 1.02], [1, 1.122]]);
    seam("M109 " + start + "V" + length, 1.28, 1, wide ? 0.89 : 0.8);
  } else {
    // A very shallow leg wash and a pair of tapered roller marks.
    panel("M27 153Q42 144 100 142L62 146L77 147Z", 1, 0.914);
    panel("M32 158Q69 152 90 154L56 157Z", 1, 1.066);
    panel("M204 108Q172 116 143 144Q175 121 203 114Z", 1, 0.93);
    if (front && blue) {
      fade("M44 407L131 437L72 425L80 428Z", 1, [[0, 0.931], [0.47, 0.881], [1, 1.073]]);
      panel("M75 479L149 452L99 479L112 470Z", 1, 1.01);
      panel("M91 749L189 783L129 770L149 772Z", 1, 0.949);
      panel("M42 792Q80 776 124 779L63 786Z", 1, 1.107);
    }
  }
  const line = "M0 " + waist + "V" + hem;
  seam(line, wide ? 1.4 : 2.25, 1, wide ? 0.74 : 0.47);
  if (blue) {
    seam("M4 " + waist + "V" + hem, 1.12, 1, 1.27, "3.8 2.3");
    if (!front) seam("M8 42V" + hem, 1.27, 1, 1.21, "3.8 2.3");
  }
  band(232, waist, 18, hem - waist, 1, pressed ? 0.93 : 0.795);
  seam("M238 " + waist + "V" + hem, 2, 1, 0.47);
  seam("M231 " + waist + "V" + hem, blue ? 1.55 : 1.1, 1, blue ? 1.32 : 1.08, "3.2 2.1");
  const zone = name === "Turnup" ? 2 : 1;
  const trim = wide ? 2 : 1;
  band(0, -9, 251, waist + 9, trim, 0.982);
  band(0, 0, 251, 2.8, trim, 0.55);
  band(0, 1.5, 251, 1.4, trim, 1.22);
  band(0, waist - 1.5, 251, 3.5, trim, 0.46);
  band(0, waist + 2, 251, 2.15, 1, 0.84);
  seam("M0 " + (waist - 5.25) + "H246", 1.27, trim, 1.24, "3 2");
  const h = length - hem;
  fade("M0 " + hem + "H251V" + (length + 10) + "H0Z", zone,
    [[0, 0.87], [0.214, 1], [0.74, 1.022], [1, 0.768]], true);
  band(0, hem - 0.7, 251, 1.8, zone, name === "Turnup" ? 0.45 : 0.73);
  band(0, length - 2, 251, 10, zone, 0.58);
  seam("M0 " + (hem + h * 0.27) + "H247", 1.4, zone, 1.23, "3.4 2.3");
  if (h > 14) seam("M0 " + (length - 4.5) + "H248", 1.2, zone, 0.72, "3.3 2.5");
  seam("M238 " + hem + "V" + length, 1.6, zone, 0.53);
}

function rivet({ dot, band }, x, y, radius = 3) {
  dot(x, y + 0.9, radius + 1.1, 1, 0.42);
  dot(x, y, radius, 3, 0.71);
  dot(x, y - 0.46, radius * 0.79, 3, 1.05);
  band(x - radius * 0.6, y - radius * 0.57, radius, 1.1, 3, 1.85, 0.46);
}

function denim(art) {
  const { front, side, band, seam, panel, fade, place } = art;
  const thread = d => seam(d, 1.42, 1, 1.375, "3.55 2.1");
  const outline = d => seam(d, 2.1, 1, 0.445);
  if (front) {
    const scoop = "M101 41C111 90 148 100 225 107";
    panel(scoop + "L238 108V40Z", 1, 0.835);
    if (side < 0) {
      const coin = "M152 63L211 57L217 104L154 96Z";
      panel(coin, 1, 1.05);
      outline(coin);
      thread("M157 67L208 62L213 101M156 71L208 66");
      rivet(art, 203, 62, 2.1);
    }
    seam(scoop, 5.4, 1, 0.69);
    outline(scoop);
    thread("M96 43C106 93 145 105 225 111M91 44C101 97 142 109 225 116");
    rivet(art, 100, 47);
    rivet(art, 220, 107);
    seam("M226 42V" + art.hem, 1.07, 1, 1.27, "3.4 2.35");
  } else {
    const join = "M0 95Q116 68 237 55";
    panel(join + "V40H0Z", 1, 0.91);
    outline(join);
    thread("M0 89Q116 62 237 49M0 100Q116 73 237 60");
    // A shallow chevron gusset gives the patch a folded lower corner.
    const pocket = "M43 112L171 94L184 173L126 211L59 194Z";
    place(1.6, 2, 1, 1, () => seam(pocket, 4.25, 1, 0.628));
    fade(pocket, 1, [[0, 0.953], [0.57, 1.048], [1, 0.945]]);
    outline(pocket);
    thread("M49 117L167 100L179 171L125 206L64 190ZM49 123L166 106");
    const welt = "M53 143L115 164L178 125";
    seam(welt, 3.05, 1, 0.779);
    thread("M52 139L115 160L177 121M53 146L115 167L178 128");
    thread("M67 186L125 201L174 169");
    rivet(art, 48, 115, 2.6);
    rivet(art, 167, 99, 2.6);
  }
  // A raised strap carries its own punched holes and burnished edges.
  fade("M0 5H250V35H0Z", 2, [[0, 0.63], [0.09, 1.102], [0.28, 1.012], [0.83, 0.95], [1, 0.61]], true);
  seam("M0 9H241M0 31H241", 0.94, 2, 1.274, "2.8 2.1");
  seam("M0 5H241M0 35H241", 1.65, 2, 0.412);
  if (side < 0 && front)
    for (const x of [48, 105, 132, 157, 182]) {
      art.dot(x, 20.8, 2.7, 2, 1.39);
      art.dot(x, 20, 2.45, 2, 0.23);
    }
  if (side > 0 && !front) {
    band(31, 3, 67, 34, 2, 0.52, 1.1);
    band(32, 4, 65, 32, 2, 1.32, 0.8);
    seam("M35 7H94V33H35Z", 1, 2, 0.81, "2 1.5");
  }
}


// Match the checks at the outseams. The rise turns down under the saddle
// in a short run of rows. Offset the first warp stripe there so its woven
// line stays straight over the hip when the panel rounds into the inseam.
function windowpane({ front, waist, hem, band, seam, panel }) {
  const pitch = atlas.half / 3;
  const bend = front
    ? [[196, 0], [213, 3], [221, 6], [229.3, 9], [231, 27], [241, 26], [292, 22]]
    : [[169, 0], [192, 1], [213, 5], [221, 9], [229.3, 16], [231, 22], [274, 20]];
  const turns = [[waist + 3, 0], ...bend, [358, 16], [458, 7], [576, 1], [hem - 1, 0]];
  const warp = (x, y) => {
    if (x > 0) return (x + 0.5) * pitch;
    const i = turns.findIndex(p => p[0] >= y);
    if (i < 1) return pitch / 2;
    const [a, b] = turns[i - 1], [c, d] = turns[i];
    return pitch / 2 + b + (d - b) * (y - a) / (c - a);
  };
  const stripe = [
    [-11, 20, 1, 0.952], [-6.9, 10.4, 1, 0.918], [-7, 1.5, 1, 0.819],
    [-1.2, 2.6, 2, 1.066], [1.4, 1.26, 1, 1.169], [5.35, 1.68, 3, 1.075],
  ];
  const yarn = (x, y, h, offset, w, region, tone) => {
    const rows = [y, ...turns.map(p => p[0]).filter(t => t > y && t < y + h), y + h];
    const line = extra => rows.map(t => [warp(x, t) + offset + extra, t].join(" "));
    panel("M" + line(0).concat(line(w).reverse()).join("L") + "Z", region, tone);
  };
  for (let x = 0; x < 3; x++)
    for (const thread of stripe) yarn(x, waist + 3, hem - waist - 4, ...thread);
  for (let y = waist + 15; y + 9 < hem; y += 54) {
    for (const [offset, w, region, tone] of stripe)
      band(0, y + offset * 0.9, 236, w * 0.9, region, tone);
    for (let x = 0; x < 3; x++) {
      yarn(x, y - 6.2, 9.4, -6.9, 10.4, 1, 0.843);
      yarn(x, y - 9.7, 17.6, -1.2, 2.6, 2, 0.97);
      yarn(x, y - 1.08, 2.35, -6.9, 10.4, 2, 0.98);
      yarn(x, y - 9.7, 17.6, 5.35, 1.68, 3, 0.935);
      yarn(x, y + 4.8, 1.51, -6.9, 10.4, 3, 0.99);
    }
  }
  seam("M109 140V" + hem, 1.24, 1, 0.806);
  seam("M111 153V" + hem, 1.06, 1, 1.119);
  seam("M234 35V" + hem, 1.73, 2, 0.94);
}

// Pressed slacks. The tab front and two waist adjusters leave a clean
// uninterrupted crease instead of a belt.
function formal(art) {
  const { front, side, seam, panel, band, fade } = art;
  if (front) {
    const pleat = "M91 35L110 35V165L102 97Z";
    fade(pleat, 1, [[0, 1.07], [0.7, 0.87], [1, 0.627]]);
    seam("M108 35L109 156", 1.2, 1, 0.64);
    const slash = "M158 35Q185 101 231 143";
    seam(slash, 7.3, 1, 0.72);
    seam(slash, 3.25, 2, 0.831);
    seam("M154 37Q182 105 227 147", 1.1, 1, 1.185, "2.9 2.3");
    seam("M222 145L233 137M153 41L164 36", 2.77, 2, 1);
    band(143, 9.2, 98, 17.3, 2, 0.52, 1.6);
    const flap = "M145 16L155 9H247V24H155Z";
    panel(flap, 2, 1.046);
    seam("M193 12H155L149 16L155 21H192", 1.3, 2, 1.34, "2.5 2");
    rivet(art, 158, 16.6, 2.6);
    if (side > 0) seam("M28 17H48", 2.2, 2, 0.4);
  } else {
    band(215, 9.2, 31, 16, 2, 1);
    seam("M215 10V24", 2, 2, 1.3);
    seam("M87 35L103 96L99 36", 1.26, 1, 0.668);
    const cut = "M48 109L174 96";
    seam(cut, 13, 1, 0.58);
    seam(cut, 10.5, 2, 1.038);
    seam("M49 111L173 98", 1.88, 2, 1.36);
    seam("M49 108L173 95", 2, 2, 0.65);
    seam("M51 117L174 104", 1, 1, 1.105, "3 2");
    rivet(art, 111, 119, 4.1);
    seam("M111 113V124", 1.12, 2, 0.53);
  }
}

function turnup(art) {
  const { front, seam, panel, band, place, fade, hem } = art;
  const thread = path => seam(path, 1.47, 2, 1.07, "3.47 2.42");
  if (front) {
    const entry = "M137 38Q163 94 226 116";
    seam(entry, 3.17, 1, 0.595);
    seam("M133 39Q158 97 225 120", 1.25, 1, 1.166, "3.2 2.1");
  } else {
    seam("M94 38L107 96L100 38", 1.43, 1, 0.762);
    const pocket = "M43 103L175 92L182 192L160 211L79 217L54 201Z";
    place(0.8, 1.45, 1, 1, () => seam(pocket, 3.7, 1, 0.701));
    panel(pocket, 1, 0.95);
    thread("M49 109L169 98L176 190L157 206L82 212L60 198Z");
    const flap = "M41 104L176 93L179 119L113 140L46 130Z";
    seam(flap, 3.9, 1, 0.624);
    fade(flap, 1, [[0, 1.11], [1, 0.98]], true);
    thread("M46 106L172 98L174 116L114 136L50 127Z");
    rivet(art, 113, 126, 5);
  }
  band(0, hem - 6, 246, 5, 1, 0.743);
  band(0, hem + 1, 246, 2.7, 2, 1.234);
  if (front) {
    const tab = "M187 " + (hem - 12) + "h24v35l-12 6-12-6Z";
    seam(tab, 3.2, 1, 0.519);
    panel(tab, 1, 1.025);
    rivet(art, 199, hem + 15, 4.8);
  }
}

function palazzo(art) {
  const { front, seam, panel, band, length, fade } = art;
  // A navy braid travels all the way down the outseam. The hem is blind
  // stitched, leaving the volume and the folds to carry the silhouette.
  band(216, 51, 32, length - 50, 2, 0.94);
  band(225, 51, 4.7, length - 53, 2, 1.095);
  band(208, 51, 3.6, length - 55, 2, 0.963);
  band(212.4, 51, 2, length - 55, 1, 0.85);
  band(0, 43, 248, 2.45, 3, 1.03);
  band(0, 6.6, 248, 1.95, 3, 1);
  if (front) {
    const fall = "M126 54Q115 92 109 157";
    seam(fall, 3.9, 1, 0.846);
    seam(fall, 1.6, 1, 0.663);
    seam("M119 56Q108 95 103 154", 1.32, 1, 0.806, "3.3 2.54");
    seam("M174 55L207 168", 3.25, 1, 0.629);
    seam("M169 56L202 167", 1.25, 1, 0.74, "2.7 2.1");
    seam("M197 167L211 163", 3.8, 2, 0.91);
    for (const [x, y] of [[96, 29], [92, 78], [81, 125]]) {
      seam("M" + (x - 15) + " " + y + "h28", 2, y < 50 ? 2 : 1, 0.61);
      art.dot(x, y + 1.1, 10.5, y < 50 ? 2 : 1, 0.79);
    }
  } else {
    seam("M0 2V52", 1.58, 2, 0.5);
    seam("M91 55L111 160L103 55", 1.7, 1, 0.77);
    band(45, 110, 140, 14, 1, 0.792, 1.2);
    band(47, 111, 136, 4, 2, 0.89);
    band(47, 116, 136, 6, 1, 0.972);
  }
}

// Running shorts use the stretch saddle with a raised, piped outseam.
function sport(art) {
  const { front, side, seam, band, panel, fade, place, hem, length } = art;
  fade("M0 27H251V" + (length + 8) + "H0Z", 1,
    [[0, 0.89], [0.19, 0.984], [0.49, 1.087], [0.7, 1.023], [1, 0.867]]);
  // Binding on the wrap and contrast insert meet continuously at the hem.
  const wrap = front ? "M221 35Q222 198 146 268Q138 275 121 280" :
    "M182 36Q192 113 172 190Q143 264 108 281";
  fade(wrap + "H248V34Z", 2, [[0, 0.833], [0.55, 1.091], [1, 0.99]]);
  seam(wrap, 9.5, 2, 0.67);
  seam(wrap, 6, 3, 1.02);
  if (front) {
    seam("M229 36Q229 212 157 270L141 282", 2.5, 1, 1.14);
    seam("M192 36C193 63 176 92 172 131", 2.2, 1, 0.694);
    seam("M188 36C189 63 172 91 168 131", 1.23, 1, 1.168);
    if (side < 0) {
      // Three small open ventilation bars set in the wrap binding.
      for (let i = 0; i < 3; i++)
        seam("M" + (199 - i * 4) + " " + (211 + i * 9) + "l25 -5", 2.52, 3, 0.874);
    }
  } else {
    const yoke = "M0 89Q91 81 181 39";
    panel(yoke + "L0 34Z", 1, 0.941);
    seam(yoke, 2.05, 1, 0.71);
    seam("M0 93Q93 85 181 43", 1.39, 1, 1.12);
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 3; j++)
        art.dot(203 + 7 * j + (i % 2) * 3.5, 93 + i * 7, 1.26, 2, 1.279);
  }
  seam("M0 37V" + hem, 1.6, 1, 0.654);
  seam("M0 " + (hem - 1.3) + "H250", 2.25, 2, 0.73);
  band(0, hem - 0.45, 250, 12, 3, 1);
  band(0, length - 1.7, 250, 9, 3, 0.63);
  band(0, hem + 1, 249, 1.5, 3, 0.78);
  band(0, -8, 250, 45, 2, 1.081);
  for (let x = 3; x <= 242; x += 6) {
    const d = Math.sin(x * 0.2);
    seam("M" + x + " 1l" + d + " 34", 1.47, 2, 0.758);
  }
  for (const y of [1, 6, 31, 36]) {
    band(0, y, 247, 1.1, 2, 0.536);
    band(0, y + 1.1, 247, 1.12, 2, 1.157);
  }
  if (front) {
    art.dot(17, 18, 5.75, 2, 0.456);
    art.dot(17, 18, 4.6, 3, 0.822);
    art.dot(17, 18, 3, 2, 0.33);
    const cord = side === 1
      ? "M17 18Q7 18 1 23Q21 37 26 54L30 67"
      : "M17 18Q8 19 1 25C24 37 17 59 6 80";
    place(1, 1.6, 1, 1, () => seam(cord, 6.1, 1, 0.551));
    seam(cord, 5.25, 3, 0.746);
    seam(cord, 3.34, 3, 1.2);
    const tip = side === 1 ? "M28 61L31 68" : "M9 75L5 82";
    seam(tip, 6.5, 2, 0.552);
    seam(tip, 4.42, 2, 1.26);
  }
}

function flex({ front, side, seam, panel, band, fade, length, hem }) {
  // The long curved saddle panel follows the natural transition between
  // the two sides of the shin. Only side piping and ankle tabs reflect.
  const panelEdge = front
    ? "M198 58C214 163 190 251 152 332C128 381 158 417 182 489Q218 628 104 829"
    : "M170 62Q118 205 165 356Q205 453 147 562T127 839";
  fade("M0 -10H251V" + (length + 8) + "H0Z", 1, [[0, 0.888], [0.32, 1.023], [0.54, 1.061], [1, 0.898]]);
  fade(panelEdge + "H251V40Z", 2, [[0, 0.818], [0.56, 1.065], [1, 0.868]]);
  seam(panelEdge, 2.72, 1, 0.73);
  seam(panelEdge, 1.02, 2, 1.45, "3 2");
  if (front) {
    seam("M208 62C226 154 192 257 173 305", 4.5, 3, 1);
    panel("M171 304L181 284L161 338Z", 3, 0.998);
    const ankle = "M230 593L230 655L127 807Q181 692 230 593Z";
    panel(ankle, 3, 1.01);
    seam("M183 792L172 808M202 765L190 782", 4.7, 3, 0.897);
    seam("M0 62V199Q0 245 38 292Q56 318 18 412Q2 445 0 510", 1.54, 1, 0.725);
  } else {
    const yoke = "M0 110Q61 77 171 64";
    panel(yoke + "V55H0Z", 2, 0.827);
    seam(yoke, 2.8, 1, 0.789);
    seam("M0 114Q61 81 170 68", 1.24, 1, 1.13);
    seam("M0 111V385", 1.8, 1, 0.58);
    panel("M157 559Q196 472 179 377L217 491L182 634Z", 1, 0.915);
    seam("M216 494L183 634", 4.3, 3, 1.05);
    seam("M151 640L215 819", 1.9, 2, 1.192);
  }
  // Flatlock stitches on the waistband. The crossed front wraps to the
  // high hip. A shallow zip pocket at the back holds a key.
  fade("M0 -9H250V62H0Z", 2, [[0, 1.13], [0.42, 1.023], [1, 0.966]]);
  if (front) {
    panel("M0 39Q71 37 240 4V63H0Z", 1, 1.014);
    panel("M0 58Q82 42 238 36V63H0Z", 2, 0.91);
    seam("M0 58Q82 42 238 36", 1.4, 2, 1.23);
  } else {
    band(0, 24, 80, 11, 1, 0.834, 1.4);
    seam("M0 29H78", 1.32, 1, 1.39, "1.35 1.72");
    if (side === 1) {
      band(63, 24, 8, 15, 3, 0.884, 2);
      band(66, 25, 2.32, 6.8, 3, 0.57, 1);
    }
  }
  seam("M0 2H242M0 62H242M0 " + hem + "H246", 2.4, 1, 0.63);
  seam("M0 6H242M0 66H242M0 " + (hem + 3.8) + "H246", 1.36, 2, 1.19, "2.7 1.98");
  band(0, hem + 2, 250, 15, 1, 0.926);
  band(0, length - 2, 250, 8, 1, 0.636);
}

function cycling({ front, side, waist, length, hem, band, fade, panel, seam }) {
  // Cut the contrast piece in one sweep from the waist to the gripper.
  const edge = front
    ? "M218 51C215 117 200 147 165 220Q132 290 119 377"
    : "M173 51Q123 116 159 224Q183 306 184 377";
  fade("M0 -8H250V409H0Z", 1, [[0, 0.884], [0.41, 1.032], [0.56, 1.052], [1, 0.875]]);
  fade(edge + "H250V48Z", 2, [[0, 0.801], [0.51, 1.085], [0.89, 0.97], [1, 0.804]]);
  seam(edge, 3.21, 1, 0.656);
  seam(edge, 1.2, 2, 1.168, "2.86 1.93");
  if (front) {
    seam("M228 50C224 120 209 157 177 220Q149 274 141 331", 3.9, 3, 0.983);
    panel("M139 329L145 313L135 361Z", 3, 0.957);
    seam("M0 54V201Q0 208 18 232Q43 263 26 310L0 370", 1.92, 1, 0.673);
    seam("M2 211Q45 252 35 297", 1.08, 1, 1.088, "3 2");
    seam("M158 376Q163 325 201 297L244 269", 2.27, 2, 0.781);
    seam("M164 376Q169 325 202 301L244 273", 1.12, 2, 1.183);
  } else {
    const arch = "M0 103Q81 96 163 66";
    panel(arch + "L172 49H0Z", 1, 0.96);
    seam(arch, 2.5, 1, 0.709);
    seam("M0 108Q81 101 160 72", 1.16, 1, 1.21, "3 2");
    seam("M0 103V376", 1.68, 1, 0.721);
    seam("M184 324L245 284", 2.16, 2, 0.791);
    seam("M184 331L245 290", 1.28, 2, 1.19);
    if (side > 0) {
      seam("M196 333L232 310", 4.3, 3, 1.078);
      seam("M199 340L231 319", 2.93, 3, 0.922);
    }
  }
  // Soft knit waist, rear key pocket and the flat double-needle hem.
  fade("M0 -10H247V51H0Z", 1, [[0, 0.778], [0.29, 1.076], [1, 0.942]], true);
  if (!front) {
    band(0, 19, 58, 11, 1, 0.663, 1);
    seam("M0 24H56", 1.48, 2, 1.194, "1.8 1.65");
    if (side === -1) band(49, 23, 6.5, 13, 3, 1.01, 2.1);
  }
  band(0, hem, 248, length - hem + 10, 1, 0.872);
  band(0, length - 8, 248, 3.1, 3, 1);
  for (const y of [2, waist, hem, length - 2]) {
    band(0, y - 1, 248, 2.21, 1, 0.638);
    band(0, y + 1.17, 248, 1.26, 1, 1.079);
  }
  for (const y of [waist - 4, hem + 4, hem + 8])
    seam("M0 " + y + "H244", 1.13, 1, 1.17, "3.12 2.2");
}

function closure(name, { panel, seam, band, dot }) {
  if (name === "Sport") {
    dot(0.5, 23, 7.7, 2, 0.755);
    band(-6, 18, 12, 10, 3, 0.778, 3);
    seam("M-3 25L3 19M1 26L5 23", 2.76, 3, 1.16);
    return;
  }
  if (!["Denim", "Tailored", "Turnup"].includes(name)) return;
  const denim = name === "Denim", dress = name === "Tailored";
  const y = dress ? 34 : 40;
  seam("M1 " + y + "V159", 2.18, 1, 0.47);
  seam("M30 " + y + "V126Q29 155 1 159", 1.86, 1, 0.565);
  seam("M34 " + y + "V127Q32 160 2 163", 1.26, 1, 1.246, "3.17 2.18");
  if (denim) {
    seam("M39 41V125Q36 164 5 168", 1.28, 1, 1.28, "3.24 2.1");
    panel("M34 8H143L158 19L144 34H34Z", 2, 1.046);
    seam("M34 7H143L158 19L144 34H34", 1.8, 2, 0.56);
    seam("M37 10H141L153 19L142 31H37", 1.18, 2, 1.318, "3 2.2");
    band(-34, 5, 72, 31, 2, 0.806, 5);
  } else if (dress) {
    panel("M0 1H53L65 17L53 33H0Z", 1, 1.073);
    seam("M0 1H53L65 17L53 33H0", 1.9, 1, 0.54);
    seam("M10 4H51L60 17L51 30H10", 1.18, 1, 1.197, "2.7 2.22");
    seam("M26 17H46", 2.5, 2, 0.664);
  } else {
    seam("M19 2Q33 19 18 36M-16 18H15", 2.6, 1, 0.581);
  }
}

function fittings(name, { fade, seam, dot, band }) {
  if (["Sport", "Flex", "Pedal", "Track"].includes(name)) return;
  // Belt loops. Shared on both sides, independent from the webbing dye.
  fade("M12 926H53V1018H12Z", 1, [[0, 0.535], [0.22, 0.905], [0.49, 1.102], [0.76, 1], [1, 0.52]]);
  seam("M26 934V1005M42 934V1005", 1.4, 1, 1.33, "3.2 2.01");
  seam("M22 938H46M22 1002H46", 2.51, 1, 0.747);
  // Horizontal and diagonal facets on brushed brass and steel.
  fade("M60 925H185V1015H60Z", 3,
    [[0, 0.459], [0.15, 1.23], [0.38, 0.86], [0.52, 1.19], [0.86, 0.718], [1, 0.58]], true);
  seam("M73 938H167M76 993H172", 2.8, 3, 1.78);
  seam("M82 951L100 932M121 950L142 932M156 1005L174 986", 6.7, 3, 1.408);
  seam("M135 959H164M129 979H178", 3.21, 3, 0.68);
  band(189, 930, 72, 76, 3, 0.41);
  dot(224, 968, 25.5, 3, 1.03);
  dot(224, 968, 21.27, 3, 0.66);
  dot(224, 968, 18.5, 3, 1.09);
  seam("M205 956Q216 942 235 949", 3.63, 3, 1.73);
  seam("M210 961L227 954M214 968L235 957", 3.67, 3, 1.51);
  seam("M210 976Q222 990 239 975", 3.8, 3, 0.788);
  if (name === "Turnup" || name === "Tailored") {
    for (const x of [-1, 1]) for (const y of [-1, 1]) dot(224 + 6 * x, 968 + 5 * y, 2.75, 3, 0.38);
    seam("M218 963L230 973M218 973L230 963", 2.11, 1, 1.13);
  }
}
