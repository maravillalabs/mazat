import { basis, ease, ellipse, rounded, samples, section, sides, V } from "./atelier-shoe-mesh.mjs";
import { outsole, upper } from "./atelier-shoe-last.mjs";
import { box, dot, fill, line, panel, repeat, seam, sew, side, solePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, max, min, PI } = Math;

export function pennyArt(tile) {
  solePrint(tile,4,12);
  side(tile,
    panel("M-99 26V69L-79 72Q-50 67 -36 56L-11 41L-17 20Z",3) +
    sew("M-95 66L-82 69Q-51 65 -38 52L-15 39") +
    panel("M-84 104L-74 97Q-43 75 -3 74Q20 73 27 49L30 23L24 19L13 54L-14 64Q-46 65 -84 87Z",5) +
    sew("M-82 89Q-51 69 -12 67Q17 69 22 48L26 28",7) +
    fill(5,"M75 21Q98 29 100 48L133 40V26Q96 33 75 21Z") +
    line(7,1.2,"M104 36L121 36M99 35L102 35") +
    seam("M-100 35L-53 33Q-21 33 18 23Q41 18 101 20L149 29") +
    sew("M-99 39L-53 37Q-21 37 18 27Q41 22 100 24L140 31",6));
  tile("apron",680,54,326,422,4,
    box(0,0,326,422,5) + box(12,0,302,410,4) +
    fill(5,"M22 357L94 216Q132 215 209 237L72 255Z M93 299Q179 267 241 267L227 295Q195 272 93 299Z") +
    fill(6,"M49 361L83 293L68 356Q157 343 182 342L98 354Z") +
    line(6,4,"M19 3V391Q19 403 35 403H290Q306 403 306 391V3","11 7") +
    box(0,0,326,11,3) + line(6,4,"M5 21H321","9 6"));
  tile("keeper",682,499,324,98,12,
    box(0,0,324,8,10)+box(0,90,324,8,10)+line(14,4,"M0 16H324M0 82H324","10 6")+
    repeat(3,i=>dot(93+i*28,49,5,9)));
}

function lowHeel(z) {
  return 13.6 * ease(26,-47,z) + 0.0019 * max(0, z-69)**2;
}

export function penny(g) {
  // The heel block follows a shortened copy of the welt. Cut it off
  // square beneath the arch, and step the rubber lift in at the edge.
  const start = Math.acos(2 * 74 / 217 - 1);
  const heel = samples(28, t => {
    const { x, z } = section(start + t * (2 * PI - 2 * start), 0, -88, 129, 42.5, 0.86);
    return [x * 0.96, (z + 49) * 0.95];
  }).reverse();
  g.badge((x,z,d) => V(x,17.4-d,z-49),heel,[
    [0,1],[4,1,2],[10,0.97,3],[12,0.96,5],[14,0.97,2],[16.5,0.99,1],[17.25,0.96,2],
  ],2,1);
  outsole(g,[-88,129,42.5],[
    [0.8,0],[2.3,1.4,1],[6,1.6,2],[7,1.65,6],[8,1.8,2],
    [11,2.4,10],[13,2.3,12],[14,0,13],[14,-2,9],
  ],{rise:lowHeel,tread:false,power:0.86});
  const last = upper(g,[
    [10,-88,129,42.5], [22,-88,129,42.5], [32,-88,126,41.7],
    [40,-88,117,41], [48,-87,94,40], [59,-86,75,39.4], [71,-85,58,38],
    [81,-84,46,36.8], [90,-82,36,36],
  ],{rise:lowHeel,power:0.86,cut:a=>-18*sin(a)**2-4*cos(a), lip:3.1,trim:3,lining:10,pipe:6});
  const {at,field} = last;
  // Sew a separate apron over the vamp. The turned seam climbs up to
  // the raised tongue, passing behind the leather saddle.
  const apron = (u,v,d) => {
    const q = 2*u - 1;
    const k = 3.1 + 5.03 * v + q*q * (0.7 - 1.5 * v);
    const a = q * (0.71 - 0.075 * v);
    return field(a,k,d + 0.6 - 2.0 * ease(0.9,1,v));
  };
  g.tape(apron,16,14,2.1,"apron",2,3);
  g.piping(t=>apron(t,0,2.1),1.24,11,22);
  for (const sign of [0,1]) g.piping(t=>apron(sign,t,2.1),1.24,11,20);
  const saddle = (u,v,d) => {
    const a = (u - 0.5) * 2.19;
    const k = 5.9 + (v - 0.5) * 1.17 - 0.7*a*a;
    return field(a,k,3.32 + d - 3 * ease(0.76,1.12,Math.abs(a)));
  };
  g.tape(saddle,20,4,2.35,"keeper",9,10);

  for (const s of sides) g.stud(basis(at,0.97*s,5.24),0,0,3.95,1.64,20,8);
  const buckle = basis(at,0.30,5.8);
  g.mount(buckle(0,0,7),()=>{
    const border = rounded(24,18,4.3);
    const path = [...border,border[0]].map(([x,y])=>buckle(x,y,7.3));
    g.cord(path,1.85,20,8);
    g.pad(buckle,0,0,6.4,3.1,19,2.7,20);
    g.pad(buckle,-6.3,0,7.5,13,2.3,2.5,21);
    g.stud(buckle,-12,0,8.4,1.7,20,8);
  });
}

export function camelliaArt(tile) {
  solePrint(tile,4,20);
  side(tile,
    panel("M-99 24V131L-79 118Q-65 64 -40 54L-14 29Z",3) +
    sew("M-75 104Q-63 68 -39 57L-11 31") +
    line(5,2,"M-101 51H-46Q-20 49 -4 35L22 14") +
    fill(5,"M-54 56Q-14 55 8 39L10 36L23 32Q2 33 -6 39Q-25 52 -54 56Z") +
    fill(6,"M81 37L94 34Q103 34 123 41Q97 37 81 37Z M73 35L77 34L79 36Z") +
    fill(5,"M69 34Q92 29 109 30L137 37V41Q109 29 69 34Z") +
    seam("M-96 52Q-48 54 -26 49C5 40 7 19 39 18Q96 15 138 24",4) +
    sew("M-97 56Q-48 58 -24 52C5 43 8 22 39 21Q96 18 138 27",5));
  tile("loop",680,54,325,168,12,
    box(0,4,325,5,11) + box(0,156,325,5,11) +
    fill(11,"M0 41Q63 82 155 67Q85 88 0 81L0 127Q30 104 72 95L0 102Z") +
    fill(14,"M0 27L83 58L106 46L117 51L79 63L0 49Z M13 136L102 97L120 107L155 106L85 112Z") +
    line(14,2.8,"M0 14H325 M0 150H325") +
    line(20,3,"M0 10H325 M0 154H325"));
  tile("ankle",680,244,325,50,4,
    box(0,0,325,4,12) + box(0,46,325,4,12) +
    line(6,2,"M0 9H325 M0 41H325","7 5") + repeat(3,i=>dot(194+i*21,25,3.9,1)));
  tile("knot",680,314,325,168,12,
    box(0,0,325,20,11) + box(0,144,325,24,10) +
    fill(14,"M0 46L97 22H231L325 72V102L237 49L33 57Z"));
}

// A shallow padded loop folded back around the knot. The two edges
// bend independently, giving the bow a pleat and a visible hollow.
function satin(g, frame) {
  for (const s of sides) {
    const loop = (u,v,d) => {
      const a = 2*PI * (s > 0 ? u : 1-u), q = (1 - cos(a))/2, r = 2*v-1;
      const x = 2 + q * (29.5 + 2*r + 2*r*r) - d*cos(a);
      const y = 4.7*q + r*(5+q*7.5);
      const z = 8.4 + (6.2 + d + r*r) * sin(a) - 7.7*q
        - (1.75 - q) * cos(2*PI*r + 0.45*q);
      return frame(x*s,y,z);
    };
    g.tape(loop,24,9,0.88,"loop",10,11,true);
  }
  g.badge(frame,rounded(14.4,16,4.5),[
    [-0.8,0.8],[1.3,1.08,11],[12.5,1,12],[15.6,0.91,13],[17,0.80,13],
  ],10,"knot");
  g.ring((x,y,d) => frame(x,y,17+d),4.9,4.9,1.17,20,16);
  g.stud(frame,0,0,17.1,4,20,12);
  g.stud(frame,-0.71,0.78,19.9,1.24,21,8);
}

export function camellia(g) {
  const arch = z => 34.5 * ease(44,-40,z) + 0.0021 * max(0,z-70)**2;
  outsole(g,[-90,133,42],[
    [0.35,-1],[1.6,0.3,1],[4.7,0.65,2],[5.3,0.9,3],
    [6.2,0.84,20],[7.8,0.79,2],[8.6,-1,4],
  ],{ rise:arch, power:0.93, tread:false });
  g.badge((x,z,d) => V(x,37.1-d,z-49-0.13*d),rounded(50,61,22,7),[
    [-1,1],[3,0.98,2],[7,0.8,4],[17,0.60,4],[25,0.52,4],[30,0.49,5],
    [31,0.51,20],[33.8,0.51,19],[34,0.47,2],[36.2,0.49,1],[37,0.47,2],
  ],2,2);
  const last = upper(g,[
    [6,-90,133,42],[18,-90,133,42],[31,-89,129,41.8],[41,-89,114,40.6],
    [50,-87,91,39.8],[59,-86,76,38.6],[67,-84,61,36.9],
  ],{
    counter:0.14, power:0.93, rise:arch, fade:6.65, lip:2.27, trim:12, lining:9, pipe:13,
    cut:a => 33*ease(0.24,-1,cos(a))-9*sin(a)**2,
  });
  // The ankle strap passes through a short heel stay. Slant the strap
  // forward to clear the ankle bones when the instep rolls underneath.
  const strap = (a,v,d=0) => {
    const t = 2*v - 1;
    return V((29.45 + d - 1.48*t)*sin(a),128 + 6.3*t - 8*cos(a),
      -28 + (40.9 + d - 2.1*t)*cos(a));
  };
  g.tape((u,v,d)=>strap((u-0.5)*2*PI,v,d),44,3,2.1,"ankle",2,10,true);
  g.tape((u,v,d)=>{
    const t = 2*u - 1;
    return V(-t*7,82+v*61,-86.8+16.1*ease(0,0.92,v) + t*t - d);
  },7,12,2.15,4,12);
  g.stud((x,y,d)=>V(-x,91+y,-87.4-d),0,0,0,1.77,20);
  const f = basis(strap,1.03,0.5);
  g.mount(f(0,0,3),()=>{
    const outline = rounded(18,15,4.4);
    g.cord([...outline,outline[0]].map(([x,y])=>f(x,y,3.7)),1.35,20,8);
    g.pad(f,0,0,3.46,2.12,16.2,1.9,20);
    g.pad(f,-4.1,0,4.2,9.5,1.9,1.6,21);
  });
  const frame = basis(last.at,0,4.85);
  satin(g,(x,y,d)=>frame(x,0.94*y-0.34*d,0.94*d+0.34*y));
}
