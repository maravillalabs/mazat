import { V, basis, clamp, ease, ellipse, rounded, sides } from "./atelier-shoe-mesh.mjs";
import { outsole, upper } from "./atelier-shoe-last.mjs";
import { box, dot, fill, line, panel, repeat, seam, sew, solePrint } from "./atelier-shoe-art.mjs";

const { abs, sin, cos, max, PI } = Math;

export function dawnArt(tile) {
  solePrint(tile,4,12);
  // A quilted leather boot is visible between the overlapping plates.
  tile("side",8,54,650,545,4,
    '<g transform="translate(275 545) scale(2.5 -1.5)">' +
    fill(3,"M-110 29H148V50L102 63L40 50L-6 58L-67 78L-110 68Z") +
    panel("M76 22L85 56L137 74H148V11Z",4) +
    panel("M-45 348L-14 281L-8 202L12 122L48 89L23 70L-22 92L-44 142L-56 236Z",5) +
    line(10,1.7,"M-106 63Q-25 67 11 47L56 35Q98 23 149 41") +
    line(14,1.2,"M-109 60Q-25 64 10 44L55 32Q99 20 149 38") +
    panel("M-110 341H-65L-53 276Q-48 162 -43 131L-71 81L-110 57Z",3) +
    sew("M-70 339L-57 275Q-53 163 -48 134L-74 85L-96 68",6) +
    seam("M-51 330L-34 294L-36 162L-18 126L-39 83",4) +
    seam("M-22 346L-4 295L-12 195L17 105L54 71",5) +
    repeat(6,i=>line(5,1.7,"M-102 "+(114+i*25)+"l38 22 46 -23")) +
    fill(6,"M84 37L114 35L136 46L106 39Z") +
    line(7,1,"M97 36L126 41 M90 37L94 37") + '</g>');
  // Bevel tints are separate from the shoulder glints so both sides of
  // the ridge take the live lighting when the avatar turns.
  tile("shield",680,54,324,520,13,
    box(162,0,162,520,12) +
    fill(14,"M0 0H162V23L109 152L86 260L67 275L35 193Z") +
    fill(13,"M324 0H162L240 144L267 237L259 131Z") +
    fill(14,"M103 255L155 79L134 270L98 396L122 272L88 354Z") +
    fill(11,"M183 404L184 172L219 308L223 254L228 375Z") +
    line(10,9,"M9 0L25 392L162 510L299 392L315 0") +
    line(14,5,"M17 0L32 389L162 498L292 389L307 0") +
    line(11,5,"M26 0L50 210L162 441L274 210L298 0") +
    line(14,3,"M29 0L53 210L162 435L271 210L295 0") +
    fill(10,"M162 282L178 321L162 381L146 321Z") +
    fill(20,"M162 301L172 322L162 359L152 322Z") +
    line(14,3,"M162 13V283M162 406V518"));
  tile("wing",680,596,114,410,13,
    box(57,0,57,410,12) + fill(14,"M5 13L56 74V352L30 304L11 372Z") +
    fill(13,"M61 0H114V92L63 250Z") + fill(11,"M72 252L114 172V410H63Z") +
    box(3,0,5,410,11) + box(108,0,6,410,10) + box(53,0,4,410,15));
  tile("sabatons",810,596,194,168,12,
    box(0,0,194,24,11) + box(0,12,194,4,14) +
    fill(13,"M0 62L97 10V168H5Z") + fill(14,"M4 142L95 49V91L5 157Z") +
    line(10,5,"M0 150H194M97 0V154") + line(14,3,"M0 156H194M94 1V152"));
  tile("band",810,790,194,70,4,
    box(0,0,194,7,11) + box(0,63,194,7,11) +
    box(0,7,194,4,13) + box(0,59,194,4,13) +
    line(6,2.5,"M0 18H194M0 52H194","7 5") + repeat(6,i=>dot(16+32*i,35,4.4,3)));
}

// Short bevels step in to a brilliant-cut stone. Each crown facet has
// its own normal and shade, for a sharp shape at portrait distances.
function gem(g,f,w,h) {
  const facet = [[w,0],[0.35*w,0.68*h],[0,h],[-0.35*w,0.68*h],
    [-w,0],[-0.35*w,-0.68*h],[0,-h],[0.35*w,-0.68*h]];
  g.badge(f,facet,[[-2,1.14],[0,1.14,10],[1.9,1,14],[2.7,0.84,11]],9,16);
  g.badge(f,facet,[[2.4,0.76],[3.4,0.76,17]],null,null);
  g.badge(f,facet,[[5.8,0.46]],null,21);
  for (let i=0;i<8;i++) {
    const [x1,y1]=facet[i], [x2,y2]=facet[(i+1)%8];
    g.patch(1,1,(u,v)=>{
      const k=0.76-0.30*v;
      return f(k*(x1+(x2-x1)*u),k*(y1+(y2-y1)*u),3.4+2.4*v);
    },[21,22,23,20,19,18,19,20][i]);
  }
}

function wing(g,last) {
  const f=basis(last.at,1.47,16.52);
  // Sweep each feather along a cubic spine, with an independently
  // tapering cross section and a hard raised vane down the centre.
  for (const path of [
    [[-12,-7,1,3],[14,-8,8,19],[69,10,51,24],[89,49,70,0.7]],
    [[-13,-5,3,4],[15,13,16,22],[64,48,43,21],[77,93,60,0.6]],
    [[-15,-5,4,4],[-9,35,16,22],[38,79,31,23],[43,127,37,0.52]],
  ]) {
    const spine=v=>path[0].map((a,k)=>a*(1-v)**3 + 3*path[1][k]*v*(1-v)**2 +
      3*path[2][k]*v*v*(1-v) + path[3][k]*v**3);
    const vane = (u,v,d) => {
      const [x,y,z,w] = spine(v), a = spine(v-0.005), b = spine(v+0.005);
      const q = 2*u-1, ratio = w*q/Math.hypot(b[0]-a[0],b[1]-a[1]);
      return f(x+(b[1]-a[1])*ratio,y-(b[0]-a[0])*ratio,
        z+d+(1-abs(q))*w*0.34);
    };
    g.tape(vane,6,16,3.4,"wing",10,11);
    g.piping(t=>vane(0.5,t,3.48),0.86,14,16);
  }
  const pivot = (x,y,d)=>f(x-6,y+8,14+d);
  g.badge(pivot,ellipse(25,26,22),[[-16,1],[0,1,9],[4,0.88,11],[5,0.81,13]],9,11);
  g.ring((x,y,d)=>pivot(x,y,5+d),17.3,17.8,2.6,14);
  gem(g,(x,y,d)=>pivot(x,y,6.4+d),10.2,14.1);
}

function shin(g,last) {
  const {field} = last;
  const plate = (u,v,d=0) => {
    const q = 2*u - 1;
    const half = 0.88 + 0.36*ease(0.64,1,v) - 0.39*(1-v)**3;
    const start = 7.53 + abs(q)*1.92;
    const end = 20.62 - 1.94*abs(q) + 1.19*q**8;
    const k = start + (end-start)*v;
    const ridge = (1-abs(q))*(7.3+2.1*sin(v*PI));
    const tip = ease(0.02,0.16,v);
    return field(half*q,k,1.25 + 2.6*tip + d + ridge*(0.38+0.62*tip));
  };
  g.tape(plate,16,24,3.4,"shield",10,11);
  for (const s of [0,1]) g.piping(t=>plate(s,t,3.3),1.58,12,24);
  for (const v of [0,1]) g.piping(t=>plate(t,v,3.3),1.24,14,20);

  const socket = basis(plate,0.5,0.768);
  const star = [[0,46],[-7,19],[-30,28],[-15,6],[-29,0],[-12,-5],
    [0,-45],[12,-5],[29,0],[15,6],[30,28],[7,19]];
  g.badge(socket,star,[[-6,1],[3.2,1,11],[5.7,0.86,14]],10,10);
  gem(g,(x,y,d)=>socket(x,y,6+d),14.8,28.5);
}

function instep(g,last) {
  // Articulated toe plates overlap like a fan. The short back edges
  // disappear under the following plate as the ball of the foot rolls.
  for (const [i,k] of [3.7,5.03,6.37].entries()) {
    const cover = (u,v,d) => {
      const q = 2*u-1, t = k+(i===2 ? 2.08 : 1.45)*v + (0.53+0.18*v)*abs(q);
      const half = 1.16 - 0.08*i - 0.045*v;
      const roll = 2.56*ease(0.81,1,abs(q)) + (i===0 ? 1.67*ease(0.41,0,v) : 0);
      return last.field(q*half,t,d+1.15+1.28*(1-v)+(1-abs(q))*2.04-roll);
    };
    g.tape(cover,16,6,2.85,"sabatons",10,10);
    g.piping(t=>cover(t,0,2.76),1.18,14,16);
    for (const s of sides) {
      const f = basis(cover,0.5+0.41*s,0.4);
      g.stud(f,0,0,2.52,2.2,11,8);
    }
  }
}

export function dawn(g) {
  const arch = z=>23.2*ease(49,-38,z) + 0.00205*max(0,z-70)**2;
  outsole(g,[-91,141,43.3],[
    [0.46,-0.2],[2,1.3,1],[8,1.52,2],[9,1.6,11],[10.6,1.93,13],
    [12,2.1,2],[15.8,2.2,3],[17,-1.25,2],
  ],{ power:0.96, rise:arch, tread:false });
  g.badge((x,z,d)=>V(x,26.8-d,z-50-0.14*d),rounded(58,65,22,6),[
    [0,1],[4,1,2],[12,0.87,3],[18,0.78,3],[19,0.79,10],[21,0.82,13],
    [22,0.81,10],[26,0.8,1],[26.6,0.78,2],
  ],3,1);
  const last = upper(g,[
    [13,-91,141,43.3],[24,-91,139,43],[34,-90,134,42.8],[43,-89,120,42],
    [52,-88,97,41.4],[62,-87,79,41],[74,-87,61,40],[88,-85,44,39],
    [105,-83,29,37.6],[122,-81,20,36.9],[141,-80,14,36.4],
    [159,-79,12,35.8],[178,-79,11,35.2],[196,-81,11,35.6],
    [213,-82,11,36.3],[231,-85,11,37.6],[250,-88,12,39.6],
    [267,-91,13.5,42.2],[287,-96,15.4,44.5],[305,-99,17,47],[323,-101,19,49.4],
  ],{
    power:0.96,rise:arch,fade:6.6,counter:0.048,lip:4.6,pipe:14,trim:12,lining:2,
    cut:a=>11.8*cos(a),paint:({y,z})=>["side",clamp((z+110)/260),clamp(y*1.5/545)],
  });
  for (const k of [10.84,14.22,18.89]) {
    g.tape((u,v,d)=>{
      const a=2*PI*u;
      return last.field(a,k+0.89*(v-0.5)+0.16*cos(a),d+0.71);
    },44,3,3,"band",10,2,true);
    const f = basis(last.at,PI,k-0.16);
    g.pad(f,0,0,3.34,19.4,17.2,4,11,3.5);
    g.pad(f,0,0,7.1,11.5,8.6,1.44,4);
  }
  instep(g,last);
  shin(g,last);
  for (const s of sides) {
    const disk = (x,y,d)=>last.field(s*1.34+x/48,9.18+y/17,0.6+d);
    g.badge(disk,ellipse(16,16),[[-1,1],[2,1,10],[4.8,0.87,12]],10,11);
    g.ring((x,y,d)=>disk(x,y,4.49+d),12.8,12.8,1.51,13);
    g.stud(disk,0,0,4.4,6.11,12,12);
  }
  wing(g,last);
}
