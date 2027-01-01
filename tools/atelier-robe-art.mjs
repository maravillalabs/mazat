// Cut coordinates for the crossover robe and the lined travelling coat.
// Each motif uses a single thread zone. No scene lighting is baked into it.
function sakura(art,x,y,size,rotate,thread=2) {
  const {panel,place,dot,seam}=art;
  place(x,y,size,size,()=>{
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5+rotate, s=Math.sin(a), c=Math.cos(a);
      const tip=(u,v)=>[(u*c-v*s).toFixed(3),(u*s+v*c).toFixed(3)].join(" ");
      const d="M0 0Q"+tip(-14,-11)+" "+tip(-4,-24)+"L"+tip(0,-20)+" "+tip(4,-24)+"Q"+tip(14,-11)+" 0 0Z";
      panel(d,thread,1.04+.026*i);
      seam("M"+tip(0,-3)+"L"+tip(-2,-11)+"M"+tip(0,-3)+"L"+tip(1,-9),1,thread,.62);
      dot(...[8*s,-8*c],1.42,3,1.14);
    }
    dot(0,0,3.1,3,1.12);
  });
}

function branch(art,x,y,size,reflect=1){
  art.place(x,y,size*reflect,size,()=>{
    const {seam,panel}=art;
    panel("M0 27Q83 -15 148 -109Q172 -144 236 -174Q163 -126 150 -100Q92 -10 0 34Z",3,.95);
    seam("M89 -41Q123 -110 108 -156Q103 -184 74 -194M110 -135L147 -172M65 -16Q101 -39 159 -32L211 -54",2.1,3,.99);
    seam("M152 -32L184 -86M172 -44Q194 -30 208 -35M101 -173L79 -161M106 -127Q77 -138 60 -179",1.49,3,1);
    for(const [u,v,s] of [[2,32,-1],[29,16,1],[64,-160,1],[93,-49,-1],[113,-93,1],[151,-33,-1],[160,-120,1],[170,-43,1],[186,-144,-1],[103,-171,1]]) {
      art.place(u,v,s,1,()=>{
        panel("M0 0Q-3 -24 28 -35Q21 -8 0 0Z",3,.94);
        seam("M1 -1Q10 -19 20 -26",1.3,1,1.15);
      });
    }
    for(const [u,v,s,r,k]of [[49,13,1.48,.6,2],[18,20,.64,.28,3],[77,-37,.7,.27,3],[109,-112,1.53,.27,2],[110,-145,.59,.67,3],
      [149,-172,.54,.1,3],[158,-105,.84,1.1,2],[186,-85,.72,.8,3],[209,-50,1.28,.4,2],[221,-170,.8,.8,3],[95,-176,.78,.1,2],[67,-195,1.1,1.2,3]]) {
      sakura(art,u,v,s,r,k);
    }
    for (const [u,v] of [[38,-19],[115,-4],[62,-77],[107,-68],[165,-23],[137,-158],[195,-173],[230,-148]]) {
      art.place(u,v,1,1,()=>panel("M-5 5Q-10 0 0 -7L-1 -3L3 -5Q7 4 -5 5Z",2,1.18));
    }
  });
}
function compass(art, x, y, size){
  const {panel,dot,seam}=art;
  art.place(x,y,size,size,()=>{
    dot(0,0,16,3,.82);dot(0,0,14,2,.77);dot(0,0,12,1,.81);
    panel("M0 -26L5 -5L20 0L5 5L0 26L-5 5L-20 0L-5 -5Z",3,1.12);
    panel("M0 19V0H14L4 4ZM0 -19V0H-14L-4 -4Z",3,.69);
    seam("M-11 -11L11 11M-11 11L11 -11",1.24,3,.92);
    dot(0,0,4.8,2,.9);dot(0,0,3.54,1,1.6);dot(-.74,-1.1,1.5,3,1.29);
  });
}
function border(art, y, period, height=1){
  const {panel,band,place}=art;
  place(0,y,1,height,()=>{
    band(0,-5,1024,10,3,.87);
    for(let x=32;x<1012;x+=period)place(x,0,period/30,1,()=>{
      panel("M-15 0L0 -10L15 0L0 10Z",3,1);
      panel("M-11 0L0 -7L11 0L0 7Z",1,.87);
      panel("M-7 0L0 -4L7 0L0 4Z",3,1);
    });
  });
}

export function outerTop(d,art){
  const {seam,band,place,panel,fade}=art,robe=d.coat==="kimono";
  band(0,0,1024,36,2,1);
  band(0,3,1024,8,3,1);
  band(0,12,1024,1.7,3,.87);
  band(0,30,1024,1.8,3,.81);
  if(robe){
    // The front overlap continues the wearer's left lapel down to the sash.
    const path="M257 121Q215 142 144 201L92 274";
    seam(path,34,1,.61);
    seam(path,29,2,1);
    seam(path,1.6,3,.9);
    seam("M267 128Q227 150 154 207L100 280",3.8,3,1.03);
    place(408,195,1.31,.722,()=>branch(art,0,0,.478,-1));
    place(823,219,1.16,.75,()=>branch(art,0,0,.607));
    sakura(art,309,112,.36,.5,3);
    sakura(art,573,161,.67,.5);
    seam("M768 81V288",2,1,.79);
    // The composition is laid out along the arm: the wrist is on the right.
    for(const x of [0,512])place(x,0,1,1,()=>{
      place(116,419,3.35,1,()=>branch(art,0,0,.41));
      place(63,358,2.64,1,()=>sakura(art,0,0,.51,.23,3));
      place(289,413,3.42,1,()=>sakura(art,0,0,.67,.63,2));
      place(368,378,3.12,1,()=>sakura(art,0,0,.67,.38,3));
      place(362,344,3.05,1,()=>sakura(art,0,0,.45,.93,2));
      band(442,294,66,155,2,1);
      band(449,294,6,155,1,.95);
      for(let i=461;i<489;i+=12)band(i,295,2.8,153,3,1);
      band(489,294,19,155,3,1);
    });
  } else {
    for(const side of [-1,1]){
      place(256,0,side,1,()=>{
        fade("M0 48H24C27 115 88 135 74 197L46 289H0Z",2,[[0,1],[.92,.79]]);
        seam("M23 48C26 115 88 135 74 197L46 289",3.73,3,1);
        seam("M36 48C43 119 104 134 92 192L65 289",1.8,3,.84);
        seam("M125 172Q91 227 113 285",1.84,1,.66);
        place(512*side,0,1,1,()=>{
          panel("M0 160L201 55L143 35H0Z",2,.94);
          seam("M0 161L180 66M0 153L162 68",2.25,3,1.08);
          seam("M0 156L52 205L90 291",2.06,1,.59);
        });
      });
    }
    for(let y=132;y<273;y+=31) {
      band(232,y-2,48,4,3,.86,1.9);
      for(const x of [232,280]){art.dot(x,y,4.4,2,.6);art.dot(x,y,3,3,1.16)}
    }
    place(256,104,1.43,.435,()=>compass(art,0,0,.94));
    place(768,116,1.3,.846,()=>compass(art,0,0,1.38));
    band(0,294,1024,158,1,1);
    for(const x of [0,512])place(x,0,1,1,()=>{
      band(348,294,159,159,2,1);
      band(354,294,6,159,3,.86);
      band(471,294,5,159,3,1.05);
      band(482,294,6,159,3,.94);
      for (let a=388;a<462;a+=36) {
        panel("M"+a+" 300l13 74l-13 73l-12 -73Z",3,.81);
        panel("M"+a+" 325l8 49l-8 48l-7 -48Z",2,.87);
      }
    });
  }
}
export function outerSkirt(d,art) {
  const {panel,band,place,seam,fade}=art,h=d.depth;
  if(d.coat==="kimono"){
    // Small pairs of scallops make the indigo cloth read at full distance.
    for(let i=0;i<3;i++)for(let x=i%2?2:32;x<1066;x+=60) {
      const y=h-57+i*12;
      for(const w of [64,54,44,34])seam("M"+(x-w/2)+" "+y+"q"+w/2+" "+(-w*.67)+" "+w+" 0",1.92,1,1.46);
    }
    branch(art,331,h-102,1.11);
    branch(art,916,h-109,1.2,-1);
    branch(art,643,h-198,.87,-1);
    branch(art,670,341,.76);
    branch(art,256,h-235,.81,-1);
    branch(art,107,384,.65);
    for(const [x,y,z] of [[520,390,.7],[380,276,.62],[890,333,.56],[288,251,.8],[473,194,.48],[113,406,.82],[663,522,.94]])sakura(art,x,y,z,x/281,3);
    const lapel="M378 60Q366 155 378 292L339 "+h;
    seam(lapel,11,1,.765);
    seam(lapel,5.2,2,1);
    seam("M384 60Q372 155 384 292L345 "+h,1.8,3,.89);
    band(0,-2,1024,d.band+2,2,1);
    border(art,14,30,.69);
    border(art,d.band-14,30,.69);
    band(0,36,1024,11,3,1);
    band(0,50,1024,2,1,1.09);
    for(let x=36;x<993;x+=12)seam("M"+x+" 46l6 -9",1.5,3,.69);
    sakura(art,512,41,.82,.48,3);art.dot(512,41,5.3,2,.98);
    for(const [x,s]of [[32,1],[992,-1]])place(x,43,s,1,()=>{
      const loop="M0 -14L79 -52Q96 -59 92 -36L85 13Q79 41 64 36L0 17Z";
      fade(loop,2,[[0,.74],[.58,1.1],[.97,.92]]);
      seam(loop,2,1,.73);seam("M11 2L75 -8L20 8",3.3,2,.74);
      band(0,-22,15,42,3,.96);
    });
    band(0,h-20,1024,23,2,1);
    band(0,h-26,1024,3,3,.89);
  } else {
    // Leather closures and the center lining belong to the same cloth pass
    // as the rear skirts, so they cannot detach during retargeting.
    band(0,d.band,1024,h-d.band,2,1);
    for(const side of [-1,1])place(512,0,side,1,()=>{
      const outer="M3 5Q8 298 150 441L193 481L258 439L406 508L481 461V5Z";
      fade(outer,1,[[0,.81],[.26,1.18],[1,1]]);
      seam(outer,6,3,.8);
      seam("M26 11Q25 293 165 425L193 451L258 411L401 478L478 429",2.2,3,1);
      panel("M128 408L188 308L239 401L192 447Z",1,.77);
      seam("M135 405L188 319L233 402L192 437Z",2,3,1);
      compass(art,189,391,1.2);
      seam("M240 63Q254 241 259 392",3.1,2,.75);
      panel("M280 411L388 283L394 462Z",1,.73);
      seam("M290 404L380 302L385 455",2.7,3,1);
      seam("M23 280L42 291M28 302L52 310M36 324L59 332",5.2,3,.83);
    });
    band(0,0,1024,d.band,2,.84);
    band(0,7,1024,1.4,3,.87);
    band(0,d.band-8,1024,1.4,3,.87);
    for(let x=92;x<993;x+=120) {
      band(x-10,0,20,d.band,2,1.21,2);
      art.dot(x,10,4.18,3,1);
    }
    band(476,5,72,40,3,1,6);
    band(482,9,60,32,2,.98,3);
    compass(art,512,24,1.28);
    border(art,h-17,30,.87);
  }
}
