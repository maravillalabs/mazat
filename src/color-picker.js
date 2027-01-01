import { t } from "./i18n.js";
import { createElement, Pipette } from "lucide";
import { customColor } from "./detailed/cosmetics.js";

// Keep the sliders in display sRGB, just like the palette and recipe hex.
function hsv(hex, previousHue = 0) {
  const [r, g, b] = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
  if (!delta) return [previousHue, 0, max];
  const h = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  return [(h * 60 + 360) % 360, delta / max, max];
}

function rgb(h, s, v) {
  return "#" + [5, 3, 1].map(n => {
    const k = (n + h / 60) % 6;
    const channel = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    return Math.round(255 * channel).toString(16).padStart(2, "0");
  }).join("");
}

function button(cls, label) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = cls;
  el.textContent = t(label);
  return el;
}

function hexField(label, value, allowClear = false) {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "fabric-hex";
  input.dir = "ltr";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = "#RRGGBB";
  input.setAttribute("aria-label", label);
  input.value = value || "";
  const read = () => {
    const text = input.value.trim().toLowerCase();
    const color = text && !text.startsWith("#") ? "#" + text : text;
    input.setCustomValidity((allowClear && !text) || customColor(color)
      ? "" : t("Enter six hex digits, like #3F6092."));
    return color;
  };
  return { input, read };
}

// Stage the edit while dragging. Only Apply should rebuild the character,
// and Undo should return to the exact prior swatch or linked color.
export function chooseColor(title, value, apply) {
  const initial = customColor(value) ? value : "#5489d6";
  const dialog = document.createElement("dialog");
  dialog.className = "color-dialog";
  dialog.setAttribute("aria-label", t(title));
  const heading = document.createElement("h2");
  heading.textContent = t(title);
  const preview = document.createElement("div");
  preview.className = "color-preview";
  preview.style.setProperty("--original", initial);
  const { input, read } = hexField(t("Hex color"), initial);
  // Keep access to the device picker (including its eyedropper where
  // available) without committing intermediate native input events.
  const sample = document.createElement("div");
  const native = document.createElement("input");
  native.type = "color";
  native.title = t("System color picker");
  native.setAttribute("aria-label", native.title);
  sample.append(native, createElement(Pipette, { "aria-hidden": "true" }));
  preview.append(sample, input);
  dialog.append(heading, preview);

  let channels = hsv(initial);
  const sliders = ["Hue", "Saturation", "Brightness"].map((name, i) => {
    const row = document.createElement("label");
    row.textContent = t(name);
    const output = document.createElement("output");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.dir = "ltr";
    slider.max = i ? 100 : 360;
    slider.setAttribute("aria-label", t(name));
    slider.oninput = () => {
      channels[i] = Number(slider.value) / (i ? 100 : 1);
      input.value = rgb(...channels);
      input.setCustomValidity("");
      render();
    };
    row.append(output, slider);
    dialog.append(row);
    return { slider, output };
  });
  function render() {
    const [h, s, v] = channels;
    const tracks = [
      "#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00",
      rgb(h, 0, v) + ", " + rgb(h, 1, v),
      "#000, " + rgb(h, s, 1),
    ];
    native.value = rgb(h, s, v);
    sample.style.backgroundColor = native.value;
    sliders.forEach(({ slider, output }, i) => {
      slider.value = Math.round(channels[i] * (i ? 100 : 1));
      slider.style.setProperty("--track", "linear-gradient(to right, " + tracks[i] + ")");
      output.value = slider.value + (i ? "%" : "°");
      slider.setAttribute("aria-valuetext", output.value);
    });
  }
  function syncHex() {
    const color = read();
    if (input.validity.valid) {
      channels = hsv(color, channels[0]);
      render();
    }
  }
  input.oninput = syncHex;
  native.oninput = () => {
    input.value = native.value;
    syncHex();
  };
  const actions = document.createElement("div");
  const cancel = button("quiet", "Cancel"), confirm = button("primary", "Apply");
  cancel.onclick = () => dialog.close();
  confirm.onclick = () => {
    const color = read();
    if (!input.reportValidity()) return;
    dialog.close();
    apply(color);
  };
  input.onkeydown = e => { if (e.key === "Enter") confirm.click(); };
  actions.append(cancel, confirm);
  dialog.append(actions);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  render();
  sliders[0].slider.autofocus = true;
  dialog.showModal();
}

export function colorRow(title, value, apply, { hexLabel, reset } = {}) {
  const row = document.createElement("div");
  row.className = "color-row";
  const picker = button("color-sample", "Custom");
  picker.setAttribute("aria-label", title === "Custom skin color" ? t(title) : t("Custom") + " · " + t(title));
  picker.setAttribute("aria-haspopup", "dialog");
  const { input, read } = hexField(hexLabel ? t(hexLabel) : t(title) + " · " + t("Hex color"), value, true);
  const showSample = color => picker.style.setProperty("--sample", color || "transparent");
  showSample(value);
  // Only character edits deduplicate the displayed color. The stage can
  // reselect its last custom background after switching to another preset.
  const commit = color => {
    if (color === (value || "").toLowerCase()) return;
    if (color) apply(color);
    else if (reset) reset();
    else apply();
  };
  picker.onclick = () => chooseColor(title, value, commit);
  input.oninput = () => {
    const color = read();
    showSample(input.validity.valid ? color : value);
  };
  input.onchange = () => {
    const color = read();
    if (!input.reportValidity()) return;
    input.value = color;
    commit(color);
  };
  input.onkeydown = e => {
    if (e.key === "Escape") {
      input.value = value || "";
      input.setCustomValidity("");
      showSample(value);
      e.preventDefault();
    }
    if (e.key === "Enter" || e.key === "Escape") input.blur();
  };
  row.append(picker, input);
  if (reset) {
    const base = button("quiet", "Base");
    base.onclick = reset;
    base.title = t(title) + " · " + t("Base");
    row.append(base);
  }
  return row;
}
