// Internal authoring only. Build landmarks from the cut recipes so a bake
// works with no installed library, including on a clean checkout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepareEdges } from "../../../src/detailed/hair/cuts/edge.js";
import { buildCut } from "../../../src/detailed/hair/styles.js";
import { catalog as cuts } from "../../../src/detailed/hair/base/catalog.js";
import { registerCurl } from "../../../src/detailed/hair/base/bridge/source.js";
import { curlFoundation } from "../../coiled-hair.mjs";
import { vec, radial, clamp, ease, bell, scalp, unit, mix } from "../salon/comb.mjs";
import { brush } from "../strands/lock.mjs";
import { outer, ribbon } from "../strands/pigment.mjs";
import { sweep } from "../whole/comb.mjs";
import { crown, fastening } from "./sweep.mjs";
import { enroll, finish } from "./adapt.mjs";
import { catalog } from "./list.mjs";
import { loft } from "./ribbon.mjs";
import { fair } from "../fair/solve.mjs";

prepareEdges(readFileSync(new URL("./outlines.bin", import.meta.url)));
for (const { id, type } of cuts) if (type === "coils") registerCurl(id, curlFoundation(id));
export const source = (k) => buildCut({ AllHair: catalog[k].base });
export function reference(g, p) {
  const xyz = (i, j) =>
    vec()
      .fromArray(g.pos, p.start + j * p.stride + 3 * i)
      .multiplyScalar(1000);
  const normal = (i, j) => vec().fromArray(g.normal, p.start + j * p.stride + 3 * i);
  const at = (i, j) => xyz(i, j);
  const midway = (j) => xyz(0, j).lerp(xyz(p.m, j), 0.5);
  const nose = (j) => xyz(Math.floor(p.m / 2), j).lerp(xyz(Math.ceil(p.m / 2), j), 0.5);
  const lead = (j) =>
    normal(Math.floor(p.m / 2), j)
      .lerp(normal(Math.ceil(p.m / 2), j), 0.5)
      .normalize();
  const ridge = (j) => nose(j).lerp(midway(j), 0.15);
  const tip = ridge(p.n);
  const sign = () => {
    const j = Math.floor(p.n * 0.43),
      i = Math.floor(p.m * 0.42);
    const a = xyz(i, j);
    return xyz(i + 1, j)
      .sub(a)
      .cross(xyz(i, j + 1).sub(a))
      .dot(normal(i, j)) < 0
      ? -1
      : 1;
  };
  return { at, normal, midway, nose, lead, ridge, tip, sign };
}
// Simplify noisy legacy strips to a small number of arc-spaced stations.
// Rebuild the whole cross-section from half width, depth and roll.
// Tip and root do not slide away from their landmarks during fairing.
export function retrace(g, p, opt = {}) {
  const { at, midway, nose, lead } = reference(g, p);
  const a = Array.from({ length: p.n + 1 }, (_, j) => [at(0, j), at(p.m, j), nose(j)]);
  const b = fair(a, { radius: opt.soft ?? 0.043 });
  const length = [0];
  for (let i = 1; i <= p.n; i++) {
    const step = b[i].reduce((s, pt, k) => s + pt.distanceTo(b[i - 1][k]), 0) / 3;
    length.push(length[i - 1] + Math.max(0.03, step));
  }
  const span = length.at(-1),
    count = opt.keys ?? clamp(Math.ceil(span / 26) + 2, 6, 16);
  const axes = [],
    rows = [];
  let maxW = 0;
  for (let l = 0; l <= count; l++) {
    const t = l / count;
    let j = 1;
    while (j < p.n && length[j] < span * t) j++;
    const s = clamp((span * t - length[j - 1]) / (length[j] - length[j - 1]));
    const [a, b, c] = bLerp(j, s);
    const mid = a.clone().lerp(b, 0.5),
      axis = c.clone().sub(mid);
    const hint = lead(j - 1)
      .lerp(lead(j), s)
      .normalize();
    const normal = opt.facing ? opt.facing(c, t) : hint;
    axes.push(normal.normalize());
    const height = Math.max(0.05, axis.dot(normal));
    const center = c.clone().lerp(mid, opt.center ?? 0.126);
    if (opt.shift) center.add(vec(...opt.shift(t, center)));
    const size = a.distanceTo(b) * 0.5;
    const width = Math.max(0.062, size * (opt.width ?? 1));
    const depth = Math.max(
      0.037,
      Math.min(width * 0.54, Math.max(width * 0.147, height * 0.692) * (opt.depth ?? 1)),
    );
    const end = opt.tip ?? (size < 1.7 ? 0.078 : null);
    const radius = l === count && end != null ? end : width;
    maxW = Math.max(maxW, radius);
    rows.push([...center.toArray(), radius, Math.min(depth, radius * 0.59)]);
  }
  function bLerp(j, t) {
    return b[j - 1].map((pt, k) => pt.clone().lerp(b[j][k], t));
  }
  const facing = (_, t) => {
    const u = clamp(t) * count,
      k = Math.min(count - 1, Math.floor(u));
    const l = clamp(k, 1, count - 2);
    return axes[l]
      .clone()
      .lerp(axes[l + 1], clamp(u - l))
      .normalize();
  };
  return { rows, facing, maxW, span };
}

export function studio(key, meta = {}) {
  const g = source(key),
    h = brush(key);
  const profiles = {},
    shadows = [],
    handled = new Set();
  const by = new Map(g.parts.map((p) => [p.name, p]));
  const get = (q) => {
    const p = typeof q === "string" ? by.get(q) : q;
    if (!p) throw Error("Unknown source " + key + " " + q);
    return p;
  };
  function draw(zone, name, rows, options = {}) {
    const { lead, fine = false, accent, ink, low = false, ...opts } = options;
    if (lead) profiles[name] = Array.isArray(lead) ? sweep(...lead) : lead;
    const stroke = h.cutLock(name, rows, {
      zone: zone === "back" || zone === "tail" ? "back" : "head",
      fixed: zone === "crest",
      n: fine ? 18 : 24,
      m: fine ? 5 : 7,
      back: fine ? 2 : 3,
      fine,
      balance: 0.164,
      ...opts,
      ink: {
        region: zone,
        low,
        shade: low ? 0.69 : 1,
        dye: accent ? ribbon(1, ...(Array.isArray(accent) ? accent : [0.24, 0.673])) : outer,
        drape: zone === "back" && meta.long,
        ...ink,
      },
    });
    return stroke;
  }
  function trace(q, zone, options = {}) {
    const p = get(q);
    const { rows, facing, maxW, span } = retrace(g, p, options);
    const fine = options.fine ?? maxW < 7;
    const side = rows.at(-1)[0] < 0 ? -1 : 1;
    const n = clamp(Math.ceil(span / 13) + 8, fine ? 16 : 21, 48);
    const { lead, accent, ink, low, edge = side, name = p.name } = options;
    const width = options.sections ?? (maxW > 30 ? 8 : fine ? 4 : 6);
    const settings = {
      fine,
      n,
      edge,
      lead,
      accent,
      ink,
      low,
      facing,
      m: width,
      back: fine ? 2 : 3,
      balance: options.balance ?? 0.09,
      cup: options.cup ?? (maxW > 25 ? 0.0033 : 0.0015),
      ...options.opt,
    };
    handled.add(p.name);
    return draw(zone, name, options.edit ? options.edit(rows) : rows, settings);
  }
  // Broad sections with an intentional angled hem need their complete
  // three-rail guide. Convert winding before loft, keeping the visible side
  // of a left / right pair facing outwards.
  function panel(q, zone, opts = {}) {
    const p = get(q),
      ref = reference(g, p);
    const { lead, soft = 0.039, ink = {}, name = p.name, fine = p.m < 5, accent = false, edge, shift } = opts;
    const sign = ref.sign();
    const back = p.back,
      m = p.m,
      n = p.n;
    const at = (u, v, b) => {
      const a = sign === 1 ? u : 1 - u;
      return ref.at(b ? m + Math.round(back * (1 - a)) : Math.round(m * a), Math.round(n * v));
    };
    const side = edge ?? (ref.tip.x < 0 ? -1 : 1);
    const shade = {
      role: "lock",
      region: zone,
      side,
      ridge: 0.45,
      thin: fine,
      shade: 1,
      low: false,
      place: zone === "back" ? "back" : "head",
      static: zone === "crest",
      dye: accent ? ribbon(1, 0.28, 0.74) : outer,
      ...ink,
    };
    const { el } = h.surface(name, m, n, at, { back, ink: shade, tension: 0.2 });
    loft(h, el, { square: 0.3, relief: 0.81, fairing: soft, slim: opts.width ?? 1, ...opts.loft });
    if (shift) {
      for (let j = 0; j <= n; j++) {
        const row = el.start + j * el.stride;
        const delta = shift(j / n, vec().fromArray(h.pos, row + Math.floor(m / 2) * 3));
        for (let i = row; i < row + el.stride; i += 3) for (let k = 0; k < 3; k++) h.pos[i + k] += delta[k];
      }
    }
    if (lead) profiles[name] = Array.isArray(lead) ? sweep(...lead) : lead;
    handled.add(p.name);
    return el;
  }
  function surface(q, { role = "liner", name, ink = {}, warp, place = "head", island, align, reverse } = {}) {
    const p = get(q),
      ref = reference(g, p);
    const at = (u, v, b) => [b ? p.m + Math.round(p.back * (1 - u)) : Math.round(p.m * u), Math.round(p.n * v)];
    handled.add(p.name);
    return h.surface(
      name || p.name,
      p.m,
      p.n,
      (u, v, b) => {
        const pt = ref.at(...at(u, v, b));
        return warp ? warp(pt, u, v, b) : pt;
      },
      {
        closed: p.closed,
        reverse: reverse ?? ref.sign() < 0,
        back: p.back,
        align: align || ((_, u, v, b) => ref.normal(...at(u, v, b))),
        ink: {
          role,
          static: place === "head",
          place,
          dye: outer,
          ...(island ? { island: true, local: island } : {}),
          ...ink,
        },
      },
    );
  }
  function head(settings) {
    scalp(h, settings);
  }
  function bake(chart = {}, opts = {}) {
    const book = enroll(h, (p) => p.ink.region);
    const finishMeta = { silk: true, floor: 1390, ...meta, ...opts };
    const flow = Array.isArray(chart)
      ? chart
      : crown(chart.gather ? { ...chart, pull: fastening(h, chart.gather === "half") } : chart);
    return finish({ h, book, meta: finishMeta, crown: flow, shadows }, key, profiles);
  }
  return { h, g, meta, get, profiles, draw, panel, trace, surface, handled, head, shadows, bake };
}
