import { libraryBytes, libraryUrl } from "./library-url.js";
import { readProjectIds, storedProject } from "./asset-ids.js";
import { wearKey } from "./sides.js";
import { version as appVersion } from "../package.json" with { type: "json" };
import { normalizeHair } from "./hair.js";
import { normalizeOutfit, setFabricTexture, wardrobeCatalog } from "./wardrobe.js";
import {
  t,
  bindLabels,
  languages,
  setLanguage,
  languageChoice,
  applyLanguage,
} from "./i18n.js";
import { heroMode, setHeroMode, hasHero } from "./hero.js";
import { shadingFor } from "./shading.js";
import "@fontsource-variable/inter";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource-variable/cormorant-garamond";
import "./style.css";
import "./studio.css";
import "./locale.css";
import { initMotion, animateIn } from "./motion.js";
import {
  createIcons,
  Settings,
  Activity,
  Eclipse,
  Sun,
  Sunset,
  MoonStar,
  Sparkles,
  Boxes,
  Pause,
  Play,
  Plus,
  FolderOpen,
  ArrowRight,
  Copy,
  ChevronRight,
  X,
  Undo2,
  Redo2,
  Download,
  Save,
  Pencil,
  Scan,
  PersonStanding,
  Rotate3d,
  RotateCcw,
  Smile,
  Wind,
  Shirt,
  ArrowLeft,
  Check,
  LockKeyhole,
} from "lucide";
import { templates as characters, fromTemplate } from "./templates.js";
import { builds, buildDescriptions, buildLabel, usesSculpt } from "./physiques.js";
import { detailed, detailedDefaults } from "./detailed/settings.js";
import { findModel, project, validate, sculptStarter, detailedStarter } from "./catalog.js";
import { readAvatar, packAvatar } from "./avatar.js";
import { editableParts, fromBase64 } from "./compose.js";
import { preview } from "./preview.js";
import { clothingView, panel, resetSection } from "./controls.js";
import { chooseColor } from "./color-picker.js";
import { recent, remember, download, encoded, forget } from "./projects.js";
const icons = {
  Settings,
  Activity,
  Eclipse,
  Sun,
  Sunset,
  MoonStar,
  Sparkles,
  Boxes,
  Pause,
  Play,
  Plus,
  FolderOpen,
  ArrowRight,
  Copy,
  ChevronRight,
  X,
  Undo2,
  Redo2,
  Download,
  Save,
  Pencil,
  Scan,
  PersonStanding,
  Rotate3d,
  RotateCcw,
  Smile,
  Wind,
  Shirt,
  ArrowLeft,
  Check,
  LockKeyhole,
};
const webSamples = document.documentElement.dataset.samples;
const decorate = () => createIcons({ icons });
const $ = (id) => document.getElementById(id);
$("app-version").textContent = "v " + appVersion;
const bind = (id, fn) => ($(id).onclick = fn);
initMotion();
const modal = $("modal"),
  content = $("content");
let toastTimer;
function notify(message) {
  $("notice").textContent = Array.isArray(message) ? message.map(t).join(" ") : t(message);
  $("notice").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("notice").hidden = true), 4500);
}
function dialog(title, html, kind = "") {
  $("title").textContent = t(title);
  content.innerHTML = html;
  bindLabels(content);
  modal.className = kind;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  animateIn(content);
  decorate();
}
const device = matchMedia("(prefers-color-scheme: light)");
let mode = "system";
try {
  mode = localStorage.getItem("mazat-theme") || mode;
} catch {}
let chosenBackground = false;
function theme() {
  const light = mode === "light" || (mode === "system" && device.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  if (!chosenBackground) {
    $("stage").dataset.bg = light ? "pearl" : "slate";
    for (const choice of document.querySelectorAll(".backgrounds button"))
      choice.setAttribute(
        "aria-pressed",
        choice.dataset.bg === $("stage").dataset.bg,
      );
  }
  document.querySelector('meta[name="theme-color"]').content = light
    ? "#f4f3f0"
    : "#07141b";
}
device.addEventListener("change", theme);
theme();
function refreshLanguage() {
  updateLabels();
  if (lib?.importOnly) $("open").lastChild.textContent = t("Open VRM or project");
  if ($("try-sample")) $("try-sample").textContent = t("Try a sample");
  if (recipe) {
    syncPlayback();
    if (loaded) refreshPanel();
    else $("heading").textContent = t(tab);
  } else if (lib) showRecent();
  if (lib && !lib.importOnly) templates($("gallery"));
}
function settings() {
  function segment(label, key, values) {
    return (
      "<fieldset><legend>" +
      label +
      '</legend><div class="themes">' +
      values
        .map(
          (value) =>
            '<button type="button" class="outline" data-' +
            key +
            '="' +
            value.toLowerCase() +
            '">' +
            value +
            "</button>",
        )
        .join("") +
      "</div></fieldset>"
    );
  }
  dialog(
    "Settings",
    '<label for="language">Language</label><select id="language"></select>' +
      segment("Appearance", "mode", ["System", "Light", "Dark"]) +
      (hasHero ? segment("Home carousel", "hero", ["Videos", "Images"]) : ""),
    "starter preferences",
  );
  const select = $("language");
  for (const [code, name] of Object.entries({
    system: t("System"),
    ...languages,
  }))
    select.add(new Option(name, code));
  select.value = languageChoice();
  select.onchange = () => {
    setLanguage(select.value);
    refreshLanguage();
    settings();
    $("language").focus();
  };
  function mark() {
    for (const button of content.querySelectorAll(".themes button")) {
      const { mode: themeChoice, hero } = button.dataset;
      button.setAttribute(
        "aria-pressed",
        hero ? hero === heroMode() : themeChoice === mode,
      );
    }
  }
  mark();
  for (const b of content.querySelectorAll("[data-mode]"))
    b.onclick = () => {
      mode = b.dataset.mode;
      theme();
      mark();
      try {
        localStorage.setItem("mazat-theme", mode);
      } catch {}
    };
  for (const b of content.querySelectorAll("[data-hero]"))
    b.onclick = () => {
      setHeroMode(b.dataset.hero);
      mark();
    };
}
bind("settings", settings);
bind("dismiss", () => modal.close());
function card(label, url, background, fn) {
  const el = document.createElement("button");
  el.className = "card";
  el.style.setProperty("--bg", background);
  el.innerHTML =
    '<div class="picture"><img alt=""></div><div class="caption"><strong></strong><i data-lucide="arrow-right"></i></div>';
  el.querySelector("strong").textContent = label;
  if (url) el.querySelector("img").src = url;
  el.onclick = fn;
  return el;
}
function templates(root, full = false) {
  root.replaceChildren();
  for (const [i, m] of characters.entries()) {
    const item = card(
      m.name,
      libraryUrl("templates/" + m.id + (full ? "-full" : "") + ".webp"),
      m.background,
      () => openProject(fromTemplate(m.id)),
    );
    const body = t(findModel(m.recipe.base).body);
    item.title = [m.name, body, t(buildLabel(m.recipe.build))].join(
      " · ",
    );
    item.setAttribute("aria-label", item.title);
    item.style.setProperty("--idx", i);
    root.append(item);
  }
  decorate();
}
function openTemplates() {
  dialog(
    "Choose a template",
    '<div id="template-grid" class="cards"></div>',
    "large",
  );
  templates($("template-grid"), true);
}
bind("all-templates", openTemplates);
function styles() {
  dialog(
    "Choose a style",
    '<div class="choices">' +
      builds
        .map((build) => {
          const id = build.toLowerCase();
          return `<button class="style ${id}" id="${id}"><strong>${t(buildLabel(build))} <i data-lucide="arrow-right"></i></strong><small>${t(buildDescriptions[build])}</small></button>`;
        })
        .join("") +
      "</div>",
    "style-chooser",
  );
  for (const build of builds)
    bind(build.toLowerCase(), () => {
      dialog(
        "Choose a body",
        '<div id="starters" class="cards"></div><button id="back" class="quiet"><i data-lucide="arrow-left"></i>Styles</button>',
        "starter",
      );
      for (const id of ["Yvette-Proto", "Rimor"]) {
        const m = findModel(id);
        $("starters").append(
          card(
            t(m.body),
            libraryUrl("models/" + build.toLowerCase() + "-" + id + "-full.webp"),
            m.background,
            () =>
              openProject({
                ...(build === detailed
                  ? detailedStarter(id)
                  : usesSculpt(build)
                    ? sculptStarter(id)
                    : project(id, true)),
                name: t("Untitled character"),
                build,
              }),
          ),
        );
      }
      decorate();
      bind("back", styles);
    });
}
bind("create", styles);
let brief = "";
async function instructions() {
  let root = "the Mazat project directory";
  try {
    if (
      !webSamples &&
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    ) {
      const response = await fetch("/workspace.json");
      if (response.ok) root = (await response.json()).root;
    }
  } catch {}
  const imported = lib?.importOnly;
  brief = [
    imported
      ? "Edit my self-contained VRM 1.0 in Mazat. Inspect its materials first. Preserve the source and shading unless I request changes. Use an inputVrm recipe."
      : "Build an editable character in Mazat from my description or references. For revisions start from my saved .avatar.json and preserve untouched choices.",
    webSamples
      ? "Use a matching local Mazat folder. If needed, clone https://github.com/maravillalabs/mazat.git and run npm ci."
      : "Project directory: " + root + ". In a desktop ZIP install missing agent dependencies with npm ci --omit=dev.",
    "Start with AGENTS.md in that folder. Use node tools/create.mjs or the Mazat MCP tools.",
    ...(imported
      ? ["Follow .agents/skills/edit-avatar-item/SKILL.md."]
      : [
          "Use fitted assets. List starters with --list templateIndex. Search names together with --find and --body or find_assets. Check previews. Use --pieces ID --details or list_pieces for finishes and dyes. See examples/wardrobe.json. Only author library items on request.",
          "Anime uses build AnimeDetailed with AAA Anime shading. All templates use a complete cut or Bald. See examples/anime-detailed.json. Keep detailed.hairMotion on auto unless requested or already set.",
          "Merge chosen set fields. A new wear replaces the outfit. For different items on each side use the wearer’s left and right in sides and put only the opposite ID in pairs. See examples/asymmetric.json.",
        ]),
    "Save a new .avatar.json and .vrm under exports. Check both and return their paths. For an engine, follow .agents/skills/import-mazat/SKILL.md. Verify the chosen shader against the kit PNG and test motion separately. Say what remains unverified.",
  ].join("\n");
}
function agentDialog() {
  dialog(
    "Build with an agent",
    '<p>Paste into your agent chat with a description or reference photo.</p><textarea id="brief" readonly aria-label="Agent instructions"></textarea><button id="copy-brief" class="primary"><i data-lucide="copy"></i>Copy instructions</button>',
  );
  $("brief").value = brief;
  bind("copy-brief", copyBrief);
}
async function copyBrief() {
  try {
    await navigator.clipboard.writeText(brief);
    modal.close();
    notify(
      "Instructions copied. Paste into your agent chat with a description or photo.",
    );
  } catch {
    agentDialog();
    $("brief").select();
    $("copy-brief").textContent = t("Press Ctrl+C or ⌘C to copy");
  }
}
bind("agent", agentDialog);
bind("integrate", async () => {
  try {
    const { integration } = await import("./integration/panel.js");
    await integration(dialog, lib);
  } catch (error) {
    notify(error.message);
  }
});
bind("copy-agent", copyBrief);
let lib,
  recipe,
  initial,
  viewer,
  parts,
  output,
  tab,
  session,
  loaded = false,
  dirty = false;
let undo = [],
  redo = [],
  sequence = 0,
  updateTimer,
  lastControl = null;
const worker = new Worker(new URL("./worker.js", import.meta.url), {
  type: "module",
});
const bytes = file => libraryBytes(file);
const parseJSON = (b) => JSON.parse(new TextDecoder().decode(b));
function refreshPanel() {
  if (recipe.base === "import" && loaded) {
    // Only expose tools that can operate on this VRM's materials and rig.
    const available = {
      Face: parts.face,
      Hair: parts.face && parts.hair,
      Body: parts.face && parts.body,
      Clothes: parts.all.length > 0,
      Shading: true,
      Motion: true,
    };
    for (const btn of $("categories").children)
      btn.hidden = !available[btn.dataset.tab];
    if (!available[tab]) tab = available.Clothes ? "Clothes" : "Shading";
  }
  $("heading").textContent = t(tab);
  for (const btn of $("categories").children)
    btn.setAttribute("aria-pressed", btn.dataset.tab === tab);
  if (tab === "Motion") {
    viewer.panel($("controls"), syncPlayback);
    return;
  }
  panel($("controls"), tab, recipe, lib, parts, change, upload);
}
function switching(category) {
  const changed = tab !== category;
  tab = category;
  $("controls").scrollTop = 0;
  refreshPanel();
  if (changed) animateIn($("controls"));
  if (category !== "Shading")
    viewer.cameraView(
      category === "Clothes" && recipe.base !== "import"
        ? clothingView($("controls").dataset.wear)
        : ["Face", "Hair"].includes(category) ? "face" : "full",
    );
}
for (const [name, icon] of Object.entries({
  Face: "smile",
  Hair: "wind",
  Body: "person-standing",
  Clothes: "shirt",
  Shading: "eclipse",
  Motion: "activity",
})) {
  const btn = document.createElement("button");
  btn.innerHTML = '<i data-lucide="' + icon + '"></i>' + name;
  btn.dataset.tab = name;
  btn.title = name;
  btn.setAttribute("aria-label", name);
  btn.onclick = () => switching(name);
  $("categories").append(btn);
}
const updateLabels = bindLabels(document.body);
function followBrowserLanguage() {
  if (languageChoice() !== "system") return;
  // Keep in-progress modal forms intact until they close.
  const active = document.querySelector("dialog[open]");
  if (active && !active.classList.contains("preferences")) {
    active.addEventListener("close", followBrowserLanguage, { once: true });
    return;
  }
  applyLanguage();
  refreshLanguage();
  if (active) settings();
}
window.addEventListener("languagechange", followBrowserLanguage);
function actions() {
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
  $("reset").disabled = !loaded;
  $("save").disabled = $("export").disabled = !output || !recipe.name.trim();
}
let shownTicket, dragging, inFlight, queuedPreview;
let replacements = [];
// Don't send every pointer event to a busy worker. Keep just the most
// recent slider position and the authoritative build at pointer rest.
function previewLatest() {
  if (!queuedPreview || inFlight) return;
  inFlight = queuedPreview.refit;
  worker.postMessage(queuedPreview);
  queuedPreview = null;
}
function rebuild(delay = 0, preview = false) {
  const fitted = preview && loaded && (output || dragging);
  const ticket = ++sequence;
  dragging = fitted ? shownTicket : null;
  queuedPreview = dragging && {
    refit: dragging,
    settings: recipe.detailed,
    hairLength: recipe.values.hairLength,
    hairVolume: recipe.values.hairVolume,
  };
  previewLatest();
  clearTimeout(updateTimer);
  output = null;
  actions();
  $("loading").hidden = false;
  $("loading").textContent = loaded ? "" : t("Loading…");
  $("loading").classList.toggle("updating", loaded);
  updateTimer = setTimeout(() => {
    queuedPreview = null;
    worker.postMessage({
      ticket,
      recipe: { ...recipe, name: recipe.name.trim() || t("Untitled character") },
    });
  }, delay);
}
worker.onmessage = async ({ data: { ticket, bytes: result, error, source, refit, patch } }) => {
  if (refit) {
    if (refit === inFlight) {
      inFlight = null;
      previewLatest();
    }
    if (loaded && recipe?.build === detailed && refit === dragging && shownTicket === refit)
      viewer.refit(patch);
    return;
  }
  if (ticket !== sequence) return;
  try {
    if (error) throw Error(error);
    const editable = readAvatar(result);
    const nextParts = editableParts(editable.doc, recipe.base === "import");
    await viewer.show(result, !loaded, () => ticket === sequence, editable, source);
    if (ticket !== sequence) return;
    const wear = wearKey(recipe);
    const update =
      !loaded || parts.build !== recipe.build || parts.outfit !== recipe.outfit || parts.wear !== wear;
    parts = { ...nextParts, wear, build: recipe.build, outfit: recipe.outfit, cameraView: viewer.cameraView };
    $("workspace").classList.remove("pending");
    shownTicket = ticket;
    dragging = inFlight = queuedPreview = null;
    output = editable;
    loaded = true;
    $("loading").hidden = true;
    actions();
    if (update) {
      delete $("controls").dataset.material;
      refreshPanel();
    }
    if (replacements.length) {
      notify(replacements);
      replacements = [];
    }
  } catch (e) {
    if (ticket !== sequence) return;
    $("loading").hidden = true;
    notify(e.message);
    if (!loaded) goHome();
    else if (undo.length) history(-1);
  }
};
worker.onerror = (e) => {
  notify(e.message || "Could not build this character.");
  $("loading").hidden = true;
};
function change(apply, control = null) {
  if (!recipe) return;
  const now = performance.now();
  if (
    !control ||
    control === "sculpt.preset" ||
    lastControl?.id !== control ||
    now - lastControl.time > 800
  ) {
    undo.push(recipe);
    if (undo.length > 45) undo.shift();
  }
  lastControl = { id: control, time: now };
  redo = [];
  const next = structuredClone(recipe);
  apply(next);
  recipe = next;
  dirty = true;
  if (control === "name") {
    actions();
    return;
  }
  if (!control || control === "sculpt.preset") refreshPanel();
  if (
    control?.startsWith("sculpt.") &&
    output &&
    recipe.build === "Sculpt" &&
    viewer.reshape(findModel(recipe.base).body, recipe.sculpt)
  ) {
    actions();
    return;
  }
  if (tab === "Shading") {
    const lightOnly = control?.startsWith("light.");
    viewer.shade(shadingFor(recipe), lightOnly);
    if (lightOnly) return;
    rebuild(control ? 220 : 0);
    return;
  }
  const fast =
    recipe.build === detailed &&
    (control === "detailed.blend" ||
      (control?.startsWith("detailed.body.") && control !== "detailed.body.tone") ||
      control === "hairLength" ||
      control === "hairVolume");
  rebuild(fast ? 265 : control ? 115 : 0, fast);
}
function history(direction) {
  const [from, to] = direction === -1 ? [undo, redo] : [redo, undo];
  if (!from.length) return;
  to.push(recipe);
  recipe = from.pop();
  lastControl = null;
  dirty = true;
  $("name").value = recipe.name;
  viewer.shade(shadingFor(recipe));
  refreshPanel();
  rebuild();
}
bind("undo", () => history(-1));
bind("redo", () => history(1));
bind("reset", () =>
  tab === "Motion"
    ? (viewer.reset(findModel(recipe.base)?.body),
      syncPlayback(),
      refreshPanel())
    : change((q) => resetSection(q, initial, tab)),
);
$("name").oninput = () => change((q) => (q.name = $("name").value), "name");
$("name").onblur = () => {
  if (!recipe?.name.trim() && recipe) {
    $("name").value = t("Untitled character");
    change((q) => (q.name = $("name").value), "name");
  }
};
function upload(i, index) {
  const targetSession = session,
    outfit = recipe.outfit,
    wear = wearKey(recipe);
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      const png = await encoded(file);
      if (!png.startsWith("iVBORw0KGgo")) throw Error();
      if (!recipe || targetSession !== session || outfit !== recipe.outfit ||
          wear !== wearKey(recipe))
        return;
      $("notice").hidden = true;
      change((q) => setFabricTexture(q, i, index, png, lib.pieces));
    } catch {
      notify("Choose a valid PNG file.");
    }
  };
  input.click();
}
function openProject(p, id = crypto.randomUUID()) {
  try {
    if (!lib)
      throw Error(
        "The local library is unavailable. Check public/library/index.json.",
      );
    if (
      lib.importOnly &&
      (p.base !== "import" || p.tone || p.skinColor || p.hair || p.brow || p.iris)
    )
      throw Error(
        "This project needs its original asset library. Open the exported VRM instead.",
      );
    const changes = [], hairChanges = [];
    p = normalizeHair(normalizeOutfit(readProjectIds(p), lib.pieces, changes), hairChanges);
    validate(p, lib);
    viewer ??= preview(document.querySelector("canvas"), () =>
      notify("Graphics restarted. Preview textures are smaller until you reopen the character. Exports keep full detail."),
    );
    $("notice").hidden = true;
    modal.close();
    content.replaceChildren();
    if (p.build === detailed) p.detailed ??= detailedDefaults(findModel(p.base).body);
    recipe = p;
    viewer.shade(shadingFor(p));
    initial = structuredClone(p);
    for (const key of [
      "locks",
      "wear",
      "material",
      "hairGroup",
      "groupSlot",
      "gearColor",
      "coveringChannel",
      "eyewearChannel",
      "headpieceChannel",
      "earringsChannel",
      "opposite",
      "companion",
      "detail",
    ])
      delete $("controls").dataset[key];
    viewer.reset(findModel(p.base)?.body);
    syncPlayback();
    session = id;
    dirty = false;
    loaded = false;
    tab = p.base === "import" ? "Clothes" : usesSculpt(p.build) ? "Body" : "Face";
    for (const btn of $("categories").children) {
      btn.hidden = false;
      btn.setAttribute("aria-pressed", btn.dataset.tab === tab);
    }
    $("workspace").classList.add("pending");
    undo = [];
    redo = [];
    lastControl = null;
    parts = { all: [], garments: [] };
    $("landing").hidden = $("home-actions").hidden = true;
    $("editor-actions").hidden = $("workspace").hidden = false;
    $("name").value = p.name;
    $("heading").textContent = t(tab);
    $("controls").replaceChildren();
    $("saved").replaceChildren();
    $("all-recent").onclick = null;
    $("controls").scrollTop = 0;
    window.scrollTo(0, 0);
    replacements = [];
    if (changes.length) replacements.push("Some clothes were retired. Check the outfit before saving. Custom prints on retired pieces could not be transferred.");
    if (hairChanges.length) replacements.push("A mixed hairstyle was replaced with the closest complete cut. Check the hair before saving.");
    rebuild();
  } catch (e) {
    notify(e.message);
  }
}
function recentCards(entries) {
  return entries.map((row) => {
    const container = document.createElement("div");
    container.className = "recent-card";
    const open = card(row.recipe.name, row.portrait, "#cbc7eb", () =>
      openProject(row.recipe, row.id),
    );
    const remove = document.createElement("button");
    remove.className = "remove-recent icon";
    remove.title = t("Remove from recent characters");
    remove.setAttribute(
      "aria-label",
      t("Remove {name} from recents").replace("{name}", () => row.recipe.name),
    );
    remove.innerHTML = '<i data-lucide="x"></i>';
    remove.onclick = () => {
      dialog(
        "Remove from recent characters?",
        '<p id="remove-info"></p><div class="row"><button class="outline" id="cancel-remove">Cancel</button><button class="primary" id="confirm-remove">Remove</button></div>',
        "starter",
      );
      $("remove-info").textContent = t(
        "This removes “{name}” from this browser. Downloaded files stay on disk.",
      ).replace("{name}", () => row.recipe.name);
      bind("cancel-remove", () => modal.close());
      bind("confirm-remove", async () => {
        try {
          await forget(row.id);
          modal.close();
          showRecent();
        } catch {
          modal.close();
          notify("Could not update recent characters.");
        }
      });
    };
    container.append(open, remove);
    return container;
  });
}
async function showRecent() {
  try {
    const entries = await recent();
    if (recipe) return;
    $("recent").hidden = !entries.length;
    $("saved").replaceChildren(...recentCards(entries.slice(0, 6)));
    $("all-recent").hidden = entries.length <= 6;
    bind("all-recent", () => {
      dialog(
        "Recent characters",
        '<div id="recent-grid" class="cards"></div>',
        "large",
      );
      $("recent-grid").replaceChildren(
        ...entries.map((row) =>
          card(row.recipe.name, row.portrait, "#cbc7eb", () =>
            openProject(row.recipe, row.id),
          ),
        ),
      );
      decorate();
    });
    decorate();
  } catch {
    notify(
      "Recent characters are unavailable in this browser. Project files still work.",
    );
  }
}
function goHome() {
  dragging = inFlight = queuedPreview = shownTicket = null;
  sequence++;
  clearTimeout(updateTimer);
  viewer?.close();
  recipe = null;
  initial = null;
  output = null;
  undo = [];
  redo = [];
  dirty = false;
  loaded = false;
  $("controls").replaceChildren();
  $("editor-actions").hidden = $("workspace").hidden = true;
  $("landing").hidden = $("home-actions").hidden = false;
  window.scrollTo(0, 0);
  $("pose").setAttribute("aria-pressed", "false");
  $("turn").setAttribute("aria-pressed", "false");
  showRecent();
}
bind("home", () => {
  if (!recipe) return;
  if (!dirty) return goHome();
  dialog(
    "Leave the editor?",
    '<p>You have unsaved changes. Save a project to keep editing later.</p><div class="row"><button class="outline" id="discard">Discard changes</button><button class="primary" id="keep">Save and leave</button></div>',
    "starter",
  );
  bind("discard", () => {
    modal.close();
    goHome();
  });
  $("keep").disabled = !output;
  bind("keep", async () => {
    await save();
    modal.close();
    goHome();
  });
});
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
bind("open", () => $("file").click());
async function openFile(file) {
  if (!file) return;
  try {
    if (/\.vrm$/i.test(file.name)) {
      const model = readAvatar(new Uint8Array(await file.arrayBuffer()));
      if (
        model.doc.images?.some((img) => img.uri && !img.uri.startsWith("data:"))
      )
        throw Error("Open a self-contained VRM with embedded textures.");
      const p = project("import");
      p.name = file.name.slice(0, -4).slice(0, 70);
      p.source = await encoded(file);
      openProject(p);
    } else openProject(JSON.parse((await file.text()).replace(/^\uFEFF/, "")));
  } catch (e) {
    notify(
      e instanceof SyntaxError
        ? "Choose a VRM 1.0 or .avatar.json project."
        : e.message,
    );
  }
}
$("file").onchange = (e) => {
  openFile(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => {
  e.preventDefault();
};
window.ondrop = (e) => {
  e.preventDefault();
  if (!recipe && !modal.open) openFile(e.dataTransfer.files[0]);
};
async function save() {
  if (!output || !recipe.name.trim()) return;
  const saved = recipe;
  const file = storedProject(saved);
  download(JSON.stringify(file), saved.name.trim() + ".avatar.json");
  dirty = false;
  try {
    await remember(session, file, viewer.portrait());
    notify("Project saved and downloaded.");
  } catch {
    notify("Project downloaded. Browser storage is unavailable.");
  }
}
bind("save", save);
bind("export", () => {
  if (!output) return;
  const { doc, binary } = output;
  doc.extensions.VRMC_vrm.meta.name = recipe.name.trim();
  // Light-only edits do not rebuild the mesh.
  if (doc.asset.extras?.mazatAnime && recipe.shading) {
    const { azimuth, elevation, intensity } = shadingFor(recipe);
    doc.asset.extras.mazatAnime.light = { azimuth, elevation, intensity };
  }
  const portrait =
    recipe.base === "import" ||
    doc.extensions.VRMC_vrm.meta.thumbnailImage != null
      ? undefined
      : viewer.portrait(true)?.split(",")[1];
  download(
    packAvatar(doc, [binary], binary.length, portrait && fromBase64(portrait)),
    recipe.name.trim() + ".vrm",
  );
});
for (const b of document.querySelectorAll(".backgrounds button")) {
  const select = () => {
    chosenBackground = true;
    $("stage").dataset.bg = b.dataset.bg;
    viewer?.background(b.dataset.bg);
    for (const choice of b.parentNode.children)
      choice.setAttribute("aria-pressed", choice === b);
  };
  b.onclick = b.dataset.bg !== "custom" ? select : () => {
    const stage = $("stage");
    chooseColor("Preview background", stage.style.getPropertyValue("--custom-bg") || "#555966", color => {
      stage.style.setProperty("--custom-bg", color);
      select();
    });
  };
}
bind("reset-view", () => viewer.cameraView("full"));
bind("turn", () => $("turn").setAttribute("aria-pressed", viewer.rotate()));
function syncPlayback() {
  const button = $("playback"),
    paused = viewer.paused();
  button.title = t(paused ? "Play animation" : "Pause animation");
  button.setAttribute("aria-label", button.title);
  button.innerHTML =
    '<i data-lucide="' + (paused ? "play" : "pause") + '"></i>';
  $("pose").setAttribute("aria-pressed", viewer.tpose());
  decorate();
}
bind("playback", () => {
  viewer.toggle();
  syncPlayback();
});
bind("pose", () => {
  viewer.pose();
  syncPlayback();
});
for (const b of $("camera").children)
  b.onclick = () => viewer.cameraView(b.dataset.camera);
window.onkeydown = (e) => {
  if (
    !recipe ||
    document.querySelector("dialog[open]") ||
    e.target.matches("input,textarea,select") ||
    !(e.ctrlKey || e.metaKey)
  )
    return;
  if (e.key.toLowerCase() === "z") {
    e.preventDefault();
    history(e.shiftKey ? 1 : -1);
  }
  if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    save();
  }
};
decorate();
$("copy-agent").disabled = $("agent").disabled = true;

async function loadCatalog() {
  if (document.documentElement.hasAttribute("data-import-only")) return null;
  return bytes("index.json");
}
function offerSamples(names) {
  const tryButton = document.createElement("button");
  tryButton.className = "glass";
  tryButton.id = "try-sample";
  tryButton.textContent = t("Try a sample");
  if (lib.importOnly) $("open").after(tryButton);
  else {
    tryButton.className = "quiet";
    $("gallery").after(tryButton);
  }
  tryButton.onclick = () => {
    dialog(
      "Sample characters",
      '<div class="row" id="sample-row"></div>',
      "starter",
    );
    for (const name of names.split(" ")) {
      const button = document.createElement("button");
      button.className = "outline";
      button.textContent = name;
      button.onclick = async () => {
        const row = button.parentElement;
        for (const child of row.children) child.disabled = true;
        try {
          const file = name + ".vrm";
          const response = await fetch("./" + file);
          if (!response.ok) throw new Error();
          const data = await response.blob();
          if (modal.open && row.isConnected)
            await openFile(new File([data], file));
        } catch {
          notify("Could not load the sample. Try again.");
        } finally {
          for (const child of row.children) child.disabled = false;
        }
      };
      $("sample-row").append(button);
    }
  };
}
function importOnly() {
  lib = { skins: [], hair: [], importOnly: true };
  for (const id of ["create", "templates"]) $(id).hidden = true;
  $("open").className = "primary";
  $("open").lastChild.textContent = t("Open VRM or project");
  if (webSamples) offerSamples(webSamples);
  showRecent();
}
loadCatalog()
  .then(async (b) => {
    if (!b) return importOnly();
    const catalog = parseJSON(b);
    catalog.pieces = wardrobeCatalog(parseJSON(await bytes("pieces/index.json")));
    lib = catalog;
    templates($("gallery"));
    if (webSamples) offerSamples(webSamples);
    showRecent();
  })
  .catch((error) => {
    console.error(error);
    importOnly();
    notify("Could not load the character library. Reload to try again.");
  })
  .finally(async () => {
    $("integrate").disabled = false;
    await instructions();
    $("copy-agent").disabled = $("agent").disabled = false;
  });
