import { libraryImage } from "./library-url.js";
import { guideFile } from "./asset-ids.js";
import { headpieceColors, earringColors } from "./signature-head-data.js";
import { canSeparate, clearSides, equipped, opposite, setSideOption, setWornSide, traitSlot, wearKey, wornSide } from "./sides.js";
import { printHats, hatPalette, printCuts, prints, setPrint } from "./patterns.js";
import { colorRow } from "./color-picker.js";
import { irises as animeIrises } from "./detailed/face/iris.js";
import { detailed, fullCut, fullCuts, detailedDefaults, hairSwatch } from "./detailed/settings.js";
import { detailedPanel, resetDetailed, hairMotionPanel } from "./detailed/panel.js";
import { traits, enabled, earDefaults, hatDefaults, hasMount, fitsComms, commsFor, faceGearColors, neckWrap, fitFaceGear, singleEyewear } from "./traits.js";
import {
  builds,
  buildLabel,
  usesSculpt,
  bodyKeys,
  sculptGroups,
  sculptLabels,
  physiques,
  sculptSettings,
} from "./physiques.js";
import { bald, hairRack, hairColors } from "./hair.js";
import { t } from "./i18n.js";
import {
  tintAll,
  channelNames,
  rackEntries,
  finishes,
  cutName,
  dyeOptions,
  garmentLayout,
  garmentName,
  materialTitle,
  activeMaterials,
  surfaces,
  fabrics,
} from "./wardrobe.js";
import { shadingFor, presets, shaderChoices, ranges, shadowColors } from "./shading.js";
import { selectPiece, clothes, companions, styles } from "./pieces.js";
import {
  features,
  findModel,
  browStyles,
  irises,
  naturalLip,
  detailedStarter,
  fantasyTones,
  skinFor,
} from "./catalog.js";
const eyeTones = [
  "#3f2922",
  "#7c4731",
  "#c67e24",
  "#e1b445",
  "#76b783",
  "#2ea8ab",
  "#629eee",
  "#535ad0",
  "#9858cf",
  "#f06596",
  "#ce3f48",
  "#a0acbe",
];
export const groups = {
  Face: [
    "eyeSize",
    "spacing",
    "tilt",
    "browHeight",
    "browAngle",
    "jaw",
    "chin",
    "nose",
    "mouth",
  ],
  Hair: ["hairLength", "hairVolume"],
  Body: bodyKeys,
  Clothes: [],
};
export function resetSection(p, initial, tab) {
  if (tab === "Shading") {
    if (initial.shading) p.shading = structuredClone(initial.shading);
    else delete p.shading;
    return;
  }
  resetDetailed(p, initial, tab);
  const keys = {
    Face: [
      "ears",
      "earColors",
      "facePaint",
      "paintStrength",
      "facialHair",
      "iris",
      "eyeColor",
      "lip",
      "brow",
      "browColor",
    ],
    Hair: ["style", "hair", "locks"],
    Body: ["tone", "skinColor", "build", "preserveFullBody"],
    Clothes: ["eyewear", "eyewearColors", "eyewearSide", "covering", "coveringColors", "hat", "hatColors", "optics", "opticsRaised", "comms", "earrings", "earringsColors", "earringsPairColors", "headpiece", "headpieceColors", "headpiecePairColors", "headpieceFit", "headpiecePairFit", "sides", "pairs", "toenails", "outfit", "wear", "patterns", "textures", "textureLayouts", "tints"],
  };
  for (const k of keys[tab])
    if (initial[k] === undefined) delete p[k];
    else p[k] = structuredClone(initial[k]);
  if (tab === "Clothes") {
    if (initial.nipples) p.nipples = true;
    else delete p.nipples;
  }
  // Templates and reopened projects can have their own slider baselines.
  // Revert only this panel, including explicit zeroes and absent keys.
  for (const key of groups[tab]) {
    if (Object.hasOwn(initial.values, key)) p.values[key] = initial.values[key];
    else delete p.values[key];
  }
  if (tab === "Body") {
    if (initial.sculpt) p.sculpt = structuredClone(initial.sculpt);
    else delete p.sculpt;
  }
}
function node(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = t(text);
  return el;
}
export function clothingView(slot) {
  if (["Hats", "Headpieces", "FaceGear", "Earrings"].includes(slot)) return "face";
  if (slot === "AccessoryBack") return "pack";
  return "full";
}

// The Anime field predates the other builds' override. Keep existing
// projects readable and transfer the active override on a style switch.
function setSkinOverride(q, color) {
  delete q.skinColor;
  if (q.detailed) delete q.detailed.skinColor;
  if (!color) return;
  if (q.build === detailed) (q.detailed ??= {}).skinColor = color;
  else q.skinColor = color;
}

export function panel(root, tab, p, lib, parts, change, upload) {
  const scroll = root.scrollTop;
  const hatScroll = root.querySelector(".hat-rack")?.scrollTop ?? 0;
  const lastRack = root.querySelector(".rack");
  const oldScroll = lastRack?.scrollTop;
  root.replaceChildren();
  function heading(label, detail) {
    const el = node("h3", "", label);
    if (detail) el.append(node("small", "", detail));
    root.append(el);
  }
  function options(list, active, choose, cls = "swatches", parent = root) {
    const grid = node("div", cls);
    for (const { label, value, color, img, background } of list) {
      const btn = node("button", "option");
      btn.setAttribute("aria-label", t(label));
      btn.title = t(label);
      btn.setAttribute("aria-pressed", active === value);
      if (color) btn.style.setProperty("--color", color);
      if (img) {
        const image = node("img", "");
        image.alt = "";
        image.loading = "lazy";
        libraryImage(image, img);
        btn.append(image);
        if (background) image.style.backgroundColor = background;
      }
      if (cls === "looks" || cls === "trait-grid" || cls.startsWith("detail-picks") || (!img && !color))
        btn.append(node("span", "", label));
      btn.onclick = () => choose(value);
      grid.append(btn);
    }
    parent.append(grid);
  }
  function sliders(keys, sculpt) {
    const labels = sculpt ? sculptLabels : features;
    for (const k of keys) {
      const label = node("label", "range", labels[k]),
        output = node("output", "");
      const input = node("input", "");
      input.type = "range";
      input.min = -100;
      input.max = 100;
      input.value = (sculpt?.values ?? p.values)[k] || 0;
      input.setAttribute("aria-label", t(labels[k]));
      const update = () => {
        output.textContent = input.value;
        input.style.setProperty("--pct", 50 + Number(input.value) / 2 + "%");
      };
      update();
      input.oninput = () => {
        update();
        change(
          (q) => {
            if (sculpt) {
              q.sculpt ??= { preset: sculpt.preset };
              q.sculpt.values ??= {};
              q.sculpt.values[k] = Number(input.value);
            } else q.values[k] = Number(input.value);
          },
          sculpt ? "sculpt." + k : k,
        );
      };
      input.ondblclick = () =>
        change(
          (q) => (sculpt ? delete q.sculpt?.values?.[k] : delete q.values[k]),
          sculpt ? "sculpt.preset" : null,
        );
      label.append(output, input);
      root.append(label);
    }
  }
  const set = (k) => (value) => change((q) => (q[k] = value));
  const colors = (list) =>
    list.map((color) => ({ value: color, color, label: color }));
  const stock = findModel(p.base);
  const detailUI =
    stock && p.build === detailed
      ? detailedPanel({ root, node, p, stock, change, lib, libraryImage, options, heading })
      : null;
  const customSkin = p.skinColor || detailUI?.r.skinColor;
  function skinPicker() {
    if (!parts.skin || lib.importOnly) return;
    const setSkin = (value, tone) => change((q) => {
      if (tone !== undefined) q.tone = tone;
      setSkinOverride(q, value);
    });
    const selected = skinFor(lib, p.tone);
    heading("Skin tone", customSkin || selected?.label || "Original");
    const palette = node("select", "wide");
    palette.setAttribute("aria-label", t("Skin palette"));
    palette.add(new Option(t("Human"), "human"));
    if (lib.skins[7]) palette.add(new Option(t("Fantasy"), "fantasy"));
    palette.value = selected?.fantasy ? "fantasy" : "human";
    const tones = node("div", "tone-tiles");
    root.append(palette, tones);
    palette.onchange = () => {
      tones.replaceChildren();
      options(
        palette.value === "fantasy"
          ? fantasyTones
          : lib.skins.map((x, i) => ({ ...x, value: i + 1 })),
        customSkin ? null : p.tone,
        (tone) => setSkin(null, tone),
        "swatches",
        tones,
      );
    };
    palette.onchange();
    if (lib.skins[7]) root.append(colorRow("Custom skin color", customSkin || selected?.color,
      setSkin, { reset: () => setSkin() }));
  }

  function colorPicker(label, hexLabel, tint, applyTint, base) {
    const swatches = Object.entries(fabrics).map(([label, color]) => ({
      label,
      color,
      value: color,
    }));
    // Each column is a hue family, dark to light.
    const rows = swatches.splice(0);
    for (let i = 0; i < rows.length; i++)
      swatches.push(rows[(i % 9) * 7 + Math.floor(i / 9)]);
    heading(
      label,
      swatches.find((x) => x.color === tint)?.label ?? tint ?? "Base",
    );
    options(
      [{ label: "Base", value: undefined }, ...swatches],
      tint,
      applyTint,
      "swatches fabric-colors",
    );
    root.append(colorRow(label, tint ?? base, applyTint, { hexLabel }));
  }
  function browPalette() {
    const hair = hairSwatch(lib.hair, p.hair);
    const active = p.browColor || "";
    const tint = active === "hair" ? hair?.color : active;
    const choose = (value = "") => set("browColor")(value);
    const swatches = hairColors(lib.hair).map(({ label, color }) => ({
      label, color, value: color,
    }));
    const modes = [{ label: "Base", value: "" }];
    if (hair) modes.push({ label: "Match hair", value: "hair" });
    heading(
      "Eyebrow color",
      swatches.find((x) => x.value === tint)?.label || tint || "Base",
    );
    options(
      [...modes, ...swatches],
      active,
      choose,
      "swatches hair-colors brow-colors",
    );
    root.append(colorRow("Eyebrow color", tint, choose, { hexLabel: "Custom eyebrow hex color" }));
  }
  function printPicker(piece, thumbnail = piece) {
    const print = p.patterns?.[piece];
    heading("Camouflage", prints[print]?.[0] ?? "Original");
    options(
      [
        { value: "", label: "Original", img: "pieces/" + thumbnail + ".webp" },
        ...Object.entries(prints).map(([value, [label]]) => ({
          value, label, img: "patterns/" + value + ".png",
        })),
      ],
      print ?? "",
      (value) => change((q) => setPrint(q, piece, value)),
      "finish-options print-options",
    );
    const others = Object.values(p.wear ?? {}).filter((id) =>
      printCuts.includes(id) && !p.textures[id + ".0"] && p.patterns?.[id] !== print,
    );
    if (printHats.includes(p.hat) && p.patterns?.hat !== print) others.push("hat");
    if (others.length) {
      const match = node("button", "quiet wide", "Match equipped camouflage");
      match.onclick = () => change((q) => {
        for (const id of others) setPrint(q, id, print);
      });
      root.append(match);
    }
  }
  function accessoryPalette(kind, other = false) {
    const hat = kind === "hat";
    const gear = kind === "eyewear" || kind === "covering" || traitSlot(kind);
    const palette = kind === "headpiece" ? headpieceColors : kind === "earrings" ? earringColors : faceGearColors;
    const item = other ? p.pairs[kind] : p[kind];
    const defaults = gear ? Object.fromEntries(Object.keys(earDefaults).map((key,i) =>
      [key, palette[item][i]])) : hat ? hatPalette(p, hatDefaults[p.hat]) : earDefaults;
    const field = kind + (other ? "PairColors" : "Colors");
    const channel = kind + "Channel";
    const channels = Object.keys(defaults);
    const active = root.dataset[channel] || channels[0];
    const strip = node("div", "dye-tabs");
    for (const [index, key] of channels.entries()) {
      const button = node("button", "", channelNames[index]);
      button.style.setProperty(
        "--sample",
        p[field]?.[key] ?? defaults[key],
      );
      button.setAttribute("aria-pressed", String(active === key));
      button.onclick = () => {
        root.dataset[channel] = key;
        panel(root, tab, p, lib, parts, change, upload);
      };
      strip.append(button);
    }
    root.append(strip);
    colorPicker(
      gear ? "Gear color" : hat ? "Hat color" : "Ear color",
      gear ? "Custom gear hex color" : hat ? "Custom hat hex color" : "Custom ear hex color",
      p[field]?.[active],
      (value) =>
        change((q) => {
          if (value && value !== defaults[active])
            (q[field] ??= {})[active] = value;
          else if (q[field]) {
            delete q[field][active];
            if (!Object.keys(q[field]).length) delete q[field];
          }
        }),
      defaults[active],
    );
  }
  function traitPicker(key, include = () => true) {
    const labels = { none: "None", ...traits[key] };
    options(
      Object.entries(labels).filter(([id]) => id === "none" || include(id)).map(([value, label]) => ({
        label,
        value,
        img:
          lib.traitPreviews && value !== "none"
            ? "pieces/" + key + "-" + value + ".webp"
            : null,
      })),
      key === "comms" ? commsFor(p) : include(p[key]) ? p[key] || "none" : "none",
      (value) =>
        change((q) => {
          if (value === "none" && !include(q[key])) return;
          if (key === "hat" && value !== q.hat) {
            delete q.hatColors;
            if (!hasMount(value)) {
              delete q.optics;
              delete q.opticsRaised;
            }
            if (enabled(q.comms) && !fitsComms(value, q.comms)) delete q.comms;
          }
          if (key === "optics") {
            if (value === "none") delete q.opticsRaised;
            else if (!hasMount(q.hat)) {
              delete q.hatColors;
              q.hat = "highcut";
            }
          }
          if (key === "comms" && enabled(value) && !fitsComms(q.hat, value)) {
            delete q.hat;
            delete q.hatColors;
          }
          if (key === "facePaint" && value !== q[key]) delete q.paintStrength;
          if (traitSlot(key) && value !== q[key]) {
            delete q[key + "Colors"];
            delete q[key + "Fit"];
            delete root.dataset.opposite;
            if (!canSeparate(key, value)) clearSides(q, key);
            else if (value === q.pairs?.[key]) setWornSide(q, key, "both");
            if (key === "headpiece" && value === "headphones" && q.wear?.AccessoryNeck === "AccessoryNeck-Bass")
              selectPiece(q, "AccessoryNeck", "", lib.pieces);
          }
          if (key === "eyewear" || key === "covering") {
            if (value !== q[key]) delete q[key + "Colors"];
            root.dataset.gearColor = key;
          }
          if (value === "none" && key !== "comms") delete q[key];
          else q[key] = value;
          fitFaceGear(q, key);
          if (!printHats.includes(q.hat)) setPrint(q, "hat", null);
        }),
      "trait-grid",
    );
  }
  const sideLabel = side => side === "left" ? "Left" : side === "right" ? "Right" : "Both";
  function sidePicker(slot) {
    const item = equipped(p, slot);
    if (!canSeparate(slot, item)) return;
    const trait = traitSlot(slot);
    const side = wornSide(p, slot);
    const other = p.pairs?.[slot];
    const title = id => trait ? traits[slot][id] : garmentName(lib.pieces.find(r => r.id === id));
    heading("Wear on", title(item));
    options(["both", "left", "right"].map(value => ({ value, label: sideLabel(value) })), side, value => {
      if (value === side) return;
      delete root.dataset.material;
      delete root.dataset.opposite;
      change(q => {
        if (trait) setWornSide(q, slot, value);
        else selectPiece(q, slot, item, lib.pieces, { side: value });
      });
    }, "motion-strength gear-sides");
    if (side === "both") return;
    const choices = trait ? Object.keys(traits[slot]) :
      rackEntries(lib.pieces, slot, stock.body, other).map(r => r.id);
    const ids = choices.filter(id => id !== item && canSeparate(slot, id));
    if (!ids.length) return;
    const details = node("details", "pair-picker");
    const summary = node("summary", "", sideLabel(opposite(side)));
    summary.append(node("span", "", other ? title(other) : "None"));
    details.append(summary);
    options([{ value: "", label: "None" }, ...ids.map(value => ({
      value, label: title(value), img: "pieces/" + (trait ? slot + "-" : "") + value + ".webp",
    }))], other || "", value => {
      if (value === (other || "")) return;
      delete root.dataset.material;
      root.dataset.opposite = value ? slot : "";
      if (companions[root.dataset.wear] === slot) root.dataset.companion = slot;
      else delete root.dataset.companion;
      change(q => {
        if (trait) setSideOption(q, "pairs", slot, value);
        else selectPiece(q, slot, value, lib.pieces, { other: true });
      });
    }, "trait-grid hat-grid", details);
    root.append(details);
  }
  function otherMaterial(slot) {
    if (!p.pairs?.[slot]) return false;
    const side = wornSide(p, slot);
    const other = root.dataset.opposite === slot;
    heading(traitSlot(slot) ? "Edit side" : "Material");
    options([side, opposite(side)].map(value => ({ value, label: sideLabel(value) })),
      other ? opposite(side) : side, value => {
        root.dataset.opposite = value === side ? "" : slot;
        delete root.dataset.material;
        panel(root, tab, p, lib, parts, change, upload);
      }, "motion-strength eye-side");
    return other;
  }
  function clipFit(other) {
    const field = other ? "headpiecePairFit" : "headpieceFit";
    const { scale = 100, position = "standard" } = p[field] ?? {};
    const edit = (key, value, standard, control) => change(q => {
      if (value !== standard) (q[field] ??= {})[key] = value;
      else if (q[field]) {
        delete q[field][key];
        if (!Object.keys(q[field]).length) delete q[field];
      }
    }, control);
    heading("Placement");
    options([
      {value:"low", label:"Low"}, {value:"standard", label:"Standard"}, {value:"high", label:"High"},
    ], position, value => edit("position", value, "standard"), "motion-strength gear-sides");
    const label = node("label", "range", "Accessory size");
    const output = node("output", "");
    const input = node("input", "");
    input.type = "range";
    input.min = 80;
    input.max = 120;
    input.value = scale;
    input.setAttribute("aria-label", t("Accessory size"));
    const update = () => {
      output.textContent = input.value + "%";
      input.style.setProperty("--pct", (input.value - 80) * 2.5 + "%");
    };
    input.oninput = () => {
      update();
      edit("scale", Number(input.value), 100, field + ".scale");
    };
    input.ondblclick = () => edit("scale", 100, 100);
    update();
    label.append(output, input);
    root.append(label);
  }
  // These are independent saved layers even when browsed under one tab.
  function rack(hair) {
    const tabs = hair ? styles : { ...clothes, Hats: "Hats", Headpieces: "Hair accessories", FaceGear: "Face gear", Earrings: "Earrings" },
      field = hair ? "locks" : "wear",
      defaultSlot = hair ? "AllHair" : "Tops";
    const slot = hair ? defaultSlot : root.dataset[field] || defaultSlot;
    root.dataset[field] = slot;
    const chosen = hair ? { AllHair: fullCut(p) } : p[field] || {};
    const row = node("div", "slot-tabs");
    const order = hair
      ? []
      : [
          "Tops",
          "Bottoms",
          "Socks",
          "Shoes",
          "InnerTop",
          "InnerBottom",
          "Outerwear",
          "Hats",
          "Headpieces",
          "AccessoryNeck",
          "AccessoryArm",
          "AccessoryShoulder",
          "AccessoryLeg",
          "Earrings",
          "FaceGear",
          "AccessoryWaist",
          "AccessoryBack",
          "Onepiece",
        ];
    const worn = {
      FaceGear: enabled(p.eyewear) || (enabled(p.covering) && !neckWrap(p)),
      Hats: enabled(p.hat) || enabled(p.optics) || enabled(commsFor(p)),
      Headpieces: enabled(p.headpiece),
      Earrings: enabled(p.earrings),
      AccessoryNeck: neckWrap(p),
    };
    for (const key of order) {
      const label = tabs[key];
      if (
        key !== "FaceGear" &&
        key !== "Hats" &&
        key !== "Headpieces" &&
        key !== "Earrings" &&
        key !== defaultSlot &&
        !lib.pieces?.some((x) => x.slot === key)
      )
        continue;
      const b = node(
        "button",
        chosen[key] || chosen[companions[key]] || worn[key]
          ? "filled"
          : "",
        label,
      );
      if (!hair && document.documentElement.lang === "en")
        b.textContent = label.replace(/\b[a-z]/g, c => c.toUpperCase());
      b.setAttribute("aria-pressed", slot === key);
      b.onclick = () => {
        delete root.dataset.material;
        delete root.dataset.companion;
        delete root.dataset.opposite;
        if (!hair && clothingView(key) !== clothingView(slot))
          parts.cameraView?.(clothingView(key));
        root.dataset[field] = key;
        root.scrollTop = 0;
        panel(root, tab, p, lib, parts, change, upload);
      };
      row.append(b);
    }
    if (order.length) root.append(row);
    if (slot === "FaceGear") {
      const choices = { eyewear: "Eyewear", covering: "Face coverings" };
      if (neckWrap(p) || (enabled(p.optics) && !p.opticsRaised) || ["flight","riot","shemagh"].includes(p.hat))
        root.append(node("p","outfit-note","Overlapping gear will be stowed or removed."));
      for (const [key, label] of Object.entries(choices)) {
        heading(label);
        traitPicker(key, id => key !== "covering" || !neckWrap({ covering: id }));
        root.lastElementChild.classList.add("hat-grid");
        if (key === "eyewear" && singleEyewear(p.eyewear)) {
          heading("Eye side");
          options(
            [{ value: "left", label: "Left" }, { value: "right", label: "Right" }],
            p.eyewearSide ?? "left",
            side => change(q => { q.eyewearSide = side; }),
            "motion-strength eye-side",
          );
        }
      }
      const active = Object.keys(choices).filter(k => enabled(p[k]) && !(k === "covering" && neckWrap(p)));
      const chosen = active.includes(root.dataset.gearColor) ? root.dataset.gearColor : active[0];
      if (active.length === 2) {
        heading("Gear color");
        options(active.map(value => ({value, label: traits[value][p[value]]})), chosen, value => {
          root.dataset.gearColor = value;
          panel(root, tab, p, lib, parts, change, upload);
        }, "trait-grid");
      }
      if (chosen) accessoryPalette(chosen);
      return;
    }
    if (slot === "Hats") {
      heading("Hats");
      if (enabled(p.eyewear) || enabled(p.covering) || enabled(p.headpiece))
        root.append(node("p","outfit-note","Overlapping gear will be stowed or removed."));
      traitPicker("hat");
      const hats = root.lastElementChild;
      hats.classList.add("hat-grid","hat-rack");
      hats.scrollTop = hatScroll;
      if (printHats.includes(p.hat)) printPicker("hat", "hat-" + p.hat);
      if (enabled(p.hat)) accessoryPalette("hat");
      heading("Optics");
      if (enabled(p.eyewear) || p.covering === "gas")
        root.append(node("p","outfit-note","Overlapping gear will be stowed or removed."));
      if (!hasMount(p.hat))
        root.append(node("p", "outfit-note", "Selecting optics equips a high-cut helmet."));
      traitPicker("optics");
      root.lastElementChild.classList.add("hat-grid");
      if (enabled(p.optics))
        options(
          [{ label: "Lowered", value: false }, { label: "Raised", value: true }],
          !!p.opticsRaised,
          value => change(q => { q.opticsRaised = value; fitFaceGear(q, "optics"); }),
          "trait-grid",
        );
      heading("Comms");
      if (!fitsComms(p.hat, "headset"))
        root.append(node("p", "outfit-note", "Incompatible headwear will be removed."));
      traitPicker("comms");
      root.lastElementChild.classList.add("hat-grid");
      return;
    }
    if (slot === "Earrings" || slot === "Headpieces") {
      const key = slot === "Earrings" ? "earrings" : "headpiece";
      heading(tabs[slot], traits[key][p[key]]);
      if (key === "headpiece" && (enabled(p.hat) || enabled(p.optics) || p.comms === "headset" ||
          p.wear?.AccessoryNeck === "AccessoryNeck-Bass"))
        root.append(node("p","outfit-note","Overlapping gear will be stowed or removed."));
      traitPicker(key);
      root.lastElementChild.classList.add("hat-grid");
      if (enabled(p[key])) {
        sidePicker(key);
        const other = otherMaterial(key);
        if (key === "headpiece" && canSeparate(key, p[key])) clipFit(other);
        accessoryPalette(key, other);
      }
      return;
    }
    if (slot === "Onepiece")
      root.append(
        node(
          "p",
          "outfit-note",
          chosen.AccessoryWaist
            ? "Putting on an outfit will replace your top and bottom and remove your belt."
            : "Putting on an outfit will override your top and bottom choices.",
        ),
      );
    if (slot === "InnerTop" && p.build !== "Chibi") {
      const toggle = node("label", "skin-detail", "Nipples");
      const input = node("input", "");
      input.type = "checkbox";
      input.checked = !!p.nipples;
      input.onchange = () =>
        change((q) => {
          if (input.checked) q.nipples = true;
          else delete q.nipples;
        });
      toggle.append(input);
      root.append(toggle);
    }
    const entries = rackEntries(
      lib.pieces || [],
      slot,
      stock.body,
      chosen[slot],
    );
    let tiles = entries.map((x) => ({
      label: hair ? x.label : cutName(x),
      id: x.id,
      value: x.id,
      img: "pieces/" + x.id + ".webp",
    }));
    if (hair) {
      tiles = hairRack(tiles).map(tile => ({ ...tile, img: guideFile(tile.id, "webp") }));
      tiles.unshift({ label: bald, value: bald });
    } else tiles.unshift({ label: "None", value: "" });
    const selected = chosen[slot] || "";
    heading(
      tabs[slot],
      tiles.find((x) => x.value === selected)?.label ||
        t("{count} options").replace("{count}", tiles.length),
    );
    if (hair) {
      const groups = [...new Set(tiles.map((x) => x.group).filter(Boolean))];
      if (groups.length > 1) {
        const filter = node("select", "hair-filter");
        filter.setAttribute("aria-label", t("Style group"));
        filter.add(
          new Option(
            t("All") + " · " + tiles.filter((x) => x.value).length,
            "",
          ),
        );
        for (const group of groups)
          filter.add(
            new Option(
              t(group) + " · " + tiles.filter((x) => x.group === group).length,
              group,
            ),
          );
        filter.value =
          root.dataset.groupSlot === slot ? root.dataset.hairGroup || "" : "";
        filter.onchange = () => {
          root.dataset.groupSlot = slot;
          root.dataset.hairGroup = filter.value;
          panel(root, tab, p, lib, parts, change, upload);
        };
        if (filter.value)
          tiles = tiles.filter((x) => !x.group || x.group === filter.value);
        root.lastElementChild.replaceChild(
          filter,
          root.lastElementChild.lastElementChild,
        );
      }
    }
    options(
      tiles,
      selected,
      (value) => {
        delete root.dataset.material;
        delete root.dataset.packSurface;
        delete root.dataset.companion;
        delete root.dataset.opposite;
        change((q) => {
          if (value || chosen[slot] || (!hair && slot === "Onepiece" && !Object.keys(chosen).length))
            selectPiece(q, slot, value, lib.pieces);
        });
      },
      "looks rack",
    );
    const grid = root.lastElementChild;
    if (hair) {
      grid.classList.add("hair-rack");
      grid.dataset.group =
        root.dataset.groupSlot === slot ? root.dataset.hairGroup || "" : "";
      tiles.forEach((tile, i) => {
        if (!tile.group) return;
        const button = grid.children[i];
        button.append(node("strong", "hair-caption", tile.label));
        button.title = t(tile.group) + " · " + t(tile.label);
        button.dataset.group = tile.group;
      });
    } else {
      const byId = new Map(entries.map((item) => [item.id, item]));
      tiles.forEach((tile, i) => {
        const count = finishes(
          lib.pieces || [],
          byId.get(tile.value),
          stock.body,
        ).length;
        if (count > 1) {
          const badge = node("small", "finish-count");
          badge.textContent = count;
          badge.setAttribute("aria-hidden", "true");
          grid.children[i].append(badge);
        }
      });
    }
    if (!hair) sidePicker(slot);
    if (slot === "AccessoryNeck") {
      heading("Scarves and gaiters");
      if (p.hat === "shemagh" || (enabled(p.covering) && !neckWrap(p)))
        root.append(node("p","outfit-note","Overlapping gear will be stowed or removed."));
      traitPicker("covering", id => neckWrap({ covering: id }));
      root.lastElementChild.classList.add("hat-grid");
      if (neckWrap(p)) accessoryPalette("covering");
    }
    const extra = companions[slot];
    if (extra) {
      const pieces = rackEntries(lib.pieces || [], extra, stock.body, chosen[extra]);
      if (pieces.length) {
        heading(clothes[extra]);
        options([
          { label: "None", value: "" },
          ...pieces.map(x => ({ label: cutName(x), value: x.id, img: "pieces/" + x.id + ".webp" })),
        ], chosen[extra] || "", value => {
          delete root.dataset.material;
          delete root.dataset.opposite;
          root.dataset.companion = value ? extra : "";
          change(q => selectPiece(q, extra, value, lib.pieces));
        }, "looks rack");
        sidePicker(extra);
      }
    }
    if (slot === "Shoes") {
      heading("Toenail polish");
      const polish = (value) => change((q) => {
        if (!value || value === "none") delete q.toenails;
        else q.toenails = value;
      });
      options(
        [
          { label: "None", value: "none" },
          ...colors([
            "#fff5eb",
            "#deaca2",
            "#ea6381",
            "#b91f39",
            "#630e30",
            "#c06541",
            "#dd9c38",
            "#26716a",
            "#384994",
            "#8a5099",
            "#251d27",
          ]),
        ],
        p.toenails || "none",
        polish,
      );
      root.append(colorRow("Toenail polish", p.toenails === "none" ? "" : p.toenails, polish));
    }
    grid.dataset.slot = slot;
    if (
      lastRack?.dataset.slot === slot &&
      lastRack.dataset.group === grid.dataset.group
    )
      grid.scrollTop = oldScroll;
    else if (hair) {
      const active = grid.querySelector("[aria-pressed=true]");
      if (active && active.offsetTop > grid.clientHeight - active.offsetHeight)
        grid.scrollTop = active.offsetTop - active.offsetHeight;
    }
  }
  if (tab === "Shading") {
    const retro = p.build === "PS2" || (p.base === "import" && parts.ps2);
    const current =
      shadingFor(p) ?? (retro ? { ...presets.Anime, preset: "Anime" } : null);
    if (retro) heading("PS2 Style");
    else {
      const buttons = node("div", "shade-presets");
      for (const [preset, id] of Object.entries(shaderChoices)) {
        const b = node("button", "shade-card");
        b.dataset.preset = preset;
        b.append(node("i", "shade-orb"), node("span", "", preset));
        b.setAttribute("aria-pressed", current?.preset === id);
        b.onclick = () =>
          change((q) => {
            // Keep the light fixed to make side-by-side style comparisons useful.
            const prev = shadingFor(q);
            q.shading = { preset };
            for (const key of ["azimuth", "elevation", "intensity"])
              if (prev && prev[key] !== presets[id][key])
                q.shading[key] = prev[key];
          });
        buttons.append(b);
      }
      root.append(buttons);
      if (current?.preset === "Hoyo")
        root.append(node("p", "outfit-note", "Using legacy Hoyo shading."));
    }
    if (!retro && p.base === "import") {
      const restore = node(
        "button",
        "quiet wide",
        current ? "Restore imported materials" : "Using imported materials",
      );
      restore.disabled = !current;
      restore.onclick = () => change((q) => delete q.shading);
      root.append(restore);
    }
    if (current || retro) {
      function row(key, scene = false) {
        const [title, min, max, suffix = "%"] = ranges[key];
        const label = node("label", "range shade-range", title);
        const n = node("output", "");
        const slider = node("input", "");
        slider.type = "range";
        slider.min = min;
        slider.max = max;
        slider.value = current[key];
        slider.setAttribute("aria-label", t(title));
        const update = () => {
          n.textContent = slider.value + suffix;
          slider.setAttribute("aria-valuetext", n.textContent);
          slider.style.setProperty(
            "--pct",
            (100 * (Number(slider.value) - min)) / (max - min) + "%",
          );
        };
        update();
        slider.oninput = () => {
          update();
          change(
            (q) => {
              (q.shading ??= { preset: "Anime" })[key] = Number(slider.value);
            },
            (scene ? "light." : "shade.") + key,
          );
        };
        slider.ondblclick = () => {
          slider.value = presets[current.preset][key];
          slider.oninput();
        };
        label.append(n, slider);
        root.append(label);
      }
      if (!retro) {
        heading("Shadow intensity");
        for (const key of ["skin", "hair", "clothing"]) row(key);
        if (current.preset !== "Manga") {
          heading(
            "Shadow color",
            Object.keys(shadowColors).find(
              (k) => shadowColors[k] === current.color,
            ) ?? current.color,
          );
          const shadow = (color) => change((q) => {
            if (color) (q.shading ??= { preset: "Anime" }).color = color;
            else if (q.shading) delete q.shading.color;
          });
          options(
            Object.entries(shadowColors).map(([label, color]) => ({
              label,
              color,
              value: color,
            })),
            current.color,
            shadow,
            "swatches shade-colors",
          );
          root.append(colorRow("Shadow color", current.color, shadow, { reset: () => shadow() }));
          row("warmth");
        }
        row("threshold");
        row("outline");
      }
      heading("Scene light", "Preview only");
      for (const key of ["azimuth", "elevation", "intensity"]) row(key, true);
    }
  } else if (tab === "Face" && parts.face) {
    if (stock && !lib.importOnly) {
      if (!detailUI && root.dataset.detail === "makeup") delete root.dataset.detail;
      const section = root.dataset.detail || "features",
        tabs = node("div", "slot-tabs");
      for (const [key, label] of Object.entries({
        features: "Features",
        ...(detailUI ? { makeup: "Makeup" } : {}),
        ears: "Ears",
        facePaint: "Face paint",
        facialHair: "Facial hair",
      })) {
        const selected = key === "makeup" ? Object.keys(p.detailed?.makeup ?? {}).length : enabled(p[key]);
        const b = node("button", selected ? "filled" : "", label);
        b.setAttribute("aria-pressed", section === key);
        b.onclick = () => {
          root.dataset.detail = key;
          root.scrollTop = 0;
          panel(root, tab, p, lib, parts, change, upload);
        };
        tabs.append(b);
      }
      root.append(tabs);
      if (section === "makeup") {
        detailUI.makeup(skinPicker);
        root.scrollTop = scroll;
        return;
      }
      if (section !== "features") {
        if (section === "facePaint" && ["camo","grime"].includes(p.facePaint)) {
          const label = node("label","range shade-range","Intensity");
          const input = node("input","");
          input.type = "range";
          input.value = p.paintStrength ?? 100;
          input.setAttribute("aria-label", t("Intensity"));
          const output = node("output","");
          function update() {
            output.textContent = input.value + "%";
            input.style.setProperty("--pct", output.textContent);
          }
          input.oninput = () => {
            update();
            change(q => { q.paintStrength = Number(input.value); }, "paintStrength");
          };
          update();
          label.append(output,input);
          root.append(label);
        }
        traitPicker(section);
        if (section === "ears" && enabled(p.ears)) accessoryPalette("ear");
        root.scrollTop = scroll;
        return;
      }
    }
    if (detailUI) {
      detailUI.face("head", "Head shape");
      detailUI.face("eye", "Eye shape");
      detailUI.face("iris", "Iris style");
    }
    if (!lib.importOnly && (!detailUI || detailUI.r.iris === "base")) {
      if (!detailUI) heading("Iris style", p.iris || "Original");
      options(
        [
          { label: "Base", value: "" },
          ...irises.map((name) => ({
            value: name,
            label: name,
            img: "features/iris-" + name + ".png",
          })),
        ],
        p.iris,
        set("iris"),
        "patterns irises",
      );
    }
    heading("Eye color");
    options(
      [...(stock ? [{ label: "Base", value: "" }] : []), ...colors(eyeTones)],
      p.eyeColor,
      set("eyeColor"),
    );
    const irisBase = animeIrises.find(iris => iris.id === detailUI?.r.iris)?.base;
    root.append(colorRow("Eye color", p.eyeColor || irisBase, (value = "") => set("eyeColor")(value)));
    sliders(["eyeSize", "spacing", "tilt"]);
    if (detailUI) detailUI.face("brow", "Eyebrows");
    else heading("Eyebrows");
    if (!lib.importOnly && (!detailUI || (detailUI.r.brow === "base" && p.brow))) {
      // An imported saved mask on Anime has a single matching design here.
      const masks = detailUI ? browStyles.filter(row => row.mask === p.brow) : browStyles;
      options([
        { value: 0, label: "Base" },
        ...masks.map(({ mask, name }) => ({
          value: mask, label: name, img: "features/brow-" + mask + ".png",
        })),
      ], p.brow, set("brow"), "patterns");
    }
    if (parts.brows) browPalette();
    sliders(["browHeight", "browAngle"]);
    if (detailUI) detailUI.face("mouth", "Mouth shape");
    heading("Face shape");
    sliders(["jaw", "chin", "nose", "mouth"]);
    if (stock && (p.tone || customSkin)) {
      heading("Lip color");
      options(
        [
          { label: "Base", value: "" },
          ...colors([
            naturalLip,
            "#381f22",
            "#ad474b",
            "#c57068",
            "#b63151",
            "#dc6377",
            "#ea9777",
            "#d63929",
            "#a74372",
            "#803b66",
            "#6a3054",
          ]),
        ],
        p.lip,
        set("lip"),
      );
      root.append(colorRow("Lip color", p.lip, (value = "") => set("lip")(value)));
    }
  } else if (tab === "Hair" && (stock || parts.hair)) {
    if (stock) rack(true);
    const shaved = p.locks?.AllHair === bald;
    if (!lib.importOnly && (!shaved || enabled(p.facialHair))) {
      heading("Hair color", p.hair || "Original");
      options(
        hairColors(lib.hair).map((x) => ({ ...x, value: x.label })),
        p.hair,
        set("hair"),
        "swatches hair-colors",
      );
      root.append(colorRow("Hair color", hairSwatch(lib.hair, p.hair)?.color, (value = "") => set("hair")(value)));
    }
    if (stock && !shaved) {
      hairMotionPanel({ p, change, options, heading });
      detailUI?.hair();
    }
    if (parts.face && !shaved) sliders(groups.Hair);
  } else if (tab === "Body" && (parts.skin || (parts.face && parts.body))) {
    if (stock) {
      heading("Style", p.build === "Sculpt" ? buildLabel(p.build) : "");
      const bundled = p.outfit !== "none" && !Object.keys(p.wear ?? {}).length;
      if (bundled)
        root.append(
          node(
            "p",
            "outfit-note",
            "Anime will replace this legacy costume with starter clothes. Use Undo to restore it.",
          ),
        );
      options(
        builds.map((value) => ({ value, label: buildLabel(value) })),
        p.build ?? "Hoyo-like",
        (value) =>
          change((q) => {
            if (value === detailed && q.build !== detailed && !q.detailed &&
                (!q.shading || q.shading.preset === "Anime"))
              q.shading = { ...q.shading, preset: "AAA Anime" };
            q.build = value;
            if (value === detailed) {
              q.detailed ??= detailedDefaults(stock.body, q.sculpt?.preset);
              if (bundled) q.wear = detailedStarter(q.base).wear;
            }
            if (customSkin) setSkinOverride(q, customSkin);
          }),
        "build-options",
      );
      if (p.outfit === "none" || Object.keys(p.wear ?? {}).length) {
        heading("VRM export");
        const toggle = node("label", "skin-detail", "Preserve full body");
        const input = node("input", "");
        input.type = "checkbox";
        input.id = "preserve-full-body";
        input.checked = !!p.preserveFullBody;
        input.setAttribute("aria-describedby", "body-export-note");
        input.onchange = () => change((q) => {
          if (input.checked) q.preserveFullBody = true;
          else delete q.preserveFullBody;
        });
        toggle.append(input);
        const note = node("p", "outfit-note", "Keep all skin under clothing in preview and export. Some poses may show clipping.");
        note.id = "body-export-note";
        root.append(toggle, note);
      }
    }
    const sculptEnabled =
      stock && usesSculpt(p.build) && parts.face && parts.body;
    if (sculptEnabled && detailUI) detailUI.physique();
    else if (sculptEnabled) {
      const sculpt = sculptSettings(stock.body, p.sculpt);
      heading("Physique");
      const grid = node("div", "physique-grid");
      for (const preset of Object.keys(physiques[stock.body])) {
        const btn = node("button", "physique");
        btn.setAttribute("aria-pressed", preset === sculpt.preset);
        const img = node("img", "");
        img.alt = "";
        libraryImage(img, "models/sculpt-" + stock.body + "-" + preset + ".webp", () => img.remove());
        btn.append(img, node("span", "", preset));
        btn.onclick = () => change((q) => (q.sculpt = { preset }), "sculpt.preset");
        grid.append(btn);
      }
      root.append(grid);
      for (const [group, keys] of Object.entries(sculptGroups(stock.body))) {
        heading(group);
        sliders(keys, sculpt);
      }
    }
    skinPicker();
    if (!sculptEnabled && parts.face && parts.body) {
      heading("Proportions");
      sliders(groups.Body);
    }
  } else if (tab === "Clothes") {
    if (stock) rack(false);
    const slot = root.dataset.wear;
    if (["Earrings", "Headpieces", "Hats", "FaceGear"].includes(slot)) {
      root.scrollTop = scroll;
      return;
    }
    let surface = slot;
    const extra = companions[slot];
    if (stock && extra && p.wear?.[extra]) {
      if (!p.wear[slot] || root.dataset.companion === extra) surface = extra;
      if (p.wear[slot]) {
        heading("Material");
        options([slot, extra].map(value => ({ label: clothes[value], value })), surface, value => {
          delete root.dataset.material;
          root.dataset.companion = value;
          panel(root, tab, p, lib, parts, change, upload);
        }, "trait-grid");
      }
    }
    if (stock && slot === "AccessoryBack" && p.wear?.AccessoryBack) {
      const toggle = node("label", "skin-detail", "Rolled sleeping mat");
      const input = node("input", "");
      input.type = "checkbox";
      input.checked = !!p.wear.AccessoryRoll;
      input.onchange = () => {
        delete root.dataset.material;
        delete root.dataset.packSurface;
        const item = input.checked ? "AccessoryRoll-Mat" : "";
        change((q) => selectPiece(q, "AccessoryRoll", item, lib.pieces));
      };
      toggle.append(input);
      root.append(toggle);
      if (p.wear.AccessoryRoll) {
        const select = node("select", "material");
        select.setAttribute("aria-label", t("Material"));
        for (const key of [slot, "AccessoryRoll"]) {
          const piece = lib.pieces.find((r) => r.id === p.wear[key]);
          select.add(new Option(t(cutName(piece)), key));
        }
        if (root.dataset.packSurface === "AccessoryRoll") surface = "AccessoryRoll";
        select.value = surface;
        select.onchange = () => {
          delete root.dataset.material;
          root.dataset.packSurface = select.value;
          panel(root, tab, p, lib, parts, change, upload);
        };
        root.append(select);
      }
    }
    const other = stock && otherMaterial(surface);
    const piece = stock && lib.pieces?.find((r) => r.id === (other ? p.pairs[surface] : p.wear?.[surface]));
    const firstPanel = piece?.previousLayout &&
      parts.garments.find((m) => m.fabric?.key === piece.id + ".0");
    const selected = garmentLayout(p, piece, firstPanel?.originalIndex ?? firstPanel?.i);
    const print = selected && p.patterns?.[selected.id];
    if (selected && printCuts.includes(selected.id) && !p.textures[selected.zone.key])
      printPicker(selected.id);
    const variants = finishes(lib.pieces || [], selected, stock?.body);
    if (variants.length > 1) {
      heading("Material", garmentName(selected));
      options(
        variants.map((r) => ({
          value: r.id,
          label: garmentName(r),
          img: "pieces/" + r.id + ".webp",
        })),
        selected.id,
        (id) => {
          delete root.dataset.material;
          if (id !== selected.id)
            change((q) => selectPiece(q, surface, id, lib.pieces, { other }));
        },
        "finish-options",
      );
    }
    if (
      stock &&
      (parts.build !== p.build ||
        parts.outfit !== p.outfit ||
        parts.wear !== wearKey(p))
    ) {
      heading("Loading materials…");
      return;
    }
    const fitted =
      stock && (p.outfit === "none" || Object.keys(p.wear || {}).length);
    const materials = (
      stock || parts.garments.length ? parts.garments : parts.all
    ).map((m) => {
      const i = stock ? (m.originalIndex ?? m.i) : m.i;
      return {
        label: materialTitle({ ...m, i }, p.outfit),
        slot: m.fabric?.slot,
        key: (stock && m.fabric?.key) || String(i),
        index: String(i),
      };
    });
    if (fitted)
      materials.push(
        ...activeMaterials(p, lib.pieces || [])
          .filter((m) => m.layer && !materials.some((v) => v.key === m.key)),
      );
    if (!materials.length) return;
    const order = Object.keys(clothes);
    materials.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
    let current;
    const chooseMaterial = (key) => {
      root.dataset.material = key;
      panel(root, tab, p, lib, parts, change, upload);
    };
    if (fitted && selected?.dyes?.length) {
      // A texture replacement can switch cuts before the worker returns its mesh.
      const panels = selected.previousLayout ? surfaces(selected) : materials;
      const channels = dyeOptions(selected).map((d, i) => {
        const m = materials.find((x) => x.key === d.key);
        const base = selected.zone && d.key.startsWith(selected.zone.key + ".")
          ? p.tints[selected.zone.key] : undefined;
        return { ...m, ...d, color: base ?? prints[print]?.[i + 1] ?? d.color, label: t(d.label) };
      });
      const targets = materials.filter((m) => m.slot === surface && m.key.startsWith(selected.id + "."));
      if (channels.length > 1 && targets.length)
        channels.unshift({
          ...targets[0],
          key: "all/" + selected.id,
          label: t("All"),
          all: targets,
        });
      current =
        channels.find((m) => m.key === root.dataset.material) ?? channels[0];
      if (channels.length > 1) {
        const strip = node("div", "dye-tabs");
        for (const m of channels.slice(0, 4)) {
          const button = node("button", "", m.label);
          if (m.all) button.className = "dye-all";
          button.style.setProperty(
            "--sample",
            p.tints[m.key] ?? p.tints[m.index] ?? m.color ?? "#888888",
          );
          button.setAttribute("aria-pressed", String(m === current));
          button.title = panels.find((x) => x.key === m.key)?.label ?? m.label;
          button.onclick = () => chooseMaterial(m.key);
          strip.append(button);
        }
        root.append(strip);
      }
      if (channels.length > 4) {
        const extra = node("select", "material surface-picker");
        extra.setAttribute("aria-label", t("Surface"));
        for (const entry of channels)
          extra.add(new Option(entry.label, entry.key));
        extra.value = current.key;
        extra.onchange = () => chooseMaterial(extra.value);
        root.append(extra);
      }
    } else {
      if (fitted && !selected) return;
      heading("Material");
      const select = node("select", "material");
      select.setAttribute("aria-label", t("Material"));
      const duplicates = new Map();
      for (const { key, label } of materials) {
        const n = (duplicates.get(label) || 0) + 1;
        duplicates.set(label, n);
        select.add(
          new Option(t(label) + (n === 1 ? "" : " · " + t("Variant") + " " + n), key),
        );
      }
      current =
        materials.find((m) => m.key === root.dataset.material) ??
        materials.find((m) => m.slot === surface && m.key.startsWith(selected?.id + ".")) ??
        materials[0];
      select.value = current.key;
      select.onchange = () => chooseMaterial(select.value);
      root.append(select);
    }
    const { key: i, index } = current.all?.[0] ?? current;
    const first = p.tints[i] ?? p.tints[index];
    const tint =
      current.all &&
      (current.all.some(
        (m) => (p.tints[m.key] ?? p.tints[m.index]) !== first,
      ) ||
        selected.dyes.some(
          (d) => d.key.split(".").length > 2 && p.tints[d.key],
        ))
        ? undefined
        : first;
    const texture = p.textures[i] ?? p.textures[index];
    const applyTint = (value) =>
      change((q) => {
        if (current.all) return tintAll(q, selected, current.all, value);
        if (index) delete q.tints[index];
        if (value) q.tints[i] = value;
        else delete q.tints[i];
      });
    colorPicker("Fabric color", "Custom fabric hex color", tint, applyTint, current.color);
    if (current.all?.length > 1) return;
    const button = node(
      "button",
      "outline wide",
      texture ? "Replace custom PNG" : "Apply PNG texture",
    );
    button.onclick = () => upload(i, index);
    root.append(button);
    if (texture) {
      const remove = node("button", "quiet wide", "Restore original texture");
      remove.onclick = () =>
        change((q) => {
          delete q.textures[i];
          if (index) delete q.textures[index];
        });
      root.append(remove);
    }
  } else
    root.append(
      node(
        "p",
        "",
        "This VRM uses a different material layout. Open Clothes to edit its available textures.",
      ),
    );
  root.scrollTop = scroll;
}
