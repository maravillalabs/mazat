// Register a library revision with node tools/asset-ids.mjs --write.
// UUIDs identify designs and components, never a path, author or permission.
// Commit the reviewed tables. On a move, move the entry in asset-files.json
// along with the file to retain its identity. Removed keys remain reserved.
import { randomUUID, createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { wardrobeCatalog } from "../src/wardrobe.js";
import { traits } from "../src/traits.js";
import { designs, fullCuts } from "../src/detailed/settings.js";
import { cosmeticChoices } from "../src/detailed/cosmetics.js";
import { physiqueFamilies, proportions } from "../src/shape-profiles.js";
import { nameLibraryParts } from "../src/export-identity.js";

const write = process.argv.includes("--write");
const root = "public/library/";
const json = f => JSON.parse(readFileSync(f, "utf8"));
const library = json(root + "index.json");
const records = "src/asset-ids.json", files = "tools/asset-files.json";
const db = json(records), fileIds = json(files);
const owners = new Set(), seen = new Set(), checked = new Map();
const trace = process.argv.includes("--trace") && process.argv[process.argv.indexOf("--trace") + 1];
const matches = [];
const mint = kind => {
  if (!write) throw Error("Unregistered " + kind + ". Review and run npm run ids:record.");
  return "mz-" + kind + "-" + randomUUID();
};
function check(id, kind) {
  assert.match(id, new RegExp("^mz-" + kind + "-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"));
  assert(!owners.has(id), "Duplicate ID " + id);
  owners.add(id);
}
function component(file) {
  if (checked.has(file)) return checked.get(file);
  assert(file && !file.includes("..") && !file.includes("\\") && !file.startsWith("/"), file);
  const sum = createHash("sha256").update(readFileSync(root + file)).digest("hex");
  const entry = fileIds[file] ??= [mint("component"), 1, sum];
  const changed = sum !== entry[2];
  if (changed) {
    entry[1]++;
    entry[2] = sum;
  }
  const result = { id: entry[0], changed };
  checked.set(file, result);
  return result;
}
function add(kind, key, paths = {}, exported = [], definition) {
  const table = db[kind] ??= {};
  assert(!seen.has(kind + "/" + key), key);
  seen.add(kind + "/" + key);
  const entry = table[key] ??= [mint(kind), 1];
  const parts = {};
  const components = {};
  let changed = false;
  for (const [role, path] of Object.entries(paths)) if (path) {
    const part = component(path);
    if (trace) components[role] = { file: path, componentId: part.id, revision: fileIds[path][1] };
    changed ||= part.changed;
    if (exported.includes(role)) parts[role] = part.id;
  }
  const links = Object.keys(parts).length ? parts : undefined;
  // Authored slider presets have no standalone library file. Track changes
  // to each canonical definition separately, without churning sibling IDs.
  const signature = definition && createHash("sha256").update(JSON.stringify(definition)).digest("hex");
  if (signature && entry[3] && signature !== entry[3]) changed = true;
  if (changed || entry[2] && JSON.stringify(entry[2]) !== JSON.stringify(links)) entry[1]++;
  entry.length = 2;
  if (links || signature) entry.push(links ?? null);
  if (signature) entry.push(signature);
  if (trace && (trace === key || trace === entry[0] ||
      Object.values(components).some(c => c.file === trace || c.componentId === trace)))
    matches.push({ kind, key, assetId: entry[0], revision: entry[1], components });
}
const piece = f => f && "pieces/" + f;
for (const r of wardrobeCatalog(json(root + "pieces/index.json"))) {
  if (!r.parts) {
    if (r.cap) add("cap", r.id, { paint: piece(r.cap) }, ["paint"]);
    else assert(r.guide && fullCuts.has(r.id), "Unknown guide " + r.id);
    continue;
  }
  const paths = {}, fitted = [];
  // A saved custom painting may still select its original panel layout.
  // Both geometry sets belong to the same design, with distinct components.
  for (const [prefix, layout] of [["", r], ["original", r.previousLayout]]) {
    if (!layout) continue;
    for (const [i, part] of layout.parts.entries()) {
      for (const rig of ["Astrid", "Rimor"]) {
        const name = prefix + rig[0] + i;
        if (part[rig]) {
          paths[name] = piece(part[rig].file);
          fitted.push(name);
        }
      }
      paths[prefix + "paint" + i] = library.solar[part.map] || piece(part.map);
    }
    for (const k of ["mask","layers"])
      for (const [i, f] of (layout[k] || []).entries()) paths[prefix+k+i] = piece(f);
    paths[prefix + "zones"] = piece(layout.zone?.file);
  }
  add("wear", r.id, paths, fitted);
}
function rig(kind, id, file, key) {
  const {doc, parts, faceMaps} = json(root + file);
  const names = structuredClone(doc);
  nameLibraryParts(names, ["Tio","Rimor"].includes(key) ? "M" : "F");
  assert.deepEqual(names, doc, "Unregistered native mesh names in " + file);
  const paths = { descriptor: file, faceMaps: faceMaps?.file };
  for (const [i, q] of parts.entries()) paths["block" + i] = q.file;
  add(kind, id, paths, ["descriptor"]);
}
for (const [id, file] of Object.entries(library.rigs)) rig("rig", id, file, id);
for (const [id, base] of Object.entries(library.bases)) rig("preset", id, base.file, base.rig);
for (const c of fullCuts.values()) {
  if (c.alt) continue;
  const id = db.hair[c.id] ??= [mint("hair"), 1];
  const filename = "detailed/hair/" + id[0] + ".bin";
  add("hair", c.id, { guide: filename }, ["guide"]);
}
for (const s of ["F","M"]) {
  add("sculpt", s+"-body", { surface:"detailed/"+s+"-body.bin", ink:"detailed/"+s+"-detail.bin", fit:"detailed/"+s+"-fit.bin" }, ["surface","ink"]);
  for (const type of ["face","scalp","body","hair"]) add("mesh", s+"-"+type);
}
for (const [family, bodies] of Object.entries(physiqueFamilies))
  for (const [body, presets] of Object.entries(bodies))
    for (const [name, values] of Object.entries(presets))
      add("physique", family + "." + body + "." + name, {}, [], proportions(values));
for (const [k, group] of Object.entries(designs)) for (const {id} of group) {
  const paths = {};
  for (const s of ["F","M"]) {
    paths["preview"+s] = "detailed/face/"+s+"-"+k+"-"+id+".webp";
    if (k === "eye" && id !== "base") paths[s] = "detailed/"+s+"-"+id+".bin";
  }
  add("detail", k+"."+id, paths, ["F","M"]);
}
for (const [k, group] of Object.entries(cosmeticChoices)) {
  if (k === "markSide") continue;
  for (const id of Object.keys(group).slice(1)) {
    const preview = "detailed/makeup/";
    add("makeup", k+"."+id, { F:preview+"F-"+k+"-"+id+".webp", M:preview+"M-"+k+"-"+id+".webp" });
  }
}
for (const [k, group] of Object.entries(traits))
  for (const id of Object.keys(group)) add("trait", k+"."+id);
for (const file of readdirSync(root+"features").filter(f=>f.endsWith(".png")))
  add("feature", file.slice(0,-4), {art:"features/"+file}, ["art"]);
for (const dir of ["skin","patterns"])
  for (const file of readdirSync(root+dir,{recursive:true}).filter(f=>f.endsWith(".png"))) {
    const path = dir + "/" + file.replaceAll("\\","/");
    add("palette", path, {paint:path});
  }
for (const [kind, rows] of Object.entries(db)) {
  for (const [key,[id,rev,links]] of Object.entries(rows)) {
    check(id,kind);
    assert(Number.isInteger(rev) && rev>0,key);
    if (!seen.has(kind+"/"+key)) {
      // Keep the UUID for older saves without advertising a deleted file.
      rows[key]=[id,rev];
    }
  }
}
for (const [key,row] of Object.entries(fileIds)) {
  if (!existsSync(root+key) && !checked.has(key)) {
    // Never transfer an obsolete file's UUID to its replacement.
    delete fileIds[key];
    continue;
  }
  check(row[0],"component");
}
const entries = (obj, pad) => Object.keys(obj).sort().map(k=>pad+JSON.stringify(k)+": "+JSON.stringify(obj[k])).join(",\n");
function emit(file, obj, grouped) {
  const text = "{\n"+(grouped ? Object.keys(obj).sort().map(k=>'  '+JSON.stringify(k)+': {\n'+entries(obj[k],"    ")+"\n  }").join(",\n"):entries(obj,"  "))+"\n}\n";
  if (write) writeFileSync(file,text);
  else assert(text===readFileSync(file,"utf8").replaceAll("\r\n","\n"), "Review "+file+" and update with npm run ids:record");
}
emit(records,db,true);
emit(files,fileIds,false);
if (trace) {
  console.log(JSON.stringify(matches, null, 2));
  if (!matches.length) process.exitCode = 1;
} else console.log("Verified",seen.size,"Mazat design IDs,",checked.size,"file components");
