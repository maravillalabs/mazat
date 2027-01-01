// Artwork for the three gathered or tapered cuts. Coordinates are in the
// same millimetre-height draft as the panel, with x measured from the rise.
export function track({ front, side, fade, band, panel, dot, seam, waist, hem, length }) {
  fade("M0 -9H250V814H0Z", 1, [[0, 0.815], [0.22, 1], [0.52, 1.073], [0.83, 1], [1, 0.9]]);
  // A continuous narrow stripe turns forward just below the knee.
  const line = front
    ? "M213 44V412Q211 478 181 539T170 651L186 767"
    : "M205 45Q222 326 212 444T227 690L230 766";
  panel(line + "H246V44Z", 2, 0.982);
  seam(line, 3.9, 1, 0.664);
  seam(line, 1.23, 2, 1.012, "3.1 2.2");
  seam("M237 44V762", 2.4, 2, 0.838);
  if (front) {
    const pocket = "M161 46Q176 103 206 148";
    seam(pocket, 7.8, 1, 0.648);
    seam(pocket, 4.88, 1, 1.017);
    seam("M154 48Q169 107 201 151", 1.22, 1, 1.227, "3 2.2");
    seam("M197 149L206 143", 4.2, 3, 1.055);
    seam("M202 163V400Q202 471 171 535", 3.25, 3, 1.049);
    panel("M169 534L180 511L158 567Z", 3, 1);
    panel("M173 460L103 477L171 466Z", 1, 0.874);
    panel("M208 454L109 471L207 442Z", 1, 0.923);
    seam("M30 562Q100 574 169 542", 1.88, 1, 0.733);
    seam("M33 567Q97 579 164 548", 1.21, 1, 1.146, "3.3 1.8");
    seam("M184 555Q169 592 180 651L196 763", 5.4, 3, 1.016);
  } else {
    const back = "M0 106Q84 101 207 58";
    panel(back + "V45H0Z", 1, 0.944);
    seam(back, 2.52, 1, 0.698);
    seam("M0 111Q82 106 206 63", 1.21, 1, 1.204, "3.3 2");
    // A single welt, with a short bar tack at its ends.
    if (side < 0) {
      const welt = "M61 141L171 135";
      seam(welt, 13.4, 1, 0.634);
      seam(welt, 9.87, 1, 0.981);
      seam("M62 139L170 133", 2.15, 1, 0.608);
      seam("M61 137L62 145M171 131L172 139", 2.95, 3, 0.981);
    }
    seam("M206 444L169 462Q124 485 56 476", 2.26, 1, 0.704);
    seam("M206 449L169 467Q124 490 56 481", 1.26, 1, 1.189);
    panel("M31 428L115 445L43 423Z", 1, 0.868);
    panel("M151 431L213 407L213 413Z", 1, 1.053);
  }
  seam("M0 46V766", 1.81, 1, 0.586);
  // Fold shadows stop short of the two rib bands.
  for (const [x, lean, top, h] of [[39, 12, 47, 32], [98, -9, 47, 46], [136, 5, 47, 21],
    [67, -16, 761, -51], [110, 11, 762, -30], [131, 16, 762, -49]]) {
    panel("M" + x + " " + top + "l" + lean + " " + h + "L" + (x + 5) + " " + top + "Z", 1, 0.843);
  }
  for (const [low, high] of [[0, waist], [hem, length]]) {
    const path = "M0 " + (low - 2) + "H250V" + (high + 5) + "H0Z";
    fade(path, 1, [[0, 0.829], [0.18, 1.04], [0.71, 0.969], [1, 0.702]], true);
    for (let x = 0; x <= 240; x += 5)
      band(x, low + 1, 1.66, high - low - 3, 1, low ? 0.738 : 0.817);
    for (const y of [low, low + 6, high - 6, high]) {
      band(0, y - 0.45, 248, 1.18, 1, 0.548);
      band(0, y + 0.81, 248, 1.19, 1, 1.168);
    }
  }
  if (!front) return;
  // Short contrasting drawcord, sleeved at each end.
  dot(18, 23, 6.47, 1, 0.631);
  dot(18, 23, 5.38, 3, 0.881);
  dot(18, 23, 3.63, 1, 0.489);
  const cord = side > 0 ? "M18 23Q10 29 9 47T22 88" : "M18 23Q9 37 16 57T12 109";
  seam(cord, 7.42, 1, 0.627);
  seam(cord, 5.34, 2, 0.936);
  seam(cord, 1.81, 2, 1.335);
  const tip = side > 0 ? "M17 79L22 88" : "M15.6 99L12 109";
  seam(tip, 6.26, 3, 0.744);
  seam(tip, 3.85, 3, 1.119);
}

function stud({ dot }, x, y, radius = 3) {
  dot(x, y + 0.84, radius + 0.88, 2, 0.43);
  dot(x, y, radius, 3, 0.74);
  dot(x, y - 0.51, radius * 0.76, 3, 1.15);
}

export function breeches(art) {
  const { front, side, fade, band, panel, dot, seam, hem, length } = art;
  const edge = d => seam(d, 1.51, 2, 0.605);
  const thread = d => seam(d, 1.09, 2, 1.328, "3.01 2.32");
  fade("M0 -9H250V840H0Z", 1, [[0, 0.843], [0.35, 1.049], [0.59, 1.064], [1, 0.893]]);
  const inset = front ? "M213 48C204 126 202 267 217 372Q180 546 182 763L187 792" :
    "M197 48Q235 249 212 419T210 792";
  panel(inset + "H245V48Z", 2, 0.946);
  edge(inset);
  seam(inset, 1.35, 3, 0.814);
  seam("M238 49V787", 2.81, 2, 0.66);
  if (front) {
    // Small interrupted braid above the welt. The inlaid diamond is
    // centred on the outer seam so it reads in the side view as well.
    const opening = "M148 48Q167 119 209 130";
    seam(opening, 7.3, 2, 0.784);
    seam(opening, 3.92, 2, 1.103);
    seam("M143 49Q162 124 208 136", 1.16, 1, 1.194, "3 2.2");
    stud(art, 206, 130);
    seam("M222 52L217 165L228 194L237 165", 2.25, 3, 1.018);
    panel("M228 164L233 176L228 187L223 176Z", 3, 1.031);
    seam("M221 207L225 273", 1.42, 3, 0.991);
    seam("M0 46V192", 2.16, 1, 0.518);
    if (side > 0) {
      seam("M30 48V151Q30 176 1 177", 1.78, 1, 0.637);
      seam("M34 49V152Q34 181 2 182", 1.19, 1, 1.263, "3 2");
    }
    const stay = "M44 419Q71 449 105 453Q145 453 195 425L185 563Q100 586 28 541Z";
    panel(stay, 1, 0.944);
    seam(stay, 1.75, 1, 0.741);
    seam("M45 425Q77 461 106 458T190 433", 1.26, 1, 1.131, "3 2");
    seam("M30 534Q108 580 182 557", 1.53, 1, 1.102);
    seam("M170 574Q171 703 179 784", 1.32, 1, 1.208, "3.2 2.13");
  } else {
    const join = "M0 98Q93 103 201 53";
    panel(join + "V42H0Z", 1, 0.915);
    seam(join, 2.31, 1, 0.58);
    seam("M0 103Q93 108 201 58", 1.36, 1, 1.19, "2.9 2.3");
    const welt = "M58 128L169 116";
    seam(welt, 10.72, 2, 0.84);
    seam(welt, 6.12, 2, 1.124);
    seam("M58 134L169 122", 1.22, 3, 0.698);
    stud(art, 115, 132, 2.67);
    const seat = "M42 94Q24 192 58 279Q95 404 63 514L0 537V99Z";
    panel(seat, 1, 0.883);
    seam("M42 98Q24 192 58 279Q95 404 63 514", 1.45, 1, 0.663);
    seam("M0 98V784", 1.78, 1, 0.512);
    panel("M114 469L207 437L201 447Z", 1, 0.846);
  }
  // One harness strap, continuous round the right thigh, with a short
  // side keeper under a raised buckle. No other belt on the opposite side.
  if (side < 0) {
    const strap = front ? "M0 315C50 311 89 302 135 302H243" : "M0 315Q113 331 243 302";
    seam(strap, 27, 1, 0.548);
    seam(strap, 23, 2, 0.77);
    seam(strap, 20, 2, 1.066);
    if (front) {
      thread("M0 307C50 303 89 294 135 294H243M0 323C50 319 89 310 135 310H243");
      seam("M234 46C218 115 199 250 181 303", 15.5, 2, 0.749);
      seam("M234 48C218 115 199 250 181 303", 11.25, 2, 1.083);
      thread("M234 48C218 115 199 250 181 303");
      for (const x of [61, 77, 93]) {
        const y = 303 + (93 - x) * 0.11;
        dot(x, y + 0.77, 2.58, 2, 1.397);
        dot(x, y, 2.31, 2, 0.35);
      }
      band(156, 289, 7.8, 26, 2, 0.698, 1.26);
      band(157, 290, 4.2, 24, 2, 1.237, 1);
      stud(art, 177, 302);
    } else thread("M0 307Q113 323 243 294M0 323Q113 339 243 310");
  }
  // The compact ankle gaiter also tucks into tall boots.
  band(0, hem, 250, length - hem + 8, 2, 1);
  for (const y of [hem, length - 3]) {
    band(0, y - 1, 247, 3.36, 2, 0.524);
    band(0, y + 1.24, 247, 1.4, 2, 1.251);
  }
  thread("M0 795H243M0 818H243");
  if (front) {
    panel("M180 787L184 756L199 744L215 756L216 788Z", 2, 1.112);
    stud(art, 199, 761);
    stud(art, 199, 806);
  }
  band(0, -8, 247, 56, 1, 0.926);
  fade("M0 5H247V43H0Z", 2, [[0, 0.49], [0.15, 1.113], [0.84, 0.977], [1, 0.56]], true);
  thread("M0 10H246M0 38H246");
  edge("M0 5H246M0 43H246M0 48H246");
  if (front && side > 0) {
    panel("M0 9H134L149 24L134 39H0Z", 2, 1.048);
    edge("M0 9H134L149 24L134 39H0");
    thread("M0 12H132L145 24L132 36H0");
    for (const x of [55, 97, 115]) dot(x, 24, 2.6, 2, 0.43);
  }
}

export function puff(art) {
  const { front, side, finish, waist, hem, length, seam, fade, panel, band, dot } = art;
  const sash = finish === "PuffSash";
  // At each gathered edge the fold shadow starts dark at the stitching
  // and runs out to a fine point well before the centre of the panel.
  fade("M0 -8H250V342H0Z", 1, [[0, 0.823], [0.213, 0.991], [0.52, 1.055], [1, 0.91]]);
  for (const [x, lean, reach] of [[31, 11, 37], [67, -15, 77], [113, 8, 45], [151, -11, 66], [201, -24, 42]]) {
    const depth = front ? 1 : 0.74;
    panel("M" + x + " " + waist + "l" + lean + " " + reach * depth + "L" + (x + 8) + " " + waist + "Z", 1, 0.876);
    panel("M" + (x + 8) + " " + waist + "l" + (lean - 4) + " " + reach * 0.68 + "L" +
      (x + 13) + " " + waist + "Z", 1, 1.087);
  }
  for (const [x, shift, reach] of [[28, 13, 38], [74, 15, 61], [121, -9, 48], [161, 7, 31], [210, -26, 62]]) {
    panel("M" + x + " " + hem + "q3 -18 " + shift + " -" + reach + "L" + (x + 10) + " " + hem + "Z", 1, 0.854);
    panel("M" + (x - 1) + " " + hem + "l" + shift + " -" + (reach - 9) + "L" +
      (x - 8) + " " + hem + "Z", 1, 1.084);
  }
  seam("M0 53V306", 1.77, 1, 0.622);
  seam("M237 53V306", 1.92, 1, 0.579);
  if (!front) {
    const yoke = "M0 89Q126 80 237 54";
    seam(yoke, 2.23, 1, 0.736);
    seam("M0 94Q126 85 237 59", 1.26, 1, 1.195, "3.2 1.91");
  }
  // The two finishes share a flat waistband, turned cuff and centre stud.
  const trim = sash ? 1 : 2;
  band(0, -9, 248, waist + 9, trim, 1.009);
  band(0, waist, 248, 3.3, 1, 0.683);
  band(0, 1, 248, 2.6, trim, 0.718);
  band(0, hem, 248, length - hem + 8, trim, 1);
  band(0, hem, 248, 2.3, trim, 0.572);
  band(0, length - 1.77, 248, 5.23, trim, 0.612);
  if (sash) {
    // Draw the sash across the whole waist, then close the cloth keepers
    // over it. Match both sides at the side seam before adding the knot.
    if (side === 1) {
      const silk = front
        ? "M-245 11C-151 7 -70 22 40 14Q149 4 245 11V41Q150 32 39 43C-57 53 -161 36 -245 41Z"
        : "M-245 11Q0 20 245 11V41Q0 50 -245 41Z";
      seam(silk, 3.8, 1, 0.676);
      fade(silk, 2, [[0, 0.862], [0.23, 1.105], [0.49, 0.99], [0.81, 1.124], [1, 0.91]]);
      seam(front ? "M-245 35C-161 30 -57 47 39 37Q150 26 245 35"
        : "M-245 35Q0 44 245 35", 2.05, 3, 1.04);
      const loop = front ? 91 : 129;
      for (const x of [-loop, loop]) art.place(x, 0, 1, 1, () => {
        band(-13, 3, 26, 49, 1, 0.66, 2);
        fade("M-10 2H10V52H-10Z", 1, [[0, 0.9], [0.17, 1.14], [0.84, 1.07], [1, 0.9]], true);
        seam("M-7 6V48M7 6V48", 0.91, 1, 1.29, "2.76 1.73");
        seam("M-7 6H7M-7 48H7", 1.48, 1, 0.68);
      });
      if (front) {
        const tie = "M128 17Q147 27 167 23Q137 73 191 115L167 109L158 125Q112 83 128 17Z";
        seam(tie, 3.22, 1, 0.612);
        fade(tie, 2, [[0, 0.782], [0.51, 1.084], [1, 0.921]]);
        seam("M135 32Q125 68 158 115L166 104L182 108", 2.35, 3, 1.006);
        panel("M117 12L151 4L161 36L126 45Z", 2, 0.734);
        panel("M121 15L149 8L156 33L128 41Z", 2, 1.119);
        stud(art, 139, 24, 4);
      }
    }
    band(0, hem + 4, 247, 4.2, 3, 1.052);
    band(0, hem + 12, 247, 7, 2, 1.032);
    band(0, hem + 22, 247, 1.73, 3, 0.927);
    seam("M232 55V242L212 261L232 280V304", 3.14, 3, 0.984);
    if (front) {
      panel("M221 240L229 250L221 260L213 250Z", 3, 1.053);
      panel("M210 230L215 236L210 243L205 236Z", 3, 0.96);
      stud(art, 221, 268, 2.6);
    }
    return;
  }
  // A scalloped seam sits above the binding. The contrast ribbon carries
  // its own dye throughout, including the two short bow tails.
  band(0, 8, 247, 35, 1, 0.966);
  band(0, 17, 247, 18, 3, 1.033);
  seam("M0 13H246M0 39H246", 1.32, 2, 1.054, "3 2");
  band(0, hem + 6.58, 247, 10.2, 3, 0.966);
  seam("M0 325H246", 1.42, 3, 0.81, "3.37 2.03");
  for (let x = 0; x < 244; x += 17) {
    panel("M" + x + " 305q8.5 -18 17 0Z", 2, 0.994);
    dot(x + 8.5, 301, 1.9, 1, 0.954);
  }
  if (front) {
    const tail = side > 0 ? "M0 29Q13 63 36 80L27 81L24 93Q8 74 0 29Z" :
      "M0 31Q6 60 31 89L24 88L21 98Q1 78 0 31Z";
    seam(tail, 2.64, 1, 0.708);
    panel(tail, 3, 0.98);
    const loop = "M1 24Q57 -6 59 16Q68 60 5 30Z";
    seam(loop, 2.27, 3, 0.634);
    fade(loop, 3, [[0, 0.711], [0.5, 1.136], [0.88, 0.975], [1, 0.736]]);
    panel("M7 27Q46 40 54 24Q54 44 7 27Z", 3, 0.632);
  }
}
