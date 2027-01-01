// The hardware, flaps and bellows sit in separate islands below the two
// longitudinal panels. Thread follows the same ink as its parent fabric.
export function field(art) {
  const { front, band, fade, panel, seam, dot, hem, length } = art;
  const stitch = (path, ink = 1, t = 1.16) => seam(path, 1.25, ink, t, "3.2 2.11");
  if (front) {
    // Angled openings with a short tab at each end.
    const slash = "M154 44L190 104L225 133";
    seam(slash, 8.6, 1, 0.51);
    seam(slash, 4.8, 1, 0.88);
    stitch("M147 46L184 109L220 139");
    seam("M146 50L161 43M218 140L232 125", 3.2, 2, 0.95);
    panel("M197 155L224 138L216 168Z", 1, 0.836);
    if (art.side < 0) {
      // A narrow ticket welt under the waistband.
      band(97, 62, 47, 9, 1, 0.62, 1.8);
      band(98, 65, 46, 4.8, 1, 1.03, 1);
      stitch("M101 72H142");
      dot(137, 68, 2.3, 3, 0.93);
    }
    // Two darts feed into a doubled, articulated kneecap. Keep the
    // protective surface clear so a separate hard pad can sit over it.
    seam("M3 360L57 381M235 353L169 378", 2.3, 1, 0.58);
    stitch("M4 354L58 376M235 347L170 373");
    panel("M8 347L57 373L40 352Z", 1, 0.916);
    panel("M237 345L173 371L209 350Z", 1, 0.85);
    const shield = "M46 376L173 369L199 395L186 503L158 528L54 532L28 508L19 401Z";
    const inner = "M49 381L170 374L193 398L181 501L156 523L56 527L33 506L25 403Z";
    seam(shield, 4.4, 2, 0.60);
    fade(shield, 2, [[0, 0.87], [0.42, 1.06], [0.67, 1.044], [1, 0.934]]);
    stitch(inner, 2, 1.175);
    panel("M23 413L63 403L65 410L23 423Z", 2, 0.849);
    panel("M194 406L152 400L147 408L194 416Z", 2, 0.846);
    seam("M22 420L66 410M193 414L148 407", 1.4, 2, 0.69);
    panel("M33 488L70 497L107 496L68 493Z", 2, 1.086);
    panel("M177 490L141 499L180 495Z", 2, 0.847);
    seam("M0 545L57 538M232 535L183 525", 1.83, 1, 0.64);
    stitch("M0 550L56 543M232 540L182 530");
    // Low utility tab on the shin at the outside edge.
    const patch = "M179 567L238 586V670L172 650Z";
    seam(patch, 2.83, 1, 0.68);
    panel(patch, 1, 0.936);
    stitch("M184 574L236 590M177 645L235 664");
    seam("M180 582L235 600", 4.4, 2, 1.053);
    band(189, 581, 8, 12, 3, 0.8, 1.5);
  } else {
    const seat = "M0 99Q59 100 93 130L160 259L97 283L8 253Z";
    panel(seat, 1, 0.919);
    seam("M0 104Q60 104 89 133L157 257L94 278L7 250", 1.8, 1, 0.706);
    stitch("M2 109Q59 109 84 136L150 255L93 273L7 245");
    const flap = "M52 96L177 86L180 117L163 132L74 140L54 130Z";
    seam(flap, 6, 1, 0.613);
    fade(flap, 1, [[0, 0.94], [0.56, 1.066], [1, 0.963]]);
    stitch("M58 102L173 92L174 115L161 126L76 134L60 126Z");
    seam("M57 100L174 91", 2.5, 1, 0.712);
    dot(118, 119, 4.42, 3, 1.18);
    dot(118, 120, 3.14, 3, 0.72);
    // A tapered back yoke and a restrained wrinkle behind the knee.
    seam("M0 84L229 48", 1.8, 1, 0.52);
    stitch("M0 89L228 53");
    panel("M29 426Q84 455 158 458L91 458Z", 1, 0.901);
    panel("M213 435L103 466L182 451Z", 1, 0.84);
    panel("M49 480L146 468L62 484Z", 1, 1.085);
    seam("M0 522Q119 497 237 517", 1.69, 1, 0.67);
    stitch("M0 527Q119 502 235 522");
  }
  // Shadow thrown by the curved pocket at the outseam.
  panel(front
    ? "M156 210L165 331L175 346L241 352V193L209 174Z"
    : "M182 196L183 338L195 352L247 350V198Z", 1, 0.64);
  // Blousing folds and the hem strap.
  panel("M74 711Q164 712 211 724L181 717Z", 1, 0.813);
  panel("M21 729Q80 721 140 727L96 729L79 733Z", 1, 1.109);
  panel("M83 737Q133 740 217 712L163 737Z", 1, 0.896);
  seam("M0 765H245", 3.5, 1, 0.783);
  band(0, hem - 1, 248, length - hem + 7, 2, 0.906);
  band(0, hem + 4, 248, 22, 2, 1.031);
  stitch("M2 774H244M2 791H244", 2, 1.17);
  if (front) {
    const tab = "M167 772H244V794H166L151 782Z";
    seam(tab, 3.3, 2, 0.486);
    panel(tab, 2, 1.076);
    dot(174, 782, 4.7, 3, 0.69);
    dot(174, 781, 3.4, 3, 1.225);
  }
  // Flat, dark webbing. Physical keepers lie over this band.
  band(0, 5, 248, 35, 3, 0.586);
  band(0, 7, 248, 29, 3, 1.053);
  for (const y of [10, 15, 20, 25, 30]) seam("M0 " + y + "H247", 1.4, 3, 0.872);
  stitch("M1 9H245M1 34H245", 3, 1.212);
  if (!front) return;
  if (art.side > 0) {
    seam("M29 43V139Q22 161 1 163", 2.2, 1, 0.56);
    stitch("M35 44V140Q30 166 2 168");
    band(49, 7, 108, 29, 3, 0.63, 2.5);
    band(51, 8, 104, 25, 3, 1.084, 2.5);
    stitch("M52 11H152V30H52", 3, 1.226);
  }
  band(-1, 6, 44, 32, 3, 0.652, 2.4);
  band(-1, 9, 31, 25, 3, 1.089, 1.7);
  band(8, 13, 13, 17, 3, 0.782, 1.6);
}

export function cargoPocket({ band, fade, panel, seam, dot }) {
  // Pressed centre box pleat. The dark triangular folds line up with
  // the ridges in the bellows, including the short return at its base.
  const fold = "M300 855H484V1017H300Z";
  fade(fold, 1, [
    [0, 0.59], [0.087, 0.79], [0.111, 0.965], [0.41, 1.04],
    [0.424, 0.536], [0.45, 1.086], [0.55, 1.031], [0.578, 0.573],
    [0.591, 1.044], [0.88, 0.956], [0.911, 0.78], [1, 0.48],
  ]);
  panel("M314 983L323 993H461L470 981V1012H314Z", 1, 0.776);
  band(315, 862, 156, 52, 1, 0.748, 5);
  seam("M323 893V989H461V892M373 902V987M411 902V987", 1.35, 1, 0.661);
  seam("M327 894V985H457V894M369 900V982M415 900V982", 1.17, 1, 1.163, "2.71 2.18");
  // The flap folds over the pocket. Two concealed snaps leave a short
  // centre pull visible from either side of the thigh.
  fade("M503 847H691V918H503Z", 1,
    [[0, 0.64], [0.117, 1.04], [0.598, 1.09], [0.86, 0.987], [1, 0.64]]);
  seam("M509 855H687M508 911H689", 2.9, 1, 0.614);
  seam("M520 861H675V906H520Z", 1.33, 1, 1.182, "3 2.24");
  band(585, 875, 26, 41, 2, 0.612, 1.7);
  band(587, 876, 22, 35, 2, 1.11, 1.7);
  seam("M590 881V909M606 881V909", 1, 2, 1.294, "2.98 1.91");
  for (const x of [548, 648]) {
    dot(x, 891, 5.35, 3, 0.762);
    dot(x, 890, 4.15, 3, 1.289);
    dot(x, 891, 3.21, 3, 0.927);
  }
}

export function patrol({ front, band, seam, dot, waist, hem }) {
  // A straight stripe, separated by a fine silver line of braid, runs
  // down both sides of the pressed crease block.
  band(225, 34, 26, hem - 34, 2, 0.934);
  band(224.5, 34, 2.6, hem - 34, 3, 0.902);
  seam("M238 34V" + hem, 2.2, 2, 0.652);
  seam("M230 36V" + (hem - 2), 1.1, 2, 1.16, "3.1 2.4");
  for (const x of front ? [77, 128] : [28, 169]) {
    band(x - 8, 0, 19, waist + 5, 2, 0.531, 1.2);
    band(x - 9, 0, 17, waist + 3, 1, 0.982, 1.2);
    seam("M" + (x - 6) + " 3V34M" + (x + 5) + " 3V34", 1.1, 1, 1.164, "2.8 1.71");
    seam("M" + (x - 6) + " 5h11m-11 26h11", 2.42, 1, 0.724);
  }
  if (!front) {
    // Thin bartacks catch the rear welt, with no tab or insignia.
    seam("M51 106V114M171 93V101", 2.68, 2, 0.85);
    dot(111, 119, 3.8, 3, 1.12);
  }
}
