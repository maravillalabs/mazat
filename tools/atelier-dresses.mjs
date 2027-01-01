// Run this from a clean checkout. --stage builds private previews, --write
// publishes the pieces locally, no flag verifies output against the library.
import fs from "node:fs";
import { decode, encode } from "fast-png";
import { loadRig } from "../src/rig.js";
import { launch } from "./shirt-review/batch.mjs";
import { covered } from "./atelier-tee-art.mjs";
import { rasterize } from "./atelier-print.mjs";
import { designs, dress } from "./atelier-dress-pattern.mjs";
import { dressPrint } from "./atelier-dress-art.mjs";

const stage = process.argv.includes("--stage"), write = stage || process.argv.includes("--write");
const filters = process.argv.slice(2).filter(k => !k.startsWith("--"));
const root = new URL("../public/library/", import.meta.url);
const work = new URL("../exports/atelier-outfit/", import.meta.url);
const target = stage ? work : root;
const load = path => fs.readFileSync(new URL(path, root));
const lib = JSON.parse(load("index.json")), rigs = {};
for (const model of ["Astrid","Rimor"]) rigs[model] = (await loadRig(lib,load,model)).doc;
if (write) {
  fs.mkdirSync(new URL("pieces/zones/",target),{ recursive:true });
  fs.mkdirSync(work,{recursive:true});
}
function save(file, bytes) {
  const p = new URL("pieces/"+file,target);
  if (write) fs.writeFileSync(p,bytes);
  else if (!Buffer.from(bytes).equals(fs.readFileSync(p))) throw Error("Outdated "+file);
}
function lining(key, d) {
  // Keep shoulders, cleavage, back and the hem opening intact.
  const shoulder = d.coat === "kimono" ? x => x < 89 ? 271 : 202 : d.strap ? x => x < 102 ? 267 : 306 : d.sleeve === "bound" ? x => x > 90 && x < 233 ? 294 : 213 : undefined;
  const data = decode(covered(false, { shoulder, armEnd:d.armEnd ?? 0, bodyEnd:575 })).data;
  if (d.legs) {
    const cuff = d.legs === "Denim" ? 981 : 970;
    for (let y=523; y<cuff; y++) for (let x=0; x<1024; x++)
      if (x<246 || x>=778 || y<585 || y<646 && Math.abs(x-511.5)<11) data[1024*y+x]=0;
    return encode({width:1024,height:1024,channels:1,data},{zlib:{level:9}});
  }
  for (let y=523; y<646; y++) for (let x=0; x<1024; x++) {
    if (x<246 || x>=778 ? y<583 : y<578 || Math.abs(x-511.5)<10.7) data[1024*y+x]=0;
  }
  return encode({width:1024,height:1024,channels:1,data},{zlib:{level:9}});
}
const catalog = { rows:[], wardrobe:{}, tags:{}, solar:{} };
const browser=await launch();
try {
  const page=await browser.newPage();
  for(const [key,d] of Object.entries(designs)){
    const id="Onepiece-"+key, base=d.family ?? id, map=id+".png", fabric=id+".0", mask=base+"-cover.png", part={map};
    if(filters.length && !filters.includes(key))continue;
    for(const [model,doc] of Object.entries(rigs)){
      const {bytes,...info}=dress(doc,model,key);
      const file=base+"-0"+model+".bin";
      if (base===id || !write) save(file,bytes);
      part[model]={file,...info};
    }
    const {color,zone}=await rasterize(page,ink=>dressPrint(d,ink),2048,d.finish==="service");
    save(map,color);
    save("zones/"+map,zone);
    if (base===id || !write) save(mask,lining(key,d));
    const dyes=["primary","secondary","tertiary"].map((name,i)=>({key:fabric+"."+name,color:d.colors[i]}));
    catalog.rows.push({id,slot:"Onepiece",...(d.family && {family:d.family}),label:d.label,nativeCut:d.fall ?? true,...(!d.legs && {nativeSkirt:true,flared:true}),parts:[part],
      layers:[],mask:[mask],dyes,zone:{key:fabric,file:"zones/"+map}});
    catalog.wardrobe[id]=[d.label];
    catalog.tags[id]=d.tags;
    catalog.solar[map]="pieces/"+map;
    console.log(id,part.Astrid.n,"vertices",part.Astrid.count/3,"faces");
  }
} finally { await browser.close(); }
if(write)for(const [k,rows] of Object.entries(catalog)){
  fs.writeFileSync(new URL(k+".json",work),JSON.stringify(rows,null,2)+"\n");
}
