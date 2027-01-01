import { basis, ease, ellipse, rounded, sides, station } from "./atelier-shoe-mesh.mjs";
import { outsole, upper, laces } from "./atelier-shoe-last.mjs";
import { side, box, fill, seam, line, sew, panel, dot, repeat, solePrint, lacePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, PI } = Math;
// Tonal court leather. Each overlay gets a skived edge, a light-catching
// bevel and a stitch line. The quarter has room for a pair of punched vents.
function court(tile) {
  const curved = "M-93 74Q-89 74 -68 70C-43 66 -41 49 -13 47C6 46 22 61 43 69";
  const toe = "M56 21Q58 49 82 56L143 74V0H57Z";
  const heel = "M-110 0V85C-80 82 -66 73 -55 61C-39 44 -32 41 -12 38L-6 0Z";
  const piping = "M-100 107L-80 91C-67 76 -38 73 -18 81L1 101";
  side(tile,
    fill(4,"M-112 0H150V220H-112Z") +
    fill(3,"M-110 0H150V29L86 30L28 32Q-20 29 -109 36Z") +
    panel(heel,4) +
    sew("M-108 81C-80 79 -69 71 -58 59C-42 42 -32 38 -16 35L-14 23",2) +
    sew("M-108 78C-80 76 -71 69 -60 57C-44 39 -32 35 -17 32",5) +
    line(2,1.9,curved) + line(5,.9,curved) +
    sew("M-94 77Q-89 77 -68 73C-43 69 -41 52 -13 50C6 49 22 64 43 72",3) +
    panel("M-99 170H4L-8 89C-16 75 -41 70 -60 74Q-71 78 -76 88L-99 85Z",4) +
    line(3,2,piping) +
    panel("M-97 135H-55L-49 87Q-61 73 -97 70Z",20) +
    sew("M-93 74Q-62 77 -54 87L-59 103",21) +
    panel("M20 132H113V68L65 49Q39 46 22 63L11 80Z",4) +
    sew("M18 110L15 81L25 65Q38 52 60 53",2) +
    sew("M21 110L18 81L28 66Q39 55 61 56",3) +
    panel(toe,4) + sew("M60 26Q62 47 83 53L114 62",2) +
    seam("M-105 29H96Q112 29 148 41",4) +
    sew("M-104 32H97Q111 32 145 44",3));
  // The toe cap wraps up from the outsole. Its top island runs further
  // down the vamp than the mudguard so the holes sit behind the seam.
  tile("cap",780,920,224,89,4,
    fill(3,"M0 0H224V20Q169 34 112 34T0 20Z") +
    seam("M0 20Q56 34 112 34T224 20",4) +
    line(2,1.25,"M0 23Q56 37 112 37T224 23","4 3") +
    line(3,1.3,"M0 27Q56 41 112 41T224 27","4 3") +
    repeat(4, k => repeat(7-k, i => {
      const x = 55 + 19*i + k*9.5, y = 8 + k * 6.4 - .0018 * (x - 112)**2;
      return dot(x, y+.55, 2.9, 6) + dot(x, y, 2.2, 2) + dot(x, y-.21, 1.5, 0);
    })));
  tile("keeper",780,579,224,60,19,
    box(2,2,220,56,21,10) + box(14,7,196,46,20,7) +
    line(18,5,"M64 17L84 40H139L159 17M96 17L112 34L128 17"));
  tile("tab",780,826,224,76,4,
    box(0,0,224,7,3) + box(0,69,224,7,3) +
    line(2,3,"M0 12H224 M0 64H224","6 5"));
}

function canvas(tile) {
  // A continuous unbleached canvas side with the seam tucked under the
  // ankle roundel. Keep the binding, lace panel and counter on the same dye.
  const quarter = "M93 30L28 99Q15 111 -3 111H-94";
  const stitch = "M88 30L25 96Q14 107 -3 107H-94";
  side(tile,
    line(2, 2.2, quarter) + line(6, 1.25, quarter) +
    line(1, .84, stitch, "2.2 1.6") +
    line(2, 1.1, "M-70 29V109 M-70 112V146") +
    sew("M-67 32V109M-67 112V143", 6) +
    fill(12, "M75 0L94 57L145 60V0Z") +
    line(1, 1.8, "M76 26L94 57L145 60") +
    line(3, 1.3, "M-106 29H100Q119 29 146 41") +
    sew("M-106 32H100Q119 32 146 44", 2));
  tile("cap",780,920,224,89,12,
    line(9,2,"M0 1Q112 4 224 1") + line(13,1.2,"M0 4Q112 7 224 4"));
  tile("tongue",680,54,325,458,4,
    line(2,4,"M2 3H323V458M2 3V458") + line(5,5,"M7 7H318") +
    line(2,2.8,"M15 6V458M309 6V458M5 14H320","5 5"));
  tile("eyestay",680,532,78,470,4,
    line(1,3.5,"M2 0V470M76 0V470") +
    line(5,3,"M6 0V470M72 0V470") +
    line(2,2.65,"M14 0V470M64 0V470","6 4"));
  tile("tab",780,826,224,76,4,
    line(2,4,"M0 3H224M0 73H224") + line(1,2,"M0 13H224M0 63H224","4 4"));
  tile("welt",8,932,650,76,12,
    box(0,0,650,4,11) + box(0,71,650,5,11));
  tile("patch",780,580,224,224,12,
    dot(112,112,111,20) + dot(112,112,105,12) +
    dot(112,112,94,20) + dot(112,112,90,12) +
    repeat(32,i=>dot(112+99*sin(i*PI/16),112-99*cos(i*PI/16),2.3,21)) +
    fill(20,"M112 30L135 86L197 91L149 131L164 192L112 159L60 192L75 131L27 91L89 86Z") +
    fill(22,"M112 30L112 113L135 86Z M112 113L164 192L149 131Z M112 113L27 91L89 86Z") +
    fill(12,"M112 93L117 108L131 113L117 118L112 132L107 118L93 113L107 108Z"));
}

export function sportArt(tile, high) {
  solePrint(tile);
  lacePrint(tile);
  if (high) canvas(tile);
  else court(tile);
}

export function trainer(g, high) {
  const w = high ? 41.6 : 44.3;
  outsole(g, [-91,134,w], [
    [2.25,-2], [3.7,1,9], [7,3,10], [9,3,11], [10,3.6,11],
    [20,3.7,"welt"], [21,3,13], [22,3.6,high ? 20 : 12], [high ? 24.6 : 25,3.6,high ? 20 : 12],
    [26.5,2,13], [26.8,-2,11],
  ], {power:0.88});
  const rows = [
    [21,-91,134,w],[31,-92,134,w],[39,-91,130,w-0.5],
    [46,-90,117,w-0.8],[51,-89,97,w-1],[60,-88,78,w-1.4],
    [72,-86,62,w-2],[84,-84,47,w-3],[98,-82,32,w-5],
    [109,-81,23,w-7],
  ];
  if (high) {
    rows.splice(8, 2, [97,-81,32,36.7], [108,-78,21,33.8],
      [121,-76,15,31.9], [136,-74,11,31]);
  }
  const last = upper(g, rows, {
    power: 0.88,
    cut: a => (high ? -3.8 : -17) * sin(a)**2 + 3 * cos(a),
    trim: high ? 4 : 3, lining: high ? 3 : 9, pipe: high ? 5 : 20, lip: high ? 3 : 4.8,
  });
  const { at, field, top } = last;
  laces(g, last, { start:4.93, end:top-0.63, count:high ? 6 : 5, width:high ? .52 : .58, metal:10 });

  // Cap and shoe opening both have a rolled seam. Follow the shell
  // across the toe spring so the light catches the seam at a low angle.
  if (!high) {
    const keeper = basis(at, 0, 4.94);
    g.badge(keeper, rounded(23,7.7,1.4,2),
      [[6.5,1], [9.15,1,18], [9.54,.94,21]], 18, "keeper");
  }
  const cap = (u, v, d) => {
    const a = (2*u-1) * (high ? 1.04 : 0.9);
    return field(a, 0.55 + v * ((high ? 3.83 : 4.13) - 0.54 * a*a), 0.24 + d);
  };
  g.tape(cap, 26, 12, 1.55, "cap", high ? 10 : 2);
  g.piping(t => cap(t,1,1.35), 0.66, high ? 1 : 5, 28);

  // The high top has a heel loop. The low top has a shorter seam cover.
  g.tape((u,v,d) => {
    const t = high ? .98 + (top-1.09)*u : .81 + 5.46*u;
    const a = PI + 0.42 * (0.5-v);
    return field(a,t,d + (high ? .2 + 1.1 * ease(top-1,top,t) : .15));
  }, 18, 5, high ? 1.03 : .95, "tab", 2, 3);
  for (const s of sides) {
    if (high) {
      // Register the patch in side elevation and let the backing follow
      // the curved canvas. A flat disk sinks into a tapered ankle.
      const badge = (x,y,d) => {
        const t = 7.13 + y/12.3, [,back,front] = station(rows,t);
        const z = -33.5 - s*x;
        return field(s*Math.acos(2*(z-back)/(front-back) - 1), t, d);
      };
      const disc = (u,v) => [sin(2*PI*u)*v,cos(2*PI*u)*v];
      g.patch(32,5,(u,v)=>{
        const [x,y]=disc(u,v);
        return badge(21*x,21*y,1.55);
      },(u,v)=>{
        const [x,y]=disc(u,v);
        return ["patch",.5+.5*x,.5+.5*y];
      },true);
      g.ring((x,y,d)=>badge(x,y,1.1+d),21,21,.61,20,32);
    } else {
      const f = basis(at, s * 1.30, 2.6);
      for (const x of [-5, 5]) {
        g.ring((u,v,d) => f(x+u,v,0.6+d), 2.25,2.25,0.65,11,10,5);
        g.badge((u,v,d) => f(x+u,v,d), ellipse(2,2,10), [[1,1]], null, 1);
      }
    }
  }
}
