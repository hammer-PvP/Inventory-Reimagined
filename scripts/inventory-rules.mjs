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

const ARMOR_TYPES = new Set(["light", "medium", "heavy", "natural"]);
/** Whole words only: "Springing" or "Snaring" must not be read as a ring. */
const NAME_SLOTS = [
  [["ring", "anel", "anéis"], ["ring1", "ring2"]],
  [["amulet", "necklace", "pendant", "collar", "colar", "amuleto"], ["neck"]],
  [["pauldron", "shoulder", "ombreira", "ombro"], ["shoulders"]],
  [["cloak", "cape", "mantle", "manto", "capa"], ["back"]],
  [["helmet", "helm", "hat", "hood", "capacete", "elmo", "chapéu"], ["head"]],
  [["bracer", "vambrace", "wrist", "bracelete", "bracelet", "pulseira", "braçadeira"], ["wrists"]],
  [["gauntlet", "glove", "luva", "manopla"], ["hands"]],
  [["belt", "cinto"], ["waist"]],
  [["boot", "shoe", "slipper", "bota", "sapato"], ["feet"]],
  [["greave", "legguard", "legging", "pants", "trouser", "calça", "perneira"], ["legs"]],
  [["tabard", "herald", "uniform", "tabardo", "heráldica"], ["clothes2", "clothes"]],
  [["robe", "shirt", "clothes", "clothing", "tunic", "dress", "disguise", "roupa", "camisa", "disfarce", "vestido", "túnica"], ["clothes", "clothes2"]],
  [["trinket", "charm", "talisman", "brooch", "broche"], ["trinket1", "trinket2"]],
  [["armor", "armour", "breastplate", "mail", "armadura", "peitoral"], ["chest"]]
].map(([words, slots]) => ({ slots, re: new RegExp(`(?<!\\p{L})(?:${words.join("|")})s?(?!\\p{L})`, "iu") }));

/**
 * Equipment slots an Item fits, or null when the module does not recognize it.
 * The D&D5e equipment type decides first; the name is only used when the type is generic.
 * In names with several matches the first word wins ("Hat of Disguise" is a hat).
 */
export function allowedSlots(item) {
  const type = String(item?.system?.type?.value ?? "").toLowerCase();
  if (ARMOR_TYPES.has(type)) return ["chest"];
  if (type === "ring") return ["ring1", "ring2"];
  const name = String(item?.name ?? "").normalize("NFC");
  let best = null;
  for (const { re, slots } of NAME_SLOTS) {
    const index = name.search(re);
    if (index >= 0 && (!best || index < best.index)) best = { index, slots };
  }
  return best?.slots ?? null;
}
