import { basis, ellipse, rounded, sides } from "./atelier-shoe-mesh.mjs";
import { outsole, upper } from "./atelier-shoe-last.mjs";
import { box, dot, fill, line, panel, repeat, seam, sew, side, solePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, PI } = Math;

// The Solar kit uses charcoal toe sliders, orange leather and a white
// reflective stripe. Aim the vent lines and quarter panel towards the toe.
export function relayArt(tile) {
  solePrint(tile,12,20);
  side(tile,
    panel("M-110 14V211L-86 211L-71 125L-50 96L-32 54L11 30V16Z",11) +
    line(15,2,"M-98 128L-90 122L-85 127L-72 96L-28 33") +
    line(4,2.4,"M-97 28H-50L-33 40L-46 39L-66 34H-97") +
    panel("M-99 104L-71 99L-51 119L-49 189L-102 204Z",3) +
    line(5,2,"M-99 114L-78 109L-58 126L-58 178") +
    repeat(4,i=>line(12,3,"M-99 "+(135+i*6)+"l38 -11")) +
    panel("M-93 80L-76 96L-47 104L-34 93L-12 85L9 39L-92 47Z",3) +
    fill(20,"M-97 52L-60 57L-39 66L-46 77L-25 71L14 54L34 52L-1 47L-36 52L-70 47L-97 46Z") +
    fill(12,"M-68 57L-37 60L-21 65L-34 63L-39 69Z") +
    line(12,2,"M-99 38H-61L-31 46L-1 40") +
    panel("M-36 122L-19 92L14 81L51 81L74 97H101L96 47L65 35L30 40L5 56L-26 73Z",4) +
    sew("M-27 101L-19 79L3 60L33 44L63 39L87 50") +
    repeat(8,i=>dot(23+5*i,51+0.025*(i-4)**2,1.2,1)+dot(22+5*i,54,0.64,6)) +
    panel("M49 15L54 43L86 65H148V15Z",12) +
    line(15,1.3,"M54 31L59 41L88 61H145") +
    fill(14,"M88 44Q100 40 136 45L128 50L122 46L100 47Z") +
    panel("M-85 189L-54 179L25 153L61 177L37 218H-96Z",5) +
    fill(20,"M-83 172L-40 159L-11 160L-9 161L-37 164L-81 179Z") +
    seam("M-99 23H64L147 33",11));
  tile("flex",680,54,192,700,11,
    box(0,0,192,700,10)+box(5,0,182,700,12)+
    line(14,4,"M16 0V700M176 0V700","12 5") +
    repeat(11,i=>line(10,6,"M15 "+(26+i*59)+"l76 27 87 -27") +
      line(13,3,"M15 "+(31+i*59)+"l76 27 87 -27")));
  tile("zip",892,54,84,700,9,
    box(2,0,8,700,13)+box(74,0,8,700,13)+
    repeat(48,i=>box(18,i*14.5,26,8,16,1) + box(42,5+i*14.5,25,8,17,1)));
  tile("closure",680,776,324,74,11,
    box(0,0,324,8,9)+box(0,65,324,9,9)+line(15,2,"M0 13H324 M0 60H324","8 4")+
    repeat(27,i=>box(i*12,18,7,37,13,2)));
  tile("shield",680,870,148,138,4,
    dot(74,69,61,3)+dot(74,69,55,4)+
    fill(11,"M19 47L50 79L74 94L97 79L129 47L96 60L74 37L52 60Z") +
    fill(20,"M25 52L72 73L116 59L73 88Z") +
    fill(20,"M56 58L74 42L91 58L73 66Z"));
  tile("cap",846,870,158,138,12,
    line(15,3,"M0 9H158") + box(0,0,158,5,10) +
    fill(14,"M37 111Q76 91 136 107L96 105L79 104L62 105Z") +
    line(17,1.8,"M89 99H101 M105 99H111"));
}

function zipper(g,{at,field,top}) {
  const start = 3.58;
  const gusset = (u,v,d) => {
    const a = (u-0.5)*(0.56+0.44*v);
    return field(a,start+(top-start)*v,d+0.74);
  };
  g.tape(gusset,12,24,2.3,"flex",10);
  for (const s of [0,1]) g.piping(t=>gusset(s,t,2.64),1.22,5,24);
  g.tape((u,v,d)=>{
    const k = start + 0.18 + (top-start-0.41)*v;
    return field((u-0.5)*0.2,k,d+3.2);
  },4,28,2.56,"zip",9,11);
  g.pad(basis(at,0,start+0.19),0,0,4.42,10.5,3.5,2.3,17);
  const f = basis(at,0,top-1.13);
  g.mount(f(0,0,5),()=>{
    g.pad(f,0,5,4.9,11.7,14.1,4.25,18,3.7);
    g.pad(f,0,3.6,8.18,5.2,11.7,4.1,12);
    const loop = rounded(11.2,21.3,4.9,3);
    g.cord([...loop,loop[0]].map(([x,y])=>f(x,y-5.6,11-0.16*y)),1.68,18,8);
    g.pad(f,0,-13.25,11.25,13.2,8.8,5.4,5);
    g.pad(f,0,-13.12,16.53,7.5,1.48,0.71,12);
  });
}

export function relay(g) {
  outsole(g,[-91,135,44.5],[
    [2.25,-1.5],[3.6,0.8,9],[8.3,2.45,10],[9.6,2.64,11],
    [11,2.82,4],[14.7,2.95,11],[17,2.74,12],[18.3,2.5,19],[21,2.2,10],
    [22.4,1,12],[22.6,-1,10],
  ],{power:0.89});
  const last = upper(g,[
    [18,-91,135,44.5],[28,-92,135,44.6],[38,-91,130,44.3],
    [44,-90,116,43.8],[51,-89,96,43.4],[61,-88,76,42.7],
    [73,-87,59,41.5],[85,-85,46,40.3],[99,-83,33,39],
    [115,-82,24,37.2],[132,-81,17,36.4],[150,-79,14,35.4],
    [168,-79,13,35.8],[187,-80,13,36.6],[205,-82,14,37.4],
    [215,-82,14,37.8],
  ],{ power:0.89, cut:a=>3.4*cos(a),trim:11,lining:9,lip:4.31,pipe:19 });
  const {at,field} = last;
  const slider = (u,v,d)=>{
    const a = 2.55*(u-0.5);
    return field(a,0.51+(3.17-0.43*a*a)*v,d+0.22);
  };
  g.tape(slider,24,7,2.04,"cap",10);
  g.piping(t=>slider(t,1,2.1),0.78,14,32);
  // Twin ankle protectors. A raised enamel disc is visible on the
  // outside, a flatter rubber panel sits between the boots.
  for (const s of sides) {
    const boss = (x,y,d)=>field(s*1.61+x/50,8.98+y/16,d);
    const rim = ellipse(21.6,21.6,24);
    g.badge(boss,rim,[[-0.4,1],[3.5,1,10],[5,0.93,12],[5.6,0.79,13]],3,11);
    g.ring((x,y,d)=>boss(x,y,4.92+d),18.3,18.3,1.18,19,24,5);
    if (s>0) g.badge(boss,ellipse(15,15,20),[[4.7,1],[7.22,0.97,2],[8,0.89,5]],11,"shield");
    else {
      g.badge(boss,ellipse(14.1,14.1,16),[[5.75,1]],null,12);
      g.ring((x,y,d)=>boss(x,y,5.05+d),8.9,8.9,1.1,14,16,4);
      g.stud(boss,0,0,4.9,3.4,17);
    }
    const edge = basis(at,s*1.15,2.26);
    g.stud(edge,0,0,1.9,2.14,18);
  }

  // Four separate folds flex behind the ankle. The top strap buckles
  // over the side of the boot and leaves the centre zip accessible.
  for (let i=0; i<4; i++) {
    g.tape((u,v,d)=>{
      const a = PI + 1.91*(u-0.5);
      const q = sin(PI*u);
      return field(a,7.23+0.84*i+0.79*v-0.42*q,d+0.53+q*(0.4+2.72*sin(PI*v)));
    },18,4,1.7,4,3);
  }
  for (const s of sides) g.piping(t=>field(PI+0.955*s,7.12+3.48*t,1.72),1.34,3,14);
  g.tape((u,v,d)=>{
    const a = 1.09+(2*PI-2*1.09)*u;
    return field(a,12.17+1.19*v+0.39*cos(a),d+0.84);
  },44,3,3.46,"closure",10);
  for (const s of sides) {
    const f = (x,y,d)=>field(1.28*s+x/44,12.87+y/18,3.67+d);
    g.pad(f,0,0,-3.5,28,31.8,6.1,12,5.1);
    g.pad(f,0,0,2.09,23.3,24.7,3.7,17,4.8);
    if (s>0) {
      g.pad(f,1.5,0,5.57,24.2,16,4.41,12,2.8);
      for (let i=0; i<4; i++) g.pad(f,-3.7+i*3.7,0,9.82,1.6,10.4,1.16,15);
      g.pad(f,-10.6,0,5.13,4.8,19,4.2,4);
    } else g.stud(f,0,0,5.66,4.95,11,12);
  }
  zipper(g,last);
}
