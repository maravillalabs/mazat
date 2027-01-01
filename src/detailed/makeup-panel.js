import { colorRow } from "../color-picker.js";
import { naturalLip } from "../catalog.js";
import { cosmeticChoices, cosmeticColors, looks, makeupDefaults, makeupInk, makeupSettings } from "./cosmetics.js";

const shadeInks = ["#20131e", "#403044", "#583637", "#7e4034", "#8c2953", "#593768", "#214256", "#ebe2da"];
const pigments = ["#813952", "#b54863", "#e85b71", "#f27f68", "#d17a4d", "#945849", "#69346b", "#3c6570"];
const lipTints = ["#492433", "#7c2947", "#b72441", "#e44550", "#ef7d73", "#d06b52", "#935246", "#763462"];
const sections = { looks: "Looks", lashes: "Lashes", eyes: "Eyes", cheeks: "Cheeks", lips: "Lips" };

export function makeupPanel({ root, p, r, node, change, update, range, heading, options }) {
  const m = { ...(r.makeup ?? makeupDefaults) };
  const edit = (key) => (v, control) => update((d) => {
    if (control) m[key] = v;
    const next = d.makeup ??= {};
    if (v === makeupDefaults[key]) delete next[key];
    else next[key] = v;
    if (!Object.keys(next).length) delete d.makeup;
  }, control);

  function color(title, tint, palette, set, reset) {
    options(
      palette.map((value) => ({ label: value, value, color: value })),
      tint.toLowerCase(), set, "swatches makeup-colors",
    );
    root.append(colorRow(title, tint, set, { reset }));
  }

  function tiles(key, title) {
    heading(title, cosmeticChoices[key][m[key]]);
    const entries = Object.entries(cosmeticChoices[key]);
    options(entries.slice(1).map(([value, label]) => ({
      value, label, img: "detailed/makeup/" + r.sex + "-" + key + "-" + value + ".webp",
    })).concat([{ value: entries[0][0], label: entries[0][1] }]), m[key], edit(key),
      "detail-picks makeup-tiles " + key + "-choices");
    root.lastElementChild.dataset.design = key;
  }

  function pigment(key, title, palette) {
    const current = m[key] || makeupInk(m, r.sex)[key];
    heading(title);
    color(title, current, palette, edit(key), () => edit(key)(cosmeticColors[key]));
  }

  function intensity(key, label) {
    range(root, "makeup." + key, label, m[key], [0, 100, 1],
      (v) => edit(key)(v, "makeup." + key), () => edit(key)(makeupDefaults[key]), (v) => v + "%");
  }

  function makeup(skinPicker) {
    const selected = Object.hasOwn(sections, root.dataset.cosmetic) ? root.dataset.cosmetic : "looks";
    const menu = node("div", "makeup-menu");
    for (const [id, name] of Object.entries(sections)) {
      const button = node("button", "", name);
      button.setAttribute("aria-pressed", selected === id);
      button.onclick = () => {
        root.dataset.cosmetic = id;
        root.scrollTop = 0;
        render();
      };
      menu.append(button);
    }
    root.append(menu);
    // Only the section within Makeup changes here. Editing any value
    // goes through the editor's normal history and render queue.
    function render() {
      while (root.lastElementChild !== menu) root.lastElementChild.remove();
      menu.remove();
      makeup(skinPicker);
    }
    if (selected === "looks") {
      const active = Object.entries({ base: {}, ...looks }).find(([, look]) => {
        const resolved = makeupSettings(look.makeup);
        return (p.lip || naturalLip) === (look.lip || naturalLip) &&
          Object.keys(m).every((key) => m[key] === resolved[key]);
      });
      heading("Makeup looks", active ? looks[active[0]]?.name ?? "Base" : "Custom");
      options(Object.entries({ base: { name: "Base" }, ...looks }).map(([value, look]) => ({
        value, label: look.name, img: "detailed/makeup/" + r.sex + "-looks-" + value + ".webp",
      })), active?.[0], (value) => update((d, q) => {
        const look = looks[value];
        if (look) d.makeup = { ...look.makeup };
        else delete d.makeup;
        q.lip = look?.lip ?? naturalLip;
      }), "detail-picks makeup-looks");
      root.lastElementChild.dataset.design = "looks";
      skinPicker();
    } else if (selected === "lashes") {
      tiles("lashes", "Upper lashes");
      tiles("lower", "Lower lashes");
      pigment("lashColor", "Lash color", shadeInks);
    } else if (selected === "eyes") {
      tiles("liner", "Eyeliner");
      if (m.liner !== "none") pigment("linerColor", "Liner color", shadeInks);
      tiles("shadow", "Eyeshadow");
      if (m.shadow !== "none") {
        pigment("shadowColor", "Shadow color", pigments);
        intensity("shadowStrength", "Eyeshadow strength");
      }
      intensity("underEye", "Under-eye shading");
    } else if (selected === "cheeks") {
      tiles("blush", "Blush");
      if (m.blush !== "none") {
        pigment("blushColor", "Blush color", pigments);
        intensity("blushStrength", "Blush strength");
      }
      tiles("mark", "Beauty mark");
      if (m.mark !== "none") options(
        Object.entries(cosmeticChoices.markSide).map(([value, label]) => ({ value, label })),
        m.markSide, edit("markSide"), "motion-strength",
      );
    } else {
      tiles("finish", "Lip finish");
      heading("Lip color");
      const set = (value) => change((q) => (q.lip = value || naturalLip));
      color("Lip color", !p.lip || p.lip === naturalLip ? "#c1494e" : p.lip, lipTints, set, () => set());
      if (m.finish !== "base") intensity("lipStrength", "Lip strength");
    }
  }
  return { makeup };
}
