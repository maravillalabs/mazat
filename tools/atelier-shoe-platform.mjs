import { V, basis, clamp, ease, ellipse, rounded, section, sides } from "./atelier-shoe-mesh.mjs";
import { outsole, upper } from "./atelier-shoe-last.mjs";
import { box, fill, line, panel, repeat, seam, sew, side, solePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, abs, max, PI } = Math;

export function torqueArt(tile) {
  solePrint(tile,12,20);
  side(tile,
    fill(3,"M-99 52Q-45 78 -11 63L32 78L72 70L146 77V29H-99Z") +
    panel("M-95 183H-41L-47 112L-36 94L-12 79L-24 68L-54 62L-73 47H-95Z",4) +
    sew("M-44 180L-50 111L-39 92L-17 79L-26 71L-55 65L-79 46") +
    line(6,1.2,"M-86 128L-80 88L-59 69") +
    panel("M-94 41V84Q-59 72 -44 72L-24 47Z",3) +
    sew("M-94 80Q-63 69 -46 69L-27 46") +
    panel("M-47 186H36V135Q23 123 33 104L56 86L25 83L-29 120L-41 145Z",3) +
    line(6,1.2,"M-42 164L-36 146L-28 130") +
    sew("M-43 170L-37 146L-27 124L25 87") +
    panel("M54 49L77 71Q90 79 145 78V39Z",4) +
    fill(5,"M83 66L104 64L135 70L114 68L94 70Z") +
    line(7,1,"M108 68L116 67L120 68 M102 68L105 68") +
    seam("M-99 66Q-36 61 -12 57L66 53L147 68") +
    sew("M-99 70Q-36 65 -12 61L66 57L147 72",5));
  tile("rib",680,54,324,204,4,
    repeat(14,i=>{
      const x = 23*i;
      return box(x,0,9,204,2)+box(x+9,0,3,204,5)+box(x+18,0,5,204,3);
    }) +
    line(2,4,"M0 12H324 M0 189H324") + line(6,2,"M0 16H324 M0 193H324","8 5"));
  tile("belt",680,278,324,67,3,
    box(0,0,324,6,2)+box(0,60,324,7,2)+line(6,1.9,"M0 10H324 M0 56H324","6 4") +
    box(0,21,324,25,4)+line(5,2,"M0 27H324"));
  tile("loop",680,365,324,92,20,
    box(0,0,324,8,17)+box(0,84,324,8,17)+line(23,3,"M0 13H324 M0 79H324","8 5")+
    repeat(6,i=>fill(3,"M"+(10+i*54)+" 61l18 -30h14l-18 30Z")));
  tile("platform",680,476,324,92,12,
    box(0,0,324,5,13)+box(0,5,324,6,11)+box(0,76,324,4,11)+
    repeat(13,i=>line(11,2.6,"M"+(i*25)+" 69l8 -35")));
}

// Separate tread teeth leave deep transverse grooves. Sweep each tooth
// from its actual inner to outer edge around the asymmetric toe.
function platform(g) {
  const plan = [-93,137,45.5];
  const rise = (z,y)=> 0.00165*max(0,z-71)**2 +
    0.003*max(0,-z-72)**2 + 7*ease(49,-7,z)*ease(13,43,y) +
    4.2*ease(-50,-10,z)*ease(44,4,z)*ease(26,8,y);
  const strip = ({z},_,v)=>["platform",clamp((z+110)/260),v];
  outsole(g,plan,[
    [6,1],[7.5,3,10],[14,3,10],[15.5,3.6,12],[21,3.8,12],[22,3.65,14],
    [24,3.65,11],[41,4,strip],[43,3,13],[45,3.7,11],[46,3.7,2],
    [49,3.2,3],[50,-2,4],
  ],{ power:0.82, tread:false, rise });
  for (let i = 0; i < 11; i++) {
    const center = -80 + 20.4*i;
    const pad = (u,v,d)=>{
      const z = center + 8.24 * v + 3.6*abs(u);
      const a = Math.acos(2 * (z-plan[0])/(plan[1]-plan[0]) - 1);
      const w = section(u < 0 ? -a : a,0,...plan,0.82).x;
      const x = abs(u)*(w + 1.4*Math.sign(u));
      const y = 8.8 - d;
      return V(x,y+rise(z,8),z);
    };
    g.badge(pad,rounded(2,2,0.22,2),[
      [0,1],[7.6,1,11],[8.78,0.965,10,0.89],
    ],10,i===3||i===8 ? 20 : 10);
  }
  return rise;
}

export function torque(g) {
  const rise = platform(g);
  const last = upper(g,[
    [46,-93,137,45.5],[56,-92,137,45.6],[65,-92,134,45],[71,-92,119,45],
    [76,-91,91,44.6],[83,-90,69,44],[94,-89,50,42],[109,-87,35,40],
    [126,-85,22,39],[144,-83,18,38.5],[158,-81,15,37.5],[164,-79,13,37],
    [176,-77,11.8,34],[199,-77,11.5,34],[208,-77,11,34.5],
  ],{ power:0.82, fade:3.6, rise, trim:3, lip:3.6, lining:2, pipe:5 });
  const {at,field,top} = last;
  // Roll a rib-knit tube into the leather at the ankle.
  for (let i=0; i<4; i++) {
    g.tape((u,v,d)=>{
      const a = (i+u)*PI/2, k = 11.04 + v*(top-11.04);
      return field(a,k,d+0.63*cos(28*(i+u)*PI));
    },28,6,1.72,"rib",2,3,true);
  }
  g.piping(t=>field(2*PI*t,10.68,1),1.75,3,44);
  g.piping(t=>field(2*PI*t,10.19,0.6),0.81,20,44);

  // The strap dips over the instep and threads through the metal
  // rectangle at the outer ankle.
  const path = a => 7.9 - 1.43*cos(a) + 0.14*sin(a);
  for (const s of sides) {
    const belt = (u,v,d) => {
      const a = PI * (u+(s < 0 ? -1 : 0));
      return field(a,path(a)+(v-0.5)*1.37,0.76+d);
    };
    g.tape(belt,28,5,3.2,"belt",1,2,true);
    for (const v of [0,1]) g.piping(u=>belt(u,v,2.97),0.82,5,28);
    const f = basis(at,s*2.33,path(s*2.33));
    g.stud(f,0,0,3.6,3.23,20);
  }
  const clip = (x,y,d) => {
    const a = 1.17 + (0.923*x - 0.385*y)/47;
    return field(a,path(1.17)+(0.923*y+0.385*x)/16,3.85+d);
  };
  const outline = rounded(31,30,6);
  g.cord([...outline,outline[0]].map(([x,y])=>clip(x,y,2.28)),2.63,20,8);
  g.pad(clip,0,0,0.7,4.4,31.3,3.2,20);
  g.pad(clip,-7.6,0,2.93,18.1,3.4,3.5,21);
  g.pad(clip,25,0,0,6.1,25.4,4.9,5);
  for (const x of [-24,-32]) {
    const f = (u,v,d)=>clip(x+u,v,d);
    g.ring(f,2.43,2.43,0.77,19,10,5);
    g.badge(f,ellipse(1.9,1.9,10),[[0.18,1]],null,1);
  }

  // Both ends of the folded pull tuck below the belt.
  const pull = (u,v,d) => {
    const a = PI*u;
    const z = -80 - 10*sin(a) - 6.15*sin(2*a) - d*cos(a);
    return V(18*(v-0.5),147 + (74+d)*sin(a),z);
  };
  g.tape(pull,20,4,2.2,"loop",17,19);
}
