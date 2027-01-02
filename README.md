# Inventory Reimagined — GM and Player Guide

**Version 1.2.0**  
**Verified with:** Foundry VTT **14.371** and D&D5e **6.1.2**. Newer D&D5e versions are accepted while they still provide what the module needs.

An alternative presentation for the **Character Panel** and the **Inventory** tab of the native D&D5e character sheet. It does not modify the game system's files, and it does not replace the Features, Spells, Details, or Effects tabs. Every Item remains the same document on the Actor.

> Back up your world before installing or updating.

## GM settings

Go to **Game Settings → Configure Settings → Module Settings** and adjust the Inventory Reimagined options:

| Setting | Default | How to use it |
|---|---:|---|
| Enable inventory skin (client) | On (per client) | Shows or hides the skin after you reload and reopen the sheet. |
| Kg of carrying capacity per reference slot (GM) | 2 kg | Choose the 1, 2, or 5 kg preset, or Custom. This is a visual reference, not a weight per Item. |
| Custom kg per reference slot (GM) | 2 kg | Used only when the Custom preset is selected. |
| Spare empty cells (GM) | 10 | Sets how many extra empty cells are shown. It is not a limit. |

The number of reference slots is `floor(Actor maximum capacity in kg / kg per slot)`. Maximum capacity comes from D&D5e; imperial units are converted using the system's own constant.

## Installation

### From the manifest URL

1. On the Foundry setup screen, open **Add-on Modules → Install Module**.
2. Paste this address into **Manifest URL** and click **Install**:

   `https://raw.githubusercontent.com/hammer-PvP/Inventory-Reimagined/main/module.json`

3. Open your world, go to **Game Settings → Manage Modules**, and enable **Inventory Reimagined**.

### Manually

1. Download **`inventory-reimagined.zip`** from the [1.2.0 release](https://github.com/hammer-PvP/Inventory-Reimagined/releases/tag/1.2.0).
2. Extract its contents into `FoundryVTT/Data/modules/inventory-reimagined/`, so that the manifest is at `Data/modules/inventory-reimagined/module.json`.
3. Restart Foundry, open **Game Settings → Manage Modules**, and enable **Inventory Reimagined**.

Use the **native** D&D5e character sheet (6.1.2 or later) or the **Tidy 5e Sheets** character sheet (15.3.0 or later). Each character gets the layout of the sheet it is opened with. Other sheets are not supported.

To return to the original layout, turn off **Enable inventory skin** in **Module Settings** and reload. Disabling the module does not delete or migrate any items.

**Optional compatibility:** DAS Core, DAS Combat UI, and Tidy 5e Sheets. None of them is required to use Inventory Reimagined.

## Tidy 5e Sheets

Characters that use the Tidy 5e character sheet get the same equipment panel and grid, drawn with the colors of the Tidy theme in use. The rest of the Tidy sheet does not change.

- **Equipment tab (sidebar):** the 20 slots over the character's portrait, both Weapon Sets, and the Weapon Attack / Spellcasting summary. It opens with the sheet the first time; choosing Favorites or Skills & Traits replaces it, and Tidy's own button collapses the sidebar. HP, Armor Class, and Death Saves stay in Tidy's header.
- **Inventory tab:** a general **Inventory** section followed by one section per container. Click a section's title to collapse it. The **Grid / List** buttons in Tidy's bar switch between the grid and Tidy's own list.
- **Kept from Tidy:** search, filters, encumbrance, attunement, currency, Favorites, pins, and the right-click menu. In the grid, the sort button offers the module's sort modes; in the list, it is Tidy's.
- Slots, Weapon Sets, containers, and the DAS integration follow the same rules as on the native sheet, and the saved positions are shared by both.

If the sidebar tabs of a world or character were already customized in Tidy, a new tab is not added automatically: turn on **Equipment** in Tidy's sidebar tab settings (the gear next to the tabs, with the sheet unlocked). While it is off, equipped items are shown in the grid.

The integration uses Tidy's public API. If a future Tidy version stops providing what the module needs, the Tidy sheet is left unchanged and the browser console says what is missing.

## Languages

The module is in **English** by default. When Foundry's language is set to **Português (Brasil)**, its settings, notices, tooltips, and inventory text appear in Brazilian Portuguese; the short labels on the Character Panel stay in English. Every other language falls back to English. The documentation is in English only.

## Initial review for the GM

The **first time the module is activated in each world**, the GM (and only the GM) sees a window asking them to review existing equipment. Check weapons, shields, Weapon Sets, and Equipped/Attuned states, especially in worlds where DAS or other extensions were already in use. Clicking **Understood** saves the confirmation in the world settings and **the window does not appear again**. If you close the window without confirming, the reminder can appear in another session.

**The notice does not run a migration, unequip anything, end attunement, or create or delete Items.** If a duplicate shield is left over from before, work out which one is legitimate before deleting the other.

## Equipment drop protection

Only explicit destinations change an Item: Paper Doll slots, the Main Inventory, bags, container icons, Favorites, and the Native List. Dropping one of the character's items anywhere else on the sheet (portrait, gaps between slots, sidebar, header, search bar) **does nothing**. Physical items from outside the sheet are also not created when dropped on the Paper Doll, sidebar, or header; drop them on the Main Inventory instead.

Dragging uses the same controller as D&D5e, so the system recognizes a move within the same Actor rather than a copy. A diagnostic is still written to the console if a new Item ID appears during an equipment swap. No Item is ever removed automatically.

## Character Panel

The original header keeps the **character name, class, level, XP, and native controls**, without duplicating them in the sidebar. The module does not change the header's height, geometry, grid, or typography. Only the sidebar uses the free space below the name and class, and it moves back automatically when that text needs more room. The editable name field remains native.

The sidebar order is **Paper Doll → Weapon Sets (at the foot of the portrait) → compact Weapon Attack / Spellcasting summary → Character Details**. The portrait remains the full background, and the 20 slots keep their positions. The original Initiative, Speed, Proficiency, Armor Class, Exhaustion, Death Saves, HP, Temporary HP, and Hit Dice data appears in Character Details, **below the Paper Doll**, using the same D&D5e controls (these are not duplicated fields).

### Portrait size

Use an image of **900 × 1500 px (3:5, vertical)**, in WebP, PNG, or JPG. Larger images work as long as they keep the same proportion. Any other shape fills the panel from the top, and what does not fit is cropped; use **Adjust image** below to choose what is shown.

- Keep the face in the upper part and the character in the middle half of the width: the slots cover both sides, and the Weapon Sets cover the base.
- The Tidy 5e sidebar is narrower and crops a little of each side of the same image.
- `modules/inventory-reimagined/assets/portrait-template.png` is a transparent guide at this size. Place it as a layer over the artwork in an image editor, and hide it before exporting.

A character that still has the default Foundry or D&D5e picture shows a **placeholder figure** at this size. Whoever can edit the character also sees the recommended size on it. The placeholder is display only and never changes the character's image or token. On the native sheet, in edit mode, click it to choose an image.

### Adjust image

Hover over the Paper Doll and click the **crop button** next to the right column. It is available to whoever can edit the character, once the character has an image of its own.

- **Move:** drag the image, or use the arrow keys.
- **Zoom:** scroll, use the slider, or press `+` and `-`. The maximum is 4×.
- **Fit** shows the whole image; **Fill** returns to the default position.
- **Save** keeps the position on the character, for every player and on both sheets. **Cancel** or `Esc` discards it.

The slots stay faintly visible while you adjust, to show what they cover. Only the display changes: the image file, the character's image, and the token stay as they are. If the character gets another image, it starts in the default position. On the native sheet, the token picture shown with D&D5e's own Portrait / Token switch has a separate position.

### Three regions and scrolling

The window has **three regions**: (1) the fixed native header, (2) the Paper Doll/Combat/Character Details sidebar, which scrolls independently and fades at the top, and (3) the main content, which scrolls independently for Details, Inventory, Features, and Spells. Both scrolling areas pass beneath the header, with no pop-ups or extra screens. The original **Collapse Sidebar** button expands the main area over the sidebar; the sidebar column does not move outside the window. When you expand it again, its scroll position is preserved.

On the Details tab, **Ability Scores, Skills, and Saving Throws remain native components**. The six Ability Scores **stay fixed at the top with their full native clickable area**, while Skills and Saving Throws scroll beneath them. Inventory Reimagined does not move, clip, or recreate the Ability Scores. The native window header controls (drag, close, edit, Toggle Controls, and copy UUID) remain accessible. The other tabs remain native, except Inventory, which offers the module's Grid and the Native List.

The lower slots are never removed or clipped; in smaller windows, just scroll the sidebar. With a long inventory, players can browse their Bags on the right without losing sight of the equipment slots on the left.

The columns contain, in order:

| Left | Right |
|---|---|
| Head | Hands |
| Neck | Waist |
| Shoulders | Legs |
| Back / Cloak | Feet |
| Chest | Ring 1 |
| Clothes 2 / Tabard | Ring 2 |
| Clothes | Trinket 1 |
| Wrists | Trinket 2 |

Below the portrait: **Main Hand 1 / Off Hand 1 / Main Hand 2 / Off Hand 2**. Empty placeholders are grayscale **Foundry Core** icons; the A/B variant is fixed per character, and there are no placeholder settings. A hand reserved by a Two-Handed weapon shows `2H`.

### Equipping and moving items

- **Drag** an Item from the Main Inventory or a bag onto a body slot. If the slot is occupied, the existing item is unequipped, subject to document permissions. The new Item keeps its identity.
- **Drag an Item from a slot** back to the Main Inventory to unequip it, or to another slot to move or swap it. Between slots, the destination must be eligible; in a swap, both items must fit, otherwise nothing changes.
- **Eligibility:** the D&D5e type decides first (armor on the chest, rings in ring slots, weapons and shields in Weapon Sets), then the item's name. An unrecognized item can go in any non-weapon slot.
- **Right-click** an occupied slot to open the native D&D5e menu. **Unequip** frees the slot. On a weapon in the inactive set, **Equip** activates that set; to remove the weapon from the set, drag it to the Grid.
- Equipment shown in the slots no longer takes up a duplicate card in the Grid; the **Native List** remains complete.
- The visual position is saved in Inventory Reimagined flags. This visual association **does not create** a new Item or change how D&D5e defines its properties.

### Weapon Sets

- Click **SET 1** or **SET 2** below the weapons to choose the active set.
- Only the active set is mechanically equipped. Shields left in the inactive set should be unequipped, which prevents unintended AC bonuses.
- Weapons with the mandatory `Two-Handed` property reserve the off hand. `Versatile` weapons can be used alongside a shield. Choosing the roll mode or Activity is up to D&D5e or DAS, depending on your setup; the module does not edit the original damage.
- **Weapon Attack (left half):** shows only the **Hit** bonus and **Damage** formula of the first attack Activity of the weapon in the active set, when available. The full name is in the tooltip; click the summary to use the item's native workflow. Switching between Set 1 and Set 2 updates the summary.
- **Spellcasting (right half):** shows the **Spell Attack** and **Save DC** derived from the Actor's spellcasting classes and, where applicable, its native spell attributes. For multiclass characters, the highest Attack and the highest DC may come from different sources; the tooltip identifies the source. Without a spellcasting source, it shows dashes instead of inventing values. Situational bonuses on individual Activities may differ from the summary.

**With DAS Combat UI active:** Inventory Reimagined reads the DAS Weapon Sets. When the DAS bar is showing the same Actor, it uses `bar.setWeaponSlot` and `bar.selectWeaponSet`. **If there is no token in the Scene, no token is selected, or the bar is showing another Actor**, Inventory Reimagined uses an adapter that imports functions exported by DAS itself at runtime and applies the operation **to the sheet's Actor**. The Actor always comes from the sheet, never from the Scene selection. Drags that start in the DAS UI are recognized when they carry the expected payload. DAS is neither copied nor modified.

**Note:** the fallback adapter relies on internal exports of DAS Combat UI, not on a stable public API for changing a given Actor. It does not depend on the DAS version number: when it loads, it checks that the functions it needs exist and follow the expected weapon rules. If a DAS release changes them, the operation is refused and the browser console says what changed.

**Without DAS:** two independent sets are stored by Inventory Reimagined, and `system.equipped` states are switched through normal D&D5e document operations. In both cases, items in inactive sets remain visible in the panel.

## Inventory tab: Grid / Native List

Visual order: **encumbrance and native containers → Attunement counter → Search/Sort/view toggle → Favorites → Main Inventory → Bags & Containers at the bottom**.

- **Grid:** the main inventory as square tiles with the original image, a rarity border, quantity, uses, a green star when equipped, and a golden asterisk when attuned.
- **Native List:** the original D&D5e list, with its columns, actions, attacks, and detailed data. Only the **Main Inventory** presentation changes. Favorites and Bags & Containers stay in the same place in both modes.
- The **Search / Sort / view toggle** bar is the same in both modes. In the Native List, the bar's search and the native search stay synchronized, and the bar's **Sort** is disabled because the list uses native sorting. In the Grid, the sort modes are **Manual**, Name, Quantity, Rarity, Weight, and Value.
- **Manual:** drag an Item to an empty or occupied cell. The position is saved in flags; the document is not recreated. If you are filtering, clear the search before rearranging.
- The number of **reference slots** is calculated from the Actor's maximum carrying capacity, at **2 kg / slot** by default and **always rounded down**. The value shown (for example, `55/60`) is only a visual indicator, **not a limit on what can be received**: players can still add items beyond it. Total weight and Encumbrance are still calculated by D&D5e.
- By default the Grid shows **all existing items + 10 empty cells**, without drawing every reference slot. A manual position further away also remains accessible.
- In **Game Settings → Configure Settings → Module Settings → Inventory Reimagined**, the GM can choose **1, 2, or 5 kg/slot** or a **Custom** value, as well as the number of spare empty cells (**5–30**, default 10).
- Temporary Strength, size, and other effects that change the Actor's maximum capacity are reflected once the game system updates the derived value; a change in the counter never deletes or moves anything.
- The legacy **1,000** setting is only a technical buffer for compatibility with and migration of older inventories. It is not shown as the character's capacity and does not cap the number of items.

## Favorites

Favorites is the **original D&D5e shortcut bar**, repositioned above the Main Inventory. When you drop an Item on it from a bag or the Grid, the Item **stays where it was**: only a native shortcut is added. Removing a Favorite does not delete the Item. Existing favorites for spells, resources, and Activities remain under the system's control.

## Bags & Containers

Each `container` Item gets its own expandable section at the bottom. There is no new limit on the number of bags, equipping them does not affect how they are displayed, and their capacity, weight, and nesting still follow the native rules.

- **From a bag to Favorites:** creates a shortcut without removing the Item from the bag.
- **From a bag to the Main Inventory:** changes the native `system.container` relationship and keeps the Item.
- **From a bag to another container:** passes the move through document validation, including permission to reveal the destination's contents.
- **From a bag to a body slot:** equips the Item through the sheet's workflow, when allowed.
- **Click:** uses the native item/Activity when available; otherwise opens its details.
- **Right-click:** opens the native D&D5e menu. **↗** opens the container's native sheet.
- **Clicking a container icon in the upper area:** expands and scrolls to its **Grid section** at the bottom instead of opening the native list directly.
- **Collapsed bag:** dragging an Item onto its header stores the Item inside without expanding the bag.
- **Quivers and other quantity-based containers:** the meter uses the document's current capacity (`system.computeCapacity()`); if the GM changes 20 to 40, the display follows. Ten stacks of two arrows are ten visual cells but count as twenty units.
- **Weight-based containers:** show the weight values provided by the system, without automatically converting weight into a number of cells.
- **Volume-based containers:** nominal volume is shown when available. Because D&D5e does not provide a reliable individual volume for every item, the module **does not make up its own volume validation**.

The Grid only intercepts moves within the **same Actor**. External drops (Item Piles, another sheet, a compendium) follow the native path.

## Attunement

On cards and slots: a **green ✦** on the left corner means Equipped; a **golden ✶** on the right corner means Attuned. The two markers are independent.

The **✶ Attunement current/maximum counter** is at the top of the Inventory tab and is derived from the Actor. To attune or end attunement, use **Attune / Unattune** in the Item's native menu; D&D5e rules apply. Equipping an item does not attune it automatically, and unequipping it does not end attunement automatically.

## Menus, tooltips, and Activities

Right-clicking Grid cards, items in bags, or occupied slots opens the **native D&D5e menu**, including options added by other modules such as DAS. The only option removed is **Expand**, which applies only to Native List rows and is still available there. Hovering over an item shows the **native tooltip**. Clicking an item keeps its native use; effects, rolls, and consumption belong to the game system and the modules responsible for them.

## Safety and known limitations

- The module does not install or modify DAS, Item Piles, or D&D5e. It does not use GM sockets or privileged updates to equip other Actors.
- It has no trading system or migrator of its own and does not restrict play by number of slots. The 1,000 reference is not a limit, and the visual count never forces an overflow.
- Choosing the `Versatile` mode during an attack is still left to the Activity or DAS. The module does not apply its own damage modifier.
- Nested items are shown up to five levels deep, matching the D&D5e container depth limit.
- Dragging uses HTML5 drag and drop; a 300 ms long-press timer is not implemented yet.
- If another module blocks a write through hooks or permissions, the operation may be refused. Inventory Reimagined does not try to bypass that protection.
- **DAS compatibility:** when the DAS bar is not showing the Actor, the integration depends on functions exported by DAS (checked with the code of 0.45.0 and 0.46.0). If a release removes or changes them, the operation is refused for safety; the module does not simulate a token or alter the DAS installation.

## Reporting bugs

Open an issue at https://github.com/hammer-PvP/Inventory-Reimagined/issues and include your Foundry build, D&D5e version, DAS Core/Combat UI and Item Piles versions, a description of the move (source → destination), whether you have Owner permission on the Actor, the expected result, and the F12 console log. Reproduce the problem on a copy of the Actor so you do not alter campaign characters.

## Credits

The module uses **path references** to Foundry Core assets and does not redistribute them. The Grid is an original interface inspired by the visual layout of the Item Piles Vault; it does not copy source code or artwork from that module.

Repository: https://github.com/hammer-PvP/Inventory-Reimagined
