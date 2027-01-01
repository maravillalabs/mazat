const assert = require("node:assert/strict");
const fs = require("node:fs");

module.exports = async function testLibrary(page) {
  const { templates, fromTemplate } = await import("../src/templates.js");
  const { readAvatar } = await import("../src/avatar.js");
  const ready = async () => {
    await page.waitForSelector("#export:enabled", {timeout: 90000});
    assert.equal(await page.locator("#categories button:visible").count(), 6);
  };
  const exportModel = async (style) => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#export")]);
    const {doc} = readAvatar(fs.readFileSync(await file.path()));
    assert(doc.extensions.VRMC_vrm.humanoid.humanBones.head);
    assert(doc.materials.some(m => m.extensions?.VRMC_materials_mtoon));
    assert.equal(doc.asset.extras.mazatBuild, style);
    if (style === "AnimeDetailed") assert.equal(doc.asset.extras.mazatHybrid.name, "AAA Anime");
    return { file, doc };
  };

  await page.waitForSelector("#gallery .card");
  assert.equal(await page.locator("#gallery .card").count(), templates.length);
  assert.equal(await page.innerText("#app-version"), "v " + require("../package.json").version);
  await page.locator("#gallery img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
  await page.screenshot({path:"exports/character-home.png",fullPage:true,animations:"disabled"});

  for (const [index, t] of templates.entries()) {
    await page.locator("#gallery .card").nth(index).click();
    await ready();
    const recipe = fromTemplate(t.id);
    assert.equal(await page.inputValue("#name"), recipe.name);
    assert.equal((await exportModel(recipe.build)).file.suggestedFilename(), recipe.name + ".vrm");
    console.log("Exported", t.name, recipe.build);
    await page.click("#home");
  }
  for (const style of ["chibi","animedetailed","ps2"]) {
    for (let body = 0; body < 2; body++) {
      await page.click("#create");
      assert.deepEqual(await page.locator(".choices .style strong").evaluateAll(
        labels => labels.map(node => node.textContent.trim())), ["Chibi", "Anime", "PS2"]);
      assert.equal(await page.locator(".choices .style small").count(), 3);
      await page.click("#" + style);
      await page.locator("#starters .card").nth(body).click();
      await ready();
      if (style !== "chibi")
        assert.equal(await page.locator(".physique[aria-pressed=true]").innerText(),"Athletic");
      await page.click('[data-tab="Motion"]');
      const motion = page.getByRole("combobox", { name: "Animation", exact: true });
      const defaultIdle = body === 0 ? "relaxed-idle" : "studio-243";
      assert.equal(await motion.inputValue(), defaultIdle);
      assert.equal(await motion.locator('option[value="kawaii-idle-01"]').count(), 1);
      if (style === "animedetailed" && body === 0) {
        await motion.selectOption("kawaii-idle-01");
        assert.equal(await motion.inputValue(), "kawaii-idle-01");
        await page.click("#reset");
        assert.equal(await motion.inputValue(), defaultIdle);
      }
      if (style === "animedetailed") {
        await page.click('[data-tab="Shading"]');
        assert.deepEqual(await page.locator(".shade-card").allTextContents(), ["Toon", "Simple", "AAA Anime", "Manga"]);
        assert.equal(await page.locator('.shade-card[aria-pressed="true"]').textContent(), "AAA Anime");
        await page.click('[data-tab="Face"]');
        await page.locator("[data-design=eye] img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
        assert.equal(await page.locator('[data-design=eye] [aria-label=Base] img').count(), 1);
      }
      await page.click("#home");
    }
  }
  console.log("All six starters loaded");

  await page.locator("#gallery .card").first().click();
  await ready();
  // Section reset restores the loaded character, including non-zero slider
  // values. Check both the controls and the saved project below.
  const initial = fromTemplate("mika");
  for (const [tab, label, key] of [["Face", "Eye size", "eyeSize"], ["Hair", "Volume", "hairVolume"]]) {
    await page.click('[data-tab="' + tab + '"]');
    const slider = page.getByRole("slider", { name: label, exact: true });
    await slider.fill("40");
    await ready();
    assert.equal(await slider.inputValue(), "40");
    await page.click("#reset");
    await ready();
    assert.equal(await slider.inputValue(), String(initial.values[key]));
  }
  for (const [tab,index] of [["Hair",2],["Clothes",1]]) {
    await page.click('[data-tab="'+tab+'"]');
    const btn = page.locator('.rack button[aria-pressed=false]:has(img)').nth(index);
    await btn.click();
    await ready();
  }
  // Keep palettes as the first choice. Scrubbing the spectrum should not
  // rebuild on every tick or create a long trail of individual undo steps.
  await page.click('[data-tab="Hair"]');
  const dye = page.getByLabel("Hair color · Hex color", { exact:true });
  const tips = page.getByLabel("Dyed tips · Hex color", { exact:true });
  const before = await dye.inputValue();
  const picker = page.getByRole("button", {name:"Custom · Hair color", exact:true});
  const modal = page.locator("dialog.color-dialog[open]");
  const customBackground = page.locator(".backgrounds [data-bg=custom]");
  await customBackground.click();
  await modal.getByLabel("Hex color").fill("#344452");
  await modal.getByRole("button", {name:"Apply"}).click();
  await page.click(".backgrounds [data-bg=pearl]");
  await customBackground.click();
  assert.equal(await modal.getByLabel("Hex color").inputValue(), "#344452");
  await modal.getByRole("button", {name:"Apply"}).click();
  assert.equal(await page.getAttribute("#stage", "data-bg"), "custom");
  await page.click(".backgrounds [data-bg=slate]");
  assert.equal(await page.locator(".hair-colors:not(.detail-tips) [aria-pressed=true]").count(), 1);
  await picker.click();
  await modal.getByRole("slider", { name:"Hue" }).fill("203");
  await modal.getByRole("button", {name:"Cancel"}).click();
  assert.equal(await dye.inputValue(), before);
  await picker.click();
  await modal.getByRole("slider", {name:"Hue"}).fill("192");
  await modal.getByRole("slider", {name:"Saturation"}).fill("72");
  await modal.getByRole("slider", {name:"Brightness"}).fill("68");
  assert.equal(await modal.getByLabel("Hex color").inputValue(), "#3194ad");
  assert.equal(await dye.inputValue(), before);
  await modal.getByRole("button", {name:"Apply"}).click();
  await ready();
  assert.equal(await dye.inputValue(), "#3194ad");
  await page.click("#undo");
  await ready();
  assert.equal(await dye.inputValue(), before);
  await page.click("#redo");
  await ready();
  await tips.fill("19B2D4");
  await tips.press("Enter");
  await ready();
  assert.equal(await tips.inputValue(), "#19b2d4");
  await page.click('[data-tab="Clothes"]');
  await page.locator(".slot-tabs").getByRole("button", {name:"Hats"}).click();
  await page.locator(".hat-grid").getByRole("button", {name:"Feather beret"}).click();
  await ready();
  await page.locator(".dye-tabs").getByRole("button", {name:"Secondary"}).click();
  const trim = page.getByLabel("Custom hat hex color");
  await trim.fill("#342a65");
  await trim.press("Enter");
  await ready();
  await page.click('[data-tab="Face"]');
  const brows = page.locator(".brow-colors");
  const hex = page.getByLabel("Custom eyebrow hex color");
  assert.equal(await hex.inputValue(), "#3194ad");
  assert.equal(await brows.locator("[aria-pressed=true]").innerText(), "Match hair");
  await brows.getByRole("button", {name:"Dark Brown", exact:true}).click();
  await ready();
  assert.equal(await hex.inputValue(), "#4d2f1c");
  await hex.fill("A26439");
  await hex.press("Enter");
  await ready();
  await page.click("#reset");
  await ready();
  assert.equal(await brows.locator("[aria-pressed=true]").innerText(), "Match hair");
  await page.click("#undo");
  await ready();
  assert.equal(await hex.inputValue(), "#a26439");
  const [save] = await Promise.all([page.waitForEvent("download"),page.click("#save")]);
  const buffer = fs.readFileSync(await save.path());
  const project = JSON.parse(buffer);
  assert.deepEqual(project.values, initial.values);
  assert.equal(project.hat, "beret");
  assert.equal(project.hatColors.secondary, "#342a65");
  assert.equal(project.browColor, "#a26439");
  assert.equal(project.hair, "#3194ad");
  assert.equal(project.detailed.tips, "#19b2d4");
  assert.notDeepEqual(project.locks,fromTemplate("mika").locks);
  assert.notDeepEqual(project.wear,fromTemplate("mika").wear);
  await page.click("#home");
  await page.setInputFiles("#file", { name:save.suggestedFilename(),buffer,mimeType:"application/json" });
  await ready();
  await page.click('[data-tab="Hair"]');
  assert.equal(await dye.inputValue(), "#3194ad");
  assert.equal(await tips.inputValue(), "#19b2d4");
  await page.click('[data-tab="Face"]');
  assert.equal(await hex.inputValue(), "#a26439");
  await page.click('[data-tab="Clothes"]');
  await page.locator(".slot-tabs").getByRole("button", {name:"Hats"}).click();
  await page.locator(".dye-tabs").getByRole("button", {name:"Secondary"}).click();
  assert.equal(await trim.inputValue(), "#342a65");
  const { file: vrm, doc } = await exportModel("AnimeDetailed");
  const imported = fs.readFileSync(await vrm.path());
  const metadata = doc.asset.extras.mazatHair;
  assert.equal(metadata.color, "#3194ad");
  assert.equal(metadata.tips, "#19b2d4");
  await page.click("#home");
  await page.click("#saved .remove-recent");
  await page.click("#confirm-remove");
  await page.waitForSelector("#recent", {state:"hidden"});
  console.log("Hair, hats, wardrobe and brow edits, project reopen and export passed");

  // An imported VRM can have a custom tone before any swatch has been
  // selected. The worker still needs the neutral skin texture in that case.
  await page.setInputFiles("#file", { name:vrm.suggestedFilename(), buffer:imported, mimeType:"application/octet-stream" });
  await page.waitForSelector("#export:enabled", {timeout:90000});
  await page.click('[data-tab="Body"]');
  const skin = page.getByLabel("Custom skin color · Hex color", {exact:true});
  await skin.fill("aabbee");
  await skin.press("Enter");
  await page.waitForSelector("#export:enabled", {timeout:90000});
  assert.equal(await skin.inputValue(), "#aabbee");
  await page.click("#home");
  await page.click("#discard");

  // Follow the public guide using the same labels that appear in the editor.
  await page.locator("#gallery .card").first().click();
  await ready();
  await page.click('[data-tab="Hair"]');
  assert.equal(await page.locator(".hair-rack button").count(), 61);
  assert.equal(await page.locator(".hair-rack").getByRole("button",{name:"Bald"}).count(), 1);
  assert.equal(await page.locator("#controls .slot-tabs button").count(), 0);
  await page.click('[data-tab="Clothes"]');
  const pick = async (label, area) => {
    await page.locator(area).getByRole("button", {name:label, exact:true}).first().click();
    await ready();
  };
  await pick("Hair Accessories", ".slot-tabs");
  await pick("Satin bow", "#controls");
  await pick("Left", ".gear-sides");
  await page.locator("details.pair-picker summary").click();
  await pick("Sunwing ornament", "details.pair-picker");
  for (const side of ["Right","Left"]) {
    await pick(side, ".eye-side");
    await page.getByRole("slider", {name:"Accessory size"}).press("End");
    await ready();
  }
  const [paired] = await Promise.all([page.waitForEvent("download"),page.click("#save")]);
  const saved = JSON.parse(fs.readFileSync(await paired.path()));
  const ember = require("../examples/anime.json");
  for (const key of ["headpiece","sides","pairs","headpieceFit","headpiecePairFit"])
    assert.deepEqual(saved[key], ember[key], key);
  assert.deepEqual(saved.wear, initial.wear);
  await exportModel("AnimeDetailed");
  await page.click("#home");
  await page.click("#saved .remove-recent");
  await page.click("#confirm-remove");
  await page.waitForSelector("#recent", {state:"hidden"});
  console.log("Full Anime cuts and the mixed pair in the editing guide passed");
};
