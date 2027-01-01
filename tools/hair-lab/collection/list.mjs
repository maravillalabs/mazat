// Private studio keys map to the 60 reviewed, stable haircut selectors.
import { catalog as cuts } from "../../../src/detailed/hair/catalog.js";
const rows = [
  [
    "Pilot",
    "hime:233:Miyabi:37364a",
    "wolf:Samira:Ellen:412e41",
    "curtain:curtains:Ratio:434365:m",
    "side:218:Yoimiya:eead69",
  ],
  [
    "Shaping the silhouette",
    "layers:246:Vivian:c3c2ef",
    "shag:254:Lighter:173941:m",
    "curve:240:Jane:2d373b",
    "tails:227:Aria:f6a5b2",
  ],
  [
    "Fringes & swept roots",
    "bob:232:Belle:344675",
    "fringe:222:Miyabi:343b43",
    "coronet:a5e131cedde06917:Evelyn:f7dfa3",
    "sweep:79e95dc780163479:Wise:9599aa:m",
  ],
  [
    "Waves & low ties",
    "waves:Ella:Lingsha:813b41",
    "pony:237:Evelyn:edc592",
    "plaits:238:Vivian:c0bede",
    "bun:d8ef7bb1655122d1:Chiori:674343",
  ],
  [
    "Rounded bobs",
    "classic:241:Belle:394a82",
    "blunt:249:Miyabi:382642",
    "wavy:230:Jane:684858",
    "swept:231:Belle:506694",
  ],
  [
    "Asymmetry",
    "angled:248:Jane:314343",
    "bangs:225:Belle:5d5794",
    "sidebob:Raya:Ellen:623949",
    "sides:226:Lingsha:98483a",
  ],
  [
    "Pixies",
    "pixie:216:Belle:46657b",
    "sidepix:215:Ellen:642935",
    "splitpix:220:Wise:9d99b5",
    "roundpix:219:Belle:425bab",
  ],
  [
    "Soft layers",
    "soft:253:Jane:373746",
    "sweptshag:250:Lighter:354652:m",
    "layered:Astrid:Ellen:8e4854",
    "softcrop:252:Wise:9488ae:m",
  ],
  [
    "Mullets & spikes",
    "spiky:251:Lighter:224444:m",
    "wispy:243:Jane:3c364f",
    "sleek:247:Ratio:545188:m",
    "wind:tempest:Wise:abc4d3:m",
  ],
  [
    "Parts & lift",
    "ivy:ivy:Wise:555261:m",
    "neat:neat:Ratio:363154:m",
    "split:Rimor:Wise:9e96a9:m",
    "quiff:quiff:Lighter:264742:m",
  ],
  [
    "Graphic crops",
    "caesar:caesar:Wise:967872:m",
    "spiked:221:Lighter:4b5456:m",
    "bowl:242:Belle:314571:m",
    "taper:Tio:Wise:a6a2bf:m",
  ],
  [
    "Braids",
    "braidcrop:217:Vivian:b4a6c0",
    "braidbob:224:Evelyn:f3c890",
    "sidebraid:229:Lingsha:823643",
    "twinbraids:234:Vivian:c0c5e6",
  ],
  [
    "Pairs & bunches",
    "bunches:228:Aria:f5afca",
    "lowtails:236:Vivian:c4b2df",
    "shorttails:245:Aria:e891a4",
    "twintails:239:Aria:eab0d7",
  ],
  [
    "Ties & knots",
    "warrior:ronin:Lighter:2f4651:m",
    "sleekpony:244:Ayaka:9e9ac5",
    "knot:223:Yoimiya:e59e60",
    "highbun:Yvette-Proto:Chiori:76363b",
  ],
  [
    "Twists & coils",
    "twist:9d94523aea539770:Chiori:7b3d43",
    "double:235:Aria:d594a4",
    "hightop:high-short:Wise:433240:m",
    "afro:afro-short:Lighter:4a3840:m",
  ],
];
export const batches = [];
export const catalog = Object.create(null);
export const accents = {};
for (const [batch, [title, ...specs]] of rows.entries()) {
  const keys = [];
  for (const spec of specs) {
    const [key, id, muse, pigment, male] = spec.split(":");
    const source = cuts.find((x) => x.id === id || x.id === "AllHair-" + id);
    if (!source || source.alt || catalog[key]) throw Error("Unknown or duplicate primary style " + key);
    keys.push(key);
    for (const cut of cuts.filter((x) => x.parent === source.id)) {
      const name = key + (cut.alt || "");
      const label = cut.label.replace(/\b\w/g, (c) => c.toUpperCase());
      catalog[name] = {
        key: name,
        parent: key,
        base: cut.id,
        source: name,
        batch,
        title: label,
        alt: cut.alt,
        male: male === "m",
        pigment: "#" + pigment,
        brows:
          { hime: "#483547", wolf: "#4b3140", curtain: "#3a3244", side: "#9a5350" }[key] ||
          (male ? "#343044" : "#544051"),
        muse,
        plate: 1,
      };
      accents[name] =
        {
          Lighter: "Aqua",
          Aria: "Aqua",
          Belle: "Aqua",
          Jane: "Cool Red",
          Ellen: "Cool Red",
          Miyabi: "Aqua",
          Yoimiya: "Pink",
        }[muse] || "White";
    }
  }
  batches.push({ batch, title, keys });
}
export const all = Object.keys(catalog);
if (
  all.length !== cuts.length ||
  new Set(all.map((k) => catalog[k].base)).size !== cuts.length ||
  batches.some((b) => b.keys.length !== 4)
)
  throw Error("Incomplete studio inventory");
export function selection(args) {
  if (args.includes("--all")) return all;
  const group = args.filter((x) => /^b\d+$/.test(x)).map((x) => Number(x.slice(1)));
  const chosen = all.filter((k) => args.includes(k) || group.includes(catalog[k].batch));
  if (!chosen.length) throw Error("Choose a batch such as b1 or a style key");
  return chosen;
}
