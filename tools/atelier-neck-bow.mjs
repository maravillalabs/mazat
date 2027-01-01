// Both day dresses use a folded grosgrain ribbon over the shaped yoke.
// Wrap the cloth back into the knot. Leave a little air in the two loops.
// The original collar atlas has a spare strip between binding and waistband.
import { Vector3 } from "three";
const { PI, sin, cos, abs } = Math;
const vert = (point, u, v) => [point, 2 * u, 2 * (447 + v * 12)];

export function neckBow(loom, block, rounded) {
  const centre = block.upper(0, rounded ? .595 : .494, true, 1);
  const size = rounded ? .94 : 1;
  // Solve against the actual cut, including the slope below the collar.
  // The body and its covering share the same warp at fitting time.
  function point(x, y, depth) {
    const height = centre.y + size * y;
    const side = x >= 0 ? 1 : -1;
    x *= size;
    let u = abs(x) / block.shoulder, v = .5;
    for (let pass = 0; pass < 3; pass++) {
      let lo = .1, hi = 1;
      for (let j = 0; j < 12; j++) {
        v = (lo + hi) * .5;
        if (block.upper(u, v, true, side).y > height) lo = v;
        else hi = v;
      }
      if (abs(x) > .00001) u *= x / block.upper(u, v, true, side).x;
    }
    return new Vector3(x, height, block.upper(u, v, true, side).z + depth);
  }

  for (const side of [-1, 1]) {
    const length = rounded ? 34 : 41, offset = rounded ? 1 : 2;
    const loop = loom.patch(24, 8, side > 0, (i, j) => {
      const u = i / 24, v = j / 8, phase = PI * u;
      const t = sin(phase), h = v * 2 - 1;
      const x = 3 + length * t - 1.8 * h * h * t - 1.42 * t * h;
      const y = (5.2 + offset * side) * t - h * (5.4 + 11.2 * t - 3.8 * t ** 6);
      const pinch = cos(3.8 * h - .65) * (1 - t) * 1.8 - h * h * t * 1.6;
      const z = 13.5 + (5.5 + 7.4 * t) * cos(phase) + 4 * t + pinch;
      return vert(point(x * side, y, z), 22 + 492 * u, v);
    });
    loom.rims.push({rows:loop,flip:side > 0,width:.92,dv:3.5});
    loom.rims.push({rows:loop.toReversed(),flip:side < 0,width:.92,dv:-3.5});

    const tail = loom.patch(8, 10, side > 0, (i, j) => {
      const u = i / 8, v = j / 10, s = u * 2 - 1;
      const notch = (1 - abs(s)) * 7 * v ** 4;
      const x = 6 + (rounded ? 11 : 16) * v + 3 * v * v + s * (5 + 3.5 * v) - notch * .54;
      const y = -2 - (rounded ? 25 : 30) * v + 4 * u * v + notch + side * v;
      const z = 5.2 + 2.1 * sin(PI * v) + s * 1.2 + v ** 2;
      return vert(point(x * side, y, z), 559 + 190 * v, u);
    });
    loom.rims.push({rows:tail,flip:side > 0,width:.96,du:6});
  }
  // Wrapped band. Give its front face a small crown and turn the two sides in.
  loom.patch(20, 8, true, (i, j) => {
    const a = PI * (2 * i / 20 - 1), v = j / 8;
    const x = (8 + 1.35 * sin(PI * v)) * sin(a);
    const y = (1 - v * 2) * (8.4 + cos(a));
    return vert(point(x,y,16 + (8.7 + 1.8 * sin(PI * v)) * cos(a)), 786 + 209 * i / 20, v);
  });
}

export function ribbonInk({fade,band,seam}) {
  // Lengthwise highlights break only at the returned edge. Avoid outlines
  // painted through the front of the knot or into the underside.
  fade("M0 444H535V462H0Z",3,[[0,.76],[.18,1],[.39,1.19],[.51,.88],[.78,.69],[1,.6]]);
  band(539,444,234,18,3,.84);
  fade("M778 444H1020V462H778Z",3,[[0,.66],[.32,.85],[.53,1.19],[.79,.84],[1,.66]]);
  seam("M20 447.5H511M20 458.5H511",.66,3,1.18);
  seam("M555 447.55H749M555 458.45H749",.86,3,1.09);
  seam("M35 453Q67 454 100 452",.89,3,.68);
  seam("M150 448.6H208",.75,3,1.48);
}
