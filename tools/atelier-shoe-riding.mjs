// Two leather cuts. The travel pair has a wider round toe, three
// separate throat straps and a turned cuff. The riding pair extends
// the shaft and uses a curved embroidered turnover above the lacing.
import { V, basis, clamp, ease, rounded, sides } from "./atelier-shoe-mesh.mjs";
import { outsole, upper, laces } from "./atelier-shoe-last.mjs";
import { box, dot, fill, line, panel, repeat, seam, sew, side, solePrint } from "./atelier-shoe-art.mjs";

const { sin, cos, abs, max, PI } = Math;

const diamond = (x,y,w,h,c) => fill(c,"M"+x+" "+(y-h)+"l"+w+" "+h+" -"+w+" "+h+" -"+w+" -"+h+"Z");
const sidesOf = art => art + '<g transform="translate(324 0) scale(-1 1)">' + art + '</g>';

function scroll() {
  // Paired ivy leaves embroidered around the central quatrefoil.
  const stems = "M157 156Q119 107 77 125C49 137 58 164 84 152 M108 122Q60 110 70 72Q78 53 90 70";
  return sidesOf(
    line(17,7,stems) + line(20,4,stems) +
    fill(20,"M114 115Q84 93 113 58Q105 83 126 89L142 118Q116 87 110 100Z") +
    fill(21,"M119 91Q128 71 135 77Q138 93 143 101Q133 100 119 91Z") +
    fill(20,"M122 140Q98 130 91 154Q84 171 68 167Q84 177 108 171L132 152L107 158Z") +
    fill(20,"M70 114Q48 86 22 87L35 102L14 102Q25 119 70 114Z") +
    diamond(37,139,8,10,20) + diamond(56,71,4,6,21) + dot(90,70,5,20) +
    dot(85,152,4,21) + dot(115,45,4.6,21)) +
    diamond(162,91,16,48,18) + diamond(162,91,13,43,21) +
    diamond(162,93,6,24,12) + diamond(162,166,7,14,20);
}

function turnover(tile,riding) {
  const border = line(18,6,"M0 11H324 M0 210H324") +
    line(21,3,"M0 9H324 M0 208H324") +
    line(14,2.7,"M0 23H324 M0 198H324","10 5");
  const welt = repeat(5,i=>diamond(32.4+64.8*i,118,30,37,10) +
    diamond(32.4+64.8*i,118,25,33,13)+diamond(32.4+64.8*i,118,21,27,12) +
    diamond(32.4+64.8*i,118,4,7,19));
  tile("turn",680,54,324,220,12,
    box(0,0,324,25,11)+box(0,174,324,46,11)+border+
    (riding ? scroll() : welt + line(10,3,"M0 72H324 M0 162H324")));
}

export function ridingArt(tile,riding) {
  solePrint(tile,4,20);
  turnover(tile,riding);
  const panels =
    panel("M-100 43Q-62 45 -31 34L12 14L27 10L-80 8Z",3) +
    seam("M-103 58Q-56 57 -34 51Q-9 45 19 28Q37 21 102 24L137 31",4) +
    sew("M-101 62Q-56 61 -33 55Q-7 48 21 31Q39 25 102 28L137 35") +
    panel("M-56 218L-61 152L-59 120L-69 92Q-72 66 -89 56L-97 61V218Z",3) +
    sew("M-61 218L-65 151L-63 122L-73 92Q-76 68 -94 61") +
    line(6,1.1,"M-47 161L-50 138L-47 117L-43 120L-49 135Z") +
    panel("M-11 218L-9 144Q-6 100 31 78Q42 76 44 63L40 45L7 55L-39 111L-34 166L-39 218Z",3) +
    sew("M-15 218L-13 145Q-11 100 28 75Q39 72 40 64L37 51",6) +
    panel("M74 18L81 46Q96 64 149 66V20H74Z",riding ? 4 : 12) +
    fill(riding ? 5 : 13,"M90 45Q119 45 125 52L126 56L102 47L94 50Z") +
    line(riding ? 7 : 15,1.1,"M99 43L108 43 L116 44 M95 43L97 43") +
    line(5,0.83,"M64 50L75 41M64 44L70 40M14 36L27 36M-41 88L-50 79");
  if (!riding) side(tile,panels +
    line(19,2.65,"M-98 64C-35 67 -5 57 15 71L39 48L79 60Q87 53 91 45") +
    sew("M-98 70C-35 73 -5 63 15 77L39 54L78 66",5));
  else tile("shaft",8,54,650,545,4,
    '<g transform="translate(275 545) scale(2.5 -1.275)">' + panels +
    panel("M-103 426V197Q-77 132 -54 129L-61 218L-73 312L-69 410Z",3) +
    sew("M-71 405L-76 312L-64 216L-58 134") +
    line(6,1.8,"M-47 283L-51 314L-48 331L-47 318L-48 308L-41 249") +
    panel("M-37 404Q-57 292 -27 181L-14 122Q-16 143 -19 182Q-41 311 -23 372Z",5) +
    sew("M-40 399Q-60 294 -30 180L-18 122") +
    line(18,1.5,"M-14 362Q9 301 -1 218L-5 174Q-6 125 44 79") +
    '</g>');
  tile("tongue",680,292,174,587,3,
    box(0,0,174,587,3) + box(13,0,148,587,4) +
    line(2,6,"M24 0V587 M150 0V587") + line(6,3,"M30 0V587M144 0V587","9 7") +
    diamond(87,50,22,33,12) + diamond(87,50,11,18,20) +
    line(3,2,"M84 92V544"));
  tile("eyestay",872,292,54,587,3,
    box(8,0,38,587,4) + line(6,3,"M13 0V587 M42 0V587","9 6"));
  if (riding) tile("braid",680,910,324,60,5,
    box(0,0,324,7,3) + box(0,52,324,8,3) +
    repeat(41,i=>line(4,2,"M"+(i*8)+" 49l14 -37")));
  else tile("strap",680,910,324,83,4,
    box(0,0,324,8,2) + box(0,74,324,9,2) + line(6,3,"M0 15H324 M0 67H324","11 7") +
    box(0,34,324,14,5) + repeat(4,i=>dot(51+i*34,41,6,2)));
}

function heel(g,riding) {
  const height = riding ? 32.5 : 22;
  const rise = z => height * ease(42,-37,z) + 0.00175*max(0,z-68)**2;
  const w = riding ? 42.6 : 44.4;
  const plan = [-92, riding ? 136 : 132, w];
  const power = riding ? 0.94 : 0.84;
  outsole(g,plan,[
    [0.4,-0.7],[1.8,1.2,9],[8,1.47,10],[9,1.5,11],[9.5,1.66,2],
    [11.2,1.7,5],[13.8,1.96,3],[15.7,1.92,10],[17,-1,13],
  ],{ power,rise,tread:false });
  const rubber = height + 3;
  const pad = (x,z,d) => V(x,rubber+1-d,z-49-0.13*d);
  g.badge(pad,rounded(58,67,23,7),[
    [0,1],[4,1,9],[7,0.98,11],[8,0.98,10],
    [rubber-8,0.9,10],[rubber-7,0.91,11],[rubber-6.6,0.9,9],
    [rubber-5,0.93,3],[rubber,0.92,2],[rubber+0.88,0.87,1],
  ],2,1);
  return {plan,power,rise};
}

// Sew a distinct turnover around the shaft, giving each panel an
// embroidered repeat. The folded leather flares away from the shin.
function cuff(g,last,riding) {
  const {field,top} = last;
  const base = top - (riding ? 2.6 : 2.9);
  const border = (a,v,d) => {
    const sweep = riding ? -0.48*cos(4*a) : -0.47*sin(a+0.32);
    const k = base + sweep + v*(top - base - sweep);
    return field(a,k,0.38+d+(1-v)*(riding ? 4 : 5.4));
  };
  const repeats = riding ? 6 : 4;
  for (let i=0; i<repeats; i++) {
    const turn = (u,v,d) => border(2*PI*(i+u-0.5)/repeats,v,d);
    g.tape(turn,13,7,3.5,"turn",10,11,true);
  }
  g.piping(u=>border(2*PI*u,0,3.44),1.39,riding ? 20 : 13,60);
  if (!riding) {
    const button = (x,y,d) => border(1.25+x/45,0.49+y/58,3.29+d);
    g.badge(button,[[11,2],[0,19],[-11,2],[0,-18]],
      [[-1,1],[0.9,1,2],[2.7,0.92,6]],3,4);
    g.stud(button,0,0,2.35,5.3,20,12);
  }
}

function tabs(g,last) {
  const {at,field} = last;
  const facing = (u,v,d) => field((u-0.5)*1.49,4.18+7.5*v,0.64+d);
  g.tape(facing,14,16,1.85,"tongue",11,3);
  for (const s of [0,1]) g.piping(t=>facing(s,t,1.75),1.44,18,22);
  for (const k of [5.73,7.97,10.11]) {
    const frame = basis(at,0.68,k+0.13);
    const tilt = 0.13 + 0.24*ease(10,5.7,k);
    const buckle = (x,y,d) => frame(x*cos(tilt)-y*sin(tilt), y*cos(tilt)+x*sin(tilt),
      5.55 + d - 0.0055*(x*x+y*y));
    const strap = (u,v,d) => {
      const a = 2.12*u - 1.04;
      return field(a,k+0.28*a*a + 0.91*(v-0.5),3.03+d-3.43*ease(0.82,1.08,abs(a)));
    };
    g.tape(strap,20,4,2.94,"strap",2,3);
    const face = rounded(19.75,19.7,4.2,2);
    g.cord([...face,face[0]].map(([x,y])=>buckle(x,y,1.76)),1.86,20);
    g.pad(buckle,0,0,0.32,3,21.2,3,20);
    g.pad(buckle,-5.1,0,1.82,12.4,2.4,2.05,21);
    g.stud(basis(at,-0.91,k+0.23),0,0,4.65,2.92,19);
  }
}

export function ridingBoots(g,riding) {
  const {plan,power,rise} = heel(g,riding);
  const [b,f,w] = plan;
  const rows = [
    [13,b,f,w],[24,b,f,w],[35,-91,f-3,w-0.7],[44,-90,115,w-1],
    [53,-89,95,w-1],[62,-88,78,w-1.5],[73,-87,61,w-2],
    [87,-85,45,w-3],[103,-83,31,w-4],[121,-82,20,w-5],
    [140,-81,15,36.8],[158,-79,12,35.8],[179,-79,11,35],
    [198,-80,10.5,35.2],[217,-82,10.4,36.3],[236,-85,10.5,37.8],
  ];
  if (riding) rows.push([259,-89,10.5,40.4],[286,-95,12.5,43.9],
    [313,-99,15,47.3],[341,-104,18,51],[365,-106,21.5,53.5],[384,-105,24,54.6],[399,-104,25.2,54.7]);
  const paint = ({z,y})=>["shaft",clamp((z+110)/260),clamp(1.275*y/545)];
  const last = upper(g,rows,{
    power,rise,fade:6.83,counter:0.05,trim:12,lining:9,lip:4.3,pipe:20,
    cut:a=>(riding?7.4:-4.8)*cos(a),...(riding ? {paint} : {}),
  });
  if (riding) {
    laces(g,{...last,top:18.42},{start:5.32,end:18.18,count:11,width:0.48,metal:20,braid:5});
    for (const s of sides) {
      g.piping(t=>last.field(s*1.13,7.5+13*t,0.7),0.84,18,30);
      g.piping(t=>last.field(s*1.06,7.5+13*t,0.68),0.68,5,30);
    }
  } else tabs(g,last);
  cuff(g,last,riding);
}
