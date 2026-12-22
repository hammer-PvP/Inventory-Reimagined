/**
 * Inventory Reimagined — DAS Combat UI 0.45.0 actor-scoped interoperability.
 *
 * Runtime imports of DAS's ORIGINAL exported modules. No DAS code is vendored,
 * monkey-patched, or rewritten. The actor is always the sheet's Actor, never
 * canvas.tokens.controlled or a HUD-selected token.
 *
 * The exported pure factory permits tests with mocked DAS functions.
 * DAS 0.45.0 does not expose an actor-scoped mutator in its public API; these
 * exports are an explicitly version-pinned compatibility bridge.
 */
const DAS_ID = "darsh-dnd-ui";
const SUPPORTED_DAS_VERSION = "0.45.0";
let loaded = null;
let loading = null;

function dasModule() { return game.modules.get(DAS_ID); }
function moduleURL(path) {
  const target = `modules/${DAS_ID}/scripts/${path}`;
  return foundry.utils.getRoute?.(target) ?? target;
}

export async function loadDASActorBridge() {
  const module = dasModule();
  if (!module?.active) return null;
  if (module.version !== SUPPORTED_DAS_VERSION) {
    throw new Error(`DAS Combat UI ${module.version} needs compatibility validation (supported: ${SUPPORTED_DAS_VERSION}).`);
  }
  if (loaded) return loaded;
  if (!loading) {
    loading = Promise.all([
      import(moduleURL("core/layout.mjs")),
      import(moduleURL("adapter/forms.mjs")),
      import(moduleURL("adapter/items.mjs")),
      import(moduleURL("adapter/spell-weapons.mjs"))
    ]).then(([layout, forms, items, spellWeapons]) => {
      loaded = createDASActorBridge({ layout, forms, items, spellWeapons });
      return loaded;
    }).catch(error => { loading = null; throw error; });
  }
  return loading;
}

export function cachedDASActorBridge() {
  return dasModule()?.active && dasModule()?.version === SUPPORTED_DAS_VERSION ? loaded : null;
}

/** Provides the exact set algorithms used by DAS 0.45.0, scoped to one Actor. */
export function createDASActorBridge({ layout, forms, items, spellWeapons }) {
  const pending = new WeakMap();
  const refOf = item => item ? `Item.${item.id}` : null;
  const itemOf = (actor, ref) => typeof ref === "string" && /^Item\.[^.]+$/.test(ref)
    ? actor.items.get(ref.split(".")[1]) : null;
  const twoHanded = actor => ref => items.isTwoHanded(itemOf(actor, ref));

  function read(actor) {
    const host = forms.layoutHost(actor);
    const raw = forms.readLayout(host);
    let normalized = layout.normalize(raw);
    // Mirror the first opening of DAS's Bar, which seeds equipped weapons.
    if (!raw) normalized = layout.seedWeapons(normalized, items.weaponsOf(actor)).layout;
    return { host, raw, layout: normalized };
  }

  function writable(actor, snapshot) {
    if (!actor?.isOwner || !snapshot.host?.host?.isOwner) throw new Error("DAS actor/host is not editable by this user.");
    if (snapshot.layout.locked) throw new Error("DAS weapon-set layout is locked.");
    if (!game.user.isGM && game.settings.get(DAS_ID, "barLockPlayers")) {
      throw new Error("DAS weapon-set arrangement is locked for players.");
    }
  }

  function view(actor) { return read(actor).layout; }

  async function commit(actor, before, after, host) {
    if (before === after) return false;
    // Respect DAS's normal commit order: layout first, then native equipment.
    // The batch updates EXISTING documents only: no Item creation or cloning.
    await forms.writeLayout(host, after);
    const previous = layout.activeWeaponRefs(before);
    const next = layout.activeWeaponRefs(after);
    const { sets, active } = layout.equipView(after);
    const released = previous.filter(ref => !next.includes(ref));
    // A shield that was equipped through the native list without a valid DAS
    // slot must not keep supplying AC after a set change.
    const activeIds = new Set(next.map(ref => itemOf(actor, ref)?.id).filter(Boolean));
    for (const item of actor.items) {
      const isWeapon = item.type === "weapon" || (item.type === "equipment" && item.system?.type?.value === "shield");
      if (isWeapon && item.system?.equipped && !activeIds.has(item.id)) released.push(refOf(item));
    }
    try {
      await items.equipWeaponSet(actor, sets, active, { released: [...new Set(released)] });
    } catch (error) {
      // Avoid silently leaving a new DAS layout with the old Equipped state.
      // Revert only if this operation still owns the stored layout; do not
      // overwrite a newer change from another client.
      const saved = forms.readLayout(host);
      if (JSON.stringify(saved) === JSON.stringify(after)) {
        try { await forms.writeLayout(host, before); }
        catch (rollbackError) { console.error("Inventory Reimagined: DAS layout rollback failed", rollbackError); }
      }
      throw error;
    }
    return true;
  }

  function serial(actor, fn) {
    const current = pending.get(actor) ?? Promise.resolve();
    const operation = current.catch(() => {}).then(fn);
    pending.set(actor, operation);
    return operation;
  }

  async function place(actor, set, hand, item, from=null) {
    return serial(actor, async () => {
      const snapshot = read(actor);
      writable(actor, snapshot);
      const before = snapshot.layout;
      if (!layout.isWeaponSlot(set, hand) || set >= 2) throw new Error("Invalid Inventory Reimagined Weapon Set.");
      const ref = refOf(item);
      if (item && (item.parent?.uuid !== actor.uuid || !item.isOwner)) throw new Error("Item is not owned by this Actor.");
      if (item && spellWeapons.isSpellWeaponItem(actor, item)) throw new Error("Summoned spell weapons are managed by DAS.");
      if (ref && layout.summonedRefs(before).includes(ref)) throw new Error("DAS summoned weapons cannot be moved into a numbered set.");
      let next;
      if (ref) {
        const moved = layout.moveWeapon(before, from, set, hand, ref, twoHanded(actor), items.pairOf(actor));
        if (moved.hand === null) throw new Error("DAS refused this hand placement (Two-Handed/Off Hand).");
        next = moved.layout;
      } else {
        next = layout.setWeapon(before, set, hand, null);
      }
      await commit(actor, before, next, snapshot.host);
      // Report the actual resolved hand: DAS may route off-hand to main hand.
      return { set, hand: ref ? next.weapons.sets[set]?.indexOf(ref) : hand, layout: next };
    });
  }

  async function switchTo(actor, set) {
    return serial(actor, async () => {
      const snapshot = read(actor);
      // DAS's switchTo requires canEdit, but not canArrange. A locked
      // arrangement still permits switching sets.
      if (!actor?.isOwner || !snapshot.host?.host?.isOwner) throw new Error("DAS actor/host is not editable by this user.");
      if (!Number.isInteger(set) || set < 0 || set >= 2) throw new Error("Invalid Weapon Set.");
      const before = snapshot.layout;
      const next = layout.setActiveWeapons(before, set);
      await commit(actor, before, next, snapshot.host);
      return { set, layout: next };
    });
  }

  return { read, view, place, switchTo };
}
