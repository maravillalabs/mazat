import { plot, rasterize } from "./atelier-print.mjs";

export const finishes = {
  Warmer: {
    label: "Knit leg warmers",
    colors: ["#e3e0db", "#bcb1ac"], tags: ["Cozy", "Casual", "Neutral", "Detailed"],
  },
  Lace: {
    label: "Lace leg warmers",
    colors: ["#b87184", "#f5e3cb"], tags: ["Cute", "Fantasy", "Feminine", "Detailed"],
  },
};

function art(ink, lace) {
  const { seam, panel, band, dot, place, fade, svg } = plot(ink, lace ? finishes.Lace : finishes.Warmer);
  const full = "M0 0H1024V1024H0Z";
  band(0, 0, 1024, 1024, 1);
  fade(full, 1, [
    [0, 0.61], [0.035, 1.12], [0.077, 1], [0.155, 0.92],
    [0.18, 0.86], [0.244, 1.03], [0.316, 0.994], [0.367, 0.913],
    [0.393, 0.959], [0.49, 1.036], [0.544, 0.985], [0.61, 0.906],
    [0.656, 1.012], [0.732, 1.035], [0.817, 0.919],
    [0.859, 0.932], [0.954, 1], [0.981, 0.876], [1, 0.61],
  ], true);
  // The columns run uninterrupted around the in-seam.
  for (let i = -1; i <= 65; i++) {
    const x = 16 + i * 15.5;
    const w = "M" + x + " 0V179C" + x + " 308 " + (x + 8) + " 303 " + (x + 6) +
      " 395S" + (x - 5) + " 549 " + (x - 3) + " 628S" + (x + 5) + " 739 " + x + " 849V1024";
    seam(w, 1.7, 1, lace ? 0.932 : 0.9);
    seam("M" + (x + 5.5) + " 30V158M" + (x + 5.5) + " 859V1000", 3.6, 1, 0.818);
    seam("M" + (x + 9.2) + " 36V156M" + (x + 9.2) + " 862V998", 2.4, 1, 1.26);
  }
  for (const y of [36, 156, 855, 991]) {
    seam("M0 " + y + "H1024", 6.5, 1, 0.72);
    seam("M0 " + (y + 4) + "H1024", 2.2, 1, 1.25);
  }
  panel("M48 363C111 389 237 378 389 361Q156 415 48 363", 1, 0.858);
  panel("M505 362Q705 393 869 367Q676 408 505 362", 1, 0.863);
  panel("M266 594Q502 634 746 599Q530 663 266 594", 1, 0.854);
  panel("M18 799Q238 853 419 796Q246 881 18 799", 1, 0.848);
  panel("M414 805Q697 849 993 790Q746 867 414 805", 1, 0.891);
  if (!lace) {
    // Paired travelling cable columns. The back stitch alternates at
    // each crossover so the braid stays legible on the calf.
    for (const x of [78, 326, 450, 574, 822, 946]) place(x, 0, 1, 1, () => {
      for (let i = 0; i < 9; i++) place(0, 185 + i * 72, 1, 1, () => {
        for (const side of [-1, 1]) place(0, 0, side, 1, () => {
          const path = "M-20 0C-20 33 20 39 20 72";
          seam(path, 14, 1, 0.84);
          seam(path, 9, 1, 0.978);
          seam("M-22 0C-22 33 18 39 18 72", 3.4, 1, 1.27);
        });
      });
    });
    for (const y of [64, 123, 886, 958]) {
      band(0, y, 1024, 8, 2);
      seam("M0 " + y + "H1024", 2.3, 2, 0.84);
    }
  } else {
    // Broad loop lace and threaded ribbon at the top, picot at the ankle.
    for (const [y, sy] of [[114, 1], [895, -0.56]]) {
      band(0, y - (sy > 0 ? 64 : 1), 1024, sy > 0 ? 67 : 74, 2);
      for (let i = -1; i <= 16; i++) place(16 + i * 62, y, 1, sy, () => {
        panel("M0 -5H62Q62 51 31 52Q0 51 0 -5", 2);
        seam("M0 0Q1 51 31 52Q61 51 62 0", 4.1, 2, 0.76);
        seam("M8 0Q9 42 31 42Q53 42 54 0", 2, 2, 0.88);
        panel("M31 33Q14 8 31 6Q48 8 31 33", 1, 0.81);
        dot(14, 5, 4.8, 1, 0.9);
        dot(48, 5, 4.8, 1, 0.9);
      });
      band(0, y - (sy > 0 ? 48 : -22), 1024, 21, 1);
    }
    place(392, 79, 1, 1, () => {
      for (const sign of [-1, 1]) place(0, 0, sign, 1, () => {
        panel("M2 6L53 110L58 79L84 80L15 2Z", 1, 0.76);
        panel("M6 6L52 99L56 75L75 76L15 3Z", 1, 0.99);
        panel("M0 0Q99 -92 94 -5Q96 60 8 9Z", 1, 0.64);
        panel("M5 0Q94 -79 89 -7Q94 46 5 7Z", 1, 1.09);
        panel("M5 3Q53 -3 77 16Q66 31 5 8", 1, 0.79);
        seam("M18 -9L66 -32", 3.3, 1, 1.35);
      });
      dot(0, 1, 21, 1, 0.71);
      dot(0, 1, 15, 2, 0.9);
      dot(-4, -4, 8, 2, 1.27);
    });
  }
  return svg();
}

export function fabric(page, name) {
  return rasterize(page, ink => art(ink, name === "Lace"), 1024);
}
