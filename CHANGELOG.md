# Changelog — Inventory Reimagined

## v1.2.0 — 2027-01-02

- **Portrait placeholder:** a character that still has the default Foundry or D&D5e picture now shows an adventurer figure in the Paper Doll, drawn at the size of the panel, on both the native and the Tidy 5e sheets. It is display only: the character's image and token are not changed, and it disappears as soon as an image is chosen.
- **Adjust image:** the button that appears over the picture in the Paper Doll opens an adjustment mode to zoom, move, and fit an image of any size or shape. The position is saved per character and seen by everyone. The image file, the character's image, and the token are not changed.
- **Image size for GMs:** while the placeholder is shown, whoever can edit the character also sees the recommended size, **900 × 1500 px (3:5)**. The module includes `assets/portrait-template.png`, a guide with the areas covered by the slots.

## v1.1.0 — 2026-12-31

- **Tidy 5e Sheets:** characters that use the Tidy 5e character sheet now have an **Equipment** sidebar tab with the slots, Weapon Sets, and combat summary, and an icon grid in the Inventory tab with one section per container. The layout follows the Tidy theme and keeps Tidy's search, filters, encumbrance, attunement, currency, and item list.
- **DAS on the Tidy sheet:** Weapon Sets use the same integration as on the native sheet.
- **Native D&D5e sheet:** no changes.

## v1.0.0 — 2026-12-30

First stable release.

- **Weapon swaps without a token:** work again with DAS Combat UI 0.46.0. The integration no longer requires an exact DAS version; it checks that the functions it needs exist and follow the expected weapon rules.
- **D&D5e versions:** the module is no longer disabled by the system version number alone. It checks the features it uses and leaves the native sheet unchanged if one is missing.
- **Missing items in the Grid:** an item whose container no longer exists now appears in the Main Inventory, as it already did in the Native List.
- **Languages:** notices, tooltips, slot names, setting presets, and inventory text now follow Foundry's language. English is the default; Brazilian Portuguese is used when Foundry is set to it.
- **Download link:** the manifest now points to the ZIP of its own version instead of the latest release.

## v0.2.3 — 2026-12-27

- **Duplication fixed:** dropping an item from the Grid, a bag, or a slot outside a valid destination no longer creates a copy or increases the quantity of consumables. Dragging now uses the D&D5e controller, and drops without a destination are cancelled across the whole sheet.
- **Container icon:** dropping a Grid item on a bag's icon at the top of the tab moves the item instead of copying it.
- **Item stuck in its old slot:** the previous position is now actually cleared when an item is moved or unequipped. Sheets that were already affected show the item in the correct slot again, with no migration. The same fix clears the shield that was still drawn after equipping a two-handed weapon without DAS.
- **Eligible slots:** body slots validate the item by its D&D5e type and then by its name (whole words). Swaps between slots only happen when both items fit.
- **Inventory bar:** the Native List/Grid button keeps the same place and size in both modes, with the correct label after the sheet redraws. Search works in both modes, synchronized with the native search.
- **Attunement counter:** stays above the bar after sheet updates.
- **Armor Class tooltip:** hovering over the shield shows the native D&D5e breakdown again (base, armor, shield, modifiers, and total). The shield was displayed but did not receive the pointer.
- **Native menu and tooltip** in the Grid, bags, and slots. The module's own menu and titles were removed. `Expand` is hidden only outside the Native List.

## v0.2.2 — Release Candidate (RC) — 2026-12-22

- **Targeted Ability Scores fix:** removed the synchronization introduced in v0.2.1 that applied `translateY` and `clip-path` to the native STR/DEX/CON/INT/WIS/CHA panel. The six abilities stay fixed with their full clickable area; the Details tab content still scrolls beneath them.
- **Layer control:** only the native `window-header` is prioritized over the sheet's visual overlay, restoring the click targets for Close Window, Edit, Toggle Controls, and Copy UUID, as well as the free area used to drag the window. The Ability Scores area stays above the scrolling content without blocking other parts of the sheet.
- **No new features:** the Paper Doll, 20 slots, Weapon Sets, optional DAS, Inventory Grid/Native List, Bags, Favorites, Attunement, and the two scrolling areas were preserved from v0.2.1.

## v0.2.1 — 2026-12-22

- **Recovery base:** rebuilt directly on the v0.1.5 source provided by the project. The original inventory, Weapon Sets, DAS, Bags, Favorites, Attunement, drag-and-drop, and integrity-check routines were kept, without importing the floating portal from v0.2.0.
- **Three-region layout:** **fixed native** header; sidebar **native in the DOM** with its own scrolling and a top fade; tab content with independent scrolling. There is no additional window and no copy of any Item or component.
- **Collapse Sidebar:** the original D&D5e button still uses `toggleSidebar`; when collapsed, the central region expands over the sidebar, which stops showing content and a scrollbar and stops receiving clicks. When it is reopened, the sidebar's scroll position is preserved.
- **Paper Doll:** stays at the top of the sidebar, moving up only within the free space between the header text and the area below. Weapon Sets, the compact Weapon/Spellcasting summary, and Character Details remain underneath.
- **Central area:** removed the global changes to header height, grid, and typography made in v0.1.5. Ability Scores, Skills, and Saving Throws keep their native components; the Ability Scores visually follow the central area's scrolling so they do not float over it.

## v0.1.5 — 2026-12-22

- **Character Panel:** Paper Doll and the 20 slots at the top of the sidebar, Weapon Sets at the base of the portrait, the combat summary below, and Character Details (native fields) at the end, preserving editing and rolls.
- **Adaptive header:** native upper area reduced responsively, with name → class → Paper Doll spacing that respects long titles and multiclass characters.
- **Combat summary:** two compact halves: Hit/Damage for the weapon in the active set, and the highest Spell Attack/Save DC derived from the available native sources, with source tooltips; no invented formulas.
- **Initial GM notice:** a single confirmation per world recommending a review of existing equipment and attunements; no automatic update, deletion, or cleanup of Items.
- **Integrity protection:** early interception of drops aimed at equipment slots, blocking of identical simultaneous drop operations, and a diagnostic if a new Item document unexpectedly appears during a swap. It does not automatically delete suspicious documents.

## v0.1.4 — 2026-12-22

- **DAS without a token:** new optional per-Actor adapter for Weapon Sets. Equipping, replacing, or switching sets through Inventory Reimagined does not require a selected token or an active character in the DAS Combat UI 0.45.0 bar.
- **Compatibility:** when the DAS bar controls the same Actor, the public API flow is kept; otherwise, the original functions exported by DAS 0.45.0 are imported at runtime to apply the change directly to the sheet's Actor, respecting locks.
- **Integrity:** operations serialized per Actor, ownership checks, use of existing Item IDs, and an attempted layout rollback when the native update fails. The adapter does not create any Item.
- **Optional DAS:** without DAS, the native Inventory Reimagined controller remains independent.

**Limitation:** integration tested specifically with DAS Combat UI 0.45.0; its internal API is not a stable public contract.

## v0.1.3 — 2026-12-22

- **Main Inventory:** reference slot counter based on native maximum capacity, configurable ratio (1/2/5 kg or custom; 2 kg by default), `Math.floor`, and recalculation after Actor changes; the number of cells does not limit receiving items.
- **Compact Grid:** existing items + a configurable margin of empty cells (10 by default), preserving manual positions further away; the old 1,000 remains as a legacy technical reference, not as normal capacity.
- **Bags:** drop on the header of a collapsed container, movement between bag ↔ Main Inventory / Native List, the original Item kept with native `system.container`, and Favorites as a destination without transferring the Item.
- **Container navigation:** clicking a bag's icon in the upper area expands and locates its own Grid; the native sheet is available through the details control.
- **Quivers and special capacities:** reads the native `computeCapacity()` (unit quantity, weight, nominal volume capacity) with no hardcoded value; does not invent a volume per Item.
- **Weapon Sets:** adjustments to movement and to drag source data coming from DAS; swapping a Two-Handed weapon with a shield, preserving the native `system.equipped` update in the mode without DAS.
- **Sorting:** weight converted to the configured unit and monetary value normalized before comparing stacks.

**Known limitation:** DAS Combat UI 0.45.0 does not offer a public API for writing the Weapon Sets of an arbitrary Actor; with another Actor shown in the bar, the operation is refused. Two-way integration that does not depend on the bar is still pending.

## v0.1.2 — 2026-12-22

- Character Panel: 20 approved slots, visual icons per Actor, four hands in the order sword/shield, sword/shield.
- Equipping by drop, replacement, dragging to the Main Inventory, slot context menu, equipped and attuned states.
- Weapon Sets: standalone native controller when DAS is absent; optional integration with the DAS Combat UI public API when the same Actor is controlled. Inactive sets remain visible.
- The mandatory Two-Handed rule reserves the off hand and unequips the replaced shield; Versatile can coexist with a shield.
- Inventory reorganization: independent Grid with global sorting and persistent manual cells, plus the original D&D5e Native List as an alternative.
- Compact Favorites in both modes, and direct Item drops from bags without removing the document.
- Bags & Containers: interactive cards shared with the Grid, native drag and drop within the Actor, context menu, and use/inspection.
- Attunement: golden symbol, green equipped star, derived counter, and confirm/end actions in the menu.
- Visual summary of active attack Activities (Hit/Damage when available in the game system).
- AC/Exhaustion/Death Saves: layout refinement; borders with ~25% more rarity glow intensity.
- README rewritten as a GM and player manual; manifest ready for a GitHub release.

## v0.1.1 — 2026-12-22

- 20 character slots and initial dragging onto an empty slot with a native `system.equipped` update.
- Character Details and indicators reorganized. Compact Favorites in the Grid, with the Native List as the initial fallback.

## v0.1.0 — 2026-12-22

- First integration skin, Character Panel, and Inventory Grid with Bags & Containers as a visual preview.
