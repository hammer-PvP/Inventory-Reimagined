/**
 * Inventory Reimagined v0.1.2 — native-first visual integration.
 * D&D5e 6.1.2 / Foundry VTT 14.371
 *
 * No third-party code is bundled. The module keeps native Actor/Item nodes
 * in place, and applies presentation-only changes for the initial release.
 */
const MODULE_ID = "inventory-reimagined";
const log = (...args) => console.info(`[${MODULE_ID}]`, ...args);
const states = new WeakMap();
const activeApps = new Set();
const refreshScheduled = new WeakSet();
let curations = null;
const SLOT_COLUMNS = {
  // Character-panel layout approved in QA: 8 slots per column, 4 weapons along the bottom.
  left: ["head", "neck", "shoulders", "back", "chest", "clothes2", "clothes", "wrists"],
  right: ["hands", "waist", "legs", "feet", "ring1", "ring2", "trinket1", "trinket2"],
  weapons: ["mainhand:1", "offhand:1", "mainhand:2", "offhand:2"]
};
const ALL_SLOTS = [...SLOT_COLUMNS.left, ...SLOT_COLUMNS.right, ...SLOT_COLUMNS.weapons];
const EQUIPMENT_FLAG = "equipmentSlots";
const RARITIES = { common: "#979ba0", uncommon: "#55a777", rare: "#488ccd", veryRare: "#9b6bca", legendary: "#dca35e", artifact: "#bd954d" };
const rarityRank = { common: 0, uncommon: 1, rare: 2, veryRare: 3, legendary: 4, artifact: 5 };
const local = key => game.i18n.localize(`IR.${key}`);

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "enabled", {
    name: "IR.Enabled", hint: "IR.EnabledHint", scope: "client", config: true,
    type: Boolean, default: true, requiresReload: true
  });
  game.settings.register(MODULE_ID, "mainCapacity", {
    name: "IR.SlotsSettings", hint: "IR.SlotsHint", scope: "world", config: true,
    type: Number, default: 1000, range: { min: 1, max: 10000, step: 1 }
  });
});

Hooks.once("ready", async () => {
  if (game.system.id !== "dnd5e") return;
  if (game.system.version !== "6.1.2") {
    console.warn(`[${MODULE_ID}] D&D5e ${game.system.version} is untested; v0.1.2 targets 6.1.2.`);
    return; // fail closed on a system version not inspected
  }
  try {
    const response = await fetch(`modules/${MODULE_ID}/data/placeholders.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    curations = await response.json();
    log("D&D5e native-first skin ready; Foundry", game.version);
  } catch (error) {
    console.error(`[${MODULE_ID}] Could not load curated slot images`, error);
    curations = { slots: {} };
  }
});

// A single generic V2 hook avoids replacing the D&D5e sheet class or its PARTS.
Hooks.on("renderApplicationV2", app => {
  if (!game.settings?.get || !game.settings.get(MODULE_ID, "enabled")) return;
  if (game.system?.id !== "dnd5e" || game.system?.version !== "6.1.2") return;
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
  activeApps.add(app);
  mountSidebar(app, root, state);
  mountInventory(app, root, state);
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

// A heuristic is used ONLY to show pre-existing equipped items that have no chosen slot.
// This does not change the game system's data and has no mechanical restrictions.
function proposedSlot(item) {
  const name = item.name?.toLocaleLowerCase() ?? "";
  const type = item.type;
  const kind = String(item.system?.type?.value ?? "").toLowerCase();
  const test = re => re.test(name);
  if (test(/ring|anel/)) return ["ring1", "ring2"];
  if (test(/amulet|necklace|pendant|collar|colar|amuleto/)) return ["neck"];
  if (test(/pauldron|shoulder|ombreira|ombro/)) return ["shoulders"];
  if (test(/cloak|cape|mantle|manto|capa/)) return ["back"];
  if (test(/helmet|helm|hat|hood|capacete|elmo|chapéu/)) return ["head"];
  if (test(/bracer|vambrace|wrist|bracelete|bracelet|pulseira|braçadeira/)) return ["wrists"];
  if (test(/gauntlet|glove|luva/)) return ["hands"];
  if (test(/belt|cinto/)) return ["waist"];
  if (test(/boot|shoe|slipper|bota|sapato/)) return ["feet"];
  if (test(/greave|legguard|leggings|pants|trouser|calça|perneira/)) return ["legs"];
  if (test(/tabard|herald|uniform|tabardo|heráldica/)) return ["clothes2", "clothes"];
  if (test(/robe|shirt|clothes|clothing|tunic|dress|disguise|roupa|camisa|disfarce|vestido/)) return ["clothes", "clothes2"];
  if (test(/trinket|charm|talisman|brooch|broche/)) return ["trinket1", "trinket2"];
  if (type === "weapon") return ["mainhand:1", "mainhand:2", "offhand:1", "offhand:2"];
  if (test(/shield|escudo/) || kind === "shield") return ["offhand:1", "offhand:2"];
  if (type === "equipment" && (kind.includes("armor") || test(/armor|armour|breastplate|mail|armadura|peitoral/))) return ["chest"];
  return ["trinket1", "trinket2", "clothes", "clothes2", "chest", "wrists", "hands"];
}

// v0.1.2: display both sets while only one set is mechanically equipped.
const WEAPONS = SLOT_COLUMNS.weapons;
const getActiveSet = actor => Math.max(0, Math.min(1, Number(actor.getFlag(MODULE_ID, "activeWeaponSet") ?? 0)));
const rawDASBar = () => game.modules.get("darsh-dnd-ui")?.active ? game.modules.get("darsh-dnd-ui")?.api?.bar : null;
function dasFor(actor) {
  const bar = rawDASBar();
  return bar?.actor?.uuid === actor.uuid && bar?.layout?.weapons ? bar : null;
}
function dasOtherActor(actor) {
  const bar = rawDASBar();
  return !!bar && bar.actor?.uuid !== actor.uuid;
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
  // DAS may have a stored layout even when its bar is showing a different Actor.
  // Reading that layout is safe; write/switch operations remain blocked until the bar matches.
  if (game.modules.get("darsh-dnd-ui")?.active) {
    const raw=actor.getFlag("darsh-dnd-ui","layout")?.weapons;
    if(raw?.sets){
      return {das:null,active:Number(raw.active??0),sets:[0,1].map(i=>[0,1].map(hand=>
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
function requiredAttunement(item) { return ["required", "optional"].includes(item?.system?.attunement); }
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
    if (!isEquippable(item) || !item.system.equipped || seen.has(id)) continue;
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
function inform(message) { ui.notifications.warn(`Inventory Reimagined: ${message}`); }
function itemDragData(item, extra={}) {
  return { ...item.toDragData(), inventoryReimagined: extra };
}
function dragItem(event, item, extra={}) {
  if (!item?.isOwner) return event.preventDefault();
  const data = itemDragData(item, extra);
  event.dataTransfer.setData("text/plain", JSON.stringify(data));
  event.dataTransfer.effectAllowed = "move";
}
function parseDrop(event, actor) {
  let data;
  try { data = JSON.parse(event.dataTransfer?.getData("text/plain") || event.dataTransfer?.getData("application/json") || "null"); }
  catch { return null; }
  if (data?.type !== "Item" || typeof data.uuid !== "string") return null;
  const prefix = `${actor.uuid}.Item.`;
  if (!data.uuid.startsWith(prefix)) return null; // external Actors stay native
  const id = data.uuid.slice(prefix.length).split(".")[0];
  const item = actor.items.get(id);
  return item ? { item, extra: data.inventoryReimagined ?? {} } : null;
}
function blockDrop(event) { event.preventDefault(); event.stopImmediatePropagation(); }
async function safeOperation(action, msg="Action blocked by native validation or permissions") {
  try { return await action(); }
  catch(error) { console.warn(`[${MODULE_ID}]`, error); inform(msg); return false; }
}
async function writeSlots(actor, positions) {
  return actor.setFlag(MODULE_ID, EQUIPMENT_FLAG, positions);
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
  const actor = app.actor;
  const set = Number(slotId.split(":")[1]) - 1;
  const hand = slotId.startsWith("offhand") ? 1 : 0;
  if (item && !isWeaponItem(item)) return inform("only weapons and shields belong to a Weapon Set.");
  const ws = weaponSetState(actor);
  const main = ws.sets[set]?.[0];
  if (item && hand === 1 && twoHanded(main) && main.id !== item.id)
    return inform("two-handed weapon reserves the off hand.");
  if (item && hand === 1 && twoHanded(item)) return inform("two-handed weapons must use Main Hand.");
  if (ws.das) {
    if (!ws.das.canArrange) return inform("DAS controls this weapon set and it is locked.");
    const from = sourceSlot && WEAPONS.includes(sourceSlot) ? {
      set: Number(sourceSlot.split(":")[1]) - 1, hand: sourceSlot.startsWith("offhand") ? 1 : 0
    } : null;
    return safeOperation(async () => {
      await ws.das.setWeaponSlot(set, hand, item ? `Item.${item.id}` : null, from);
      refreshSheet(app, root);
    }, "DAS rejected the weapon slot change.");
  }
  if (game.modules.get("darsh-dnd-ui")?.active && !ws.das) return inform("DAS controls weapon sets; select this Actor in its Combat UI before changing them.");
  return safeOperation(async () => {
    const saved = savedSlots(actor);
    const old = saved[slotId];
    if (sourceSlot && WEAPONS.includes(sourceSlot) && sourceSlot !== slotId) {
      // Swap only when the target is a legal weapon placement.
      if (old && sourceSlot.startsWith("offhand") && twoHanded(actor.items.get(old)))
        return inform("cannot move a two-handed weapon to Off Hand.");
      saved[sourceSlot] = old;
    }
    if (item) {
      // A single Item cannot be active in two different hands within the same set.
      for (const slot of WEAPONS) if (saved[slot] === item.id && slot !== slotId && !sourceSlot) delete saved[slot];
      saved[slotId] = item.id;
    } else delete saved[slotId];
    if (hand === 0 && item && twoHanded(item)) delete saved[`offhand:${set+1}`];
    if (item?.system?.container) await item.update({ "system.container": null });
    await writeSlots(actor, saved);
    await syncLocalWeapons(actor, saved, ws.active);
    refreshSheet(app, root);
  });
}
async function switchWeaponSet(app, root, next) {
  const actor = app.actor;
  if (!canEditSlot(app, root)) return;
  const ws = weaponSetState(actor);
  if (ws.das) {
    if (!ws.das.canEdit) return inform("DAS weapon set switching is locked.");
    return safeOperation(async () => { await ws.das.selectWeaponSet(next); refreshSheet(app, root); });
  }
  if (game.modules.get("darsh-dnd-ui")?.active && !ws.das) return inform("Select this Actor in DAS before switching sets.");
  return safeOperation(async () => {
    const saved = savedSlots(actor);
    await syncLocalWeapons(actor, saved, next);
    await actor.setFlag(MODULE_ID, "activeWeaponSet", next);
    refreshSheet(app, root);
  });
}
async function equipIntoSlot(app, root, slotId, item, sourceSlot=null) {
  if (!canEditSlot(app, root, item)) return inform("no permission to equip this Item.");
  if (!isEquippable(item)) return inform("this Item has no native Equipped property.");
  if (WEAPONS.includes(slotId)) return setWeaponSlot(app, root, slotId, item, sourceSlot);
  return safeOperation(async () => {
    const actor = app.actor;
    const current = resolveEquippedSlots(actor)[slotId];
    const saved = savedSlots(actor);
    if (sourceSlot && !WEAPONS.includes(sourceSlot) && sourceSlot !== slotId) {
      if (current) saved[sourceSlot] = current.id;
      else delete saved[sourceSlot];
    } else if (current && current.id !== item.id) {
      await current.update({ "system.equipped": false });
    }
    for (const key of Object.keys(saved)) if (saved[key] === item.id && key !== slotId && key !== sourceSlot) delete saved[key];
    saved[slotId] = item.id;
    if (item.system.container) await item.update({ "system.container": null });
    if (!item.system.equipped) await item.update({ "system.equipped": true });
    await writeSlots(actor, saved);
    refreshSheet(app, root);
  });
}
async function removeSlot(app, root, id) {
  if (!canEditSlot(app, root)) return;
  if (WEAPONS.includes(id)) return setWeaponSlot(app, root, id, null);
  const item = resolveEquippedSlots(app.actor)[id];
  if (!item) return;
  return safeOperation(async () => {
    await item.update({ "system.equipped": false });
    const saved = savedSlots(app.actor); delete saved[id];
    await writeSlots(app.actor, saved);
    refreshSheet(app, root);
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
  wrapper.addEventListener("dragstart", event => {
    const item = resolveEquippedSlots(app.actor)[id];
    if (!canEditSlot(app, root, item) || !item) return event.preventDefault();
    dragItem(event, item, { fromSlot: id });
  });
  for (const name of ["dragover", "dragenter"]) wrapper.addEventListener(name, event => {
    if (!canEditSlot(app, root)) return;
    event.preventDefault(); wrapper.classList.add("ir-drop-target");
  });
  wrapper.addEventListener("dragleave", () => wrapper.classList.remove("ir-drop-target"));
  wrapper.addEventListener("drop", event => {
    wrapper.classList.remove("ir-drop-target");
    const data = parseDrop(event, app.actor);
    if (!data || !canEditSlot(app, root, data.item)) return;
    blockDrop(event);
    if (data.extra.fromSlot === id) return;
    equipIntoSlot(app, root, id, data.item, data.extra.fromSlot);
  });
  wrapper.addEventListener("click", event => {
    event.stopPropagation();
    const item = resolveEquippedSlots(app.actor)[id];
    if (item) nativeUseSlotItem(app, root, item);
  });
  wrapper.addEventListener("contextmenu", event => {
    const item = resolveEquippedSlots(app.actor)[id];
    if (!item) return;
    event.preventDefault(); event.stopPropagation();
    contextMenu(app, root, item, event, id);
  });
  wrapper.addEventListener("keydown", event => {
    if (!["Enter", " "].includes(event.key)) return;
    event.preventDefault(); wrapper.click();
  });
  return wrapper;
}
function refreshPaperdoll(app, root) {
  const occupied = resolveEquippedSlots(app.actor);
  const ws = weaponSetState(app.actor);
  for (const el of root.querySelectorAll('.ir-paperdoll .ir-slot')) {
    const item = occupied[el.dataset.slot];
    el.classList.toggle("ir-occupied", !!item);
    el.classList.toggle("ir-two-handed-reserved", el.dataset.slot.startsWith("offhand:")
      && twoHanded(ws.sets[Number(el.dataset.slot.split(":")[1])-1]?.[0]));
    el.draggable = !!item;
    el.querySelectorAll(":scope > .ir-item-image, :scope > .ir-slot-indicator").forEach(n => n.remove());
    if (!item) { el.title = el.dataset.slot; continue; }
    const picture = node("img", "ir-item-image");
    picture.src = item.img; picture.alt = ""; picture.draggable = false; el.append(picture);
    el.title = item.name;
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
  const readout = root.querySelector(".ir-weapon-readout");
  if (readout) renderWeaponStats(app, readout, ws);
}
function renderWeaponStats(app, target, ws) {
  target.replaceChildren();
  const current = ws.sets[ws.active] ?? [];
  const title = node("strong", "", `SET ${ws.active+1} · ATTACK`);
  target.append(title);
  const item = current.find(i => i?.type === "weapon");
  if (!item) { target.append(node("span", "", "—")); return; }
  const activity = [...(item.system?.activities?.values?.() ?? [])].find(a => a.type === "attack");
  // Native D&D5e activity labels (not a homebrew attack calculator).
  const hit = activity?.labels?.toHit || activity?.labels?.modifier || null;
  const damages = activity?.labels?.damages;
  const damageLabel = Array.isArray(damages) ? damages.map(p =>
    [p.formula, p.damageType].filter(Boolean).join(" ")).filter(Boolean).join(" + ") : "";
  target.append(node("span", "", item.name));
  if(hit) target.append(node("span", "ir-weapon-hit", `${hit} Hit`));
  if(damageLabel) target.append(node("span", "ir-weapon-damage", damageLabel));
  if(!hit && !damageLabel) target.append(node("span", "ir-weapon-preview", activity?.name || "See native Activity"));
  const action = node("button", "ir-stats-use", "⚔");
  action.type = "button"; action.title = "Use native attack Activity";
  action.addEventListener("click", () => nativeUseSlotItem(app, rootOf(app), item));
  target.append(action);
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
  vitals.append(stats); card.append(vitals);
  const paperdoll = node("div", "ir-paperdoll");
  paperdoll.setAttribute("aria-label", "Equipment panel"); paperdoll.append(portrait);
  const layout = node("div", "ir-equipment-layout");
  for (const side of ["left", "right"]) {
    const column = node("div", `ir-slot-column ir-${side}`);
    for (const key of SLOT_COLUMNS[side]) column.append(makeSlot(app, root, key));
    layout.append(column);
  }
  paperdoll.append(layout);
  const weapons = node("div", "ir-weapon-sets");
  for (let i=1;i<=2;i++) {
    const pair = node("div", "ir-weapon-pair"); pair.dataset.set=String(i);
    const row = node("div", "ir-weapon-row");
    row.append(makeSlot(app, root, `mainhand:${i}`), makeSlot(app, root, `offhand:${i}`));
    const choose=node("button", "ir-switch-set", `SET ${i}`);
    choose.type="button"; choose.title=`Switch to Weapon Set ${i}`;
    choose.addEventListener("click",event=>{event.stopPropagation();switchWeaponSet(app,root,i-1);});
    pair.append(row,choose);weapons.append(pair);
  }
  paperdoll.append(weapons); card.append(paperdoll);
  card.append(node("div","ir-weapon-readout"));
  refreshPaperdoll(app, root);
  state.sidebar = card;
}

function refreshSheet(app, root) {
  if (!root?.isConnected) return;
  refreshPaperdoll(app, root);
  const tab=root.querySelector('.tab[data-tab="inventory"]');
  if (tab) mountInventory(app, root, states.get(app));
}

// One item card implementation shared by Main Inventory and all containers.
function cardFor(app, root, item, state, destination) {
  const card = node("div", "ir-item-card");
  card.tabIndex=0; card.draggable=!!item.isOwner; card.dataset.itemId=item.id;
  card.title = item.name;
  card.style.setProperty("--ir-rarity", RARITIES[item.system?.rarity] ?? "#586474");
  const picture=node("img", "ir-card-image"); picture.src=item.img; picture.alt=""; picture.draggable=false;
  card.append(picture);
  const qty=Number(item.system?.quantity ?? 1);
  if(qty>1) card.append(indicator("ir-quantity",`×${qty}`));
  const uses=item.system?.uses;
  if(uses && Number(uses.max)>0) card.append(indicator("ir-charges",`${uses.value ?? 0}/${uses.max}`));
  if(item.system?.equipped) card.append(indicator("ir-equipped", "✦"));
  if(item.system?.attuned) card.append(indicator("ir-attuned","✶"));
  if(requiredAttunement(item) && !item.system?.attuned) card.title+= " · Attunement required";
  card.addEventListener("click", () => nativeUseSlotItem(app, root, item));
  card.addEventListener("keydown", e => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); card.click(); }
  });
  card.addEventListener("contextmenu", e => {
    e.preventDefault(); e.stopPropagation(); contextMenu(app, root, item, e);
  });
  card.addEventListener("dragstart",e=>dragItem(e,item,{fromBag:destination ?? null}));
  return card;
}
function indicator(cls,label) {
  const el=node("span",`ir-indicator ${cls}`,label); el.setAttribute("aria-hidden","true"); return el;
}
function getVisualItems(app, container=null) {
  const actor=app.actor;
  const slots=resolveEquippedSlots(actor);
  const occupied = new Set(Object.values(slots).filter(Boolean).map(i=>i.id));
  return actor.items.filter(item => {
    if(!["weapon","equipment","consumable","loot","tool"].includes(item.type)) return false;
    if((item.system?.container ?? null) !== container) return false;
    if(container === null && occupied.has(item.id)) return false;
    return item.type !== "class" && item.type !== "subclass" && item.type !== "race" && item.type !== "background";
  });
}
function sortFor(items, state, containerId, actor) {
  const order=actor.getFlag(MODULE_ID,"manualPositions") ?? {};
  const places=order[containerId ?? "main"] ?? {};
  const num = x => Number(x?.value ?? x ?? 0) || 0;
  return items.slice().sort((a,b) => {
    const sa=a.system ?? {}, sb=b.system ?? {};
    if(state.sort === "name") return a.name.localeCompare(b.name);
    if(state.sort === "quantity") return num(sb.quantity)-num(sa.quantity);
    if(state.sort === "rarity") return (rarityRank[sb.rarity]??-1)-(rarityRank[sa.rarity]??-1);
    if(state.sort === "weight") return num(sb.weight)-num(sa.weight);
    if(state.sort === "value") return num(sb.price)-num(sa.price);
    return num(places[a.id]??1000000)-num(places[b.id]??1000000);
  });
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
  if(!app.actor.isOwner || !item?.isOwner)return inform("no permission to move this item.");
  if(state.search.trim()) return inform("clear the search before placing an item manually.");
  const actor=app.actor;
  return safeOperation(async()=>{
    const previousContainer=item.system?.container??null;
    if(previousContainer !== (containerId??null)){
      if(containerId){
        const dest=actor.items.get(containerId);
        if(!dest || dest.type!=="container" || !(await dest.system.canDropContents()))return;
      }
      await item.update({"system.container":containerId??null});
    }
    const values=actor.getFlag(MODULE_ID,"manualPositions")??{};
    const key=containerId??"main";
    const oldKey=previousContainer??"main";
    values[key]??={};
    values[oldKey]??={};
    const otherItems=getVisualItems(app,containerId).filter(i=>i.id!==item.id);
    const originalPositions=manualLayout(otherItems,actor,containerId,Math.max(32,index+1));
    const occupant=originalPositions[index];
    const ownPreviousIndex=previousContainer===containerId
      ? manualLayout([...otherItems,item],actor,containerId,Math.max(32,index+1)).findIndex(i=>i?.id===item.id)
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
  },"could not move or reorder item.");
}
function gridDropSetup(app,root,grid,state,containerId) {
  grid.dataset.irContainer=containerId??"";
  grid.addEventListener("dragover",e=>{
    if(!app.actor.isOwner)return;
    e.preventDefault();grid.classList.add("ir-drop-target");
  });
  grid.addEventListener("dragleave",e=>{
    if(!grid.contains(e.relatedTarget))grid.classList.remove("ir-drop-target");
  });
  grid.addEventListener("drop",e=>{
    grid.classList.remove("ir-drop-target");
    const data=parseDrop(e,app.actor);if(!data||!app.actor.isOwner)return;
    blockDrop(e);
    const cell=e.target.closest("[data-ir-index]");
    const index=cell?Number(cell.dataset.irIndex):grid.querySelectorAll(".ir-item-card").length;
    const perform=async()=>{
      if(data.extra.fromSlot)await removeSlot(app,root,data.extra.fromSlot);
      await manualMove(app,data.item,state,containerId,Math.max(0,index));
    };
    safeOperation(perform);
  });
}
function renderGrid(app,root,tab,state) {
  let grid=tab.querySelector(":scope > .ir-main-grid");
  if(!grid){grid=node("div","ir-main-grid");tab.querySelector('.inventory-element')?.after(grid);}
  grid.replaceChildren();
  const all=getVisualItems(app);
  const cap=Math.max(1,Number(game.settings.get(MODULE_ID,"mainCapacity"))||1000);
  const query=state.search.toLocaleLowerCase().trim();
  const filtered=all.filter(i=>!query||i.name.toLocaleLowerCase().includes(query));
  if(state.sort==="manual" && !query){
    const saved=app.actor.getFlag(MODULE_ID,"manualPositions")?.main ?? {};
    const end=Math.max(32,filtered.length+8,...filtered.map(i=>(saved[i.id]??-1)+9));
    const visible=Math.min(Math.max(cap,filtered.length),end);
    const cells=manualLayout(filtered,app.actor,null,visible);
    for(let i=0;i<cells.length;i++){
      const item=cells[i];
      const card=item?cardFor(app,root,item,state,null):node("div","ir-empty-slot");
      card.dataset.irIndex=String(i);grid.append(card);
    }
  } else {
    const items=sortFor(filtered,state,null,app.actor);
    for(let i=0;i<items.length;i++){
      const card=cardFor(app,root,items[i],state,null);card.dataset.irIndex=String(i);grid.append(card);
    }
    const visible=Math.min(Math.max(cap,items.length),Math.max(32,items.length+8));
    for(let i=items.length;i<visible;i++){
      const empty=node("div","ir-empty-slot");empty.dataset.irIndex=String(i);grid.append(empty);
    }
  }
  // Rebind destination listeners on a fresh wrapper without cloning live item listeners.
  const replacement=node("div","ir-main-grid");
  while(grid.firstChild)replacement.append(grid.firstChild);
  grid.replaceWith(replacement);
  gridDropSetup(app,root,replacement,state,null);
  const capLabel=tab.querySelector(":scope > .ir-capacity-note");
  if(capLabel){capLabel.textContent=`Visual slots: ${all.length} / ${cap} · Preview`;
    capLabel.classList.toggle("ir-over-capacity",all.length>cap);}
}
function renderBags(app,root,target,state) {
  target.replaceChildren();
  const actor=app.actor;
  const containers=actor.items.filter(i=>i.type==="container" && !actor.items.get(i.system?.container));
  if(!containers.length)return;
  target.append(node("h3","ir-bag-title",local("Bags")));
  const renderContainer=(bag,depth=0)=>{
    if(depth>5)return;
    const section=node("section","ir-bag-section");
    const header=node("div","ir-bag-header");
    const img=node("img","ir-bag-thumb");img.src=bag.img;img.alt="";
    header.append(img,node("span","ir-bag-name",bag.name));
    header.append(node("span","ir-bag-status",bag.system?.equipped?local("Equipped"):local("Unequipped")));
    const contents=actor.items.filter(i=>i.system?.container===bag.id);
    header.append(node("span","ir-bag-count",`${contents.length} ${local("BagContents")}`));
    const open=node("button","ir-bag-native-open","↗");open.type="button";open.title=local("OpenContainer");
    open.addEventListener("click",()=>bag.sheet?.render({force:true}));
    const toggle=node("button","ir-bag-toggle","▾");toggle.type="button";
    const collapsed=state.collapsedBags.has(bag.id);
    toggle.setAttribute("aria-expanded",String(!collapsed));
    section.classList.toggle("ir-collapsed",collapsed);
    toggle.addEventListener("click",()=>{
      const next=!section.classList.contains("ir-collapsed");
      section.classList.toggle("ir-collapsed",next);
      if(next)state.collapsedBags.add(bag.id);else state.collapsedBags.delete(bag.id);
      toggle.setAttribute("aria-expanded",String(!next));
    });
    header.append(open,toggle);
    header.addEventListener("dblclick", e=>{if(!e.target.closest("button"))bag.sheet?.render({force:true});});
    section.append(header);
    const grid=node("div","ir-bag-grid");
    const sorted=sortFor(contents.filter(i=>i.type!=="container"),state,bag.id,actor);
    sorted.forEach((item,index)=>{
      const card=cardFor(app,root,item,state,bag.id);
      card.dataset.irIndex=String(index);grid.append(card);
    });
    if(!sorted.length)grid.append(node("div","ir-empty-message",local("NoContents")));
    gridDropSetup(app,root,grid,state,bag.id);
    section.append(grid);target.append(section);
    for(const nested of contents.filter(i=>i.type==="container"))renderContainer(nested,depth+1);
  };
  containers.forEach(bag=>renderContainer(bag));
}
function contextMenu(app,root,item,event,slot=null) {
  document.querySelector(".ir-context-menu")?.remove();
  const menu=node("div","ir-context-menu");menu.setAttribute("role","menu");
  const add=(label,callback,enabled=true)=>{
    if(!enabled)return;
    const btn=node("button","ir-context-action",label);btn.type="button";
    btn.addEventListener("click",()=>{menu.remove();safeOperation(callback);});menu.append(btn);
  };
  add("Use / Attack",()=>nativeUseSlotItem(app,root,item));
  const vanilla=game.modules.get("dnd5e-combat")?.active ? game.modules.get("dnd5e-combat")?.api?.vanilla?.use : null;
  add("Use without DAS",()=>vanilla(item),typeof vanilla==="function");
  add("Inspect Item",()=>item.sheet?.render({force:true}));
  const editable=canEditSlot(app,root,item);
  if(slot) add("Unequip / Remove from Slot",()=>removeSlot(app,root,slot),editable);
  else if(isEquippable(item)) add(item.system.equipped?"Unequip":"Equip",async()=>{
    if(item.system.equipped) { await item.update({"system.equipped":false});refreshSheet(app,root); }
    else {
      const target=proposedSlot(item).find(k=>!resolveEquippedSlots(app.actor)[k]);
      if(target)await equipIntoSlot(app,root,target,item);
      else inform("all suggested slots are occupied; drag the item onto a slot to replace it.");
    }
  },editable);
  if(requiredAttunement(item)) add(item.system.attuned?"End Attunement":"Confirm Attunement",async()=>{
    const {value,max}=attunementCount(app.actor);
    if(!item.system.attuned && value>=max)return inform(`attunement limit reached (${value}/${max}).`);
    if(!item.system.attuned){
      const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm Attunement"},
        content:`<p>Confirm that ${item.name.replaceAll("<","&lt;")} has completed attunement according to your game's rules?</p>`});
      if(!ok)return;
    }
    await item.update({"system.attuned":!item.system.attuned});refreshSheet(app,root);
  },editable);
  const favId=foundry.utils.buildRelativeUuid(item,app.actor);
  const isFav=app.actor.system.hasFavorite?.(favId);
  add(isFav?"Remove Favorite":"Add Favorite",()=> isFav ? app.actor.system.removeFavorite(favId)
    : app.actor.system.addFavorite({type:"item",id:favId}),editable && !!app.actor.system.addFavorite);
  menu.style.left=`${Math.min(event.clientX,window.innerWidth-220)}px`;
  menu.style.top=`${Math.min(event.clientY,window.innerHeight-280)}px`;
  document.body.append(menu);
  const close=e=>{if(!menu.contains(e.target)){menu.remove();document.removeEventListener("pointerdown",close,true);}};
  document.addEventListener("pointerdown",close,true);
}
function mountInventory(app,root,state) {
  if(!state)return;
  const tab=root.querySelector('.tab[data-tab="inventory"]');
  const inventory=tab?.querySelector('.inventory-element');
  if(!tab || !inventory)return;
  tab.classList.toggle("ir-grid-mode",state.mode==="grid");
  tab.classList.toggle("ir-list-mode",state.mode==="list");
  let toolbar=tab.querySelector(":scope > .ir-toolbar");
  if(!toolbar){
    toolbar=node("div","ir-toolbar");
    const controls=node("div","ir-toolbar-controls");
    const search=node("input","ir-search");search.type="search";search.placeholder=local("Search");search.value=state.search;
    search.addEventListener("input",()=>{state.search=search.value;renderGrid(app,root,tab,state);});
    const sort=node("select","ir-sort");
    for(const [value,label] of [["manual","SortManual"],["name","SortName"],["quantity","SortQuantity"],["rarity","SortRarity"],["weight","SortWeight"],["value","SortValue"]]){
      const option=node("option","",local(label));option.value=value;sort.append(option);
    }
    sort.value=state.sort;
    sort.addEventListener("change",()=>{state.sort=sort.value;renderGrid(app,root,tab,state);
      renderBags(app,root,tab.querySelector(".ir-bag-sections"),state);});
    const toggle=node("button","ir-mode-toggle",local("ListMode"));toggle.type="button";
    toggle.addEventListener("click",()=>{
      state.mode=state.mode==="grid"?"list":"grid";
      tab.classList.toggle("ir-grid-mode",state.mode==="grid");
      tab.classList.toggle("ir-list-mode",state.mode==="list");
      toggle.textContent=local(state.mode==="grid"?"ListMode":"GridMode");
      search.disabled=sort.disabled=state.mode==="list";
    });
    search.disabled=sort.disabled=state.mode==="list";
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
  let capacity=tab.querySelector(":scope > .ir-capacity-note");
  if(!capacity){capacity=node("div","ir-capacity-note");inventory.after(capacity);}
  const attr=attunementCount(app.actor);
  let att=tab.querySelector(":scope > .ir-attunement-counter");
  if(!att){att=node("div","ir-attunement-counter");toolbar.before(att);}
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
Hooks.on("closeApplicationV2",app=>activeApps.delete(app));
