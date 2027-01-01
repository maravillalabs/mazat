import { outerTop, outerSkirt } from "./atelier-robe-art.mjs";
import { suitPrint } from "./atelier-suit-art.mjs";
import { ribbonInk } from "./atelier-neck-bow.mjs";
import { plot } from "./atelier-print.mjs";
import { skirtY, skirtScale } from "./atelier-dress-pattern.mjs";

function star(art, x, y, w, h, z = 3, tone = 1) {
  art.place(x, y, w, h, () => art.panel("M0 -1Q0.19 -0.09 1 0Q0.19 0.09 0 1Q-0.19 0.09 -1 0Q-0.19 -0.09 0 -1Z", z, tone));
}
function bloom(art, x, y, f, petal = 2, heart = 3) {
  const { dot, panel, seam, place } = art;
  place(x, y, f, f, () => {
    panel("M-3 -2C-19 -15 4 -25 4 -8Q12 -16 16 -7Q19 2 6 2Q18 10 7 15Q0 16 -1 5Q-7 20 -15 10Q-20 4 -7 0Q-22 -1 -15 -9Q-8 -15 -3 -2Z", petal, 1.04);
    seam("M1 -4L0 -9M4 0L9 -4M3 4L7 10M-4 3L-10 9M-4 -1L-12 -6", 1.3, petal, 0.77);
    dot(0, 0, 4.3, heart, 1);
    dot(1, -1, 1.8, heart, 1.5);
  });
}
function citrus(art, x, y, sign, scale) {
  const { panel, seam, dot, place } = art;
  place(x, y, sign * scale, scale, () => {
    seam("M0 0Q19 4 34 -28Q51 -66 68 -51M30 -20Q29 -45 12 -54", 1.87, 2, 0.88);
    panel("M18 -3Q42 -20 56 -9Q42 -2 18 -3M32 -23Q53 -44 64 -28Q56 -22 32 -23M29 -37Q4 -37 7 -53Q27 -49 29 -37M26 -44Q19 -64 33 -75Q37 -61 26 -44", 2, 0.89);
    seam("M12 -47L26 -38M37 -25L55 -30M31 -6L46 -9M29 -65L27 -51", 1.3, 1, 1.1);
    dot(40, -38, 3.15, 3, 1);
    dot(22.5, -20, 1.55, 2, 1.12);
    bloom(art, 11.5, -19, 0.56, 3, 2);
    bloom(art, 55, -55, 1.03);
    bloom(art, 52, -82, 0.43, 3, 2);
  });
}

function binding(art, line, region, light) {
  const { seam } = art;
  seam(line, 5.8, region, 0.73);
  seam(line, 4.3, region, light);
  seam(line, 0.76, region, 1.27, "2.3 1.59");
}

function summerBody(d, art) {
  const { band, seam, place, dot, fade } = art;
  // Separate front and back waist darts. Gentle falloff in the panels.
  for (const cx of [256, 768]) {
    const front = cx === 256;
    for (const side of [-1, 1]) place(cx, 0, side, 1, () => {
      const line = front ? "M109 51C141 135 77 174 91 278" : "M131 50Q106 119 92 280";
      seam(line, 1.75, 1, 0.72);
      place(3.2, 0, 1, 1, () => seam(line, 0.84, 1, 1.19, "2.4 2"));
      seam("M239 129Q238 195 239 289", 1.4, 1, 0.59);
      if (!front) {
        for (let y = 72; y < 215; y += 14) {
          seam("M0 " + y + "q48 -1 89 -3", 1.5, 1, 0.85);
          seam("M0 " + (y + 2.4) + "q48 -1 89 -3", 0.85, 1, 1.085);
        }
      }
    });
  }
  band(0, 29, 1024, 41, 1, 0.73);
  band(0, 36, 1024, 29, 2, 0.97);
  band(0, 58.2, 1024, 2.3, 1, 1.06);
  seam("M0 68H1024", 1.3, 2, 1.11, "2.7 1.65");
  // Printed fabric straps, each on its own small island.
  for (const start of [64, 260, 496, 692]) {
    fade("M" + start + " 308h100v131h-100Z", 2, [[0,0.84],[0.14,1],[0.87,1],[1,0.8]]);
    for (const x of [start + 13, start + 87]) band(x-3, 308, 6, 130, 1, 1);
  }
  band(253, 60, 6, 227, 1, 0.87);
  seam("M253 62V275M260 61V274", 0.91, 1, 1.17, "2.2 1.6");
  for (const y of [76, 131, 169, 202, 235]) {
    const r = y < 134 ? 6.1 : 4.8;
    dot(256, y + 1.2, r + 1.6, 1, 0.46);
    dot(256, y, r, 3, 1.04);
    dot(254.8, y - 0.9, r * 0.63, 3, 1.24);
    dot(254.4, y - 1.6, r * 0.28, 2, 1.19);
  }
}
function sundress(d, art) {
  const { band, seam, panel, fade, place } = art;
  const h = d.depth;
  band(0, -3, 1024, h + 50, 1, 1);
  for (let x = 32; x <= 992; x += 80) place(x, 0, 1, 1, () => {
    fade("M0 37H80V" + h + "H0Z", 1, [[0,1.034],[0.32,1],[0.51,0.875],[0.64,0.95],[1,1.034]]);
    panel("M37 38Q39 96 40 144L43 39Z", 1, 0.71);
    seam("M35 35L38 87", 1.03, 1, 1.1, "2.6 1.85");
  });
  // The flared skirt spreads a unit of print further around the hem
  // than down it. Let the stems and petals grow up from the binding.
  place(0, h - 44, 1, 1.5, () => {
    for (let x = 32; x <= 992; x += 160) {
      for (const s of [1, -1]) citrus(art, x, 0, s, 1.02);
      bloom(art, x + 80, -27, 0.64);
      star(art, x + 80, -107, 4.25, 5.1, 2);
    }
  });
  for (const y of [h - 35, h - 11]) band(0, y, 1024, 3.25, 2, 0.98);
  band(0, h - 28, 1024, 12, 2, 1);
  for (let x = 32; x <= 992; x += 20) {
    panel("M" + x + " " + (h - 27) + "l4 5l-4 5l-4 -5Z", 3, 0.92);
  }
  band(0, -6, 1024, d.band + 10, 1, 0.62);
  band(0, -5, 1024, d.band + 5, 2, 1);
  for (const y of [5, d.band - 8]) band(0, y, 1024, 2.8, 1, 1.05);
}
function jewel(art, x, y, f) {
  art.place(x, y, f, f, () => {
    art.panel("M0 -21L14 0L0 21L-14 0Z", 1, 0.66);
    art.seam("M0 -19L12 0L0 19L-12 0Z", 2.3, 3, 1.1);
    art.panel("M0 -13L8 0L0 13L-8 0Z", 2, 0.91);
    art.panel("M0 -13L8 0L-8 0Z", 2, 1.42);
    art.panel("M0 -13V13L-8 0Z", 2, 1.18);
    star(art, -3, -5, 3.4, 5.1, 3, 1.64);
  });
}
function eveningBody(d, art) {
  const { band, seam, place, panel, fade } = art;
  for (const cx of [256,768]) for (const s of [-1,1]) place(cx, 0, s, 1, () => {
    if (cx === 256) {
      // Carry a single sweep into the side seam. Leave the bodice face
      // uninterrupted below the gold piping and centre jewel.
      fade("M160 40C185 134 142 204 103 276H245V40Z", 2, [[0,1.04],[1,.66]]);
      seam("M160 40C185 134 142 204 103 276", 1.85, 3, .9);
    } else {
      panel("M0 52Q74 145 105 268L174 280Q158 120 205 40L0 40Z", 2, .77);
      fade("M105 51Q157 167 104 270L142 275Q203 112 165 34Z", 2, [[0,.87],[.48,1.07],[1,.84]]);
      seam("M3 63Q68 145 103 270M62 51Q109 134 144 262M234 62V293", 1.6, 3, .93);
    }
  });
  for (const start of [64,260,496,692]) {
    band(start-11, 296, 122, 150, 1, 1);
    for(const x of [start+8,start+92]) band(x-3, 296, 6, 150, 3, 1.08);
    for(let i=0;i<5;i++) jewel(art, start+50, 325+i*22.9, 0.51);
  }
  band(0, 24, 1024, 37, 1, 0.68);
  binding(art, "M0 53H1024", 3, 1.05);
  seam("M0 62H1024", 1.54, 3, 0.87);
  jewel(art, 256, 78, 1.64);
  for(let i=0;i<5;i++) jewel(art,768,91+i*34,0.65);
}

function evening(d, art) {
  const { band, seam, panel, fade, place, dot } = art;
  const h = d.depth;
  band(0, -4, 1024, h+44, 1, 0.93);
  for (let x=32; x<=992; x+=96) place(x,h,1,1,()=>{
    fade("M0 -690H96V2H0Z", 1, [[0,1.14],[0.22,1.07],[0.48,0.91],[0.7,1.05],[1,1.14]]);
    for(const sign of [1,-1])place(0,0,sign,1,()=>{
      const insert="M0 -190Q7 -64 46 -20H0Z";
      panel(insert, 2,1.04);
      seam("M2 -180Q13 -68 48 -24",1.64,3,1.13);
      seam("M5 -184Q18 -69 48 -38",0.97,3,0.91);
      panel("M0 -89Q14 -32 41 -24H0Z",1,0.98);
      seam("M8 -480Q8 -311 45 -150",1.16,3,0.76);
      dot(30,-253,1.62,3,1.06);
      dot(17,-417,1.62,3,1.23);
    });
    star(art, 0,-211,8,32);
    star(art,0,-253,2,8);
    star(art,48,-152,6,19);
    star(art,48,-79,2,9,3,1.13);
    star(art,24,-335,2.2,6,2,1.5);
    jewel(art,0,-45,0.87);
  });
  band(0,h-23,1024,5.5,3,1);
  band(0,h-15,1024,1.5,3,1.24);
  band(0,-8,1024,d.band+10,1,0.72);
  fade("M0 2H1024V65H0Z",2,[[0,0.96],[0.16,1.089],[0.79,0.95],[1,0.73]],true);
  binding(art,"M0 5H1024M0 64H1024",3,1.05);
  for(const x of [32,512,992])place(x,0,1,1,()=>{
    for(const sign of [1,-1])place(0,0,sign,1,()=>{
      panel("M0 7L127 57L0 66Z",1,0.95);
      seam("M12 22L110 57M13 51L69 66M23 57Q156 173 220 16",2.05,3,1.1);
      for (let i = 0; i < 5; i++) {
        const t = i * 0.16 + 0.08;
        dot(23*(1-t)**2 + 312*t*(1-t) + 220*t*t,57*(1-t)**2 +346*t*(1-t)+16*t*t,3,3,1.08);
      }
      jewel(art, 141, 93,0.54);
    });
    jewel(art,0,37,1.72);
  });
}

function popper(art, x, y, scale, dye = 3) {
  const { dot } = art;
  dot(x, y+.55, 5*scale, 1,.56);
  dot(x, y, 4.2*scale, dye,1.24);
  dot(x, y, 3.6*scale, dye,.88);
  dot(x-.38, y-.62, 2.85*scale, dye,1);
  dot(x-.88, y-1, 1.3*scale, dye,1.6);
}

function dayTop(d, art) {
  const { band, panel, seam, fade, place } = art;
  const cafe = d.collar === "petal", court = d.collar === "stand";
  const piped = (path, main, contrast) => {
    seam(path,5.5,main,.77);
    seam(path,3.8,contrast,1);
    seam(path,1.3,contrast,1.21);
  };
  const sleeve = court ? 2 : cafe ? 1 : 2;
  // The stripe follows the seam on the sleeve cap, never the torso UVs.
  band(0, 296, 1024, 105, sleeve, 1);
  if (court) {
    band(0,313,1024,10,3,1);
    band(0,326,1024,3,1,1);
  } else {
    band(0,376,1024,22,1,.67);
    band(0,378,1024,22,cafe ? 2 : 1,1);
    band(0,383,1024,2,cafe ? 3 : 2,1);
    seam("M0 392H1024",1.22,cafe?2:1,.72,"2.4 2");
    if (cafe) for(let x=16;x<1024;x+=40) {
      fade("M"+x+" 376q-5 -11 1 -23l3 23Z",1,[[0,1.36],[1,.64]]);
      seam("M"+x+" 378q10 -9 20 0t20 0",2.5,2,1);
    }
  }
  // Folded topside with a narrow rolled edge.
  band(0,0,1024,36,2,1);
  band(0,409,1024,36,cafe ? 2 : court ? 2 : 1,1);
  band(0,430,1024,2.4,court ? 3 : 1,cafe?.85:1.26);
  band(0,435,1024,1.5,court ? 1 : 3,.91);
  seam("M0 28H1024",1.63,cafe ? 3 : 1,.86);
  if(!cafe)seam("M0 24.5H1024",1,1,1.18);
  for (const cx of [256,768]) for (const s of [-1,1]) {
    const front = cx === 256;
    place(cx,0,s,1,()=>{
      if (cafe){
        const bib = front ? "M-1 88Q31 98 74 84Q86 155 77 169L52 288H-1Z" :
          "M94 40L128 40L-4 269L-27 260Z";
        fade(bib,2,[[0,1],[.69,1.04],[1,.93]]);
        panel(front?"M73 88L93 38H127L77 168Z":"M95 40H127L95 96Z",2,1);
        const trim = front?"M123 40Q94 102 82 161L55 280":"M127 40L0 265";
        seam(trim,2,2,.7);
        seam(front?"M113 40Q83 108 73 162L47 278":"M118 40L0 249",1.38,2,.75,"2.5 1.4");
        if(front){
          for(let i=0;i<15;i++) {
            const t=i/15,y=51+200*t,x=y<160?123-(y-39)*.346:81-(y-160)*.225;
            panel("M"+(x-6)+" "+y+"q21 -1 5 14l-9 1Z",2,1);
            seam("M"+(x+1)+" "+(y+1)+"q12 1 5 11",1.1,2,.75);
          }
          seam("M0 111Q26 119 54 108L67 171L48 265",1.23,2,.76);
          seam("M0 116Q26 124 48 115",1.45,3,.94);
          seam("M31 202L23 282",1.35,2,.74);
        }
      } else if(court) {
        fade("M124 42Q159 172 74 288H243V42Z",2,[[0,1.15],[.62,1],[1,.87]]);
        panel("M115 40Q149 170 66 288H83Q164 174 134 40Z",3,1);
        piped("M116 40Q144 176 63 288",1,1);
        if (!front) {
          seam("M0 98Q57 101 118 74",3.25,2,1);
          seam("M0 105Q47 107 118 82",2.7,3,1);
        }
      } else {
        const edge = front ? "M124 45Q99 108 104 149Q91 235 66 282":"M136 42Q83 128 73 282";
        seam(edge,2.4,1,.72);
        seam(edge,.92,1,1.21,"2.1 1.65");
        if (front) {
          seam("M14 82V286",1.6,1,.64);
          seam("M11 84V274",.94,1,1.24);
        } else {
          seam("M0 111Q63 119 139 97",1.85,1,.63);
          seam("M0 115Q63 123 139 101",1,1,1.31,"2.1 1");
        }
      }
    });
  }
  if (court) return;
  ribbonInk(art);
  if (cafe) {
    for (const y of [148,183,218,253])place(256,y,1.36,.76,()=>popper(art,0,0,.94));
  } else {
    for (const y of [141,178,215,252])place(256,y,1.51,.72,()=>popper(art,0,0,1.02,2));
    place(399,149,1.3,.818,()=>place(-399,-149,1,1,()=>{
    panel("M386 133L412 131L411 150Q406 159 399 161Q388 158 386 150Z",2,1);
    panel("M389 136L409 134V150L400 158L389 151Z",3,.92);
    star(art,399,145,6.8,8.5,2,1.05);
    }));
  }
}

function daySkirt(d, art) {
  const { band, panel, seam, place, fade }=art;
  const h=d.depth;
  if (d.collar === "petal") {
    const end = h-52;
    band(0,end-4,1024,75,2,.958);
    band(0,end-1,1024,15,2,.72);
    band(0,h-9,1024,2,3,1);
    for(let x=32;x<=992;x+=15){
      panel("M"+x+" "+end+"q-7 19 -3 40l3 -3L"+(x+4)+" "+(end+1)+"Z",2,.85);
      seam("M"+(x-7.5)+" "+(end+29)+"q7.5 10 15 0",1.2,2,.72);
    }
    band(0,end-13,1024,12,1,1);
    band(0,end-7,1024,2.5,3,1);
    band(0,end-22,1024,2,2,.87);
    for(const sign of [-1,1])place(512,0,sign,1,()=>{
      const edge="M-1 35H131Q166 146 140 203Q101 269 -1 269Z";
      fade(edge,2,[[0,1.02],[.6,1],[1,.91]]);
      seam("M130 38Q179 164 124 219Q78 269 0 269",6.3,2,.72);
      seam("M130 38Q179 164 124 219Q78 269 0 269",4.8,2,1.05);
      seam("M123 39Q170 159 118 212Q73 260 0 260",1.7,3,.84);
      for (let a=0;a<16;a++){
        const t=Math.PI*.5*a/16,x=149*Math.cos(t),y=160+110*Math.sin(t);
        art.dot(x,y,7,2,.99);
        art.dot(x+1,y+1,2.4,2,.74);
      }
      // Bias-cut patch pockets. Slightly turn the top edge so the line
      // stays level once the two apron panels sweep round the thigh.
      const pocket = "M51 126Q80 126 110 125L107 171Q105 186 82 187Q60 186 58 173Z";
      panel(pocket, 2, .981);
      seam(pocket, 1.55, 2, .67);
      seam("M55 129L61 172Q63 182 82 183Q101 182 103 171L106 128", 1.1, 2, .69, "2.8 2.1");
      seam("M51 126L110 125M52 133L109 132", 1.82, 3, .94);
      seam("M50 126L55 132M111 125L106 132", 2.1, 3, .88);
      seam("M47 46L37 85M57 47L51 74",1.92,2,.85);
    });
    band(0,0,1024,d.band,2,1);
    band(0,4,1024,3,3,1);
    band(0,d.band-7,1024,3,3,1);
  } else {
    const court = d.collar === "stand";
    band(0,0,1024,d.band,2,1);
    band(0,4,1024,d.band-8,court?3:1,1);
    band(0,11,1024,3,2,.95);
    for(let x=32; x<992; x+=60) {
      fade("M"+x+" "+(d.band+15)+"l9 "+(h-d.band-15)+"h-9Z",1,[[0,.69],[1,.96]]);
      seam("M"+x+" "+(d.band+15)+"L"+x+" "+(h-3),1.15,1,.78);
    }
    band(0,h-20,1024,6,2,1);
    band(0,h-10,1024,2.8,court?3:2,1);
    if(court) {
      for(const s of [1,-1]) place(512,0,s,1,()=>{
        panel("M117 33H235L216 78L158 156L175 77Z",2,1);
        panel("M155 132L228 73L212 96L142 155Z",3,1);
      });
    }else{
      band(494,3,36,d.band-6,2,1,4);
      band(498,6,28,d.band-12,1,1,2);
      seam("M510 16H535",2,2,1);
      for(let x=92;x<=932;x+=120) {
        band(x-6,0,12,d.band,1,1.1,2);
        seam("M"+(x-5)+" 3v27M"+(x+5)+" 3v27",1,1,.65);
      }
    }
  }
}

export function dressPrint(style, ink) {
  const art = plot(ink, style);
  art.band(0, 0, 1024, 1024, 1, 1);
  if (style.legs) {
    suitPrint(style, art);
    return art.svg();
  }
  (style.coat ? outerTop : style.collar ? dayTop : style.train ? eveningBody : summerBody)(style, art);
  art.place(0, skirtY, 1, skirtScale(style), () => {
    (style.coat ? outerSkirt : style.collar ? daySkirt : style.train ? evening : sundress)(style, art);
    art.band(0,style.depth-1.4,1024,22,1,0.51);
    art.seam("M0 "+(style.depth-4.2)+"H1024",1.1,1,1.19,"2.8 1.9");
  });
  return art.svg();
}
