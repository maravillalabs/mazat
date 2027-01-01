import { V, basis, clamp, ease, sides, rounded, section } from "./atelier-shoe-mesh.mjs";
import { outsole } from "./atelier-shoe-last.mjs";
import { box, dot, fill, line, repeat, solePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, abs, max, PI } = Math;

export function coastArt(tile) {
  solePrint(tile,12,20);
  // Three scales of cork grain. The seed is fixed across bakes.
  const step = (k,n) => ((k*1193 + 373*k*k) % n) / n;
  tile("cork",8,54,996,164,12,
    repeat(2600,i=>{
      const x = Math.round(step(i+419,3109)*995), y = Math.round(step(i,4049)*164);
      const w = 2 + i%5, c = i%4 ? 11 : 13;
      return fill(c,"M"+x+" "+y+"l"+w+" -1v"+(1+i%3)+"l-"+(w-1)+" 1Z");
    }) + box(0,4,996,6,10) + box(0,154,996,4,11));
  tile("bed",8,240,650,300,12,
    line(10,4,"M66 148C66 46 162 49 237 57S391 20 466 29Q589 38 589 150C589 237 475 269 395 243Q306 216 206 236Q66 250 66 148Z") +
    line(13,3,"M72 148C72 53 162 55 237 63S391 26 466 35Q583 44 583 150C583 231 475 263 395 237Q306 210 206 230Q72 244 72 148Z","9 5") +
    fill(11,"M116 157L145 114L151 122L136 147L164 127L178 146L198 113L205 121L179 167L162 147L125 174Z"));
  for (const s of sides) {
    tile(s > 0 ? "upper" : "lower",680,s > 0 ? 240 : 383,324,120,4,
      box(0,0,324,6,2) + box(0,114,324,6,2) +
      line(6,2.8,"M0 13H324 M0 107H324","6 5") +
      line(3,3,"M0 20H324 M0 100H324") +
      (s > 0 ? repeat(4,i=>dot(126+i*25,60,5,6)+dot(126+i*25,59,4,2)) :
        fill(5,"M47 84L141 43L168 58L106 60Z M215 34L289 51L257 64Z")));
  }
}

export function coast(g) {
  // Match the two bare arches independently. Both feet remain exposed
  // to the normal nail, tights and sock materials.
  const toe = g.male ? 17.5 : 21.6;
  const bed = z => toe + (44.8 - toe) * ease(58,-5,z)
    + 0.009*max(0,z-95)**2 + 0.019*max(0,-z-58)**2;
  const rise = (z,h) => {
    const flat = 0.002*max(0,z-74)**2 + 0.006*max(0,-z-70)**2 +
      2.8 * ease(44,-3,z) * ease(-57,-18,z);
    return flat + (bed(z)-toe-flat)*clamp((h-4)/(toe-4));
  };
  const cork = (_,u,v)=>["cork",u,v];
  const edge = ({x,z})=>["bed",clamp((z+110)/260),clamp(0.5 - x/120)];
  const cap = g.male ? 124 : 118;
  outsole(g,[-86,cap,42.4],[
    [0.25,-1.1],[1.82,1.1,1],[5,1.3,2],[5.9,1.55,3],[6.45,1,1],
    [toe-3.75,0.52,cork],[toe-3.23,1,10],[toe-2.24,1.12,13],[toe-0.54,0.35,11],
    [toe,-1.2,12],
  ],{ rise, edge, power:0.84, tread:false });

  for (const s of sides) {
    const strap = (u,v,d=0)=>{
      const a = PI*(u-0.5), q = sin(a), t = cos(a);
      const z = 45 + 24*s*q + (0.5-v)*22;
      const lo = bed(z) - 3;
      const crest = max(39.8,105-0.88*z) + 15*ease(37,5,z)
        + (g.male ? 2.5 + 5*ease(43,22,z) : 0);
      const width = 39.25 - 4.3*ease(49,9,z);
      const lift = s>0 ? 4.1*ease(0.78,0.29,abs(q)) : 0;
      const y = lo + (crest+2.5-lo)*max(0,t)**(0.75+1.04*ease(54,16,z));
      // Return each end into the cork at the local feather edge.
      const sign = Math.sign(q), angle = sign * Math.acos(2*(z+86)/(cap+86)-1);
      const lip = section(angle,0,-86,cap,42.4,0.84).x - sign*(4.2-d);
      const x = 3 + q*(width+d+lift);
      const anchor = 3 + abs(q)*(lip-3);
      return V(x + (anchor-x)*ease(0.68,1,abs(q)),y+(d+lift)*t,z);
    };
    g.tape(strap,32,9,3.7,s > 0 ? "upper" : "lower",2,10);
    const rivet = basis(strap,0.883,0.49);
    g.stud(rivet,0,0,3.44,2.4,20,10);
    if (s < 0) continue;
    const f = basis(strap,0.74,0.49);
    g.mount(f(0,0,4),()=>{
      const rim = rounded(20,25,5.1);
      g.cord([...rim,rim[0]].map(([x,y])=>f(x,y,4.66)),1.65,20,8);
      g.pad(f,0,0,4.3,3.4,26,2.7,20);
      g.pad(f,-5,0,5.8,12,2.8,2.2,21);
    });
  }
}
