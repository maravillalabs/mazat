# Tactical gear in agent recipes

Return to [character creation](../.agents/skills/create-avatar/SKILL.md) for ordinary wardrobe and export steps. Start with `node tools/create.mjs --find "Tactical Rugged" --slot Tops --body Male` and use the requested body for fitted items. Keep the intended base layers, footwear and accessories in the same `wear` object.

## Head and face

In **Clothes → Hats** choose the helmet, optics and communications. Remove a `headpiece` and its related side and placement fields before selecting a helmet. Set one `hat` for tactical headgear. Helmet IDs are `ach`, `highcut` (headset and mic), `maritime` (open ears), `covered` (camouflage ACH), `flight` (smoked visor) and `riot` (transparent shield). Cloth options are `boonie`, `patrol`, `fieldcap` (tactical baseball cap), `service` (military beret), `watch` (knit cap) and `shemagh`. The three hat colors also control the camouflage on `boonie`, `patrol` and `covered`.

On `ach`, `covered`, `highcut` or `maritime`, add `optics` (`dual`, `quad`, `mono` or `goggles`). Set `opticsRaised` to true for a stowed pose. Choose `comms` independently. Use `headset` with one of these helmets or on its own, `earpiece` with uncovered ears, or `none` to remove the default headset on ACH, covered ACH and high-cut helmets. The flight helmet, riot helmet and shemagh do not accept comms. Both device placements are fixed in the exported VRM.

Use `eyewear` (try `shades` or `ballistic`, or `--list eyewear` for all options) and `covering` (`half`, `skull`, `gas`, `gaiter`, `scarf`) for separate face gear. In **Clothes**, find eyewear under **Face Gear** and the gaiter and scarf under **Neck**. Use `eyewearSide` for `patch`, `medical` or `monocle`. The gas mask includes its own lenses. Raise mounted optics before adding eyewear or a gas mask. Flight and riot helmets have built-in visors, and the shemagh head wrap replaces the covering. Use `eyewearColors` or `coveringColors` with optional primary, secondary and tertiary hex values. For eyewear and the gas mask the secondary color controls lens tint. Set `facePaint` to `camo` or `grime` with optional integer `paintStrength` from 0 to 100 (default 100). For example, `{"body":"Female","hat":"highcut","optics":"dual","opticsRaised":true,"eyewear":"shades","covering":"half","facePaint":"camo","paintStrength":65}`.

## Camouflage and uniforms

Choose a camouflage print per item in the optional `patterns` object, for example `{"Tops-Recon":"tiger","Bottoms-Recon":"tiger","AccessoryBack-Assault":"tiger"}`. `Outerwear-Rain` also supports prints. Set `patterns.hat` for `covered`, `patrol` or `boonie` headwear. The patrol cap defaults to the uniform camouflage. Use `woodland`, `desert`, `desertDigital`, `woodlandDigital`, `urbanDigital`, `arctic`, `tiger` or `fleck`. Omit the key for the original finish. Existing tints still apply over the new pattern. A full custom PNG takes precedence.

Mix `Tops-Recon`, `Bottoms-Recon`, `AccessoryArm-Combat`, `AccessoryLeg-Knee` and `Shoes-ACU` in their matching wear slots. For a coordinated camouflage palette, set the same three tints on both garments, e.g. `Tops-Recon.0.primary`, `Tops-Recon.0.secondary`, and `Tops-Recon.0.tertiary` with matching `Bottoms-Recon.0.*` keys. A whole-material tint recolors the entire print.

Use `Tops-Scout` for a combat shirt, `Tops-Recon` for camouflage or `Tops-Badge` for a buttoned service shirt. Use `InnerTop-Service` for a fitted base tee on either body and tint `InnerTop-Service.layer`. Select `Onepiece-Flier` for a service flight suit in place of both separates. For weather cover choose `Outerwear-Rain` or `Outerwear-Ghillie`. Leave hats off with either hood and use a short hairstyle. The hood follows the head and the mantle stays on the shoulders. Existing projects keep their original uniforms and dyes.

## Armor, belts and packs

Choose one carrier. Use `Outerwear-PlateCarrier` or `Outerwear-LoadedCarrier` over a shirt. For a carrier in the undershirt slot, choose `InnerTop-LinedPlateCarrier` or `InnerTop-LinedLoadedCarrier`. Leave Tops empty to show the entire vest, or try `Tops-Lagoon` for an open shirt. Check fabric clearance with the loaded carrier. The loaded version includes a radio, magazine pouches, a first-aid pouch and a tourniquet. Trouser cuffs tuck into closed footwear automatically.

For lighter kits choose one of `Outerwear-Slick` (minimalist carrier), `Outerwear-ChestRig`, `Outerwear-Police` or `InnerTop-LinedSoftArmor` (concealable vest). These share the one-carrier limit with the plate carriers above. To conceal soft armor, add a closed shirt. For an exposed fit, omit Tops.

The belt, shoulder, side and neck slots are independent of the carrier and gloves. For example, set `wear` to `{"Tops":"Tops-Recon","Bottoms":"Bottoms-Recon","Outerwear":"Outerwear-Slick","AccessoryShoulder":"AccessoryShoulder-Pauldrons","AccessorySide":"AccessorySide-Flank","AccessoryNeck":"AccessoryNeck-Gorget","AccessoryWaist":"AccessoryWaist-Battle"}`. For a police kit pair `Outerwear-Police` with `AccessoryWaist-Duty`. Each accepts primary, secondary and tertiary tints such as `AccessoryWaist-Duty.0.secondary`. Check the silhouette in motion when mixing armor with bulky clothing.

Choose one pack in `wear.AccessoryBack` from `AccessoryBack-Assault`, `AccessoryBack-Rucksack` and `AccessoryBack-Medical`. For a bedroll, add `"AccessoryRoll":"AccessoryRoll-Mat"` alongside the pack. In the editor, select a backpack under Packs and enable Rolled sleeping mat. Use the material selector to dye either part. In a project file, include both explicitly. Use `"AccessoryBand":"AccessoryBand-Band"` for an armband that defaults to the left and works with gloves and `"AccessoryNeck":"AccessoryNeck-Tags"` for dog tags in place of neck armor. Each item has three fabric tints. Use [wearer-relative sides](accessories.md) on compatible gear. For a right armband add `"sides":{"AccessoryBand":"right"}` outside `wear`.

## Matching trousers and boots

The three lined vests include a black tank. Choose `Bottoms-Field` for field cargo trousers, `Bottoms-Recon` for gathered uniform cuffs with camouflage or `Bottoms-Patrol` for patrol trousers. Each takes three fabric tints. Match `Tops-Recon` and `Bottoms-Recon` with the same print and palette. For a police uniform pair `Bottoms-Patrol` with `Outerwear-Police`, `AccessoryWaist-Duty` and `Shoes-Duty`. The black duty boots use `Shoes-Duty.0.primary` for leather and soles, `.secondary` for the padded panels and laces, and `.tertiary` for metal hardware.
