// Additional fabric patterns. The warp runs from the band at y = 0
// to the hem at y = depth. One full weft runs from x = 32 to x = 992.
export function tartan({ depth }, { band, seam, place }) {
  const h = depth + 10;
  for (let x = 32; x <= 992; x += 120) {
    band(x - 15, 0, 30, h, 1, 0.86);
    band(x - 9.5, 0, 19, h, 1, 0.8);
    band(x - 2, 0, 4, h, 2, 1.19);
    band(x + 59, 0, 1.9, h, 3, 1.16);
    for (const sign of [-1, 1]) band(x + 20 * sign - 0.8, 0, 1.6, h, 2, 1.18);
  }
  for (let y = 18; y <= h; y += 116) {
    band(0, y - 12, 1024, 24, 1, 0.84);
    band(0, y - 7.5, 1024, 15, 1, 0.78);
    for (let x = 32; x <= 992; x += 120) {
      band(x - 15, y - 12, 30, 24, 2, 1.36);
      band(x - 9.5, y - 7.5, 19, 15, 2, 1.09);
      band(x - 2, y - 12, 4, 24, 2, 1);
    }
    band(0, y - 1.6, 1024, 3.2, 2, 1.19);
    band(0, y + 57.2, 1024, 1.6, 3, 1.16);
    for (const sign of [-1, 1]) band(0, y + 17 * sign - 0.7, 1024, 1.4, 2, 1.17);
  }
  for (const x of [32, 272, 752, 992]) {
    seam("M" + x + " 0V590", 1.58, 2, 0.69);
    seam("M" + (x + 3) + " 0V590", 1.04, 1, 1.41, "3 1.9");
  }
  // Two narrow leather side tabs straddle a straight front overlap.
  place(673, 37, 1, 1, () => {
    seam("M0 0V526", 4, 2, 1.22);
    seam("M-2 0V526", 1.6, 2, 0.83);
    seam("M-6 0V526", 0.9, 1, 1.18, "2.8 2.1");
    for (const y of [55, 120]) seam("M80 " + (y-9) + "v18", 1.65, 2, 0.72);
  });
  band(0, depth - 14, 1024, 1.4, 2, 1.05);
  seam("M0 " + (depth - 11.2) + "H1024", 0.91, 1, 1.2, "2.9 1.95");
}

function bud({ seam, panel, place, dot }, x, y, size, z, edge, height = size) {
  place(x, y, size, height, () => {
    // Crossed petal edges, a few dark slits and a turn at the centre
    // leave a line of negative space between the rows of stitches.
    panel("M-16 2Q-18 -6 -10 -7Q-9 -16 0 -13Q9 -16 11 -7Q21 -6 16 4Q16 11 8 11Q3 18 -4 13Q-17 16 -16 2Z", z, 0.98);
    seam("M-13 3Q-5 13 5 5Q11 1 8 -6M-9 -6Q-12 2 -5 7M-6 -7Q-1 -11 6 -5Q12 -1 12 6M-2 11Q7 11 10 4", 1.17, edge, 1.1);
    panel("M-4 1Q1 -4 4 2Q2 -7 -4 -4Q-9 -1 -4 4Q-1 7 4 3Q0 4 -4 1Z", edge, 0.95);
    dot(-12, -3, 0.85, z, 1.24);
  });
}
export function rose({ depth, band: b }, art) {
  const { band, seam, panel, fade, dot, place } = art;
  const border = depth - 52;
  for (let x = 32; x < 992; x += 80) {
    place(x, border, 1, 1, () => {
      // Alternating gores, finished with a narrow vine of petals.
      fade("M0 -234H80V0H0Z", 1, [[0, 1.03], [0.22, 1], [0.44, 0.94], [0.53, 0.89], [0.78, 1], [1, 1.03]]);
      seam("M40 -231V-84", 0.81, 1, 0.78);
      seam("M43 -231V-86", 0.69, 1, 1.09, "2.36 1.8");
      band(-0.5, -9, 81, 4.5, 2, 0.98);
      band(-0.5, -13, 81, 1.4, 3, 1.1);
      // A unit of warp is still one millimetre here, while the weft
      // has opened out to about 1.7 times its original width.
      for (const sign of [1, -1]) place(40, -14, sign, 1.31, () => {
        seam("M0 -6Q14 -34 40 -28M3 -6Q19 -29 40 -25", 1.16, 2, 1);
        panel("M17 -24Q19 -36 33 -40Q30 -33 17 -24M8 -16Q0 -29 11 -36Q14 -23 8 -16M16 -12Q29 -22 37 -12Q27 -9 16 -12", 2, 1.05);
        seam("M9 -31L9 -22M21 -14L32 -15", 0.9, 1, 1.17);
        for (const [px, py] of [[0,-38],[0,-42],[17,-31],[21,-40],[31,-46]]) dot(px, py, 1.12, 2, 1.22);
      });
      bud(art, 40, -30, 0.56, 2, 1, 1.01);
      place(40, -30, 1, 1.65, () => dot(0, 0, 1.2, 3, 0.9));
    });
  }
  // Ivory lining is gathered at a higher frequency than the overskirt.
  for (let x = 32; x <= 992; x += 30) place(x, border, 1, 1, () => {
    band(-15.3, -1.5, 30.6, 6.5, 1, 0.62);
    fade("M-15.3 4H15.3V62H-15.3Z", 2, [[0, 0.62], [0.16, 0.81], [0.46, 0.995], [0.73, 0.98], [0.95, 0.71], [1, 0.62]]);
    seam("M-13 4L-13 51M11 6L12 49", 0.96, 2, 0.69);
    for (const px of [-10, 0, 10]) {
      place(px, 33, 1, 1.7, () => {
        seam("M-5 -1Q0 8 5 -1M-5 2Q0 11 5 2", 1.02, 2, 0.67);
        dot(0, -1.25, 1.5, 2, 0.65);
      });
    }
  });
  // Cross-band with a small pinned flower immediately off centre.
  band(0, -5, 1024, b + 7, 1, 0.71);
  band(0, -4, 1024, b + 3.5, 1, 1.04);
  band(0, 4, 1024, 1.39, 2, 1.05);
  band(0, b - 6, 1024, 1.39, 2, 1.05);
  for (const sign of [1, -1]) place(450, 45, sign, 1, () => {
    panel("M0 0Q20 20 23 67L34 54L48 56Q33 16 0 0Z", 1, 0.72);
    panel("M0 0Q20 20 23 64L34 51L46 54Q31 16 0 0Z", 1, 1.09);
    seam("M7 6Q20 21 25 56L33 47L39 48L26 26", 1.66, 3, 1.12);
    panel("M0 2Q37 -1 55 -21L74 -16L55 0Q34 7 0 2Z", 1, 0.8);
    panel("M0 0Q28 -23 53 -19Q25 -5 0 0Z", 2, 1);
    panel("M0 0Q21 6 43 27Q17 24 0 0Z", 2, 0.95);
    seam("M12 4L37 24M12 -4L41 -15", 1.09, 1, 0.97);
  });
  bud(art, 450, 43, 1.44, 2, 1);
  dot(450, 43, 3, 3, 1.07);
}

export function tennis({ depth: h, band: b }, { seam, band, panel, place }) {
  // Binding on a real return darkens with that face of the pleat.
  for (let cx = 32; cx <= 992; cx += 60) {
    for (const sign of [-1, 1]) place(cx, 0, sign, 1, () => {
      const split = [332, 692].includes(cx);
      for (const [start, end, tone] of [[0, 22.99, 1], [22.9, 26.8, 0.8], [26.7, 30.5, 0.66]]) {
        band(start - 0.12, h - 33, end - start + 0.35, 30, 1, tone);
        band(start - 0.12, h - 21, end - start + 0.35, 9.6, 2, tone);
        band(start - 0.12, h - 28, end - start + 0.35, 3.6, 3, tone);
      }
      if (split) {
        const w = 8;
        panel("M-0.2 41L" + w + " 287H-0.2Z", 2, 1);
        seam("M0 74L" + (w - 2.6) + " 285", 1.27, 3, 1.23);
        seam("M19 52V289", 4.3, 3, 1);
      }
    });
  }
  band(0, -5, 1024, b + 6.5, 1, 0.65);
  band(0, -4, 1024, b + 2, 2, 1.04);
  for (const y of [3, b - 6]) band(0, y, 1024, 2.75, 3, 1);
  place(512, b / 2, 1, 1, () => {
    panel("M-33 8L-24 -8H-15L-6 2L4 -8H18L9 8H-1L4 -2L-6 8H-12L-20 -2L-25 8Z", 1, 1.11);
    panel("M16 8L25 -8H32L23 8Z", 3, 1.18);
  });
}

// Only the two front pleat returns open to show the bright fabric. The
// back carries the wide orange band uninterrupted from side to side.
export function circuit({ depth: h, band: b }, { seam, band, fade, panel, place }) {
  for (let cx = 32; cx <= 992; cx += 60) {
    for (const side of [-1, 1]) place(cx, 0, side, 1, () => {
      fade("M10 26H31V320H10Z", 1,
        [[0, 1], [0.57, 1.025], [0.65, 0.87], [0.91, 0.74], [1, 0.66]]);
      seam("M22.9 109L23.4 304", 0.84, 1, 0.71);
      for (const [x,w,tone] of [[-0.1,23.1,1],[22.9,3.8,0.9],[26.6,3.8,0.76]])
        band(x, h-48, w, 22, 2, tone);
    });
  }
  band(0, -4, 1024, b+5, 1, 0.93);
  seam("M0 4H1024M0 31H1024", 1.08, 1, 1.15, "2.6 1.8");
  for (const side of [-1, 1]) place(512, 0, side, 1, () => {
    // A pair of folded godets. One face catches light along its edge.
    panel("M90 83L112 313H67Z", 2, 1.025);
    panel("M90 83L89 313H80Z", 2, 0.84);
    panel("M90 83L97 313H89Z", 2, 0.69);
    seam("M90 82L113 309M90 82L66 309", 1.28, 1, 0.66);
    seam("M89 84L210 39", 17, 1, 0.66);
  });
}
