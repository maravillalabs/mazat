// Artwork is drawn against the quarter, the instep or the sole in
// millimetres. Registration stays fixed when a body is resized or dyed.
export const fill = (c, d) => '<path fill="@' + c + '" d="' + d + '"/>';
export const line = (c, w, d, dash = "none") =>
  '<path stroke="@' + c + '" fill="none" stroke-width="' + w +
  '" stroke-dasharray="' + dash + '" stroke-linejoin="round" d="' + d + '"/>';
export const box = (x,y,w,h,c,r = 0) => '<rect x="' + x + '" y="' + y +
  '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="@' + c + '"/>';
export const dot = (x,y,r,c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="@' + c + '"/>';
export const repeat = (n,f) => Array.from({length:n}, (_, i) => f(i)).join("");
export const sew = (d,c = 6) => line(c, 0.8, d, "2.2 1.6");
export const seam = (d,c = 4) => line(c-2, 2.2, d) + line(c+1, 0.92, d);
export const panel = (d,c = 4) => fill(c, d) + seam(d, c);
const draw = (dx,dy,scale,art) => '<g transform="translate(' + dx + ' ' + dy +
  ') scale(' + scale + ' ' + -scale + ')">' + art + '</g>';
export const side = (tile, art, c = 4) => tile("side",8,54,650,545,c,draw(275,545,2.5,art));
export const vamp = (tile, art, c = 4) => tile("vamp",680,54,300,500,c,draw(150,375,2.5,art));

export function solePrint(tile, rubber = 12, inset = 20) {
  tile("tread",8,616,650,300,1,
    box(0,0,650,300,1) + repeat(16,i => {
      const x = 40 * i;
      return line(2, 16, "M" + x + " 0l41 150 -41 150") +
        line(3, 4, "M" + x + " 0l41 150 -41 150");
    }) +
    box(94,144,461,12,inset,6) +
    box(286,114,92,72,1,12) + line(3,3,"M303 124H360V176H303Z") +
    fill(inset,"M312 164V136H320L334 149L347 136H352V164H342V152L334 160L322 151V164Z"));
  tile("welt",8,932,650,76,rubber,
    box(0,0,650,5,rubber - 2) + box(0,5,650,3,rubber + 1) +
    box(0,60,650,4,rubber - 2) + box(0,66,650,10,rubber - 1) +
    line(rubber-2,3,"M0 20H650","7 4") +
    repeat(50,i=>box(i*13,34,3,23,rubber-1)));
}

// Rectangular tiles at left and right are kept clear of the heel and toe
// islands. A graphic woven label reads upright from the front on either foot.
export function lacePrint(tile, base = 4, braid = 12, accent = 20) {
  tile("tongue",680,54,325,458,base,
    box(0,0,325,458,base) + repeat(10,i=>line(base-1,2,"M0 " + (125+i*35) + "H325")) +
    box(18,13,289,89,base-2,11) + box(23,19,279,80,accent,9) +
    line(base-1,3,"M36 29H288V89H36Z","8 5") +
    fill(braid,"M96 42H122L163 59L204 42H230L163 82Z M65 42H82L125 67L93 59Z M261 42H244L201 67L233 59Z") +
    line(base-2,4,"M10 0V458M315 0V458") + line(base+2,3,"M12 0V458M313 0V458","8 6"));
  tile("eyestay",680,532,78,470,base,
    box(0,0,78,470,base) + box(2,0,4,470,base-2) + box(72,0,4,470,base-2) +
    line(base+2,3,"M13 0V470M65 0V470","9 5"));
  tile("braid",780,532,225,32,braid,
    box(0,0,225,5,braid-1) + box(0,26,225,6,braid-2) +
    repeat(22,i=>line(braid-1,1.8,"M" + (10*i-3) + " 26l8 -21")));
  tile("patch",780,580,224,224,braid,
    dot(112,112,110,braid-2)+dot(112,112,106,braid)+dot(112,112,94,accent)+dot(112,112,86,braid)+
    fill(base,"M30 102L106 49V77L190 115L113 174V145Z")+
    fill(accent,"M61 106L113 80L116 106L162 116L99 146L101 116Z")+
    repeat(8,i=>dot(112+99*Math.sin(i*Math.PI/4),112+99*Math.cos(i*Math.PI/4),3.3,base)));
  tile("tab",780,826,224,76,accent,
    box(0,0,224,8,accent-2)+box(0,68,224,8,accent-2)+
    line(braid,6,"M0 17H224 M0 59H224","15 9")+
    repeat(5,i=>fill(base,"M"+(i*46)+" 52l10 -28h11l-10 28Z")));
}
