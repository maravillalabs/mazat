// Service finish for the pilot's shared coverall. Coordinates above the
// waist follow the shirt atlas. Leg heights below it are millimetres.
function tailor({ seam, band, dot }) {
  function fell(path, width = 1.5) {
    seam(path, width + 0.6, 1, 0.77);
    seam(path, width * 0.72, 1, 1.13, "1.83 2.09");
  }
  function zip(path, width) {
    seam(path, width + 1.5, 1, 0.75);
    seam(path, width, 2, 1.06);
    seam(path, width * 0.24, 2, 1.27);
    seam(path, width * 0.23, 2, 1.51, "1.32 2.21");
  }
  function slider(x, y, w = 1) {
    band(x - 3.5*w, y - 2*w, 7*w, 6*w, 2, 0.84, w);
    band(x - 2.7*w, y - 2*w, 5.4*w, 4*w, 3, 0.82, w);
    band(x - 0.9*w, y - w, 1.8*w, 5*w, 3, 1.53, w);
    band(x - 2.1*w, y + 2*w, 4.2*w, 8.6*w, 3, 0.98, w);
    band(x - 1.1*w, y + 5*w, 2.2*w, 3.7*w, 2, 0.94, 0.6*w);
  }
  function snap(x, y, r) {
    dot(x, y, r * 1.34, 2, 0.71);
    dot(x, y, r, 3, 0.82);
    dot(x - r * 0.12, y - r * 0.17, r * 0.74, 3, 1.05);
    dot(x - r * 0.33, y - r * 0.43, r * 0.21, 3, 1.68);
  }
  return { fell, zip, slider, snap };
}

export function flierTop(art) {
  const { place, seam, panel, fade, band } = art;
  const { fell, zip, slider, snap } = tailor(art);
  // The raised lip uses just the first 9 units of collar height.
  band(0, 0, 1024, 35, 2, 0.94);
  band(0, 9, 1024, 17, 1, 0.93);
  seam("M0 11H1024M0 25H1024", 0.86, 1, 1.13, "2 1.4");
  band(505, 4, 14, 31, 2, 0.9, 2);
  panel("M477 11H575L583 13L575 15H477Z", 2, 1.13);
  place(553, 13, 7, 1, () => snap(0, 0, 1.32));

  for (const side of [-1, 1]) {
    place(256, 0, side, 1, () => {
      // A soft shoulder yoke and inset slant-entry breast pocket.
      const yoke = "M0 101Q76 107 144 92Q181 85 247 109";
      fade(yoke + "V35H0Z", 1, [[0, 1.05], [1, 0.9]]);
      fell(yoke, 1.12);
      panel("M98 47L116 36H247L245 55H147L126 62Z", 1, 0.82);
      seam("M105 46L126 57L148 52H242", 1.21, 1, 1.12, "2 1.75");
      snap(120, 48, 2.91);
      fade("M36 133L139 152L136 185L119 196L36 179Z", 1,
        [[0, 1.035], [0.81, 1.018], [1, 0.93]]);
      fell("M36 139V179L119 196L136 184L139 158", 1.26);
      zip("M36 134L138 153", 4.38);
      seam("M33 130L142 150", 0.94, 1, 1.17);
      place(43, 135, 1.23, 0.74, () => slider(0, 0));
      if (side > 0) {
        panel("M49 116L110 123L109 130L48 123Z", 2, 1.12);
        seam("M53 118L106 124", 0.84, 2, 1.37, "1.7 1.48");
      }
      const gusset = "M247 124L208 143Q188 209 161 246L180 289H247Z";
      fade(gusset, 2, [[0, 1.15], [1, 1.02]]);
      fell("M240 124L204 142Q184 208 156 245L174 287", 1.19);
      // Twin darts draw the upper shell into the waist.
      fell("M32 188Q48 229 38 278", 1.23);
      seam("M134 207Q101 251 98 283", 1.45, 1, 0.82);
      seam("M127 222Q105 253 103 278", 1.1, 1, 1.12);
    });
    place(768, 0, side, 1, () => {
      const yoke = "M0 108Q93 113 154 96Q193 85 247 91";
      fade(yoke + "V35H0Z", 1, [[0, 1.07], [1, 0.9]]);
      fell(yoke);
      panel("M246 124L213 139L178 210L161 246L180 289H246Z", 2, 1.09);
      panel("M140 100L155 97L136 204L103 267L111 221Z", 1, 0.82);
      fell("M134 103L105 214L97 273");
      fell("M153 103L132 202L108 259", 1.19);
      seam("M144 114L120 209", 1.6, 1, 1.12);
      panel("M239 239L145 251L132 263L239 253Z", 2, 1.06);
      seam("M232 242L149 254L141 259L232 250Z", 0.85, 2, 1.34, "2 1.62");
    });
  }
  fell("M768 111V286", 1.15);
  band(752, 85, 32, 10, 2, 0.91, 2);
  band(754, 85, 28, 7, 1, 1.04, 1);
  seam("M758 86V91M778 86V91", 1.38, 1, 0.74);
  band(248, 70, 16, 220, 1, 0.89);
  zip("M256 70V287", 6);
  seam("M249 82V284M263 82V284", 0.92, 1, 1.14, "2 1.6");
  place(256, 91, 1.5, 1, () => slider(0, 0));

  // The two sleeve halves meet across their top edge. Carry the utility
  // pocket and adjustable wrist band over the seam without doubling them.
  for (const back of [false, true]) place(back ? 512 : 0, 301, 1, 1, () => {
    const cap = "M0 -6H59L89 72L71 148H0Z";
    fade(cap, 1, [[0, 0.86], [1, 1.03]]);
    fell("M61 -1L88 72L72 146");
    if (back) {
      panel("M228 51L260 7H321L370 63L336 119L255 127L226 93Z", 1, 0.88);
      seam("M233 51L262 12H318L365 63L333 114L258 122L231 91Z", 1.45, 1, 0.69, "2 1.7");
      seam("M267 18L280 58M314 18L304 58M267 111L283 83M317 109L302 84", 1.5, 1, 0.73);
    } else {
      seam("M242 37L272 65L271 98M286 44L302 68L296 99", 2.08, 1, 0.82);
      seam("M247 37L276 63M290 44L306 66", 1.63, 1, 1.11);
    }
    fade("M105 -5H205V29L191 43H105Z", 1, [[0, 1.1], [0.47, 1.02], [1, 0.88]]);
    fell("M104 -1V44H191L206 29V-1");
    zip("M117 -1V37", 4.28);
    if (!back) {
      slider(117, 16, 0.81);
      band(143, 3, 44, 26, 1, 0.85, 2);
      seam("M146 16H184", 2, 2, 0.82);
      for (const y of [10, 22]) {
        band(132, y-3, 37, 5, 2, 0.72, 2);
        band(137, y-2, 12, 1.81, 3, 1.12);
        band(153, y-4, 14, 7, 1, 1.11, 1.6);
      }
    }
    fell("M401 -1V143M420 -1V143", 1.31);
    band(451, -6, 58, 155, 2, 0.95);
    band(454, -6, 38, 155, 1, 0.95);
    fell("M459 -1V143M487 -1V143", 1.35);
    if (!back) {
      panel("M462 17L482 13V61L473 70L462 65Z", 2, 1.11);
      seam("M465 20L479 17V59L472 66L465 63Z", 1.07, 2, 0.78, "2.3 1.7");
      snap(472, 55, 3.3);
    }
  });
}

// Slanted utility wallet. The outside pleat narrows into the bottom
// corners and the lip overlaps the zip tape.
function wallet(art, sleeve) {
  const { panel, seam, band, fade } = art;
  const { fell, zip, slider } = tailor(art);
  fade("M0 14L140 0L148 131L118 153L29 160L6 145Z", 1,
    [[0, 0.81], [0.12, 1.04], [0.72, 1.1], [1, 0.82]]);
  panel("M107 37L136 29L143 130L116 147L114 57Z", 1, 0.87);
  panel("M107 37L120 32L129 110L117 145L113 53Z", 1, 0.93);
  fell("M3 14L139 2L147 130L117 152L29 158L7 143Z", 1.9);
  fell("M12 46L19 137L35 149L112 141M107 45L115 136");
  zip("M12 34L132 21", 7.9);
  panel("M6 14L135 2L136 14L6 27Z", 1, 1.12);
  seam("M10 19L130 7", 1.59, 1, 0.72, "2.8 2");
  slider(22, 33, 1.24);
  if (sleeve) {
    panel("M32 71L92 64L98 125L38 133Z", 1, 0.91);
    seam("M35 74L89 68L94 122L41 129Z", 1.7, 1, 1.08, "3.3 1.6");
    panel("M51 50L76 47L79 87L69 97L56 92Z", 1, 1.08);
    band(61, 78, 12, 7, 2, 0.64, 1.6);
    seam("M64 81H70", 1.78, 3, 0.95);
  } else {
    fell("M45 59L55 146M59 58L69 145", 1.4);
    panel("M46 58L58 57L68 143L53 146Z", 1, 0.9);
    seam("M44 59L60 57M54 142L70 141", 3.3, 1, 1.23);
  }
}

export function flierLeg(art, front, side) {
  const { panel, seam, band, fade, place } = art;
  const { fell, zip, slider, snap } = tailor(art);
  fade("M-2 -7H246V841H-2Z", 1, [[0, 0.88], [0.18, 1], [0.51, 1.05], [1, 0.9]]);
  const sideSeam = front ? "M235 67L202 166L196 391L222 529L209 778" :
    "M235 67L212 206L215 358L193 521L208 778";
  panel(sideSeam + "H244V67Z", 1, 0.86);
  fell(sideSeam, 1.94);
  fell("M233 164V782", 1.54);

  if (front) {
    // Shallow fly with a bound seam.
    fell("M4 62V197M12 61V194");
    if (side > 0) fell("M36 61V153Q36 173 8 189");
    // Bound hip openings. The brass bar tack sits below the belt line.
    const welt = "M130 67Q161 109 226 147";
    seam(welt, 5.52, 1, 0.69);
    seam(welt, 2.12, 2, 1.04);
    fell("M125 71Q156 114 223 154", 1.48);
    seam("M122 73L136 64M221 154L229 141", 2.55, 1, 1.09);
    snap(142, 72, 2.89);
    place(83, 222, 0.84, 0.88, () => wallet(art, side < 0));

    // Double-layer knee with darts at the sides of the kneecap.
    const knee = "M20 444L57 398L159 390L203 425L192 528L153 550L58 555L22 531Z";
    fade(knee, 1, [[0, 0.86], [0.51, 0.97], [1, 0.85]], true);
    fell(knee, 1.7);
    fell("M28 446L60 405L157 397L194 430M30 527L62 548L150 543L184 525", 1.38);
    for (const sign of [-1, 1]) place(109, 0, sign, 1, () => {
      panel("M81 446L42 458L80 451M78 504L42 492L78 499Z", 1, 0.72);
      seam("M43 461L82 453M44 490L77 496", 2.26, 1, 1.16);
    });
    if (side > 0) place(76, 590, 0.72, 0.76, () => wallet(art, false));
    else {
      // The opposite calf has a flat sleeve for a folded checklist.
      fade("M67 580L167 570L180 705L76 716Z", 1, [[0, 0.92], [1, 0.82]]);
      fell("M67 580L167 570L180 705L76 716Z", 2.1);
      panel("M73 604L163 595L173 699L82 707Z", 1, 1.03);
      seam("M75 612L165 603M84 695L169 687", 1.7, 1, 0.79, "3.4 2.2");
      panel("M80 578L102 576L107 626L98 637L85 630Z", 1, 1.06);
      snap(95, 620, 4.1);
    }
    zip("M203 637L182 785", 5.9);
    slider(200, 653, 1.32);
    seam("M209 639L189 777", 1.75, 1, 1.14);
  } else {
    const seat = "M-2 70H186L204 86L173 194L127 233L49 247L12 227L-2 195Z";
    fade(seat, 1, [[0, 0.91], [0.54, 1.04], [1, 0.93]], true);
    fell("M0 106L178 79L199 93L168 190L121 228L52 241L17 222");
    fell("M0 117L171 88M161 186L117 220L52 232", 1.4);
    if (side < 0) {
      zip("M43 143L156 123", 6.94);
      slider(53, 141, 1.19);
    }
    // Accordion seam behind the knee with a soft central fold.
    panel("M31 433L189 415L170 513L36 525Z", 1, 0.91);
    fell("M31 433L189 415L170 513L36 525Z");
    for (let i = 0; i < 5; i++) {
      const y = 440 + 16*i;
      band(46, y - 2.5, 119, 5, 1, 0.83);
      band(46, y - 0.75, 119, 1.5, 1, 1.09);
    }
    fell("M60 590L108 630L147 599L173 777M109 633L87 768", 1.41);
  }

  // Slim webbing with a double-pass brass slide at the front.
  band(-3, -6, 249, 68, 1, 0.95);
  band(-2, 14, 247, 30, 2, 1.05);
  seam("M-1 18H244M-1 40H244", 1.36, 2, 1.29, "2.4 2.1");
  const x = front ? 112 : 161;
  band(x - 2, 2, 21, 54, 2, 0.85, 1.2);
  band(x, 2, 15, 54, 1, 1.03, 1);
  seam("M"+(x+2)+" 6h11M"+(x+2)+" 52h11", 1.47, 1, 0.72, "2 1.35");
  if (front) {
    band(-3, 11, 35, 35, 2, 0.69, 2);
    band(-2, 13, 31, 30, 3, 0.9, 1.7);
    band(-2, 16, 28, 24, 2, 0.88, 1.25);
    band(4, 13, 4, 30, 3, 1.18, 0.75);
    band(-2, 25, 13, 6, 3, 0.99, 1);
    band(47, 12, 7, 34, 1, 1.09, 1.3);
  } else band(-2, 2, 10, 54, 1, 1.03, 1);
  band(-2, 780, 248, 57, 2, 0.9);
  band(-2, 788, 248, 29, 1, 0.91);
  if (front) {
    panel("M75 785H201V820H75L59 803Z", 1, 0.94);
    seam("M77 790H197V815H77L67 803Z", 1.77, 2, 0.82, "2.9 1.82");
    snap(86, 802, 4.3);
  }
}
