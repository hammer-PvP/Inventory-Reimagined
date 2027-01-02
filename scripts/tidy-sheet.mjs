/**
 * Inventory Reimagined — Tidy 5e character sheet.
 *
 * Everything enters through Tidy's public API: one sidebar tab for the equipment
 * panel and one content callback for the Inventory tab. Tidy keeps its header,
 * search, filters, weight, attunement, currency and item list. Nothing here runs
 * for the native D&D5e sheet, and no Tidy node is moved or removed.
 */
const EQUIPMENT_TAB = "inventory-reimagined-equipment";
const EQUIP_LABELS = new Set(["TIDY5E.CONTEXTMENU.Action.Equip", "TIDY5E.CONTEXTMENU.Action.Unequip"]);
// Tidy areas that know what to do with one of the character's Items.
const TIDY_DROP_AREAS = '[data-tab-contents-for="favorites"], [data-tidy-sheet-part="sheet-pins"]';
const IR_DROP_AREAS = ".ir-main-grid, .ir-bag-grid, .ir-bag-header, .ir-tidy-band";

export function connectTidySheet(core) {
  const { MODULE_ID, states, activeApps, local, node, rootOf } = core;
  const boundRoots = new WeakSet();
  let menuTarget = null;

  Hooks.once("tidy5e-sheet.ready", api => {
    if (!game.settings.get(MODULE_ID, "enabled")) return;
    const missing = [...core.missingSystemFeatures(), ...missingApi(api)];
    if (missing.length) {
      console.warn(`[${MODULE_ID}] Tidy 5e sheet left unchanged. Not available: ${missing.join(", ")}.`);
      return;
    }
    api.registerCharacterSidebarTab(new api.models.HtmlTab({
      title: "IR.TidyEquipmentTab", iconClass: "fa-solid fa-shield-halved", tabId: EQUIPMENT_TAB,
      html: "", renderScheme: "force", tabContentsClasses: ["ir-tidy-equipment"],
      onRender: ({ app, tabContentsElement }) => safely(() => mountEquipment(app, tabContentsElement))
    }));
    // Without injectParams Tidy only calls back after each render and inserts nothing.
    api.registerCharacterContent(new api.models.HtmlContent({
      html: "", renderScheme: "force",
      onRender: ({ app }) => safely(() => mount(app))
    }));
  });

  /** Tidy builds the Item menu itself; only Equip must follow the slot and Weapon Set rules. */
  Hooks.on("dnd5e.getItemContextOptions", (item, options) => {
    const target = menuTarget;
    menuTarget = null;
    if (!target || target.el.dataset.itemId !== item.id || !core.isEquippable(item)) return;
    const { app, root, el } = target;
    if (!core.canEditSlot(app, root, item)) return;
    const equip = options.find(option => EQUIP_LABELS.has(option.label));
    if (equip) equip.onClick = () => core.toggleEquipped(app, root, item, el.dataset.slot);
  });

  function missingApi(api) {
    return Object.entries({
      registerCharacterSidebarTab: typeof api?.registerCharacterSidebarTab === "function",
      registerCharacterContent: typeof api?.registerCharacterContent === "function",
      HtmlTab: typeof api?.models?.HtmlTab === "function",
      HtmlContent: typeof api?.models?.HtmlContent === "function"
    }).filter(([, available]) => !available).map(([name]) => name);
  }

  /** A failure here must never stop Tidy from rendering its own sheet. */
  function safely(action) {
    try { action(); }
    catch (error) { console.error(`[${MODULE_ID}] non-fatal Tidy 5e integration error`, error); }
  }

  function stateFor(app) {
    let state = states.get(app);
    if (!state) {
      state = { mode: "grid", sort: "manual", search: "", filter: null, collapsedBags: new Set(), mainCollapsed: false };
      state.refresh = () => safely(() => refresh(app, state));
      states.set(app, state);
    }
    return state;
  }

  const inventoryTab = root => root.querySelector('[data-tab-contents-for="inventory"]');

  // ---------------------------------------------------------------- Equipment

  function mountEquipment(app, container) {
    const root = rootOf(app);
    if (!container || !root || container.querySelector(":scope > .ir-paperdoll")) return;
    const paperdoll = node("div", "ir-paperdoll");
    paperdoll.setAttribute("aria-label", local("EquipmentPanel"));
    paperdoll.append(node("div", "ir-tidy-portrait"), ...core.equipmentSlots(app, root));
    container.replaceChildren(paperdoll, core.combatStrip(app));
    // Tidy calls sidebar tabs after the content callback, so a new panel has to be
    // filled here: otherwise it stays empty until the next render.
    mount(app);
  }

  function refreshPortrait(app, root) {
    const holder = root.querySelector(".ir-tidy-portrait");
    if (!holder) return;
    const isDefault = core.markDefaultPortrait(app.actor, holder.parentElement, app.actor.img);
    const src = isDefault ? core.PORTRAIT_PLACEHOLDER : app.actor.img;
    if (holder.dataset.src === src) return;
    holder.dataset.src = src;
    const video = foundry.helpers?.media?.VideoHelper?.hasVideoExtension?.(src);
    const media = node(video ? "video" : "img");
    if (video) Object.assign(media, { muted: true, autoplay: true, loop: true });
    else { media.alt = ""; media.draggable = false; }
    media.src = src;
    holder.replaceChildren(media);
  }

  /** The panel opens with the sheet, as on the native one. After that the choice is the player's. */
  function openEquipmentOnce(root, state) {
    if (state.opened) return;
    state.opened = true;
    root.querySelector(`.sidebar [role="tab"][data-tab-id="${EQUIPMENT_TAB}"]`)?.click();
  }

  // ---------------------------------------------------------------- Sheet

  function mount(app) {
    const root = rootOf(app);
    if (!root || app.actor?.type !== "character") return;
    const state = stateFor(app);
    root.classList.add("ir-tidy");
    if (!boundRoots.has(root)) { boundRoots.add(root); bindRoot(app, root, state); }
    activeApps.add(app);
    openEquipmentOnce(root, state);
    refresh(app, state);
  }

  function refresh(app, state) {
    const root = rootOf(app);
    if (!root) return;
    state.withoutPanel = !root.querySelector(".ir-tidy-equipment > .ir-paperdoll");
    core.refreshPaperdoll(app, root);
    refreshPortrait(app, root);
    const tab = inventoryTab(root);
    if (tab) mountInventory(app, root, tab, state);
    // Tidy opens its own Item menu on any element marked this way.
    for (const el of root.querySelectorAll(".ir-slot, .ir-item-card")) {
      if (el.dataset.itemId) el.dataset.contextMenu = "items";
      else delete el.dataset.contextMenu;
    }
  }

  function bindRoot(app, root, state) {
    // Capture phase: runs before Tidy's own drop handler on the same sheet.
    root.addEventListener("drop", event => guardDrop(app, root, state, event), true);
    root.addEventListener("contextmenu", event => {
      const el = event.target.closest?.(".ir-slot[data-item-id], .ir-item-card[data-item-id]");
      menuTarget = el ? { app, root, el } : null;
    }, true);
    // Tidy's search field: "input" while typing, "change" when it is cleared.
    for (const type of ["input", "change"]) root.addEventListener(type, event => {
      const tab = inventoryTab(root);
      if (!tab?.contains(event.target) || !event.target.matches(".action-bar search input")) return;
      if (state.search === event.target.value) return;
      state.search = event.target.value;
      refresh(app, state);
    });
    // Tidy's expand/collapse button works on its list; in the grid it works on our sections.
    root.addEventListener("click", event => {
      const tab = inventoryTab(root);
      if (state.mode !== "grid" || !event.target.closest?.(".action-bar .expand-button")) return;
      if (!tab?.contains(event.target)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const bags = [...tab.querySelectorAll(".ir-bag-section")].map(el => el.dataset.irBagId);
      const collapse = !state.mainCollapsed || bags.some(id => !state.collapsedBags.has(id));
      state.mainCollapsed = collapse;
      state.collapsedBags = new Set(collapse ? bags : []);
      refresh(app, state);
    }, true);
  }

  // ---------------------------------------------------------------- Inventory

  function mountInventory(app, root, tab, state) {
    const content = tab.querySelector(":scope > .tab-content");
    const bar = tab.querySelector(":scope > .action-bar");
    if (!content || !bar) return; // Tidy changed this tab: keep its list
    let host = content.querySelector(":scope > .ir-tidy-inventory");
    if (!host) {
      host = node("div", "ir-tidy-inventory");
      host.append(buildBand(app, root, state), node("div", "ir-main-grid"), node("div", "ir-bag-sections"));
      const weight = content.querySelector(":scope > .encumbrance-details");
      if (weight) weight.after(host); else content.prepend(host);
    }
    mountControls(app, tab, bar, state);
    state.search = bar.querySelector("search input")?.value ?? "";
    state.filter = activeFilter(app);
    // An attribute, because Tidy rewrites the class list of its tabs.
    tab.dataset.irMode = state.mode;
    if (state.mode !== "grid") return;
    core.renderGrid(app, root, host, state);
    core.renderBags(app, root, host.querySelector(":scope > .ir-bag-sections"), state);
    refreshBand(app, host, state);
  }

  /** Tidy's filter menu, as one predicate. Null when no filter changes what is shown. */
  function activeFilter(app) {
    try {
      const passes = app.itemFilterService?.compose?.("inventory");
      if (typeof passes !== "function") return null;
      const filtering = app.actor.items.some(item => core.PHYSICAL_TYPES.has(item.type) && !passes(item));
      return filtering ? passes : null;
    } catch (error) {
      console.warn(`[${MODULE_ID}] Tidy filters could not be read`, error);
      return null;
    }
  }

  function buildBand(app, root, state) {
    const band = node("div", "ir-tidy-band");
    band.append(node("i", "fa-solid fa-chevron-down ir-tidy-chevron"), node("span", "ir-tidy-title", local("TidyInventory")),
      node("span", "ir-tidy-count"), node("span", "ir-tidy-slots"));
    band.addEventListener("click", () => { state.mainCollapsed = !state.mainCollapsed; state.refresh(); });
    core.gridDropSetup(app, root, band, state, null);
    return band;
  }

  function refreshBand(app, host, state) {
    const used = core.getVisualItems(app).length;
    const total = core.referenceCapacity(app.actor);
    host.classList.toggle("ir-collapsed", state.mainCollapsed);
    host.querySelector(".ir-tidy-count").textContent = String(used);
    const slots = host.querySelector(".ir-tidy-slots");
    slots.textContent = local("TidySlots", { used, total: total ?? "—" });
    slots.title = local("CapacityNote", { used, total: total ?? "—", spare: core.emptyMargin() });
    slots.classList.toggle("ir-over-capacity", total !== null && used > total);
  }

  /** Grid / List and the grid's sort menu, inside Tidy's own action bar. */
  function mountControls(app, tab, bar, state) {
    let modes = bar.querySelector(":scope > .ir-tidy-modes");
    if (!modes) {
      modes = node("div", "button-group ir-tidy-modes");
      for (const [mode, icon, label] of [["grid", "fa-table-cells", "TidyGrid"], ["list", "fa-list", "TidyList"]]) {
        const button = node("button", "button button-toggle button-secondary");
        button.type = "button"; button.dataset.mode = mode; button.title = local(label);
        button.append(node("i", `fa-solid ${icon}`), node("span", "", local(label)));
        button.addEventListener("click", () => { state.mode = mode; state.refresh(); });
        modes.append(button);
      }
      const search = bar.querySelector(":scope > search");
      if (search) search.after(modes); else bar.append(modes);
    }
    for (const button of modes.children) {
      const active = button.dataset.mode === state.mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    let sort = bar.querySelector(":scope > .ir-tidy-sort");
    if (!sort) {
      sort = node("label", "button button-secondary button-icon-only ir-toolbar ir-tidy-sort");
      sort.title = local("TidySort");
      const select = node("select", "ir-sort");
      select.setAttribute("aria-label", local("TidySort"));
      for (const mode of ["manual", "name", "quantity", "rarity", "weight", "value"]) {
        const option = node("option", "", local(`Sort${mode[0].toUpperCase()}${mode.slice(1)}`));
        option.value = mode; select.append(option);
      }
      select.addEventListener("change", () => { state.sort = select.value; state.refresh(); });
      sort.append(node("i", "fa-solid fa-arrow-down-wide-short"), select);
      const nativeSort = bar.querySelector("[data-filter-method]")?.closest(".button-with-options-wrapper");
      if (nativeSort?.parentElement === bar) nativeSort.after(sort); else modes.after(sort);
    }
    sort.querySelector("select").value = state.sort;
  }

  // ---------------------------------------------------------------- Drops

  /**
   * Drags that start in Tidy's own list keep Tidy's behavior everywhere but on a slot.
   * Drags that start in our grid, bags or slots only land on explicit destinations.
   */
  function guardDrop(app, root, state, event) {
    const target = event.target?.closest ? event.target : event.target?.parentElement;
    if (!target) return;
    const data = core.parseDrop(event, app.actor);
    const slot = target.closest(".ir-paperdoll .ir-slot");
    if (slot) {
      core.blockDrop(event);
      slot.classList.remove("ir-drop-target");
      return core.dropOnSlot(app, root, slot.dataset.slot, data);
    }
    if (target.closest(".ir-tidy-equipment")) {
      core.blockDrop(event); // nothing is created or moved by a drop between slots
      if (data) core.keepDASSource(app, data);
      return;
    }
    if (!data || target.closest(IR_DROP_AREAS)) return;
    const ours = data.fromDAS || !!core.readDragData(event)?.inventoryReimagined;
    if (!ours || !core.PHYSICAL_TYPES.has(data.item.type)) return;
    core.keepDASSource(app, data);
    if (target.closest(TIDY_DROP_AREAS)) return;
    core.blockDrop(event);
    // Tidy's list is the main inventory: a slot dropped there is unequipped.
    if (state.mode === "list" && data.extra.fromSlot && inventoryTab(root)?.contains(target))
      void core.removeSlot(app, root, data.extra.fromSlot);
  }
}
