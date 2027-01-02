/**
 * Inventory Reimagined — v1.2.0.
 * Verified with D&D5e 6.1.2 / Foundry VTT 14.371. No third-party code is bundled.
 * Actor and embedded Item documents remain the source of truth.
 */
import { referenceSlots, visibleCellCount, wouldNestContainerInItself, dasSourceSlot, allowedSlots } from "./inventory-rules.mjs";
import { loadDASActorBridge, cachedDASActorBridge } from "./das-actor-bridge.mjs";
import { mountSplitLayout, releaseSplitLayout } from "./split-layout.mjs";
import { connectTidySheet } from "./tidy-sheet.mjs";
import { createPortraitFraming } from "./portrait-frame.mjs";
const MODULE_ID = "inventory-reimagined";
const log = (...args) => console.info(`[${MODULE_ID}]`, ...args);
const states = new WeakMap();
const activeApps = new Set();
const refreshScheduled = new WeakSet();
const guardedSheetRoots = new WeakSet();
const pendingEquipmentDrops = new Set();
let curations = null;
const SLOT_COLUMNS = {
  // Character-panel layout: 8 slots per column, 4 weapons along the bottom.
  left: ["head", "neck", "shoulders", "back", "chest", "clothes2", "clothes", "wrists"],
  right: ["hands", "waist", "legs", "feet", "ring1", "ring2", "trinket1", "trinket2"],
  weapons: ["mainhand:1", "offhand:1", "mainhand:2", "offhand:2"]
};
const ALL_SLOTS = [...SLOT_COLUMNS.left, ...SLOT_COLUMNS.right, ...SLOT_COLUMNS.weapons];
const EQUIPMENT_FLAG = "equipmentSlots";
const PORTRAIT_PLACEHOLDER = `modules/${MODULE_ID}/assets/portrait-placeholder.webp`;
const PORTRAIT_SIZE = "900 × 1500 px (3:5)";
const RARITIES = { common: "#979ba0", uncommon: "#55a777", rare: "#488ccd", veryRare: "#9b6bca", legendary: "#dca35e", artifact: "#bd954d" };
const rarityRank = { common: 0, uncommon: 1, rare: 2, veryRare: 3, legendary: 4, artifact: 5 };
const local = (key, data) => data ? game.i18n.format(`IR.${key}`, data) : game.i18n.localize(`IR.${key}`);

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "enabled", {
    name: "IR.Enabled", hint: "IR.EnabledHint", scope: "client", config: true,
    type: Boolean, default: true, requiresReload: true
  });
  // Legacy mainCapacity is preserved for worlds that already saved it, but
  // intentionally NOT exposed or enforced. 1000 was only a migration buffer.
  game.settings.register(MODULE_ID, "mainCapacity", {
    name: "IR.SlotsSettings", hint: "IR.SlotsHint", scope: "world", config: false,
    type: Number, default: 1000, range: { min: 1, max: 10000, step: 1 }
  });
  game.settings.register(MODULE_ID, "kgPerSlotPreset", {
    name: "IR.KgPerSlotPreset", hint: "IR.KgPerSlotHint", scope: "world", config: true,
    type: String, default: "2", choices: {
      "1": "IR.KgPreset1", "2": "IR.KgPreset2", "5": "IR.KgPreset5", "custom": "IR.KgPresetCustom"
    }
  });
  game.settings.register(MODULE_ID, "customKgPerSlot", {
    name: "IR.CustomKgPerSlot", hint: "IR.CustomKgPerSlotHint", scope: "world", config: true,
    type: Number, default: 2, range: { min: 0.1, max: 100, step: 0.1 }
  });
  game.settings.register(MODULE_ID, "emptyMargin", {
    name: "IR.EmptyMargin", hint: "IR.EmptyMarginHint", scope: "world", config: true,
    type: Number, default: 10, range: { min: 5, max: 30, step: 1 }
  });
  // World-scoped acknowledgment: advisory only, never migrates or unequips an Actor.
  game.settings.register(MODULE_ID, "initialEquipmentReviewAcknowledged", {
    name: "Initial Equipment Review Acknowledged", scope: "world", config: false,
    type: Boolean, default: false
  });
});

Hooks.once("ready", async () => {
  if (game.system.id !== "dnd5e") return;
  const missing = missingSystemFeatures();
  if (missing.length) {
    console.warn(`[${MODULE_ID}] D&D5e ${game.system.version} does not provide: ${missing.join(", ")}. The native sheet is left unchanged.`);
    return;
  }
  try {
    const response = await fetch(`modules/${MODULE_ID}/data/placeholders.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    curations = await response.json();
    // Actor-scoped bridge is optional: loading DAS never requires a token.
    if (game.modules.get("darsh-dnd-ui")?.active) {
      loadDASActorBridge().then(() => {
        // An already open sheet may have rendered before DAS modules loaded.
        // Refresh its slots from the actor-scoped DAS layout, not local flags.
        for (const app of activeApps) {
          const root = rootOf(app);
          if (root?.isConnected) refreshSheet(app, root);
        }
      }).catch(error => console.warn(`[${MODULE_ID}] DAS actor integration unavailable`, error));
    }
    log("D&D5e native-first skin ready; Foundry", game.version);
  } catch (error) {
    console.error(`[${MODULE_ID}] Could not load curated slot images`, error);
    curations = { slots: {} };
  }
  // The safety notice must not depend on successfully loading placeholder assets.
  if (game.user?.isGM) void showFirstGMEquipmentReview();
});

/** Compatibility depends on what D&D5e provides, not on its version. isTarget() checks the sheet itself. */
function missingSystemFeatures() {
  const DragDrop = CONFIG.ux?.DragDrop;
  return Object.entries({
    "applications.ContextMenu5e": typeof globalThis.dnd5e?.applications?.ContextMenu5e === "function",
    "DragDrop controller": typeof DragDrop?.prototype?._handleDragStart === "function"
      && typeof DragDrop?.prototype?._handleDragEnd === "function",
    "weightUnits.kg": !!CONFIG.DND5E?.weightUnits?.kg
  }).filter(([, available]) => !available).map(([name]) => name);
}

// One-time GM notice. Never change existing Equipped/Attuned flags on activation.
async function showFirstGMEquipmentReview() {
  if (game.settings.get(MODULE_ID, "initialEquipmentReviewAcknowledged")) return;
  const DialogV2 = foundry.applications?.api?.DialogV2;
  if (!DialogV2?.prompt) return;
  try {
    const acknowledged = await DialogV2.prompt({
      window: { title: local("ReviewTitle") }, content: local("ReviewBody"),
      ok: { label: local("ReviewConfirm"), callback: () => true }, rejectClose: false
    });
    if (acknowledged === true && game.user?.isGM)
      await game.settings.set(MODULE_ID, "initialEquipmentReviewAcknowledged", true);
  } catch (error) {
    console.warn(`[${MODULE_ID}] Initial review reminder could not be displayed`, error);
  }
}

// A single generic V2 hook avoids replacing the D&D5e sheet class or its PARTS.
Hooks.on("renderApplicationV2", app => {
  if (!game.settings?.get || !game.settings.get(MODULE_ID, "enabled")) return;
  if (game.system?.id !== "dnd5e" || missingSystemFeatures().length) return;
  requestAnimationFrame(() => {
    try { mount(app); }
    catch (error) { console.error(`[${MODULE_ID}] non-fatal sheet integration error`, error); }
  });
});

function rootOf(app) {
  const el = app?.element;
  return el instanceof HTMLElement ? el : el?.[0] instanceof HTMLElement ? el[0] : null;
}

function isTarget(app, root) {
  return app?.actor?.type === "character"
    && root?.classList.contains("dnd5e2")
    && root?.classList.contains("character")
    && !!root.querySelector(".sheet-body .sidebar .card")
    && !!root.querySelector('.tab[data-tab="inventory"]');
}

function mount(app) {
  const root = rootOf(app);
  if (!isTarget(app, root)) return;
  let state = states.get(app);
  if (!state) {
    state = { mode: "grid", sort: "manual", search: "", favorites: null, collapsedBags: new Set() };
    states.set(app, state);
  }
  root.classList.add("ir-enhanced");
  // The root survives partial renders, so every sheet-wide listener is bound once.
  if (!guardedSheetRoots.has(root)) {
    guardedSheetRoots.add(root);
    // Capture phase: runs before the native ApplicationV2 Item drop handler.
    root.addEventListener("drop", event => guardDrop(app, root, event), true);
    bindNativeItemMenu(app, root);
  }
  activeApps.add(app);
  mountSidebar(app, root, state);
  mountSplitLayout(root);
  mountInventory(app, root, state);
}

const PHYSICAL_TYPES = new Set(["weapon", "equipment", "consumable", "loot", "tool", "container"]);
// Areas with their own drop handler: Main Inventory, bags and Favorites.
const DROP_AREAS = ".ir-main-grid, .ir-bag-grid, .ir-bag-header, .ir-favorites-host";
const INERT_AREAS = ".sidebar, .sheet-header, .window-header";

/**
 * Only explicit destinations may change an Item. Any other drop is cancelled here,
 * otherwise the native sheet handler can interpret it as a request to create a copy.
 */
function guardDrop(app, root, event) {
  // Browsers may report the text inside an element as the drop target.
  const target = event.target?.closest ? event.target : event.target?.parentElement;
  if (!target) return;
  const slot = target.closest(".ir-paperdoll .ir-slot");
  if (slot) {
    blockDrop(event); // even an invalid source cannot be interpreted as an Item copy
    slot.classList.remove("ir-drop-target");
    return dropOnSlot(app, root, slot.dataset.slot, parseDrop(event, app.actor));
  }
  if (target.closest(DROP_AREAS)) return;
  const data = parseDrop(event, app.actor);
  if (!data) {
    if (isExternalItemOnInertArea(event, target)) blockDrop(event);
    return;
  }
  // Spells, features and other non-inventory Items keep their native sorting.
  if (!PHYSICAL_TYPES.has(data.item.type)) return;
  const state = states.get(app);
  if (state?.mode === "list" && target.closest('.tab[data-tab="inventory"] .inventory-element')) return;
  blockDrop(event);
  keepDASSource(app, data);
  const icon = target.closest(".containers [data-item-id]");
  if (icon && state && canEditSlot(app, root, data.item))
    void transferItem(app, root, data, state, icon.dataset.itemId, 0);
}

/** An Item from outside this Actor must not be created by dropping it on the equipment panel. */
function isExternalItemOnInertArea(event, target) {
  const data = readDragData(event);
  if (data?.type !== "Item") return false;
  if (target.closest(".ir-paperdoll")) return true;
  if (!target.closest(INERT_AREAS)) return false;
  // Classes, spells and features may still be dropped on the native header or sidebar.
  let source = null;
  try { source = fromUuidSync(data.uuid); } catch { /* unresolved source: leave it to D&D5e */ }
  return PHYSICAL_TYPES.has(source?.type);
}

function dropOnSlot(app, root, slotId, data) {
  if (!data) return;
  keepDASSource(app, data);
  if (!canEditSlot(app, root, data.item) || data.extra.fromSlot === slotId) return;
  const operationKey = `${app.actor.uuid}:${data.item.id}:${slotId}`;
  if (pendingEquipmentDrops.has(operationKey)) return;
  pendingEquipmentDrops.add(operationKey);
  const originalIds = new Set(app.actor.items.map(i => i.id));
  Promise.resolve(equipIntoSlot(app, root, slotId, data.item, data.extra.fromSlot))
    .catch(error => console.warn(`[${MODULE_ID}] Equipment drop failed`, error))
    .finally(() => {
      pendingEquipmentDrops.delete(operationKey);
      const newIds = app.actor.items.filter(i => !originalIds.has(i.id)).map(i => i.id);
      if (newIds.length) console.warn(`[${MODULE_ID}] Equipment drop created unexpected Item documents; review Actor ${app.actor.uuid}`, newIds);
    });
}

/** DAS treats a drop outside its Bar as a removal unless the drop is marked as handled. */
function keepDASSource(app, data) {
  if (!data.fromDAS) return;
  const bar = dasFor(app.actor);
  if (bar) bar.dropped = true;
}

function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  return el;
}

function slotDefinition(key) {
  if (key === "clothes" || key === "clothes2") return curations?.slots?.shirt;
  return curations?.slots?.[key.split(":")[0]];
}

function chooseIcon(actor, key) {
  // Weapon slots must ALWAYS be sword, shield, sword, shield.
  // Use the four user-curated weapon/shield assets, never the random A/B pair.
  if (key === "mainhand:1") return curations?.slots?.mainhand?.a;
  if (key === "offhand:1") return curations?.slots?.mainhand?.b;
  if (key === "mainhand:2") return curations?.slots?.offhand?.a;
  if (key === "offhand:2") return curations?.slots?.offhand?.b;
  const options = slotDefinition(key);
  if (!options) return "systems/dnd5e/icons/svg/items/equipment.svg";
  const source = `${actor.uuid ?? actor.id}:${key}`;
  let hash = 2166136261;
  for (const chr of source) hash = Math.imul(hash ^ chr.charCodeAt(0), 16777619) >>> 0;
  return (hash % 2 && options.b) ? options.b : options.a;
}

function savedSlots(actor) {
  const raw = actor.getFlag(MODULE_ID, EQUIPMENT_FLAG);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw)
    .filter(([slot, id]) => ALL_SLOTS.includes(slot) && typeof id === "string" && id));
}

function isEquippable(item) {
  return item && item.parent?.documentName === "Actor"
    && item.type !== "container" && ("equipped" in (item.system ?? {}));
}

// Used to show equipped Items without a chosen slot and to pick a target for "Equip".
function proposedSlot(item) {
  if (item.type === "weapon") return ["mainhand:1", "mainhand:2", "offhand:1", "offhand:2"];
  if (isShield(item)) return ["offhand:1", "offhand:2"];
  return allowedSlots(item) ?? ["trinket1", "trinket2", "clothes", "clothes2", "chest", "wrists", "hands"];
}
/** Items the module does not recognize fit any slot except the Weapon Sets. */
function canPlace(item, slotId) {
  if (isWeaponItem(item) || WEAPONS.includes(slotId)) return isWeaponItem(item) && WEAPONS.includes(slotId);
  return allowedSlots(item)?.includes(slotId) ?? true;
}

// v0.1.3: display both sets while only one set is mechanically equipped.
const WEAPONS = SLOT_COLUMNS.weapons;
const getActiveSet = actor => Math.max(0, Math.min(1, Number(actor.getFlag(MODULE_ID, "activeWeaponSet") ?? 0)));
const rawDASBar = () => game.modules.get("darsh-dnd-ui")?.active ? game.modules.get("darsh-dnd-ui")?.api?.bar : null;
function dasFor(actor) {
  const bar = rawDASBar();
  return bar?.actor?.uuid === actor.uuid && bar?.layout?.weapons ? bar : null;
}
function weaponRefToItem(actor, ref) {
  if (typeof ref !== "string" || !ref.startsWith("Item.")) return null;
  return actor.items.get(ref.split(".")[1]);
}
function weaponSetState(actor) {
  const bar = dasFor(actor);
  if (bar) {
    const sets = (bar.layout.weapons.sets ?? []).slice(0, 2);
    return {
      das: bar, active: Number(bar.layout.weapons.active ?? 0),
      sets: [0, 1].map(i => [0, 1].map(hand => weaponRefToItem(actor, sets[i]?.[hand])))
    };
  }
  // DAS's actor-scoped layout is authoritative even without a token or HUD.
  // The bridge also handles layout stored on an original Actor for Wild Shape.
  if (game.modules.get("darsh-dnd-ui")?.active) {
    const bridge = cachedDASActorBridge();
    const raw = bridge ? bridge.view(actor)?.weapons : actor.getFlag("darsh-dnd-ui", "layout")?.weapons;
    if (raw?.sets) {
      return {das:null, active:Number(raw.active??0), sets:[0,1].map(i=>[0,1].map(hand=>
        weaponRefToItem(actor,raw.sets[i]?.[hand])))};
    }
  }
  const saved = savedSlots(actor);
  return { das: null, active: getActiveSet(actor), sets: [0, 1].map(i => [
    actor.items.get(saved[`mainhand:${i+1}`]), actor.items.get(saved[`offhand:${i+1}`])
  ]) };
}
function isShield(item) {
  return item?.type === "equipment" && String(item.system?.type?.value ?? "").toLowerCase() === "shield";
}
function isWeaponItem(item) { return item?.type === "weapon" || isShield(item); }
function hasProperty(item, prop) {
  const p = item?.system?.properties;
  return !!(p?.has?.(prop) ?? (Array.isArray(p) && p.includes(prop)));
}
function twoHanded(item) { return hasProperty(item, "two") && !hasProperty(item, "ver"); }
function attunementCount(actor) {
  const attr = actor.system?.attributes?.attunement;
  return { value: Number(attr?.value ?? actor.items.filter(i => i.system?.attuned).length),
    max: Number(attr?.max ?? 3) };
}
function resolveEquippedSlots(actor) {
  const found = {};
  const seen = new Set();
  const ws = weaponSetState(actor);
  for (let i = 0; i < 2; i++) for (let h = 0; h < 2; h++) {
    const item = ws.sets[i]?.[h];
    if (!item) continue;
    found[`${h ? "offhand" : "mainhand"}:${i + 1}`] = item;
    seen.add(item.id);
  }
  const saved = savedSlots(actor);
  for (const [slot, id] of Object.entries(saved)) {
    if (WEAPONS.includes(slot)) continue;
    const item = actor.items.get(id);
    if (!isEquippable(item) || !item.system.equipped || seen.has(id) || !canPlace(item, slot)) continue;
    found[slot] = item; seen.add(id);
  }
  // Preserve native equipment not yet assigned by the player.
  for (const item of actor.items) {
    if (!isEquippable(item) || !item.system.equipped || seen.has(item.id)) continue;
    const place = proposedSlot(item).find(s => !found[s] && (!WEAPONS.includes(s) || !ws.das));
    if (place) { found[place] = item; seen.add(item.id); }
  }
  return found;
}

function canEditSlot(app, root, item) {
  return !!(app.actor?.isOwner && app.isEditable && !root.classList.contains("locked")
    && (!item || (item.isOwner && item.parent?.uuid === app.actor.uuid)));
}
function inform(message) { ui.notifications.warn(`Inventory Reimagined: ${message}`); return false; }
function itemDragData(item, extra={}) {
  // DAS recognizes the official Foundry Item payload, plus dduWeaponSlot when
  // moving a weapon from our paper doll. Its UI can consume this unchanged.
  const from = extra.fromSlot;
  const dduWeaponSlot = WEAPONS.includes(from) ? {
    set: Number(from.split(":")[1]) - 1,
    hand: from.startsWith("offhand") ? 1 : 0
  } : undefined;
  return { ...item.toDragData(), inventoryReimagined: extra, ...(dduWeaponSlot ? { dduWeaponSlot } : {}) };
}
/**
 * Start the drag through the D&D5e controller. It stores the payload that lets every
 * native drop target recognize a move inside the same Actor instead of a copy.
 */
function bindItemDrag(el, getDrag) {
  const DragDrop = CONFIG.ux.DragDrop;
  const controller = new DragDrop({ callbacks: {
    dragstart: event => {
      const { item, extra } = getDrag() ?? {};
      if (!item?.isOwner) return event.preventDefault();
      game.tooltip?.deactivate();
      event.dataTransfer.setData("text/plain", JSON.stringify(itemDragData(item, extra)));
      event.dataTransfer.effectAllowed = "all"; // Favorites use "link", bags and slots use "move"
    }
  } });
  el.addEventListener("dragstart", event => controller._handleDragStart(event));
  el.addEventListener("dragend", event => controller._handleDragEnd(event));
}
function readDragData(event) {
  let data;
  try {
    // Same extractor used by native D&D5e and DAS applications.
    data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
  } catch { /* fallback for simulated/test environments */ }
  if (data?.uuid) return data;
  try { return JSON.parse(event.dataTransfer?.getData("text/plain") || "null"); }
  catch { return null; }
}
function parseDrop(event, actor) {
  const data = readDragData(event);
  if (data?.type !== "Item" || typeof data.uuid !== "string") return null;
  const prefix = `${actor.uuid}.Item.`;
  if (!data.uuid.startsWith(prefix)) return null; // never steal an external Actor transfer
  const id = data.uuid.slice(prefix.length).split(".")[0];
  const item = actor.items.get(id);
  if (!item) return null;
  return {
    item,
    extra: { ...(data.inventoryReimagined ?? {}),
      fromSlot: data.inventoryReimagined?.fromSlot ?? dasSourceSlot(data.dduWeaponSlot) },
    fromDAS: !!data.dduWeaponSlot
  };
}
function blockDrop(event) { event.preventDefault(); event.stopImmediatePropagation(); }
async function safeOperation(action, msg=local("WarnBlocked")) {
  try { return await action(); }
  catch(error) { console.warn(`[${MODULE_ID}]`, error); inform(msg); return false; }
}
/** Foundry merges objects on update: a slot that is no longer used must be deleted explicitly. */
async function writeSlots(actor, positions) {
  const path = `flags.${MODULE_ID}.${EQUIPMENT_FLAG}`;
  const update = {};
  for (const slot of Object.keys(actor.getFlag(MODULE_ID, EQUIPMENT_FLAG) ?? {}))
    if (!(slot in positions)) update[`${path}.${slot}`] = _del;
  for (const [slot, id] of Object.entries(positions)) update[`${path}.${slot}`] = id;
  if (Object.keys(update).length) await actor.update(update);
}
async function syncLocalWeapons(actor, positions, active) {
  // The ONLY native equipped state is on the currently held weapons/shield.
  // Handle all assigned weapons in one batch to avoid intermediate shield AC bonuses.
  const ids = new Set([...WEAPONS.map(s => positions[s]).filter(Boolean),
    ...actor.items.filter(i => isWeaponItem(i) && i.system?.equipped).map(i => i.id)]);
  const target = new Set([positions[`mainhand:${active + 1}`], positions[`offhand:${active + 1}`]].filter(Boolean));
  const updates = [];
  for (const id of ids) {
    const item = actor.items.get(id);
    if (item && "equipped" in item.system && !!item.system.equipped !== target.has(id))
      updates.push({ _id: item.id, "system.equipped": target.has(id) });
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}
async function setWeaponSlot(app, root, slotId, item, sourceSlot=null) {
  const actor=app.actor;
  const set=Number(slotId.split(":")[1])-1;
  const hand=slotId.startsWith("offhand")?1:0;
  if(item && !isWeaponItem(item))return inform(local("WarnOnlyWeapons"));
  if(item && !canEditSlot(app,root,item))return inform(local("WarnNoEquip"));
  if(item && hand===1 && twoHanded(item))return inform(local("WarnTwoHandMain"));
  const ws=weaponSetState(actor);
  const main=ws.sets[set]?.[0];
  if(item && hand===1 && twoHanded(main) && main.id!==item.id)
    return inform(local("WarnTwoHandReserved"));
  if(sourceSlot===slotId)return;
  if(ws.das){
    if(!ws.das.canArrange)return inform(local("WarnDASLocked"));
    const from=sourceSlot && WEAPONS.includes(sourceSlot) ? {
      set:Number(sourceSlot.split(":")[1])-1,
      hand:sourceSlot.startsWith("offhand")?1:0
    }:null;
    return safeOperation(async()=>{
      const displaced=ws.sets[set]?.[hand];
      await ws.das.setWeaponSlot(set,hand,item?`Item.${item.id}`:null,from);
      const updated=weaponSetState(actor);
      // The DAS API can refuse placements (2H, locks, summoned weapons)
      // without throwing. Never continue with native updates on a refusal.
      if(item && updated.sets[set]?.[hand]?.id!==item.id)
        return inform(local("WarnDASPlacement"));
      if(item?.system?.container) await item.update({"system.container":null});
      if(sourceSlot && !WEAPONS.includes(sourceSlot)){
        const saved=savedSlots(actor);
        if(displaced && displaced.id!==item?.id)saved[sourceSlot]=displaced.id;
        else delete saved[sourceSlot];
        await writeSlots(actor,saved);
      }
      refreshSheet(app,root);
      return true;
    },local("WarnDASChange"));
  }
  if (game.modules.get("darsh-dnd-ui")?.active) {
    // DAS exports the same layout/move/equip routines used by its Bar.
    // Invoke them on THIS sheet Actor, never on a selected canvas token.
    return safeOperation(async () => {
      const bridge = await loadDASActorBridge();
      if (!bridge) throw new Error("DAS actor bridge unavailable.");
      const from = sourceSlot && WEAPONS.includes(sourceSlot) ? {
        set: Number(sourceSlot.split(":")[1]) - 1,
        hand: sourceSlot.startsWith("offhand") ? 1 : 0
      } : null;
      const displaced = ws.sets[set]?.[hand];
      const result = await bridge.place(actor, set, hand, item, from);
      if (item?.system?.container) await item.update({ "system.container": null });
      if (sourceSlot && !WEAPONS.includes(sourceSlot)) {
        const saved = savedSlots(actor);
        if (displaced && displaced.id !== item?.id) saved[sourceSlot] = displaced.id;
        else delete saved[sourceSlot];
        await writeSlots(actor, saved);
      }
      // DAS is canonical for both inactive and active weapon sets.
      // The returned hand may differ when DAS automatically routes Off -> Main.
      refreshSheet(app, root);
      return !!result;
    }, local("WarnDASUpdate"));
  }
  return safeOperation(async()=>{
    const saved=savedSlots(actor);
    const oldId=saved[slotId]??null;
    if(sourceSlot && sourceSlot!==slotId){
      if(WEAPONS.includes(sourceSlot)){
        if(oldId && sourceSlot.startsWith("offhand") && twoHanded(actor.items.get(oldId)))
          return inform(local("WarnTwoHandMove"));
        if(oldId)saved[sourceSlot]=oldId;
        else delete saved[sourceSlot];
      }else{
        if(oldId)saved[sourceSlot]=oldId;
        else delete saved[sourceSlot];
      }
    }
    if(item){
      if(!sourceSlot){
        // An Item may occupy only one weapon slot in the standalone adapter.
        for(const slot of WEAPONS)if(saved[slot]===item.id && slot!==slotId)delete saved[slot];
      }
      saved[slotId]=item.id;
    }else delete saved[slotId];
    if(hand===0 && item && twoHanded(item))delete saved[`offhand:${set+1}`];
    // Validate the final state, not only the destination: a swap might move
    // another two-handed weapon into an occupied pair.
    for(let i=1;i<=2;i++){
      const major=actor.items.get(saved[`mainhand:${i}`]);
      const minor=actor.items.get(saved[`offhand:${i}`]);
      if(major && minor && twoHanded(major))return inform(local("WarnTwoHandShared"));
      if(minor && twoHanded(minor))return inform(local("WarnTwoHandStored"));
    }
    // Update native state before saving purely visual references. D&D5e
    // remains the mechanical authority (including shield AC).
    if(item?.system?.container)await item.update({"system.container":null});
    await syncLocalWeapons(actor,saved,ws.active);
    await writeSlots(actor,saved);
    refreshSheet(app,root);
    return true;
  });
}
async function switchWeaponSet(app, root, next) {
  const actor=app.actor;
  if(!canEditSlot(app,root))return;
  const ws=weaponSetState(actor);
  if(ws.das){
    if(!ws.das.canEdit)return inform(local("WarnDASSwitchLocked"));
    return safeOperation(async()=>{await ws.das.selectWeaponSet(next);refreshSheet(app,root);return true;});
  }
  if (game.modules.get("darsh-dnd-ui")?.active) {
    return safeOperation(async () => {
      const bridge = await loadDASActorBridge();
      if (!bridge) throw new Error("DAS actor bridge unavailable.");
      await bridge.switchTo(actor, next);
      refreshSheet(app, root);
      return true;
    }, local("WarnDASSwitch"));
  }
  return safeOperation(async()=>{
    const saved=savedSlots(actor);
    await syncLocalWeapons(actor,saved,next);
    await actor.setFlag(MODULE_ID,"activeWeaponSet",next);
    refreshSheet(app,root);
    return true;
  });
}
async function equipIntoSlot(app, root, slotId, item, sourceSlot=null) {
  if(!canEditSlot(app,root,item))return inform(local("WarnNoEquip"));
  if(!isEquippable(item))return inform(local("WarnNotEquippable"));
  if(WEAPONS.includes(slotId))return setWeaponSlot(app,root,slotId,item,sourceSlot);
  if(!canPlace(item,slotId))return inform(local("WarnNoFit", { name: item.name }));
  return safeOperation(async()=>{
    const actor=app.actor;
    const current=resolveEquippedSlots(actor)[slotId];
    const saved=savedSlots(actor);
    if(sourceSlot && current && !canPlace(current,sourceSlot))
      return inform(local("WarnNoSwap", { name: current.name }));
    if(sourceSlot && sourceSlot!==slotId){
      if(current)saved[sourceSlot]=current.id;
      else delete saved[sourceSlot];
    }else if(current && current.id!==item.id){
      await current.update({"system.equipped":false});
    }
    for(const key of Object.keys(saved))if(saved[key]===item.id && key!==slotId && key!==sourceSlot)delete saved[key];
    saved[slotId]=item.id;
    if(item.system.container)await item.update({"system.container":null});
    if(!item.system.equipped)await item.update({"system.equipped":true});
    await writeSlots(actor,saved);
    refreshSheet(app,root);
    return true;
  });
}
async function removeSlot(app, root, id) {
  if(!canEditSlot(app,root))return false;
  if(WEAPONS.includes(id))return setWeaponSlot(app,root,id,null);
  const item=resolveEquippedSlots(app.actor)[id];
  if(!item)return false;
  return safeOperation(async()=>{
    await item.update({"system.equipped":false});
    const saved=savedSlots(app.actor);
    for(const slot of Object.keys(saved))if(slot===id || (!WEAPONS.includes(slot) && saved[slot]===item.id))delete saved[slot];
    await writeSlots(app.actor,saved);
    refreshSheet(app,root);
    return true;
  });
}

function nativeUseSlotItem(app, root, item) {
  const nativeItem = [...root.querySelectorAll('.inventory-element li.item[data-item-id]')]
    .find(el => el.dataset.itemId === item.id);
  const nativeAction = nativeItem?.querySelector('.item-name[data-action="use"]');
  if (nativeAction) nativeAction.click();
  else if (item.system?.activities?.size && typeof item.use === "function") safeOperation(() => item.use());
  else item.sheet?.render({ force: true });
}
function makeSlot(app, root, id) {
  const wrapper = node("div", "ir-slot");
  wrapper.dataset.slot = id;
  wrapper.setAttribute("role", "button");
  wrapper.tabIndex = 0;
  const img = node("img", "ir-placeholder");
  img.src = chooseIcon(app.actor, id); img.alt = ""; img.draggable = false;
  img.addEventListener("error", () => { img.src = "systems/dnd5e/icons/svg/items/equipment.svg"; }, { once:true });
  wrapper.append(img);
  bindItemDrag(wrapper, () => {
    const item = resolveEquippedSlots(app.actor)[id];
    return item && canEditSlot(app, root, item) ? { item, extra: { fromSlot: id } } : null;
  });
  for (const name of ["dragover", "dragenter"]) wrapper.addEventListener(name, event => {
    if (!canEditSlot(app, root)) return;
    event.preventDefault(); wrapper.classList.add("ir-drop-target");
  });
  wrapper.addEventListener("dragleave", () => wrapper.classList.remove("ir-drop-target"));
  wrapper.addEventListener("click", event => {
    event.stopPropagation();
    const item = resolveEquippedSlots(app.actor)[id];
    if (item) nativeUseSlotItem(app, root, item);
  });
  wrapper.addEventListener("keydown", event => {
    if (!["Enter", " "].includes(event.key)) return;
    event.preventDefault(); wrapper.click();
  });
  return wrapper;
}
const portraitFraming = createPortraitFraming({ MODULE_ID, local, node, canEdit: canEditSlot });
function refreshPaperdoll(app, root) {
  portraitFraming.refresh(app, root);
  const occupied = resolveEquippedSlots(app.actor);
  const ws = weaponSetState(app.actor);
  for (const el of root.querySelectorAll('.ir-paperdoll .ir-slot')) {
    const item = occupied[el.dataset.slot];
    el.classList.toggle("ir-occupied", !!item);
    el.classList.toggle("ir-two-handed-reserved", el.dataset.slot.startsWith("offhand:")
      && twoHanded(ws.sets[Number(el.dataset.slot.split(":")[1])-1]?.[0]));
    el.draggable = !!item;
    el.querySelectorAll(":scope > .ir-item-image, :scope > .ir-slot-indicator").forEach(n => n.remove());
    setNativeItem(app, el, item);
    if (!item) { el.title = local(`Slot_${el.dataset.slot.replace(":", "")}`); continue; }
    const picture = node("img", "ir-item-image");
    picture.src = item.img; picture.alt = ""; picture.draggable = false; el.append(picture);
    el.style.setProperty("--ir-equipped-rarity", RARITIES[item.system?.rarity] ?? "#586474");
    const weaponSlot = WEAPONS.includes(el.dataset.slot);
    const inActive = !weaponSlot || (Number(el.dataset.slot.split(":")[1])-1) === ws.active;
    if (item.system?.equipped && inActive) el.append(indicator("ir-slot-indicator ir-equipped", "✦"));
    if (item.system?.attuned) el.append(indicator("ir-slot-indicator ir-slot-attuned", "✶"));
    el.classList.toggle("ir-inactive-weapon", weaponSlot && !inActive);
  }
  for (const pair of root.querySelectorAll(".ir-weapon-pair")) {
    const active = Number(pair.dataset.set)-1 === ws.active;
    pair.classList.toggle("ir-active-set", active);
    pair.querySelector(".ir-switch-set")?.setAttribute("aria-pressed", String(active));
  }
  const readout = root.querySelector(".ir-combat-weapon");
  if (readout) renderWeaponStats(app, readout, ws);
  const spell = root.querySelector(".ir-combat-spell");
  if (spell) renderSpellcastingStats(app, spell);
}
function renderWeaponStats(app, target, ws) {
  target.replaceChildren();
  const current = ws.sets[ws.active] ?? [];
  const item = current.find(i => i?.type === "weapon");
  if (!item) {
    target.disabled = true;
    target.title = local("NoWeapon");
    target.append(node("span", "ir-combat-empty", "—"));
    return;
  }
  const activity = [...(item.system?.activities?.values?.() ?? [])].find(a => a.type === "attack");
  // Do not invent hit/damage: use the labels calculated by the native Activity.
  const toHit = activity?.labels?.toHit ?? activity?.labels?.modifier ?? null;
  const damages = activity?.labels?.damages;
  const damageText = Array.isArray(damages) ? damages.map(d => d.formula ?? "").filter(Boolean).join(" + ") : "";
  const hit = typeof toHit === "string" || typeof toHit === "number" ? String(toHit).trim() : "";
  target.disabled = !activity;
  target.title = [item.name, hit && `${hit} Hit`, damageText && `${damageText} Damage`].filter(Boolean).join(" · ");
  target.setAttribute("aria-label", target.title || item.name);
  target.append(node("span", "ir-combat-hit", hit ? `${hit} Hit` : "—"));
  target.append(node("span", "ir-combat-damage", damageText || "—"));
}
function spellcastingSummary(actor) {
  const rawClasses = actor.spellcastingClasses;
  const classes = rawClasses instanceof Map ? [...rawClasses.values()] : Object.values(rawClasses ?? {});
  const hasSpells = !!actor.items?.some?.(item => item.type === "spell");
  if (!classes.length && !hasSpells) return null;
  const options = [];
  for (const cls of classes) {
    const value = cls?.spellcasting;
    if (!value) continue;
    options.push({ attack: Number(value.attack), dc: Number(value.save), label: cls.name ?? "Spellcasting" });
  }
  const fallback = actor.system?.attributes?.spell;
  if (fallback) options.push({ attack: Number(fallback.attack), dc: Number(fallback.dc), label: "Character spellcasting" });
  const attacks = options.filter(o => Number.isFinite(o.attack));
  const saves = options.filter(o => Number.isFinite(o.dc));
  const hit = attacks.sort((a,b) => b.attack-a.attack)[0];
  const save = saves.sort((a,b) => b.dc-a.dc)[0];
  return { attack: hit?.attack, dc: save?.dc, attackSource: hit?.label, saveSource: save?.label };
}
function renderSpellcastingStats(app, target) {
  const data = spellcastingSummary(app.actor);
  const attack = data?.attack;
  const dc = data?.dc;
  const attackText = Number.isFinite(attack) ? `${attack >= 0 ? "+" : ""}${attack} Spell Attack` : "— Spell Attack";
  const dcText = Number.isFinite(dc) ? `Save DC ${dc}` : "Save DC —";
  target.replaceChildren(node("span", "ir-combat-hit", attackText), node("span", "ir-combat-damage", dcText));
  target.title = [data?.attackSource && `Attack: ${data.attackSource}`, data?.saveSource && `Save DC: ${data.saveSource}`].filter(Boolean).join(" · ") || local("NoSpellStats");
}
/** True while the picture shown is still the one Foundry or D&D5e gives every new character. */
function isDefaultPortrait(actor, src) {
  if (!src) return true;
  const path = String(src).split("?")[0].replace(/^\/+/, "");
  const defaults = [CONFIG.DND5E?.defaultArtwork?.Actor?.[actor.type], actor.constructor?.DEFAULT_ICON, "icons/svg/mystery-man.svg"];
  return defaults.some(icon => icon && (path === icon || path.endsWith(`/${icon}`)));
}
/** The placeholder is display only: the Actor and its token keep the image they have. */
function markDefaultPortrait(actor, paperdoll, src) {
  paperdoll.querySelector(":scope > .ir-portrait-hint")?.remove();
  const isDefault = isDefaultPortrait(actor, src);
  paperdoll.classList.toggle("ir-default-portrait", isDefault);
  if (!isDefault || !actor.isOwner) return isDefault;
  const hint = node("div", "ir-portrait-hint");
  hint.append(node("span", "", local("PortraitHint")), node("strong", "", PORTRAIT_SIZE));
  paperdoll.append(hint);
  return isDefault;
}
function mountSidebar(app, root, state) {
  const card = root.querySelector(".sheet-body .sidebar .card");
  if (!card) return;
  const old = card.querySelector(":scope > .ir-vitals");
  const portrait = card.querySelector(":scope > .portrait");
  const stats = card.querySelector(":scope > .stats");
  const death = card.querySelector(":scope > .death-tray");
  if (old && !portrait && !stats && !death) { refreshPaperdoll(app, root); return; }
  if (!portrait || !stats || !death) return;
  old?.remove(); card.querySelector(":scope > .ir-paperdoll")?.remove();
  const vitals = node("div", "ir-vitals");
  vitals.append(node("div", "ir-vitals-caption", "CHARACTER DETAILS"));
  const top = stats.querySelector(":scope > .top");
  const lozenges = stats.querySelector(":scope > .lozenges");
  const meters = [...stats.querySelectorAll(":scope > .meter-group")];
  if (top && lozenges) {
    const defense = node("div", "ir-defenses");
    const ac = node("div", "ir-defense-ac"); ac.append(top);
    const saves = node("div", "ir-defense-death");
    saves.append(node("div", "ir-defense-caption", "DEATH SAVES"), death);
    defense.append(ac, saves);
    stats.replaceChildren(lozenges, defense, ...meters);
  } else stats.append(death);
  vitals.append(stats);
  const paperdoll = node("div", "ir-paperdoll");
  paperdoll.setAttribute("aria-label", local("EquipmentPanel")); paperdoll.append(portrait);
  paperdoll.append(...equipmentSlots(app, root)); card.append(paperdoll);
  // The native picture is hidden by CSS, never given another src: Foundry saves
  // the src of an editable picture to the Actor when the sheet is submitted.
  markDefaultPortrait(app.actor, paperdoll, portrait.querySelector(":scope > :is(img, video)")?.getAttribute("src"));
  card.append(combatStrip(app), vitals);
  refreshPaperdoll(app, root);
  state.sidebar = card;
}

/** The body slot columns and the Weapon Sets, shared by the native and Tidy 5e sheets. */
function equipmentSlots(app, root) {
  const layout = node("div", "ir-equipment-layout");
  for (const side of ["left", "right"]) {
    const column = node("div", `ir-slot-column ir-${side}`);
    for (const key of SLOT_COLUMNS[side]) column.append(makeSlot(app, root, key));
    layout.append(column);
  }
  const weapons = node("div", "ir-weapon-sets");
  for (let i=1;i<=2;i++) {
    const pair = node("div", "ir-weapon-pair"); pair.dataset.set=String(i);
    const row = node("div", "ir-weapon-row");
    row.append(makeSlot(app, root, `mainhand:${i}`), makeSlot(app, root, `offhand:${i}`));
    const choose=node("button", "ir-switch-set", `SET ${i}`);
    choose.type="button"; choose.title=local("SwitchSet", { number: i });
    choose.addEventListener("click",event=>{event.stopPropagation();switchWeaponSet(app,root,i-1);});
    pair.append(row,choose);weapons.append(pair);
  }
  return [layout, weapons];
}
function combatStrip(app) {
  const combat = node("div", "ir-combat-strip");
  const weapon = node("button", "ir-combat-weapon");
  weapon.type = "button";
  weapon.addEventListener("click", () => {
    const ws = weaponSetState(app.actor);
    const item = ws.sets[ws.active]?.find(i => i?.type === "weapon");
    if (item) nativeUseSlotItem(app, rootOf(app), item);
  });
  const spell = node("div", "ir-combat-spell");
  combat.append(weapon, spell);
  return combat;
}

function refreshSheet(app, root) {
  if (!root?.isConnected) return;
  const state = states.get(app);
  if (state?.refresh) return state.refresh(); // Tidy 5e sheet
  refreshPaperdoll(app, root);
  const tab=root.querySelector('.tab[data-tab="inventory"]');
  if (tab) mountInventory(app, root, state);
}

// One item card implementation shared by Main Inventory and all containers.
function cardFor(app, root, item, state, destination) {
  const card = node("div", "ir-item-card");
  card.tabIndex=0; card.draggable=!!item.isOwner;
  setNativeItem(app, card, item);
  card.style.setProperty("--ir-rarity", RARITIES[item.system?.rarity] ?? "#586474");
  const picture=node("img", "ir-card-image"); picture.src=item.img; picture.alt=""; picture.draggable=false;
  card.append(picture);
  const qty=Number(item.system?.quantity ?? 1);
  if(qty>1) card.append(indicator("ir-quantity",`×${qty}`));
  const uses=item.system?.uses;
  if(uses && Number(uses.max)>0) card.append(indicator("ir-charges",`${uses.value ?? 0}/${uses.max}`));
  if(item.system?.equipped) card.append(indicator("ir-equipped", "✦"));
  if(item.system?.attuned) card.append(indicator("ir-attuned","✶"));
  card.addEventListener("click", () => nativeUseSlotItem(app, root, item));
  card.addEventListener("keydown", e => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); card.click(); }
  });
  bindItemDrag(card, () => ({ item, extra: { fromBag: destination ?? null } }));
  return card;
}
function indicator(cls,label) {
  const el=node("span",`ir-indicator ${cls}`,label); el.setAttribute("aria-hidden","true"); return el;
}
function getVisualItems(app, container=null) {
  const actor=app.actor;
  const slots=resolveEquippedSlots(actor);
  const occupied = new Set(Object.values(slots).filter(Boolean).map(i=>i.id));
  // Like the native list, an Item whose container no longer exists belongs to the main inventory.
  const holderOf = item => actor.items.has(item.system?.container) ? item.system.container : null;
  return actor.items.filter(item => {
    if(!["weapon","equipment","consumable","loot","tool"].includes(item.type)) return false;
    if(holderOf(item) !== container) return false;
    // Without the equipment panel (tab turned off in Tidy 5e), equipped Items stay in the grid.
    if(container === null && occupied.has(item.id) && !states.get(app)?.withoutPanel) return false;
    return item.type !== "class" && item.type !== "subclass" && item.type !== "race" && item.type !== "background";
  });
}
function emptyMargin() {
  return Math.max(1, Math.floor(Number(game.settings.get(MODULE_ID,"emptyMargin")) || 10));
}
function referenceCapacity(actor) {
  const preset = game.settings.get(MODULE_ID,"kgPerSlotPreset");
  const ratio = preset === "custom" ? game.settings.get(MODULE_ID,"customKgPerSlot") : Number(preset);
  const metric = !!game.settings.get("dnd5e","metricWeightUnits");
  // D&D5e 6.1.2 defines kg.conversion as 2.5 lb per kg, NOT the physical 2.20462.
  const poundsPerKg = Number(CONFIG.DND5E.weightUnits.kg.conversion) || 2.5;
  return referenceSlots(actor.system?.attributes?.encumbrance?.max,ratio,metric,poundsPerKg);
}
function sortFor(items, state, containerId, actor) {
  const order=actor.getFlag(MODULE_ID,"manualPositions") ?? {};
  const places=order[containerId ?? "main"] ?? {};
  const num=x=>Number(x?.value ?? x ?? 0) || 0;
  const weightUnit=game.settings.get("dnd5e","metricWeightUnits")?"kg":"lb";
  const weightOf=item=>{
    const total=item.system?.totalWeightIn?.(weightUnit);
    if(typeof total==="number" && Number.isFinite(total))return total;
    return num(item.system?.weight) * (num(item.system?.quantity)||1);
  };
  const valueOf=item=>{
    const price=item.system?.price;
    const amount=num(price);
    // CONFIG.DND5E.currencies[*].conversion: gp=1, pp=.1, sp=10, cp=100
    const factor=CONFIG.DND5E.currencies?.[price?.denomination]?.conversion || 1;
    return (amount/factor) * (num(item.system?.quantity)||1);
  };
  return items.slice().sort((a,b)=>{
    const sa=a.system??{},sb=b.system??{};
    if(state.sort==="name")return a.name.localeCompare(b.name);
    if(state.sort==="quantity")return num(sb.quantity)-num(sa.quantity)||a.name.localeCompare(b.name);
    if(state.sort==="rarity")return (rarityRank[sb.rarity]??-1)-(rarityRank[sa.rarity]??-1)||a.name.localeCompare(b.name);
    if(state.sort==="weight")return weightOf(b)-weightOf(a)||a.name.localeCompare(b.name);
    if(state.sort==="value")return valueOf(b)-valueOf(a)||a.name.localeCompare(b.name);
    return num(places[a.id]??1e9)-num(places[b.id]??1e9);
  });
}

/** The search, plus the sheet's own filters where it has them (Tidy 5e). */
const isNarrowed = state => !!state.search.trim() || !!state.filter;
function matchesFilters(state, item) {
  const query = state.search.toLocaleLowerCase().trim();
  return (!query || item.name.toLocaleLowerCase().includes(query)) && (!state.filter || state.filter(item));
}
function manualLayout(items, actor, containerId, requested) {
  const flag=actor.getFlag(MODULE_ID,"manualPositions") ?? {};
  const saved=flag[containerId??"main"] ?? {};
  const maxIndex=Math.max(-1,...items.map(i=>Number.isInteger(saved[i.id])?saved[i.id]:-1));
  const size=Math.max(requested, maxIndex+1, items.length);
  const slots=Array(size).fill(null);
  const accounted=new Set();
  // First place documents with manually defined cells, then fill unassigned cells.
  for(const item of items){
    const index=saved[item.id];
    if(!Number.isInteger(index) || index<0 || index>=size)continue;
    if(!slots[index]){slots[index]=item;accounted.add(item.id);}
  }
  let cursor=0;
  for(const item of items){
    if(accounted.has(item.id))continue;
    while(cursor<slots.length && slots[cursor])cursor++;
    if(cursor===slots.length)slots.push(item);else slots[cursor]=item;
    cursor++;
  }
  return slots;
}
async function manualMove(app,item,state,containerId,index) {
  if(!app.actor.isOwner || !item?.isOwner)return inform(local("WarnNoMove"));
  if(isNarrowed(state)) return inform(local("WarnClearSearch"));
  const actor=app.actor;
  return safeOperation(async()=>{
    const previousContainer=item.system?.container??null;
    if(previousContainer !== (containerId??null)){
      if(containerId){
        const dest=actor.items.get(containerId);
        if(!dest || dest.type!=="container")return inform(local("WarnNotContainer"));
        if(wouldNestContainerInItself(actor,item,containerId))return inform(local("WarnNested"));
        if(!(await dest.system.canDropContents()))return;
      }
      // Same embedded Item, same UUID. D&D5e and modules receive updateItem.
      await item.update({"system.container":containerId??null});
    }
    const values=actor.getFlag(MODULE_ID,"manualPositions")??{};
    const key=containerId??"main";
    const oldKey=previousContainer??"main";
    values[key]??={};
    values[oldKey]??={};
    const otherItems=getVisualItems(app,containerId).filter(i=>i.id!==item.id);
    const originalPositions=manualLayout(otherItems,actor,containerId,Math.max(emptyMargin(),index+1));
    const occupant=originalPositions[index];
    const ownPreviousIndex=previousContainer===containerId
      ? manualLayout([...otherItems,item],actor,containerId,Math.max(emptyMargin(),index+1)).findIndex(i=>i?.id===item.id)
      : -1;
    delete values[oldKey][item.id];
    if(occupant && occupant.id!==item.id){
      // Swap on same-bag moves; otherwise move the displaced item into an empty cell.
      const replacement=ownPreviousIndex>=0&&ownPreviousIndex!==index ? ownPreviousIndex
        : originalPositions.findIndex((el,i)=>i!==index&&!el);
      values[key][occupant.id]=replacement>=0?replacement:originalPositions.length;
    }
    values[key][item.id]=Math.max(0,index);
    state.sort="manual";
    await actor.setFlag(MODULE_ID,"manualPositions",values);
    refreshSheet(app,rootOf(app));
    const sort= rootOf(app)?.querySelector('.ir-toolbar .ir-sort');if(sort)sort.value="manual";
  },local("WarnReorder"));
}
async function transferItem(app,root,data,state,containerId,index) {
  return safeOperation(async()=>{
    if(data.extra.fromSlot){
      const source=resolveEquippedSlots(app.actor)[data.extra.fromSlot];
      if(source?.id===data.item.id){
        const removed=await removeSlot(app,root,data.extra.fromSlot);
        if(removed===false)return;
      }
    }
    await manualMove(app,data.item,state,containerId,index);
  },local("WarnTransfer"));
}
function gridDropSetup(app,root,grid,state,containerId) {
  grid.dataset.irContainer=containerId??"";
  // Native Foundry DnD hooks on the application must not swallow our local grid
  // operation. Use capture here, while preserving external transfers by ignoring
  // drag data that doesn't belong to the very same Actor.
  grid.addEventListener("dragover",event=>{
    if(!canEditSlot(app,root))return;
    event.preventDefault(); event.stopPropagation();
    grid.classList.add("ir-drop-target");
  },true);
  grid.addEventListener("dragleave",event=>{
    if(!grid.contains(event.relatedTarget))grid.classList.remove("ir-drop-target");
  });
  grid.addEventListener("drop",event=>{
    grid.classList.remove("ir-drop-target");
    const data=parseDrop(event,app.actor);
    if(!data||!canEditSlot(app,root,data.item))return;
    blockDrop(event);
    const cell=event.target.closest("[data-ir-index]");
    const index=cell?Number(cell.dataset.irIndex):grid.querySelectorAll(".ir-item-card").length;
    keepDASSource(app,data);
    void transferItem(app,root,data,state,containerId,Math.max(0,index));
  },true);
}

function renderGrid(app,root,tab,state) {
  let grid=tab.querySelector(":scope > .ir-main-grid");
  if (!grid) { grid=node("div","ir-main-grid"); tab.querySelector('.inventory-element')?.after(grid); }
  grid.replaceChildren();
  const all=getVisualItems(app);
  const ref=referenceCapacity(app.actor);
  const query=isNarrowed(state);
  const filtered=all.filter(i=>matchesFilters(state,i));
  const sorted=sortFor(filtered,state,null,app.actor);
  const saved=app.actor.getFlag(MODULE_ID,"manualPositions")?.main ?? {};
  // Filtering must not alter the saved manual layout. Search presents a compact
  // result set; clearing it restores exactly the former cell positions.
  const count = visibleCellCount(sorted, state.sort === "manual" && !query ? saved : {}, emptyMargin());
  const cells = state.sort === "manual" && !query
    ? manualLayout(sorted,app.actor,null,count)
    : [...sorted,...Array(Math.max(0,count-sorted.length)).fill(null)];
  for (let index=0;index<cells.length;index++) {
    const item=cells[index];
    const card=item?cardFor(app,root,item,state,null):node("div","ir-empty-slot");
    card.dataset.irIndex=String(index);
    grid.append(card);
  }
  // Drop handling is attached at capture phase to prevent ancestor system/native
  // item-list listeners from consuming a local drop first.
  const fresh=node("div","ir-main-grid");
  fresh.replaceChildren(...grid.childNodes);
  grid.replaceWith(fresh);
  gridDropSetup(app,root,fresh,state,null);
  const capacityNote=tab.querySelector(":scope > .ir-capacity-note");
  if(capacityNote){
    capacityNote.textContent=local("CapacityNote", { used: all.length, total: ref ?? "—", spare: emptyMargin() });
    capacityNote.classList.toggle("ir-over-capacity",ref!==null && all.length>ref);
  }
}

function renderBags(app,root,target,state) {
  if(!target)return;
  target.replaceChildren();
  const actor=app.actor;
  const containers=actor.items.filter(i=>i.type==="container" && !actor.items.get(i.system?.container));
  if(!containers.length)return;
  target.append(node("h3","ir-bag-title",local("Bags")));
  const rendered=new Set();
  const renderContainer=(bag,depth=0)=>{
    if(depth>5 || rendered.has(bag.id))return;
    rendered.add(bag.id);
    const section=node("section","ir-bag-section");
    section.dataset.irBagId=bag.id;
    const header=node("div","ir-bag-header");
    header.title=bag.name;
    const img=node("img","ir-bag-thumb");img.src=bag.img;img.alt="";img.draggable=false;
    header.append(img,node("span","ir-bag-name",bag.name));
    header.append(node("span","ir-bag-status",bag.system?.equipped?local("Equipped"):local("Unequipped")));
    const canView=!!bag.system?.canViewContents;
    const contents=canView ? actor.items.filter(i=>i.system?.container===bag.id) : [];
    const sum=contents.reduce((v,i)=>v+(Number(i.system?.quantity)||1),0);
    const capacity=node("span","ir-bag-count", canView ? local("BagUnits", { count: sum }) : local("BagHidden"));
    header.append(capacity);
    const volume=bag.system?.capacity?.volume;
    const hasNativeWeight=Number(bag.system?.capacity?.weight?.value)>0;
    const hasNativeCount=Number(bag.system?.capacity?.count)>0;
    if(canView && !hasNativeWeight && !hasNativeCount && Number(volume?.value)>0){
      const unit=volume.units==="liter"?"L":volume.units==="cubicFoot"?"ft³":volume.units;
      capacity.textContent=local("BagVolume", { value: volume.value, unit: unit ?? "" });
      capacity.title=local("BagVolumeHint");
    }
    // D&D5e's computeCapacity uses contentsCount for quantity (all stack units),
    // contentsWeight for weight, and reports infinity when it cannot compute volume.
    if(canView && typeof bag.system.computeCapacity==="function"){
      Promise.resolve(bag.system.computeCapacity()).then(result=>{
        if(!capacity.isConnected || !Number.isFinite(result?.max) ||
          (!hasNativeWeight && !hasNativeCount && Number(volume?.value)>0))return;
        capacity.textContent=`${result.value} / ${result.max} ${result.units??""}`;
        capacity.title=local("BagCapacityHint");
        capacity.classList.toggle("ir-over-capacity", result.value > result.max);
      }).catch(err=>console.warn(`[${MODULE_ID}] Container capacity`,err));
    }
    const native=node("button","ir-bag-native-open","↗");native.type="button";
    native.title=local("BagOpenNative");
    native.addEventListener("click",e=>{e.stopPropagation();bag.sheet?.render({force:true});});
    const toggle=node("button","ir-bag-toggle","▾");toggle.type="button";
    const collapsed=state.collapsedBags.has(bag.id);
    toggle.setAttribute("aria-expanded",String(!collapsed));
    section.classList.toggle("ir-collapsed",collapsed);
    const flip=()=>{
      const collapse=!section.classList.contains("ir-collapsed");
      section.classList.toggle("ir-collapsed",collapse);
      if(collapse)state.collapsedBags.add(bag.id);else state.collapsedBags.delete(bag.id);
      toggle.setAttribute("aria-expanded",String(!collapse));
    };
    toggle.addEventListener("click",e=>{e.stopPropagation();flip();});
    header.append(native,toggle);
    // The primary container action is ALWAYS our grid. Native container sheet
    // remains available through the ↗ details button.
    header.addEventListener("click",e=>{if(!e.target.closest("button"))flip();});
    // Drop onto a collapsed container header is permitted: the grid need not
    // be expanded merely to put an item into a bag.
    if(canView)gridDropSetup(app,root,header,state,bag.id);
    section.append(header);
    const grid=node("div","ir-bag-grid");
    if(canView){
      const items=contents.filter(i=>i.type!=="container");
      const query=isNarrowed(state);
      const filtered=items.filter(i=>matchesFilters(state,i));
      const sorted=sortFor(filtered,state,bag.id,actor);
      const positions=actor.getFlag(MODULE_ID,"manualPositions")?.[bag.id]??{};
      const count=visibleCellCount(sorted,state.sort==="manual" && !query?positions:{},emptyMargin());
      const cells=state.sort==="manual" && !query?manualLayout(sorted,actor,bag.id,count)
        :[...sorted,...Array(Math.max(0,count-sorted.length)).fill(null)];
      for(let index=0;index<cells.length;index++){
        const item=cells[index];
        const card=item?cardFor(app,root,item,state,bag.id):node("div","ir-empty-slot");
        card.dataset.irIndex=String(index);grid.append(card);
      }
      gridDropSetup(app,root,grid,state,bag.id);
    }else grid.append(node("p","ir-empty-message",local("BagUnidentified")));
    section.append(grid);target.append(section);
    for(const nested of contents.filter(i=>i.type==="container"))renderContainer(nested,depth+1);
  };
  containers.forEach(bag=>renderContainer(bag));
}

/** Point an IR element at its Item, with the same rich tooltip shown by the native list. */
function setNativeItem(app, el, item) {
  if (item && el.dataset.itemId === item.id) return;
  delete el.dataset.itemId;
  delete el.dataset.tooltipHtml;
  delete el.dataset.tooltipClass;
  el.removeAttribute("aria-label");
  if (!item) return;
  el.removeAttribute("title");
  el.dataset.itemId = item.id;
  el.setAttribute("aria-label", item.name);
  if (typeof app._applyItemTooltips === "function") return app._applyItemTooltips(el);
  // Sheets that are not based on the D&D5e one: same markup, filled in by the D&D5e tooltip manager.
  el.dataset.tooltipHtml = `<section class="loading" data-uuid="${item.uuid}"><i class="fas fa-spinner fa-spin-pulse" inert></i></section>`;
  el.dataset.tooltipClass = "dnd5e2 dnd5e-tooltip item-tooltip document-tooltip";
  el.dataset.tooltipDirection ??= "LEFT";
}

/**
 * Open the D&D5e Item menu on grid cards, bag cards and equipment slots. This is the
 * same binding D&D5e uses for Items shown outside its list, so options added by other
 * modules through dnd5e.getItemContextOptions are kept.
 */
function bindNativeItemMenu(app, root) {
  const Menu = dnd5e.applications.ContextMenu5e;
  new Menu(root, ".ir-item-card[data-item-id], .ir-slot[data-item-id]", [], {
    jQuery: false,
    onOpen: element => {
      ui.context.menuItems = [];
      root.querySelector('.tab[data-tab="inventory"] .inventory-element')?._onOpenContextMenu(element);
      // Expand unfolds a native list row, which does not exist for these elements.
      ui.context.menuItems = ui.context.menuItems.filter(option => !EXPAND_LABELS.has(option.label));
    }
  });
  // The native "Equip" action only toggles a field. Route it through the slot logic
  // so Weapon Sets, two-handed weapons and DAS stay consistent.
  root.addEventListener("inventory", event => {
    if (event.detail !== "equip") return;
    const el = event.target.closest?.(".ir-item-card[data-item-id], .ir-slot[data-item-id]");
    const item = el && app.actor.items.get(el.dataset.itemId);
    if (!item || !isEquippable(item)) return;
    event.preventDefault();
    if (canEditSlot(app, root, item)) void toggleEquipped(app, root, item, el.dataset.slot);
  });
}
const EXPAND_LABELS = new Set(["APPLICATION.ACTIONS.Expand", "APPLICATION.ACTIONS.Collapse"]);

async function toggleEquipped(app, root, item, slotId) {
  if (slotId && item.system.equipped) return removeSlot(app, root, slotId);
  // A weapon stored in the inactive set is equipped by activating that set.
  if (slotId) return switchWeaponSet(app, root, Number(slotId.split(":")[1]) - 1);
  if (!item.system.equipped) {
    const occupied = resolveEquippedSlots(app.actor);
    const active = String(weaponSetState(app.actor).active + 1);
    const free = proposedSlot(item).filter(slot => !occupied[slot])
      .sort((a, b) => Number(b.endsWith(`:${active}`)) - Number(a.endsWith(`:${active}`)));
    if (free.length) return equipIntoSlot(app, root, free[0], item);
    if (isWeaponItem(item)) return inform(local("WarnSetsFull"));
  }
  // No free visual slot: the Item can still be equipped natively and stays in the grid.
  return safeOperation(async () => {
    await item.update({ "system.equipped": !item.system.equipped });
    refreshSheet(app, root);
  });
}
/** Mirror the IR search into the native list search, which keeps its own filter. */
function pushNativeSearch(inventory, value) {
  const input = inventory?.querySelector("item-list-controls search > input");
  if (!input || input.value === value) return;
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
function mountInventory(app,root,state) {
  if(!state)return;
  const tab=root.querySelector('.tab[data-tab="inventory"]');
  const inventory=tab?.querySelector('.inventory-element');
  if(!tab || !inventory)return;
  // The native list is not replaced: only intercept a drop whose source is an
  // IR equipped slot or an item inside a bag. Leave native same-list sorting,
  // Item Piles and external-actor transfers entirely to Foundry.
  if(!inventory.dataset.irListReceiver){
    inventory.dataset.irListReceiver="1";
    inventory.addEventListener("dragover",e=>{
      if(state.mode==="list" && app.actor.isOwner)e.preventDefault();
    },true);
    inventory.addEventListener("drop",e=>{
      if(state.mode!=="list")return;
      const data=parseDrop(e,app.actor);
      if(!data || !canEditSlot(app,root,data.item))return;
      if(!data.item.system?.container && !data.extra.fromSlot)return;
      blockDrop(e);
      keepDASSource(app,data);
      safeOperation(async()=>{
        if(data.extra.fromSlot){
          const removed=await removeSlot(app,root,data.extra.fromSlot);
          if(removed===false)return;
        }
        await manualMove(app,data.item,state,null,0);
      },local("WarnNativeList"));
    },true);
  }
  if(!inventory.dataset.irSearchSync){
    inventory.dataset.irSearchSync="1";
    const sync=()=>{
      const input=inventory.querySelector("item-list-controls search > input");
      const field=tab.querySelector(".ir-toolbar .ir-search");
      if(state.mode!=="list" || !input || !field || field.value===input.value)return;
      state.search=field.value=input.value;
      renderGrid(app,root,tab,state);
      renderBags(app,root,tab.querySelector(".ir-bag-sections"),state);
    };
    inventory.addEventListener("input",e=>{if(e.target.closest("item-list-controls"))sync();});
    inventory.addEventListener("click",e=>{if(e.target.closest('item-list-controls [data-action="clear"]'))sync();});
  }
  tab.classList.toggle("ir-grid-mode",state.mode==="grid");
  tab.classList.toggle("ir-list-mode",state.mode==="list");
  let toolbar=tab.querySelector(":scope > .ir-toolbar");
  if(!toolbar){
    toolbar=node("div","ir-toolbar");
    const controls=node("div","ir-toolbar-controls");
    const search=node("input","ir-search");search.type="search";search.placeholder=local("Search");search.value=state.search;
    search.addEventListener("input",()=>{state.search=search.value;renderGrid(app,root,tab,state);
      if(state.mode==="list")pushNativeSearch(tab.querySelector(".inventory-element"),state.search);
      renderBags(app,root,tab.querySelector(".ir-bag-sections"),state);});
    const sort=node("select","ir-sort");
    for(const [value,label] of [["manual","SortManual"],["name","SortName"],["quantity","SortQuantity"],["rarity","SortRarity"],["weight","SortWeight"],["value","SortValue"]]){
      const option=node("option","",local(label));option.value=value;sort.append(option);
    }
    sort.value=state.sort;
    sort.addEventListener("change",()=>{state.sort=sort.value;renderGrid(app,root,tab,state);
      renderBags(app,root,tab.querySelector(".ir-bag-sections"),state);});
    const toggle=node("button","ir-mode-toggle");toggle.type="button";
    // The toolbar is identical in both modes; the native list keeps its own sorting.
    const showMode=()=>{
      toggle.textContent=local(state.mode==="grid"?"ListMode":"GridMode");
      sort.disabled=state.mode==="list";
    };
    toggle.addEventListener("click",()=>{
      state.mode=state.mode==="grid"?"list":"grid";
      tab.classList.toggle("ir-grid-mode",state.mode==="grid");
      tab.classList.toggle("ir-list-mode",state.mode==="list");
      showMode();
      if(state.mode==="list")pushNativeSearch(tab.querySelector(".inventory-element"),state.search);
    });
    showMode();
    controls.append(search,sort,toggle);toolbar.append(controls);
  }
  tab.querySelector(":scope > .top")?.after(toolbar);
  let host=tab.querySelector(":scope > .ir-favorites-host");
  if(!host)host=node("div","ir-favorites-host");toolbar.after(host);
  let heading=tab.querySelector(":scope > .ir-main-heading");
  if(!heading)heading=node("h3","ir-main-heading",local("MainInventory"));host.after(heading);
  heading.after(inventory);
  const sidebarFavorites=root.querySelector(".sheet-body .sidebar > .favorites");
  if(sidebarFavorites)state.favorites=sidebarFavorites;
  if(state.favorites && state.favorites.parentElement!==host)host.replaceChildren(state.favorites);
  // Favorite image click forwards to the original native Activity/Item shortcut,
  // while deleteFavorite remains exclusively controlled by D&D5e.
  for(const favorite of state.favorites?.querySelectorAll("li[data-favorite-id]")??[]){
    const image=favorite.querySelector(":scope > figure");
    if(image && !image.dataset.irForward){
      image.dataset.irForward="1";
      image.addEventListener("click",e=>{
        if(e.target.closest("button"))return;
        const original=favorite.querySelector('.name-stacked[data-action="useFavorite"]');
        if(original){e.stopPropagation();original.click();}
      });
    }
  }
  if(!host.dataset.irDrop){
    host.dataset.irDrop="1";
    host.addEventListener("dragover",e=>{if(parseDrop(e,app.actor) && app.actor.isOwner)e.preventDefault();});
    host.addEventListener("drop",e=>{
      const data=parseDrop(e,app.actor);if(!data || !app.actor.isOwner)return;
      blockDrop(e);
      const uuid=foundry.utils.buildRelativeUuid(data.item,app.actor);
      safeOperation(()=>app.actor.system.addFavorite({type:"item",id:uuid}));
    },true);
  }
  const footer=tab.querySelector(":scope > .ir-bag-sections")??node("div","ir-bag-sections");
  tab.append(footer);
  // The top native D&D5e container icons are shortcuts to our in-sheet grids,
  // not a second native list-style container window. The latter remains
  // accessible through ↗ on the corresponding bag header.
  const nativeContainers=tab.querySelector(":scope > .top .containers");
  if(nativeContainers && !nativeContainers.dataset.irGridShortcut){
    nativeContainers.dataset.irGridShortcut="1";
    nativeContainers.addEventListener("click",event=>{
      const icon=event.target.closest("li.container[data-item-id]");
      if(!icon)return;
      const bag=app.actor.items.get(icon.dataset.itemId);
      if(!bag || bag.type!=="container")return;
      event.preventDefault();event.stopImmediatePropagation();
      state.collapsedBags.delete(bag.id);
      renderBags(app,root,footer,state);
      const section=[...footer.querySelectorAll(".ir-bag-section")]
        .find(el=>el.dataset.irBagId===bag.id);
      section?.scrollIntoView({block:"nearest",behavior:"smooth"});
    },true);
  }
  let capacity=tab.querySelector(":scope > .ir-capacity-note");
  if(!capacity){capacity=node("div","ir-capacity-note");inventory.after(capacity);}
  const attr=attunementCount(app.actor);
  let att=tab.querySelector(":scope > .ir-attunement-counter");
  if(!att)att=node("div","ir-attunement-counter");
  toolbar.before(att); // every refresh: moving the toolbar must not leave the counter behind
  att.textContent=`✶ ATTUNEMENT ${attr.value} / ${attr.max}`;
  renderGrid(app,root,tab,state);
  renderBags(app,root,footer,state);
}

// Update the custom presentation when a third-party module changes Item documents
// without fully re-rendering the character sheet.
function refreshAffected(parent) {
  if(parent?.type!=="character")return;
  for(const app of activeApps){
    if(app.actor?.uuid!==parent.uuid)continue;
    const root=rootOf(app);
    if(!root?.isConnected){activeApps.delete(app);continue;}
    if(!root.classList.contains("ir-enhanced") || refreshScheduled.has(app))continue;
    refreshScheduled.add(app);
    requestAnimationFrame(()=>{
      refreshScheduled.delete(app);
      const liveRoot=rootOf(app);
      if(liveRoot?.classList.contains("ir-enhanced"))refreshSheet(app,liveRoot);
    });
  }
}
Hooks.on("updateItem",item=>refreshAffected(item.parent));
Hooks.on("createItem",item=>refreshAffected(item.parent));
Hooks.on("deleteItem",item=>refreshAffected(item.parent));
Hooks.on("updateActor",actor=>refreshAffected(actor));
Hooks.on("closeApplicationV2",app=>{ const root=rootOf(app); if(root)releaseSplitLayout(root); activeApps.delete(app); portraitFraming.forget(app); });

// The Tidy 5e character sheet gets its own layout through Tidy's public API. The
// equipment, Weapon Set, DAS and container rules above are the same for both sheets.
connectTidySheet({
  MODULE_ID, states, activeApps, local, node, rootOf, missingSystemFeatures, WEAPONS, PHYSICAL_TYPES,
  equipmentSlots, combatStrip, refreshPaperdoll, renderGrid, renderBags, gridDropSetup,
  getVisualItems, referenceCapacity, emptyMargin, parseDrop, readDragData, blockDrop,
  keepDASSource, dropOnSlot, canEditSlot, isEquippable, toggleEquipped, removeSlot,
  markDefaultPortrait, PORTRAIT_PLACEHOLDER
});
