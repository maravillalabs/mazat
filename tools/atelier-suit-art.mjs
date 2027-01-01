// A continuous print across a coverall, its waist junction and the two legs.
// The upper draft uses the same fabric coordinates as the other outfits.
import { flierTop, flierLeg } from "./atelier-flier-art.mjs";

function stud({dot,place},x,y,size) {
  place(x,y,size*1.28,size*.83,()=>{
    dot(0,0,6,1,.48);
    dot(0,-.7,5.3,3,1.42);
    dot(0,0,4.8,3,.75);
    dot(-.4,-.68,3.62,3,1.12);
    dot(-1.37,-1.33,1.11,3,1.65);
  });
}

function dungarees(art) {
  const { band, fade, seam, panel, place, dot }=art;
  const topstitch=(path,w=1.18)=>{
    seam(path,w+1,1,.77);
    seam(path,w,3,.98,"2.3 1.75");
  };
  band(0,0,1024,450,2,1);
  // The space above the crew neck houses the brass button faces.
  dot(48,17,16,3,.49);
  dot(48,17,12.1,3,.89);
  dot(48,17,11.1,3,1.43);
  dot(48,17,9.7,3,.69);
  dot(48,17,8.1,3,1);
  dot(48,17,6.7,3,.95);
  seam("M43 14Q46 10 51 12",1.38,3,1.54);
  band(0,377,1024,23,2,.966);
  seam("M0 386H1024M0 388H1024",.89,2,.78);
  band(0,408,1024,42,1,1);
  band(0,422,1024,12,1,1.14);
  seam("M0 417H1024M0 431H1024",1.1,2,.93);
  for(const sign of [-1,1]){
    place(256,0,sign,1,()=>{
      const front="M-2 99H110C128 163 109 190 160 222Q193 242 249 234V291H-2Z";
      fade(front,1,[[0,1.06],[.34,1.095],[.82,1],[1,.89]]);
      seam("M0 99H110C128 163 109 190 160 222Q193 242 249 234",2.45,1,.61);
      topstitch("M0 103H106C123 165 106 191 157 225Q193 246 249 238");
      const strap="M120 33L166 33L104 119Q84 131 59 119Z";
      fade(strap,1,[[0,.96],[.48,1.16],[1,.89]]);
      topstitch("M119 40L65 117Q83 126 101 117L156 40",1.05);
      // A folded band passes over the adjuster's centre bar.
      panel("M91 76H136L122 94H77Z",1,.79);
      const slider="M90 75H133Q137 75 134 79L123 93Q122 95 119 95H76Q73 95 75 92L86 77Q87 75 90 75Z";
      seam(slider,4.45,1,.6);
      seam(slider,3.12,3,.83);
      seam(slider,1.68,3,1.28);
      panel("M89 72H132L121 86H78Z",1,1.11);
      topstitch("M84 83H121",1);
      const pocket="M-1 144Q30 144 68 140L65 190Q64 199 -1 211Z";
      fade(pocket,1,[[0,1.095],[.78,1.06],[1,1]]);
      seam("M0 144Q30 144 68 140L65 190Q64 199 0 211",2.1,1,.57);
      topstitch("M0 147Q30 147 64 143L61 190Q60 197 0 208");
      topstitch("M0 155Q34 155 65 151");
      place(59,148,1.16,.84,()=>stud(art,0,0,.56));
      topstitch("M4 213V286",1.07);
      place(199,255,1.29,.78,()=>stud(art,0,0,.77));
    });
    place(768,0,sign,1,()=>{
      const braces="M119 33H166L35 159L68 223Q128 245 249 234V291H-2V136Z";
      fade(braces,1,[[0,.9],[.35,1.03],[1,1.17]]);
      topstitch("M154 38L30 157L65 225Q124 249 249 238");
      topstitch("M119 38L7 137");
      seam("M0 171L49 186",2.15,1,.72);
      topstitch("M0 175L49 190");
    });
  }
  seam("M256 212V288M768 171V287",1.25,1,.73);
  seam("M249 99H263M250 144H262",2.08,1,.59);
  // Narrow folded tab sewn into the pocket's left edge.
  panel("M181 157L193 158V167L181 166Z",3,.91);
  seam("M184 159V164",1.44,3,1.28);
}

function pilot(art) {
  const { fade, seam, band, panel, place }=art;
  band(0,0,1024,35,2,.8);
  band(0,8,1024,1.25,3,1);
  band(0,26,1024,9,1,.83);
  for(const side of [-1,1]){
    place(256,0,side,1,()=>{
      fade("M48 28L128 37L224 118L240 287L105 290L71 233L120 144Z",2,[[0,1.09],[1,.9]]);
      panel("M89 36H170L247 112V159L207 138L190 115Z",1,.88);
      panel("M62 42L120 83L173 95L91 67Z",2,1.13);
      seam("M48 44L117 145L70 230L107 286",3.24,1,.61);
      seam("M45 50L109 144L62 226L94 280",1.88,2,1.21);
      panel("M118 268L160 211L223 166L218 181L173 224L140 272Z",1,.83);
      seam("M134 264L175 219L216 188",2,2,1.42);
      seam("M72 184L97 176M68 193L90 186",2.09,1,.79);
      place(512*side,0,1,1,()=>{
        fade("M-1 76L147 25L247 81V172L116 124L-1 148Z",2,[[0,1],[1,.84]]);
        panel("M-1 87L110 52L129 64L-1 114Z",1,.76);
        panel("M-1 138L84 87L112 111L-1 145Z",2,1.08);
        panel("M238 112L116 171L68 247L105 275H243Z",2,.94);
        seam("M0 233L66 214L106 150",2.6,2,1.1);
        seam("M0 239L70 220L111 154",1.35,2,.88);
      });
    });
  }
  panel("M753 147L768 152L783 147L768 158Z",3,1);
  for(const x of [0,512])place(x,0,1,1,()=>{
    band(0,292,512,162,2,1);
    panel("M-2 294H229L356 343L409 434L364 437L279 376L195 346H-2Z",1,.92);
    seam("M0 352H140L199 383L244 401",3.76,3,.94);
    panel("M81 299L155 354L185 356L116 296Z",3,1);
    band(377,294,130,158,1,.82);
    band(394,294,9,158,2,1.24);
    band(450,294,20,158,3,.97);
    band(476,294,8,158,3,.87);
  });
}

function denimLeg(art, front, side){
  const {band,seam,fade,panel}=art;
  const track=(p,t=1.4)=>seam(p,t,3,.93,"3 1.93");
  fade("M-1 0H246V862H-1Z",1,[[0,.85],[.22,1],[.48,1.12],[.82,1],[1,.88]]);
  band(-2,-6,249,46,1,.94);
  seam("M-1 40H243",3.2,1,.61);
  track("M0 6H245M0 35H245");
  if(front){
    const mouth="M117 42Q150 103 236 101";
    panel(mouth+"V40Z",1,.88);
    seam(mouth,5,1,.55);
    track("M112 43Q147 112 236 109");
    track("M108 43Q142 120 235 116",1.23);
    if(side===1) {
      band(157,54,53,8,1,.64);
      track("M159 61H211");
    }
    stud(art,124,47,.98);stud(art,211,92,1);
    track("M4 41V180M11 41V180");
    if(side===1)track("M31 39V147Q29 162 5 173");
  }else{
    seam("M0 86L232 50",3,1,.69);
    track("M0 81L227 45");
    const back="M41 93L172 76L179 159L116 201L49 179Z";
    fade(back,1,[[0,.96],[.56,1.14],[1,1]]);
    seam(back,2.1,1,.72);
    track("M47 100L167 82L173 156L115 195L54 175Z");
    track("M49 109L168 92");
    track("M47 123Q93 131 110 152Q128 119 171 108");
    stud(art,54,102,.89);stud(art,161,90,.89);
  }
  seam("M236 41V831",4.02,1,.61);
  track("M228 44V823M223 44V823",1.12);
  band(-2,825,249,35,1,.79);band(-1,829,249,14,1,1.23);
  track("M0 837H245");
}

function flightLeg(art,front){
  const {panel,seam,band,fade}=art;
  fade("M-1 0H242V834H-1Z",1,[[0,.81],[.5,1.08],[1,.93]]);
  const arc=front?"M151 0Q122 230 207 361L124 424L144 533L193 590L108 804H245V0Z":
    "M129 0Q104 211 153 279L189 372L124 506Q151 706 113 833H245V0Z";
  panel(arc,2,1);
  seam(arc,2.8,1,.69);
  panel("M151 74L210 132L195 140L145 91Z",3,.94);
  if(front){
    fade("M37 169L153 159L159 257L135 278L42 285Z",2,[[0,.88],[1,1.06]]);
    seam("M39 172L151 163L155 197L44 208Z",2.32,1,.66);
    band(84,189,34,13,1,.65,2);
    seam("M91 196H112",2,3,1.11);
    panel("M71 359L148 345L198 398L163 486L79 488L39 409Z",2,.87);
    seam("M74 371L145 359L183 401L154 472L84 477L51 412Z",3.83,1,.68);
    seam("M87 443L143 440M88 452L142 449",3,2,1.29);
    panel("M220 469V621L117 791L137 731L191 600Z",3,1);
  }else{
    seam("M38 147L146 130L177 98M48 189L131 176L151 158",3.6,2,1.04);
    for(let y=371;y<456;y+=14)seam("M25 "+y+"l140 -16",6,2,.92);
    panel("M178 570L202 600L146 716L132 716Z",3,1);
  }
  band(-1,-5,246,66,1,.75);
  band(-1,4,246,6,2,1.16);
  band(-1,49,246,4,2,1.21);
  if(front){
    band(-1,19,42,27,2,1.16);
    band(-1,23,32,19,1,.76);
    band(22,24,5,16,3,1);
  }else band(-1,1,14,59,2,.93);
  band(128,1,26,59,2,.93);
  band(-1,783,246,49,1,.76);
  band(-1,798,246,9,3,1);
}

export function suitPrint(style,art){
  const jeans=style.legs==="Denim";
  const service=style.finish==="service";
  if (jeans) dungarees(art);
  else if (service) flierTop(art);
  else pilot(art);
  const factor=639/1024;
  for(const front of [true,false])for(const side of [-1,1]){
    art.place(front?256:768,455+32*factor,side,factor,()=>{
      if(jeans)denimLeg(art,front,side);
      else if(service)flierLeg(art,front,side);
      else flightLeg(art,front);
    });
  }
}
