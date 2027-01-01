import groups from "./hairstyles.json" with { type: "json" };
import { canonicalCut, fullCuts } from "./detailed/settings.js";

export const bald = "Bald";
// Historical IDs are lookup keys only. No old meshes or textures are loaded.
const index = new Map();
for (const [slot, styles] of Object.entries(groups)) {
  for (const [group, entries] of Object.entries(styles)) {
    for (const [label, ids] of Object.entries(entries)) {
      const item = { slot, group, label, ids, order: index.size };
      for (const id of ids) index.set(id, item);
    }
  }
}
export function hairStyle(row) {
  return (
    index.get(row.id) ?? {
      slot: row.slot,
      label: row.label,
      group: "Other",
      ids: [row.id],
      order: Infinity,
    }
  );
}
export function hairRack(rows) {
  return rows.filter(row => fullCuts.has(row.id)).map(row => ({
    ...row, ...hairStyle(row), label: fullCuts.get(row.id).label,
  })).sort((a, b) => a.order - b.order);
}

export function selectCut(p, id) {
  if (id === bald || id.startsWith("AllHair-")) p.locks = { AllHair: id };
  else {
    p.style = id;
    p.locks = {};
  }
}

// Most saved projects have a complete cut. For pre-guide combinations,
// prioritize the tied silhouette, then the back length, then the bangs.
// A project containing only a small accent retains its starter cut.
const byLabel = new Map([...fullCuts.values()].map(cut => [cut.label, cut.id]));
function closestCut(locks) {
  const tied = index.get(locks.Tied);
  const back = index.get(locks.Back);
  const front = index.get(locks.Front);
  if (tied) {
    const name = tied.label;
    if (tied.group === "Buns")
      return /buns|Twin/.test(name) ? "Double buns" : /Coil|Loop/.test(name) ? "Coiled bun" : "High bun";
    if (tied.group === "Twin tails" || /twins|tails|Twin|Double/.test(name))
      return /Low/.test(name) ? "Low pigtails" : /Short|Bob/.test(name) ? "Short pigtails" :
        /High/.test(name) ? "High pigtails" : "Twin tails";
    if (/Low/.test(name)) return "Low pony";
    if (/Spiky|tuft|spikes|Sprout|Wild/.test(name)) return "Warrior tail";
    return /waves/.test(name) ? "Loose waves" : "Sleek pony";
  }
  if (back) {
    const name = back.label;
    if (byLabel.has(name)) return name;
    if (back.group === "Tied back")
      return /Twist/.test(name) ? "Twisted bun" : /Undercut/.test(name) ? "Taper fade" :
        /Twin/.test(name) ? "Twin tails" : /pony/.test(name) ? "Sleek pony" : "High bun";
    if (back.group === "Braids") return "Braided bob";
    if (back.group === "Crops")
      return /Tapered/.test(name) ? "Taper fade" : /Neat/.test(name) ? "Neat side part" :
        /Tousled|Shaggy/.test(name) ? "Tousled shag" : /Pointed|V-shaped/.test(name) ? "Spiky mullet" : "Soft crop";
    if (back.group === "Bobs")
      return /Flared|Flipped|Rolled/.test(name) ? "Curved bob" : /Choppy|Shaggy/.test(name) ? "Wavy bob" :
        front?.group === "Parted bangs" ? "Parted bob" : "Classic bob";
    if (/waves/.test(name)) return "Loose waves";
    if (/Hime|hime/.test(front?.label)) return "Hime cut";
    return front?.group === "Blunt bangs" || /Long straight/.test(name) ? "Straight fringe" : "Long layers";
  }
  if (front) {
    if (byLabel.has(front.label)) return front.label;
    if (/hime/i.test(front.label)) return "Hime cut";
    return { "Blunt bangs": "Straight fringe", "Short bangs": "Soft crop", "Layered bangs": "Layered crop",
      "Parted bangs": "Curtain part", "Side bangs": "Swept bob", Tousled: "Windswept spikes" }[front.group];
  }
}

export function normalizeHair(project, changes) {
  const locks = project.locks;
  if (project.base === "import" || !locks || typeof locks !== "object" || Array.isArray(locks)) return project;
  const keys = Object.keys(locks);
  if (!keys.length) return project;
  if (locks.AllHair === bald) {
    if (keys.length !== 1) throw Error("Bald cannot be combined with other hair pieces.");
    return project;
  }
  const selected = canonicalCut(locks.AllHair);
  for (const key of keys) {
    if (key === "AllHair" && fullCuts.has(selected)) continue;
    if (index.get(locks[key])?.slot !== key) throw Error("Unknown part: " + key);
  }
  const narrow = locks.Base === "Base-001";
  if (keys.every(k => k === "AllHair" || (k === "Base" && narrow)) &&
      (!selected || (selected === locks.AllHair && selected.startsWith("AllHair-")))) return project;
  const id = selected ?? byLabel.get(closestCut(locks)) ?? project.style;
  const next = { ...project };
  if (id) selectCut(next, id);
  else next.locks = {};
  if (narrow) next.locks.Base = "Base-001";
  if (keys.some(k => k !== "AllHair" && k !== "Base"))
    changes?.push({ replaced: { ...locks }, selected: id, label: fullCuts.get(id)?.label });
  return next;
}

const palette = [
  "Black",
  "Cool Gray",
  "Neutral Gray",
  "Warm Gray",
  "White",
  "Dark Brown",
  "Medium Brown",
  "Light Brown",
  "Blond",
  "Light Orange",
  "Berry",
  "Cool Red",
  "Red",
  "Peach",
  "Pink",
  "Orange",
  "Bright Yellow",
  "Yellow",
  "Yellow Green",
  "Lime",
  "Green",
  "Aqua",
  "Light Blue",
  "Blue",
  "Royal Blue",
  "Bluish Purple",
  "Purple",
  "Dark Purple",
  "Magenta",
];
export function hairColors(colors) {
  const rank = (x) =>
    palette.indexOf(x.label) === -1 ? Infinity : palette.indexOf(x.label);
  return [...colors].sort((a, b) => rank(a) - rank(b));
}
