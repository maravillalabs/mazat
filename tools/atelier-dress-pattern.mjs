// Draft the bodice and skirt in a shared millimetre frame. The top two
// centimetres of the skirt are a real folded band. Both patterns use the
// same circumference and spine weights there, even at the print seam.
import { Vector3 } from "three";
import { blank, collar } from "./atelier-tee-mesh.mjs";
import { neckBow } from "./atelier-neck-bow.mjs";
import { draft, curve } from "./atelier-tee-pattern.mjs";
import { cut, surface, scaleY } from "./atelier-skirt-cut.mjs";
import { types } from "./garment-block.mjs";
import { patterns, cut as trousers, trouserWaist } from "./atelier-bottom-cut.mjs";
import { bibButtons } from "./atelier-overall-buttons.mjs";

const half = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

const pilot = {
  family: "Onepiece-Relay", legs: "Flex", top: patterns.Flex.top, armEnd: 406, coat: "pilot",
};
export const designs = {
  Riviera: {
    label: "Coastal sundress", colors: ["#468681", "#ffefd9", "#ed9866"],
    tags: ["Cute","Feminine","Casual","Elegant"], kind: "Sun",
    top: 979, band: 40, depth: 437, flare: 96, wave: 6.4, gores: 12, ease: 5,
    fall: "sundress", strap: 0.119, hem: 41,
  },
  Lyric: {
    label: "Starlight gown", colors: ["#353256","#9761a0","#f5cc83"],
    tags: ["Elegant","Formal","Fantasy","Feminine","Detailed"], kind: "Sun",
    top: 986, band: 68, depth: 737, flare: 151, wave: 9.8, gores: 10, ease: 4,
    fall: "train", strap: 0.176, train: 128, hem: 68,
  },
  Cafe: {
    label: "Patisserie dress", colors: ["#3d354d", "#fff0dc", "#de6174"],
    tags: ["Cute","Feminine","Fantasy","Detailed"], kind: "Camellia",
    top: 975, band: 41, depth: 369, flare: 102, ease: 7, armEnd: 119,
    fall: "gathered", collar: "petal", sleeve: "puff",
  },
  School: {
    label: "Academy day dress", colors: ["#324361", "#f6f3e4", "#cc485c"],
    tags: ["School","Feminine","Formal","Detailed"], kind: "BoxPleat",
    top: 968, band: 35, depth: 339, flare: 58, ease: 6, armEnd: 146,
    fall: "gathered", collar: "point", sleeve: "turn",
  },
  Court: {
    label: "Baseline tennis dress", colors: ["#ffefd2", "#242132", "#e99134"],
    tags: ["Sporty","Playful","Feminine","Detailed"], kind: "BoxPleat",
    top: 959, band: 34, depth: 293, flare: 57, ease: 4,
    fall: "gathered", collar: "stand", sleeve: "bound",
  },
  Matsuri: {
    label: "Blossom yukata", colors: ["#334264", "#e9767b", "#ffedc8"],
    tags: ["Elegant","Feminine","Traditional","Detailed"], kind: "Sun",
    top: 1004, band: 90, depth: 795, flare: 84, wave: 3.4, gores: 9,
    ease: 9, armEnd: 316, fall: "train", coat: "kimono",
  },
  Pathfinder: {
    label: "Wayfarer coat", colors: ["#275760", "#403449", "#f5c886"],
    tags: ["Cool","Fantasy","Neutral","Detailed"], kind: "Sun",
    top: 965, band: 52, depth: 531, flare: 97, wave: 7.5, gores: 11,
    ease: 7, armEnd: 406, fall: "train", train: 83, coat: "travel",
  },
  Relay: {
    ...pilot, label: "Pilot jumpsuit", colors: ["#2b2f44","#505d79","#eca65a"],
    tags: ["Sporty","Futuristic","Neutral","Detailed"],
  },
  Flier: {
    ...pilot, label: "Service flight suit", colors: ["#687a61","#34473f","#ecb671"],
    tags: ["Workwear","Rugged","Neutral","Detailed"], finish: "service",
  },
  Overalls: {
    label: "Workshop overalls", colors: ["#40648b","#ebebde","#f6b865"],
    tags: ["Workwear","Casual","Neutral","Detailed"], legs: "Denim",
    top: patterns.Denim.top, armEnd: 127, collar: "stand", sleeve: "short",
  },
};

function streams({ bytes, n, count }) {
  let offset = bytes.byteOffset;
  return types.map((Type, i) => {
    const a = new Type(bytes.buffer, offset, [3*n, 3*n, 2*n, 4*n, 4*n, count][i]);
    offset += a.byteLength;
    return a;
  });
}

// A single atlas and three dyes per outfit. This also lets a custom print
// round-trip through the same single material as a shirt or a skirt.
export function join(upper, lower, lowerUV) {
  const a = streams(upper), b = streams(lower);
  const n = upper.n + lower.n;
  if (n >= 65535) throw Error("Dress exceeds index budget");
  const result = a.map((array, i) => {
    const arr = new types[i](array.length + b[i].length);
    arr.set(array);
    arr.set(b[i], array.length);
    if (i === 2) for (let j = array.length; j < arr.length; j += 2) {
      arr.set(lowerUV(arr[j], arr[j+1]), j);
    }
    if (i === 5) for (let j = array.length; j < arr.length; j++) arr[j] += upper.n;
    if (!arr.every(Number.isFinite)) throw Error("Non-finite outfit component");
    if (i === 2 && !arr.every(t => t >= 0 && t <= 1)) throw Error("UV outside outfit print");
    return Buffer.from(arr.buffer);
  });
  return { n, count: upper.count + lower.count, bytes: Buffer.concat(result) };
}

function waist(block, model, d, u, front, sign, depth, inset) {
  const t = (block.pit - d.top + depth) / (block.pit - block.hem);
  const q = block.panel(u, t * 8, front, sign);
  const x = 512 + 240 * sign * (front ? u : 2 - u);
  if (d.legs) {
    const seam = d.waist.at(sign, front ? 1 : -1, u, depth, inset);
    return q.lerp(seam, smooth(-85, 0, depth));
  }
  const bottom = surface(d.kind, model, d, x, depth, 0, inset);
  const f = smooth(-84, 1, depth);
  // The two upper corners of a wrap do not line up with its lower edge.
  // Interpolate only the last section to the turned edge inside the belt.
  q.x = mix(q.x, bottom[0], f);
  q.z = mix(q.z, bottom[2], f);
  q.y = mix(q.y, d.top - depth - 3 * Math.cos((x - 512) * Math.PI / 480), f);
  return q;
}

function bodyPanel(loom, block, model, d, front, sign, columns) {
  const invert = front === (sign > 0);
  const center = front ? 256 : 768, dir = front ? sign : -sign;
  loom.patch(columns, 17, invert, (i, j) => {
    const u = i / columns, t = j / 17;
    const depth = mix(d.top - block.pit, 17, t);
    const point = waist(block, model, d, u, front, sign, depth, -2.8);
    return [point, 2 * (center + dir * 240 * u), 2 * mix(136, 288, t)];
  });
}

function sundress(loom, model, d) {
  const male = model === "Rimor";
  const block = draft(male, true);
  const width = 24, high = !!d.train, count = high ? 6 : 4;
  for (const sign of [-1, 1]) for (const front of [true, false]) {
    const invert = front === (sign > 0);
    const center = front ? 256 : 768, dir = front ? sign : -sign;
    // The top line lifts to meet each strap then descends into the armhole.
    const rise = u => front
      ? curve(u, high ? [0.776,0.666,0.542,0.53,0.58,0.73,1] : [0.613,0.592,0.574,0.558,0.61,0.755,1])
      : curve(u, [0.77,0.755,0.72,0.676,0.68,0.775,1]);
    const point = (u, y) => {
      const p = block.panel(u, 5 * (y - 1), front, sign);
      // Ease the end of the armhole a few millimetres under the armpit.
      const edge = smooth(0.68, 1, u) * (1 - smooth(0.89, 1, y));
      p.x -= sign * edge * 2.5;
      p.z += (front ? 1 : -1) * edge * 2.2;
      return p;
    };
    const panel = loom.patch(width, 9, invert, (i, j) => {
      const u = i / width, f = j / 9, v = mix(rise(u), 1, f);
      const x = 2 * (center + dir * 240 * u);
      return [point(u, v), x, 2 * (i === width ? 136 : mix(48, 136, f))];
    });
    // The apex at the armhole is one geometric point with a UV fan.
    const face = panel.slice(0, 2).reverse().map(r => r.slice(0, -1));
    loom.rims.push({ rows: face, flip: !invert, width: 1.5, dv: -13 });
    const span = 0.5 * (male ? 0.91 : 1);
    const strip = loom.patch(count, 17, !invert, (i, j) => {
      const a = i / count, t = j / 17;
      const root = (11 + (a - 0.5) * count) / width;
      const u = mix(root, span + d.strap * (a - 0.5), smooth(0, 1, t));
      const p = point(u, rise(root) * (1 - t));
      p.z += (front ? 1 : -1) * 2.9 * Math.sin(Math.PI * t);
      p.y += 1.1 * t;
      const x = 128 + (sign > 0 ? 864 : 0) + (front ? 0 : 392) + 200 * a;
      return [p, x, 628 + 222 * t];
    });
    for (const side of [0, count]) {
      const rows = [side === 0 ? 1 : side - 1, side].map(k => strip.map(r => r[k]));
      loom.rims.push({ rows, flip: side ? invert : !invert, width: 1.55, du: side ? 9 : -9 });
    }
    bodyPanel(loom, block, model, d, front, sign, width);
  }
}


// Shoulder yoke, collar and sleeve share the armhole edge. Atlas coordinates
// leave one strip each for sleeve trim, turned facings and the collar stand.
function fittedDress(loom, model, d) {
  const male = model === "Rimor", block = draft(male, true);
  const collarType = d.collar, rounded = collarType === "petal", stand = collarType === "stand";
  const columns = 18, aperture = 15, arc = columns + aperture;
  const bound = d.sleeve === "bound", puff = d.sleeve === "puff";
  block.neck = { width:(male ? 52 : 48) + (rounded ? 5 : 0), front: rounded ? .453 : .351,
    back:.271, binding:stand ? 6 : 9 };
  for (const sign of [-1, 1]) for (const front of [true, false]) {
    const invert = front === (sign > 0);
    const center = front ? 256 : 768, dir = front ? sign : -sign;
    const neck = Array.from({ length:arc + 1 }, (_,i) => collar(block, front, sign, i));
    const rings = 12;
    const scye = (v) => {
      const p = block.upper(1, v, front, sign);
      const u = smooth(.61, 1, v);
      if (bound) {
        p.x -= sign * ((male ? 42 : 28) * (1 - u) * (1 - v) + 4 * Math.sin(v * Math.PI));
        p.z += (front ? 1 : -1) * 1.88 * Math.sin(v * Math.PI);
        p.y += 2.1 * (1 - v) - 2 * Math.sin(v * Math.PI);
      }
      return p;
    };
    loom.patch(arc, rings, invert, (i, j) => {
      const u = mix(neck[i].u, Math.min(1, i / columns), j / rings);
      const v = mix(neck[i].v, Math.min(1, (arc - i) / aperture), j / rings);
      const p = block.panel(u, 5 * (v - 1), front, sign);
      if (bound && u > .56) p.addScaledVector(scye(v).sub(block.upper(1,v,front,sign)),smooth(.56,1,u));
      return [p, 2 * (center + 240 * dir * u), 2 * (40 + 96 * v)];
    });
    bodyPanel(loom, block, model, d, front, sign, columns);
    const sleeve = loom.patch(aperture, bound ? 4 : 18, invert, (i, j) => {
      const v = 1 - i / aperture, t = j / (bound ? 4 : 18);
      const x = (sign > 0 ? 256 : 768) + (front ? -240 : 240) * v;
      const phase = Math.PI * v, dy = Math.cos(phase), dz = (front ? 1 : -1) * Math.sin(phase);
      const q = block.sleeve(v, t, front, sign);
      if (bound) {
        const p = scye(v);
        p.x += sign * (7.1 + 2.3 * dy) * t;
        const h = 1.7 * Math.sin(t * Math.PI);
        p.y += h * dy - 2.4 * smooth(0,1,t) * (1 - v);
        p.z += h * dz;
        return [p,2*x,600 + 108*t];
      }
      const cuff = smooth(.79,.88,t);
      const bell = Math.sin(Math.PI * Math.pow(t,1.06)) * (1 - cuff);
      const tuck = 1.55 * Math.cos(12*phase) * bell * smooth(.1,.7,t);
      const y = puff ? 13 * bell + tuck + 3.3 * Math.sin(t * Math.PI * 2) * bell : 1.7 * bell + .4 * tuck;
      const edge = smooth(.80,.88,t) * (1 - smooth(.93,1,t));
      q.y += dy*(y + 1.3*edge) + (puff ? 5.8*bell : 0);
      q.z += dz*(y + 1.3*edge);
      q.x += sign * (puff ? 7*bell + 2.4*cuff : 24*t);
      return [q,2*x,600 + 190*t];
    });
    loom.rims.push({rows:sleeve,flip:invert,width:1.65,dv:9});
    const band = loom.patch(arc, 9, !invert, (i, j) => {
      const t = j / 9, a = i / arc;
      const pt = neck[i].points[Math.min(5,j)].clone();
      if (j > 5) {
        const f = (j - 5) / 4;
        const up = d.legs ? 2 : stand ? 16 : 8;
        pt.y += up*f;
        pt.x -= sign * (stand ? 1.5 : 2.5) * Math.sin(a * half) * f;
        pt.z -= (front ? 1 : -1) * (stand ? 4.3 : 3.6) * Math.cos(a*half)*f;
      }
      return [pt, 1024 + 486 * sign * (front ? a : 2 - a),818 + 59 * t];
    });
    loom.rims.push({ rows:band, flip:!invert, width:1.75, dv:8 });
    if (stand) continue;
    // A folded collar with its own silhouette and a narrow piped edge.
    // Keep the lower point attached to the yoke on either side of the placket.
    const flap = loom.patch(arc, 11, invert, (i, j) => {
      const a = i/arc, t = j/11, size = rounded ? 1.06 : 1;
      const h = half*a, part = front ? (1-a)**4 : 0;
      const inner = neck[i].points[5];
      const width = (rounded ? 37 : 33) * size;
      const f = front ? (rounded ? Math.sqrt(Math.max(0, 1 - ((a-.302)/.32)**2)) : 0) : 0;
      const point = front ? Math.min(a/.218,(1-a)/.782) : 0;
      const vExtent = front ? (rounded ? .113 + .080*f : .063 + .165 * point) : .148;
      const u = (Math.sin(h) * (block.neck.width + t * width) + part * (1 + t*(rounded ? 1.2 : 4))) / block.shoulder;
      const v = Math.cos(h) * ((front ? block.neck.front : block.neck.back) + t * vExtent);
      const q = block.upper(u, v, front, sign);
      const rise = (1-t) * 7.6 + 2.25 * Math.sin(Math.PI*t) + 2;
      q.y += rise * (.45 + .55 * Math.sin(h));
      q.z += (front ? 1 : -1) * Math.cos(h) * (4 + 4.3*Math.sin(Math.PI*t));
      q.x += sign * 1.6 * Math.sin(h);
      if(j===0)q.copy(inner).add(new Vector3(sign*part,7.8,0));
      return [q,1024 + 480 * sign * (front ? a : 2 - a), 2*(6 + 25*t)];
    });
    loom.rims.push({ rows:flap,flip:invert,width:1.6,dv:7 });
  }
  if (!stand) neckBow(loom, block, rounded);
}
// Long outer sleeves start at the same yoke as the day dresses. For the
// robe, carry the sleeve around a dropped lower edge with an inset cuff.
function outer(loom, model, d) {
  const male = model === "Rimor", robe = d.coat === "kimono", block = draft(male, false);
  const columns = 18, aperture = 16, arc = columns + aperture;
  const radius = robe ? .818 : .385, width = male ? 53 : 48;
  for (const sign of [-1,1]) for (const front of [true,false]) {
    const center = front ? 256 : 768, dir = front ? sign : -sign;
    const flip = front === (sign>0);
    function neck(i, t) {
      const a = i / arc, h = half*a;
      const u = (width + t*(robe ? 24 : 11)) / block.shoulder * Math.sin(h);
      const v = front && robe ? (radius + t*.124) * (1-a) * (1-.19 * Math.sin(Math.PI*a)) :
        Math.cos(h)*((front ? radius : .331) + t * (robe ? .113 : .047));
      return [u,v];
    }
    loom.patch(arc, 14, flip, (i,j)=>{
      const [x,y]=neck(i,1);
      const u=mix(x,Math.min(1,i/columns),j/14), v=mix(y,Math.min(1,(arc-i)/aperture),j/14);
      return [block.panel(u, 5*(v-1), front,sign),2*(center+dir*240*u),2*(40+96*v)];
    });
    bodyPanel(loom, block, model, d, front, sign, columns);
    const rim = loom.patch(arc, 11, !flip, (i,j)=>{
      const t = Math.min(1, j/7);
      const [u,v]=neck(i,1-t);
      const q=block.panel(u, 5*(v-1),front,sign);
      const a=i/arc, normal=half*a;
      const turn = smooth(0,.3,t) * (1.58 + 1.72*Math.sin(t*Math.PI));
      const rise = (j<=7 ? 0 : (j-7)/4) * (robe ? (front ? 2.5 + 7*a : 9.5) : 31);
      q.y += turn * (.62 + .38 * Math.sin(normal)) + rise;
      q.x += sign * Math.sin(normal) * (turn - .093*rise);
      q.z += (front?1:-1)*Math.cos(normal) * (turn - rise*(robe?.13:front?.339:.12));
      return [q, 1024 + 486*sign*(front ? a : 2-a), 2*(33-26*j/11)];
    });
    loom.rims.push({rows:rim,flip:!flip,width:2,dv:-7});
    const cuffX=(male ? 513 : 496) - (robe ? 33 : 0);
    const patch=loom.patch(aperture, 28, flip, (i,j)=>{
      const v=1-i/aperture, a=Math.PI*v;
      const t=j/28;
      const root=block.sleeve(v,0,front,sign);
      const base=block.sleeve(v,Math.min(1,t*2.54),front,sign);
      const edge=smooth(.82,.9,t)*(1-smooth(.96,1,t));
      const end=robe ? 0 : 1-smooth(.83,.9,t);
      const droop=robe ? 48*smooth(.16,.663,t) + 5.3*t : 0;
      const reach=mix(Math.abs(root.x),cuffX + 3.6*Math.cos(a),t);
      const back=front ? 1 : -1;
      const padding=Math.sin(5*a+t)*1.2*smooth(.11,.46,t);
      const armRadius=robe ? 62-8*t : 36 + (male?1:0) + 5.2*end + 6*(1-t);
      const height=armRadius + droop + edge*1.22 + padding;
      const pitch=(male ? 1216 : 1225) - 4*t - droop;
      const y=pitch + height*Math.cos(a) + 4*Math.sin(t*Math.PI);
      const z=-20 + back*Math.sin(a)*(armRadius + edge + padding + (robe ? 6*t : 0));
      const u=smooth(.09,.451,t);
      const point=new Vector3(sign*reach,mix(base.y,y,u),mix(base.z,z,u));
      return [point, 2*((front ? 11 : 523)+486*t), 2*(301+142*v)];
    });
    loom.rims.push({rows:patch,flip,width:2.7,du:15});
  }
}

export const skirtY = 465;
export const skirtScale = design => 534 / design.depth;
export function dress(doc, model, key) {
  const style = { ...designs[key] }, male = model === "Rimor";
  if (style.legs) style.waist = trouserWaist(style.legs, model);
  const loom = blank(doc, male, { longSleeves: true });
  if (style.coat) outer(loom, model, style);
  else if (style.strap) sundress(loom, model, style);
  else fittedDress(loom, model, style);
  const top = loom.finish(), low = style.legs
    ? trousers(style.legs,model,{hardware:false}) : cut(style.kind, model, style);
  const [pos, , , j, w] = streams(top);
  for (let i = 0; i < top.n; i++) {
    // The same unit as the waist block, including the male size correction.
    const y = pos[3*i+1] / (male ? 0.00117 : 0.001);
    if (style.coat && Math.abs(pos[3*i]) > (male ? .264 : .21) && y < 1166) {
      // A hanging sleeve follows the arm, even below the bodice's armhole.
      const side = pos[i*3] > 0 ? "L" : "R";
      const chain = doc.skins[doc.nodes.find(n => n.name === "Body" && n.mesh != null).skin].joints;
      const joint = bone => chain.findIndex(k => doc.nodes[k].name === "J_Bip_" + side + "_" + bone);
      const elbow = smooth(273,349, Math.abs(pos[3*i]) / (male ? .00117 : .001) - (male ? 19 : 0));
      j.set([joint("UpperArm"),joint("LowerArm"),0,0],4*i);
      w.set([1-elbow,elbow,0,0],4*i);
    }
    if (y >= 1050 || Math.abs(pos[3*i]) > (male ? .222 : .185)) continue;
    const t = smooth(1050, style.top + 5, y);
    const spine = smooth(884, 1021, y) * 0.48;
    const hip = 1, back = male ? 2 : 26;
    const weights = new Map();
    if (style.legs) {
      const point = new Vector3().fromArray(pos,i*3).divideScalar(male ? .00117 : .001);
      const bind = style.waist.bind(point);
      for (let k=0;k<4;k++) if(bind.w[k]) weights.set(bind.j[k], t*bind.w[k]);
    } else {
      weights.set(hip, t*(1-spine));
      weights.set(back, t*spine);
    }
    for (let k = i*4; k < i*4+4; k++) weights.set(j[k], (weights.get(j[k]) ?? 0) + w[k] * (1 - t));
    const blend = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = blend.reduce((s, e) => s + e[1], 0);
    for (let u = 0; u < 4; u++) {
      j[i*4+u] = blend[u]?.[0] ?? 0;
      w[i*4+u] = (blend[u]?.[1] || 0) / sum;
    }
    if (male && !style.legs) for (let a = 0; a < 3; a++) pos[3*i+a] *= 1 - (4 / 1170) * t;
  }
  if (style.legs) {
    const suit = join(top, low, (u,v) => [u,(455+v*639)/1024]);
    if (style.legs !== "Denim") return suit;
    const buttons = bibButtons(streams(top), male, suit.n);
    return { ...join(suit, buttons, (u,v) => [u,v]), mounts: buttons.mounts };
  }
  return join(top, low, (u, v) => [u,
    (skirtY + (1024 * v - 22) * skirtScale(style) / scaleY(style)) / 1024]);
}
