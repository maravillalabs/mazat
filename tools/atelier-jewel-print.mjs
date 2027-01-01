// RGB and region IDs are rasterized from the same marks. 4 is fabric,
// 12 contrast, 20 metal. Each has a colour ramp for piping and embossing.
const fill = (c, d) => '<path fill="@' + c + '" d="' + d + '"/>';
const line = (c, w, d, dash = "none") =>
  '<path fill="none" stroke="@' + c + '" stroke-width="' + w +
  '" stroke-dasharray="' + dash + '" d="' + d + '"/>';
const box = (x, y, w, h, c) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="@' + c + '"/>';
const point = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="@' + c + '"/>';
const gem = (x, y, r, c, h = r) =>
  fill(c, "M" + x + " " + (y - h) + "l" + r + " " + h + " -" + r + " " + h + " -" + r + " -" + h + "Z");
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mirror = (w, art) => art + '<g transform="translate(' + w + ',0) scale(-1,1)">' + art + "</g>";
const reflect = (h, art) => art + '<g transform="translate(0,' + h + ') scale(1,-1)">' + art + "</g>";

function satin(tile) {
  tile("wing", 8, 54, 1000, 368, 4,
    fill(3, "M0 122Q79 96 278 122Q90 120 0 160ZM0 216Q129 197 329 256Q115 221 0 250Z") +
    fill(5, "M0 85L266 111Q78 105 0 116ZM0 180Q106 160 369 181Q142 174 0 214Z") +
    fill(5, "M372 0H409L338 368H302ZM421 0H436L367 368H355Z") +
    reflect(368, box(0, 0, 1000, 6, 3) + box(0, 6, 1000, 4, 5) +
      box(0, 18, 1000, 12, 12) + box(0, 35, 1000, 5, 20) +
      line(5, 3, "M0 48H1000", "8 5")) +
    box(445, 0, 6, 368, 12) + box(459, 0, 15, 368, 20) +
    repeat(7, i => gem(466, 63 + i * 40, 6, 22, 11)));
  tile("fall", 8, 444, 302, 558, 4,
    fill(3, "M78 0H204Q140 109 90 340Q122 137 78 0Z") +
    fill(5, "M54 0H84Q110 151 78 326Q85 125 54 0Z") +
    mirror(302, box(0, 0, 4, 558, 3) + box(5, 0, 3, 558, 5) + box(11, 0, 7, 558, 12) +
      box(22, 0, 3, 558, 20) + line(5, 2, "M32 0V558", "7 5")) +
    box(0, 483, 302, 15, 12) + box(0, 505, 302, 7, 20) + box(0, 541, 302, 4, 3) +
    line(5, 2.5, "M0 536H302", "9 4") +
    gem(151, 439, 29, 20, 47) + gem(151, 439, 20, 4, 34) + gem(151, 439, 10, 12, 19) +
    gem(111, 439, 6, 20, 11) + gem(191, 439, 6, 20, 11));
  tile("centre", 333, 447, 658, 238, 4,
    reflect(238, box(0, 0, 658, 5, 3) + line(5, 3, "M0 10H658", "8 5")) +
    mirror(658, box(61, 0, 16, 238, 20) + box(90, 0, 9, 238, 12)) +
    fill(5, "M219 0L310 0L234 238H224Z"));
}

function diagonal(tile) {
  const bias = (x, y, w, h, c) =>
    fill(c, "M" + x + " " + y + "l" + w + " -" + Math.round(w * 0.56) + "v" + h +
      "l-" + w + " " + Math.round(w * 0.56) + "Z");
  tile("blade", 8, 55, 188, 957, 4,
    repeat(7, i => {
      const y = i * 123 + 13;
      return bias(0, y, 188, 24, 12) + bias(0, y + 24, 188, 3, 11) +
        bias(0, y + 35, 188, 5, 20) + bias(0, y + 66, 188, 18, 5);
    }) +
    fill(3, "M78 0L118 0L93 82Z") +
    mirror(188, box(0, 0, 3, 957, 3) + line(6, 1.6, "M6 0V958", "7 4")) +
    box(0, 837, 188, 120, 4) + line(20, 3.5, "M0 854L94 930L188 854") +
    line(6, 2, "M0 870L94 946L188 870", "7 4"));
  tile("windsor", 219, 58, 466, 161, 4,
    repeat(4, i => bias(0, i * 121 + 30, 466, 25, 12) + bias(0, i * 121 + 64, 466, 4, 20)) +
    box(0, 1, 466, 5, 5) + box(0, 155, 466, 6, 3) + line(6, 2, "M0 150H466", "7 4"));
  tile("slide", 220, 245, 480, 70, 20, box(0, 0, 480, 5, 22) + box(0, 65, 480, 5, 18) +
    line(19, 4, "M23 15H460M23 55H460") + fill(22, "M77 70L146 0H188L119 70ZM129 70L198 0H210L141 70Z") +
    repeat(4, i => fill(18, "M" + (371 + i * 17) + " 47l18 -24h7l-18 24Z")));
}

function cord(tile) {
  tile("string", 8, 58, 1000, 84, 4, reflect(84,
    box(0, 0, 1000, 6, 2) + box(0, 6, 1000, 4, 5) +
    box(0, 11, 1000, 6, 20) + line(5, 2.4, "M0 23H1000", "9 4")) +
    repeat(10, i => fill(5, "M" + (i * 100 - 8) + " 59l39 -35h7l-39 35Z")));
  tile("loop", 8, 174, 1000, 72, 4, reflect(72,
    box(0, 0, 1000, 4, 3) + box(0, 7, 1000, 5, 20) +
    line(6, 2, "M0 17H1000", "9 6")) +
    repeat(3, i => box(462 + i * 31, 0, i === 1 ? 15 : 7, 72, i === 1 ? 12 : 20)));
  tile("keeper", 8, 272, 192, 214, 4,
    mirror(192, box(0, 0, 9, 214, 3) + box(14, 0, 8, 214, 20)) +
    fill(5, "M0 66L192 113V124L0 75Z"));
}

function ascot(tile) {
  const hem = (h, w, inset) => {
    const y = h - 36;
    return mirror(w, box(0, 0, 4, h, 3) + line(2, 2, "M7 0V" + h) + box(11, 0, 5, h, 20) +
      line(3, 2.5, "M22 0V" + h, "7 5")) +
      box(0, y, w, 5, 19) + box(0, y + 10, w, 3, 20) + box(0, h - 4, w, 4, 3) +
      line(3, 2, "M0 " + (y + 20) + "H" + w, "7 5") +
      repeat(9, i => {
        const x = 41 + i * (w - 82) / 8;
        return gem(x, y - 21, 5, i % 2 ? 20 : 19, 12) + point(x, y - 6, 2.5, 20) +
          (i % 2 ? "" : gem(x, y - 48, 4, inset, 9));
      });
  };
  tile("train", 8, 60, 386, 852, 4,
    fill(3, "M45 0L99 0Q98 211 61 580Q76 214 45 0ZM235 0L309 0Q256 105 230 571Q218 234 235 0Z") +
    fill(5, "M99 0L135 0Q129 151 82 535Q93 256 99 0Z") + hem(852, 386, 12));
  tile("ruffle", 410, 60, 464, 650, 4,
    fill(3, "M19 0H91Q105 141 55 449Q76 196 19 0ZM160 0H235Q189 216 217 499Q170 348 160 0ZM343 0H424Q369 157 381 510Q353 269 343 0Z") +
    fill(5, "M96 0H121Q141 136 100 334Q116 192 96 0ZM259 0H290Q255 234 281 425Q232 244 259 0Z") +
    hem(650, 464, 12) + line(20, 3, "M33 485Q232 643 431 485") +
    gem(232, 524, 32, 20, 54) + gem(232, 524, 24, 4, 44) + gem(232, 524, 12, 12, 25) +
    mirror(464, fill(20, "M198 541Q151 537 159 498Q193 511 198 541ZM155 528Q128 485 91 499Q123 535 155 528Z")));
  tile("pleat", 416, 746, 288, 114, 4,
    reflect(114, box(0, 0, 288, 4, 3) + box(0, 9, 288, 3, 20)) +
    fill(3, "M22 43Q153 93 288 75V84Q115 98 22 43Z"));
}

function leather(tile) {
  tile("cuff", 8, 56, 1000, 336, 4,
    reflect(336, box(0, 0, 1000, 8, 3) + box(0, 8, 1000, 4, 6) +
      box(0, 16, 1000, 3, 3) + line(3, 4, "M0 31H1000") + line(6, 3, "M0 30H1000", "10 6") +
      box(0, 47, 1000, 4, 3) + box(0, 52, 1000, 14, 12) +
      box(0, 66, 1000, 4, 10) + box(0, 73, 1000, 3, 5)) +
    fill(5, "M0 114H201L249 74H368L310 126H0ZM0 209H134L196 265H82L0 222Z") +
    box(0, 116, 1000, 6, 3) + box(0, 213, 1000, 7, 3) +
    line(5, 2.2, "M0 106H1000M0 229H1000", "8 5") +
    repeat(5, i => fill(11, "M" + (113 + 39 * i) + " 66l15 -14h6l-15 14Z")));
  tile("strap", 8, 420, 1000, 114, 4,
    reflect(114, box(0, 0, 1000, 5, 2) + box(0, 5, 1000, 3, 6) +
      line(6, 2, "M0 15H1000", "9 5") + box(0, 22, 1000, 3, 3)) +
    fill(3, "M0 38H207L259 76H0ZM728 33H1000V78H677Z"));
  tile("tab", 8, 561, 502, 166, 3,
    box(9, 7, 484, 152, 5) + box(11, 12, 480, 143, 4) +
    line(6, 4, "M20 20H482V146H20Z", "11 6") +
    box(31, 40, 440, 87, 3) + box(31, 48, 440, 75, 4) +
    fill(12, "M150 107L190 60H265L247 80H197L174 107Z M191 107L208 87H258L282 60H306L265 107Z") +
    repeat(3, i => fill(i === 2 ? 20 : 11, "M" + (280 + i * 23) + " 107l40 -47h14l-40 47Z")));
}

function frill(tile) {
  const lace = repeat(20, i => {
    const x = 50 * i;
    return line(3, 2.5, "M" + x + " 9q25 67 50 0") + gem(x + 25, 61, 5, 20, 11) +
      point(x + 25, 28, 4, 3) + point(x + 20, 21, 3, 3) + point(x + 30, 21, 3, 3) +
      line(5, 2, "M" + x + " 64q25 28 50 0");
  });
  tile("lace", 8, 53, 1000, 154, 4,
    box(0, 0, 1000, 4, 3) + box(0, 5, 1000, 3, 20) + lace +
    box(0, 84, 1000, 3, 3) + line(3, 2, "M0 91H1000", "7 4") +
    repeat(10, i => fill(3, "M" + (35 + 100 * i) + " 153l16 -48l13 48Z")));
  tile("taffeta", 8, 228, 1000, 152, 12,
    reflect(152, box(0, 0, 1000, 5, 10) + box(0, 9, 1000, 4, 20) +
      line(13, 2.5, "M0 21H1000", "9 5")) +
    repeat(10, i => gem(50 + 100 * i, 76, 13, 20, 28) + gem(50 + 100 * i, 76, 8, 12, 19) +
      point(i * 100 + 23, 76, 4, 20) + point(i * 100 + 77, 76, 4, 20)));
  tile("petal", 8, 405, 718, 227, 12,
    reflect(227, box(0, 0, 718, 5, 11) + box(0, 10, 718, 6, 20) +
      line(13, 3, "M0 24H718", "7 5")) +
    fill(11, "M0 60L187 94L0 79ZM0 158L194 139L0 182Z") +
    fill(13, "M0 107L179 122L0 131ZM278 0L319 0L217 227H185Z"));
  tile("swallow", 750, 405, 226, 283, 12,
    mirror(226, box(0, 0, 5, 283, 10) + box(13, 0, 7, 283, 20)) +
    box(0, 237, 226, 8, 20) + box(0, 254, 226, 5, 4) +
    fill(11, "M55 0L118 0L107 186Z"));
}

function jewellery(tile) {
  tile("shank", 8, 50, 1000, 116, 4,
    reflect(116, box(0, 0, 1000, 8, 3) + box(0, 8, 1000, 7, 6) + box(0, 16, 1000, 4, 20)) +
    repeat(18, i => {
      const x = 28 + 55.56 * i;
      return gem(x, 58, 17, 3, 24) + gem(x, 56, 13, 5, 18) + point(x, 56, 5.7, 20);
    }) + fill(6, "M45 0L126 0L64 116H0ZM703 0L749 0L673 116H628Z"));
}

export function print(tile, key) {
  if (key === "rivet") leather(tile);
  if (key === "taffeta") frill(tile);
  if (key === "marquise") jewellery(tile);
  if (key === "accord") cord(tile);
  if (key === "asteria") tile("velour", 8, 54, 1000, 88, 4,
    reflect(88, box(0, 0, 1000, 6, 2) + box(0, 6, 1000, 3, 5) +
      line(5, 2.3, "M0 14H1000", "6 4")) +
    repeat(20, i => {
      const x = 25 + 50 * i;
      return gem(x, 44, 24, 5, 23) + gem(x, 44, 20, 4, 20) +
        (i % 2 ? gem(x, 44, 4, 20, 9) : point(x, 44, 3, 5));
    }));
  if (key === "vesper") ascot(tile);
  if (key === "pennant") satin(tile);
  if (key === "signet") diagonal(tile);
  if (["rivet", "signet"].includes(key)) return;
  const small = key === "nocturne" || key === "corolla";
  const y = small ? 56 : ["marquise", "asteria"].includes(key) ? 192 : key === "accord" ? 278 : 744;
  if (key !== "taffeta") tile("table", 734, y, 122, 122, 12,
    fill(13, "M0 0H102L0 109ZM65 122L122 70V122Z") +
    fill(11, "M0 78L60 122H0Z") + fill(15, "M8 67L67 4L81 6L17 74Z") +
    point(43, 36, 11, 25) + point(96, 77, 6, 25));
  function bead(name, x, c) {
    tile(name, x, y, 136, 122, c,
      fill(c - 1, "M0 61Q88 108 139 67V126H0Z") +
      fill(c + 1, "M0 0H136V22Q68 50 0 28Z") +
      point(44, 34, 15, 25) + point(93, 28, 6, 25) +
      line(c + 2, 5, "M24 72Q76 113 116 76"));
  }
  if (small || key === "taffeta") bead("pearl", 872, 4);
  if (small) bead("enamel", 578, 12);
}
