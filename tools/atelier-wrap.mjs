// A rolled gauze dressing with a pair of adhesive strips. Uses each
// carrier's own measured forearm, including the asymmetric wrist oval.
// --stage writes the review kit. Without it, compare installed bytes.
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadRig } from "../src/rig.js";
import { limbMesh, limbRig, tau } from "./limb-mesh.mjs";
import { atlas } from "./signature-print.mjs";
import { box, dot, fill, line, repeat } from "./atelier-shoe-art.mjs";

const { sin, cos, abs, max, sqrt } = Math;
const label = "Patchwork bandages";
const id = "AccessoryArm-Remedy";
const palette = ["#efe5d5", "#fa8d8a", "#64bcb6"];

function print(tile) {
  // Light backstitch, broken twill and a folded selvage.
  for (const i of [0,1]) {
    tile("gauze"+i,8,54+i*132,996,118,4,
      box(0,0,996,118,4) +
      repeat(27,k=>line(3,0.55,"M0 "+(k*4+5)+"H996","2.6 2.6")) +
      repeat(143,k=>line(5,0.77,"M"+(7*k)+" 0l-8 118","1.8 3.6")) +
      box(0,0,996,6,5)+box(0,108,996,10,3)+
      line(5,1.65,"M0 9H996M0 100H996","8 4") +
      (i ? fill(3,"M156 109Q331 95 408 55Q363 84 306 110Z M724 107L814 37L775 97L854 107Z")
        : fill(5,"M78 12Q172 53 207 86Q175 42 145 17Z M446 7L562 78L530 23Z")));
  }
  for (const [i,c] of [12,20].entries()) {
    tile("strip"+i,8+344*i,323,328,144,c,
      box(0,0,328,144,c-2)+box(4,4,320,136,c)+
      box(9,10,310,4,c+1)+box(8,129,312,7,c-1)+
      box(109,17,110,111,c-1,8)+box(113,20,102,104,c+1,7)+
      line(c-2,1.97,"M119 22V122 M209 22V122","6 4")+
      repeat(2,k=>repeat(4,j=>repeat(4,n=>{
        const x = (k ? 240 : 24) + 20*n + 4*(j%2), y = 39 + 22*j;
        return dot(x,y+1.3,4.2,c+1)+dot(x,y,3.8,c-2);
      })))+
      (i===0 ?
        fill(25,"M164 104L135 74C111 44 152 28 164 52C181 29 215 49 191 77Z") +
        fill(c,"M164 94L141 70C127 49 152 39 164 62C175 40 201 54 185 74Z") +
        dot(148,61,4,25)
        : line(c-1,3.7,"M132 57H198M132 74H198M132 91H198")));
  }
  // A contrasting metal keeper with an inset double slot.
  tile("clip",700,323,284,148,20,
    box(0,0,284,148,19)+box(4,5,276,136,20)+
    box(8,9,268,21,21)+box(11,126,262,10,18)+
    repeat(2,i=>box(41+i*116,42,86,67,17,14) + box(45+i*116,47,78,56,4,12)) +
    line(23,4,"M13 14H235M245 14H266"));
}

function remedy({ patch, onArm, bone }) {
  const lower = bone("LowerArm");
  const arm = (a,x,d) => [...onArm(x,a,d).slice(0,3),lower];
  // All five turns share their boundary curves. The rolled edge of
  // each successive turn lifts slightly over the preceding layer.
  const turn = (i,a) => [
    400+0.85*cos(a),419+6.7*cos(a+0.14)+1.92*sin(2*a-0.5),
    437-7.9*cos(a-1.93),455+6.7*sin(a+0.38),
    476-8.3*cos(a-0.6),493.6+1.08*sin(a),
  ][i];
  const at = (i,u,v,offset=0) => {
    const a=(u-0.5+9*i/44)*tau, x=(1-v)*turn(i,a)+v*turn(i+1,a);
    return arm(a,x,3.92 + 1.18*(1-v)**4 + 0.33*sin(tau*v+a) + offset);
  };
  for (let i=0; i<5; i++) {
    patch(44,6,(u,v)=>at(i,u,v),(u,v)=>["gauze"+(i%2),u,1-v],true);
    patch(44,1,(u,v)=>at(i,u,0,(v-1)*(i?1.18:2.8)),i ? 3 : 2,true);
  }
  patch(44,1,(u,v)=>at(4,u,1,-1.62*v),2,true);
  patch(44,1,(u,v)=>at(4,u,1-0.08*v,-1.62),3,true);
  patch(44,1,(u,v)=>at(0,u,0.08*(1-v),-2.8),3,true);

  // Cut rounded strips directly on the curved surface. Bend the mesh
  // through the corners and add a low pad under the centre of the patch.
  function strip(name,a,x,length,width,roll,depth,thick,c,crossing=0) {
    const radius = width * 0.44;
    const point = (u,v,d) => {
      const s=(2*u-1), t=(2*v-1);
      const arc=max(0,abs(s)*length/2 - (length/2-radius));
      const q=s*length/2, r=t*(width/2-radius+sqrt(max(0,radius*radius-arc*arc)));
      const angle = a+(q*cos(roll)-r*sin(roll))/28.4;
      const y = x+r*cos(roll)+q*sin(roll);
      const lift = 0.76*max(0,1-4*s*s)*(1-t*t);
      return arm(angle,y,depth+crossing*max(0,1-(1.42*s)**2)+d*(thick+lift));
    };
    patch(24,7,(u,v)=>point(u,v,1),(u,v)=>[name,u,1-v]);
    for(const e of [0,1]){
      patch(24,1,(u,v)=>point(u,e,e ? 1-v : v),c-1);
      patch(1,7,(u,v)=>point(e,v,e ? 1-u : u),c-2);
    }
    patch(24,3,(u,v)=>point(u,1-v,0),c-2);
  }
  strip("strip1",0.66,457,52,17,0.91,4.05,1.89,20);
  strip("strip0",0.66,457,52,19,-0.67,4.18,1.79,12,1.95);
  strip("strip0",-1.73,429,39,15,0.32,4.14,1.85,12);
  strip("clip",1.29,416,19,10,-0.21,4.35,1.93,20);
  strip("clip",1.17,428,19,10,-0.15,4.35,1.93,20);
}

const load = file => new Uint8Array(fs.readFileSync("public/library/" + file));
const lib = JSON.parse(fs.readFileSync("public/library/index.json"));
const stage = process.argv.includes("--stage");
const dir = stage ? "exports/atelier-wrap/" : "public/library/";
if (stage) fs.mkdirSync(dir+"pieces/zones",{recursive:true});
const emit = (file,bytes) => {
  const path=dir+"pieces/"+file;
  if (stage) fs.writeFileSync(path,bytes);
  else if (!fs.readFileSync(path).equals(Buffer.from(bytes))) throw Error("Changed "+file);
};
const part={map:id+".png"}, zone={key:id+".0",file:"zones/"+part.map};
const art=atlas(print,palette);
const paint=tex=>Array.isArray(tex) ? art.at(...tex) : art.at(tex);
emit(part.map,art.rgb);
emit(zone.file,art.mask);
for (const key of ["Astrid","Rimor"]) {
  const rig=limbRig(await loadRig(lib,load,key), key==="Rimor");
  const {buffer,...info}=limbMesh(rig,paint,remedy);
  const file=id+"-0"+key+".bin";
  emit(file,buffer);
  part[key]={file,...info};
}
const dyes=["primary","secondary","tertiary"].map((channel,i)=>
  ({key:zone.key+"."+channel,color:palette[i]}));
const row={id,slot:"AccessoryArm",label,layers:[],mask:[],parts:[part],dyes,zone};
const solar={[part.map]:"pieces/"+part.map};
if (stage) {
  const tags={[id]:["Cute","Playful","Casual","Neutral"]};
  const wardrobe={[id]:[label]};
  for(const [name,data] of Object.entries({rows:[row],wardrobe,tags,solar}))
    fs.writeFileSync(dir+name+".json",JSON.stringify(data,null,2)+"\n");
} else {
  const installed=JSON.parse(fs.readFileSync(dir+"pieces/index.json"));
  assert.deepEqual(installed.find(r=>r.id===id),row);
  assert.equal(lib.solar[part.map],solar[part.map]);
}
console.log(id,part.Astrid.n,"vertices and",part.Astrid.count/3,"triangles per pair");
