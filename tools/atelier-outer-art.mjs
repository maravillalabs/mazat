import { plot } from "./atelier-print.mjs";

export const styles = {
  Peak:   ["Pointed shirt collar", ["#fff7e6", "#363854", "#c39354"], ["Formal","School","Neutral","Minimal"]],
  Loft:   ["Ribbed neck warmer", ["#643347", "#e7c5a1", "#cca374"], ["Cozy","Casual","Neutral","Minimal"]],
  Dusk:   ["Drawstring hood", ["#3f465d", "#d9854c", "#ffefda"], ["Cozy","Casual","Streetwear","Neutral"]],
  Neko:   ["Kitten hood", ["#93637f", "#442e47", "#ffd7ae"], ["Cute","Playful","Streetwear","Loungewear","Feminine"]],
  Loop:   ["Infinity scarf", ["#b84743", "#f5cc9e", "#552339"], ["Cozy","Casual","Neutral"]],
  Harbor: ["Woven poncho", ["#dda053", "#202b42", "#ffedca"], ["Cozy","Casual","Neutral","Detailed"]],
};

export function outerArt(name, ink) {
  const { band, place, fade, panel, seam, dot, svg } = plot(ink, { colors: styles[name][1] });
  const line = (x1,y1,x2,y2,w,z,k = 1,d = "") => seam("M"+x1+" "+y1+"L"+x2+" "+y2,w,z,k,d);
  const weft = (x,y,w,h,z) => {
    for(let i = x; i < x + w; i+= 8) {
      line(i, y, i, y+h, 2.8,z,.91);
      line(i+2, y, i+2, y+h, 1.4,z,1.055);
    }
  };
  const stud = (x,y,r,bore = true) => {
    dot(x,y+.1*r,1.16*r,1,.51);
    dot(x,y,r,3,.8);
    dot(x,y-.05*r,.93*r,3,1.05);
    dot(x,y+.09*r,.82*r,3,.96);
    if(bore)dot(x,y,.58*r,2,.55);
  };
  band(0,0,1024,1024,1);
  if (name === "Peak") {
    fade("M0 0H1024V690H0Z",1,[[0,.91],[.2,1],[.89,.98],[1,.83]],true);
    band(0,579,1024,34,2);
    band(23,0,21,607,2);
    band(55,0,7,570,3);
    band(47,568,977,4,3);
    seam("M70 0V556H1024",2.25,1,.66,"8 6");
    band(0,696,1024,36,1,.75);
    band(495,700,34,324,1,.82);
    band(498,700,30,324,1,.98);
    for (const y of [806,928]) stud(512,y,11,false);
    band(0,977,1024,44,2);
    band(0,967,1024,3,3);
  } else if (name === "Dusk" || name === "Neko") {
    // A folded facing continues into the fabric by the cheeks. The broad
    // central panel stays clean. The ears and toggles use independent islands.
    fade("M0 0H1024V610H0Z",1,[[0,1.045],[.31,1],[.78,.96],[1,.81]],true);
    for(const s of [-1,1])place(s===1?0:1024,0,s,1,() => {
      seam("M-1 106Q38 106 38 156V601",17,1,.79);
      seam("M-1 102Q34 104 34 154V609",16,2);
      seam("M-1 103Q34 104 34 154V609",2,3,1);
      seam("M-1 116Q49 116 49 166V601",1.8,1,1.065,"6 5");
      seam("M465 2 Q405 141 399 303 Q392 407 340 601",3,1,.76);
      seam("M460 4 Q397 141 391 303 Q384 407 332 600",1.7,1,1.09,"7 5");
      // Binding around the small base of the cowl.
      band(0,962,513,37,2);
      band(0,957,513,4,3);
      band(0,720,513,53,1,.77);
      seam("M0 833Q372 833 512 924",3,1,.72);
      seam("M0 840Q372 840 512 931",1.8,1,1.13,"6 5");
      stud(466,880,13);
    });
    band(138,607,744,95,1,.92);
    panel("M405 700Q413 624 512 625 Q611 624 619 700Z",2,.83);
    panel("M422 700Q428 630 512 630 Q596 630 602 700Z",3);
    band(885,607,139,94,3);
    band(885,674,139,25,2);
    band(885,675,139,2,3);
    band(885,687,139,2,3);
  } else if (name === "Loop") {
    // Checks follow the scarf around both turns. The weave has two
    // values on each stripe rather than baking shadows across the folds.
    for(let x=12; x<=1014; x+=125) {
      band(x-13,708,26,316,1,.8);
      band(x+24,708,4,316,2);
      band(x+33,708,1.8,316,2);
    }
    for(const y of [770,849,926]) {
      band(0,y,1024,17,3);
      band(0,y+21,1024,2.4,2);
      band(0,y+27,1024,1.3,2);
      for(let x=12; x<=1014; x+=125) {
        band(x-13,y,26,17,3,.72);
        band(x+24,y,4,17,2,.76);
      }
    }
  } else {
    weft(0,708,1024,316,1);
    band(0,942,1024,8,2);
    band(0,962,1024,3,2);
    band(0,986,1024,30,1,.74);
    band(0,955,1024,3,3);
  }
  return svg();
}
