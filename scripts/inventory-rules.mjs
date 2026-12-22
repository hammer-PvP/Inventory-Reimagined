/**
 * Pure UI math and safety checks for Inventory Reimagined.
 * These functions do not update, duplicate, delete, or create documents.
 * The D&D5e Game System remains the authority on weight and encumbrance.
 */
export function referenceSlots(maxWeight, kgPerSlot=2, metric=true, poundsPerKg=2.5) {
  const max = Number(maxWeight);
  const ratio = Number(kgPerSlot);
  if (!Number.isFinite(max) || max < 0 || !Number.isFinite(ratio) || ratio <= 0) return null;
  const kg = metric ? max : max / poundsPerKg;
  return Math.floor(kg / ratio);
}

/** Do not allocate all the reference slots: only occupied cells + the display margin. */
export function visibleCellCount(items, saved={}, emptyMargin=10) {
  const list = Array.from(items ?? []);
  const margin = Number.isFinite(Number(emptyMargin)) ? Math.max(1, Math.floor(Number(emptyMargin))) : 10;
  let last = -1;
  for (const item of list) {
    const index = saved?.[item?.id];
    if (Number.isSafeInteger(index) && index >= 0) last = Math.max(last, index);
  }
  return Math.max(margin, list.length + margin, last + 1 + margin);
}

/** Protect actor-owned container relations from nesting a bag inside itself or its descendants. */
export function wouldNestContainerInItself(actor, item, targetContainerId) {
  if (!actor || item?.type !== 'container' || !targetContainerId) return false;
  const seen = new Set();
  let currentId = targetContainerId;
  while (currentId && !seen.has(currentId)) {
    if (currentId === item.id) return true;
    seen.add(currentId);
    currentId = actor.items.get(currentId)?.system?.container ?? null;
  }
  return false;
}

/** Convert DDU's origin index into our own slot id; handles weapon hand pairs. */
export function dasSourceSlot(from) {
  if (!from || !Number.isInteger(Number(from.set)) || ![0,1].includes(Number(from.hand))) return null;
  if (Number(from.set) < 0 || Number(from.set) > 1) return null;
  return `${Number(from.hand) === 1 ? 'offhand' : 'mainhand'}:${Number(from.set)+1}`;
}
