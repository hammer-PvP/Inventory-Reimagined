/**
 * Inventory Reimagined — two-pane native CharacterActorSheet layout (D&D5e 6.1.2).
 *
 * Keep the real sidebar INSIDE sheet-body > main-content; never portal, clone, or
 * transform it outside the native application.  The sheet header and native
 * ability-score/skill/saving-throw nodes retain their own DOM positions.
 * Each pane scrolls within one shared window while the original D&D5e
 * toggleSidebar data-action remains the sole controller of collapsed state.
 */
const layouts = new WeakMap();
const NAME_GAP = 10;
const MAX_RISE = 56;

function getParts(root) {
  const body = root.querySelector('.sheet-body');
  const main = body?.querySelector(':scope > .main-content');
  const sidebar = main?.querySelector(':scope > .sidebar');
  const tabBody = main?.querySelector(':scope > .tab-body');
  const header = root.querySelector('.sheet-header');
  return {body, main, sidebar, tabBody, header};
}

export function mountSplitLayout(root) {
  if (!(root instanceof HTMLElement)) return false;
  const {body, main, sidebar, tabBody, header} = getParts(root);
  if (!body || !main || !sidebar || !tabBody || !header) return false;

  const current = layouts.get(root);
  const nativeToggle = sidebar.querySelector('.sidebar-collapser[data-action="toggleSidebar"]');
  if (current && current.main === main && current.sidebar === sidebar &&
      current.toggle?.isConnected && !nativeToggle) {
    current.update();
    return true;
  }
  if (current) releaseSplitLayout(root);

  // Move the actual native control, retaining its data-action and listeners.
  // This is the ONLY node moved: the sidebar, original item DOM and native
  // Skills/Details/Inventory remain children of their original containers.
  const toggle = nativeToggle;
  if (!toggle) return false;
  const home = toggle.parentNode;
  const next = toggle.nextSibling;
  toggle.classList.add('ir-split-collapse-toggle');
  main.append(toggle);
  root.classList.add('ir-split-layout');

  // Ability Scores are a separate native ApplicationV2 part. D&D5e keeps
  // these badges stationary while Skills/Saves scroll below them. Do not
  // transform, clip, reparent, or listen to scroll on this native part.
  // Also clear inline transforms left by v0.2.1 on a live sheet so the fix
  // works after a partial ApplicationV2 render.
  const resetNativeScores = () => {
    const scores = root.querySelector('.ability-scores');
    if (!scores) return;
    scores.style.removeProperty('transform');
    scores.style.removeProperty('clip-path');
  };
  resetNativeScores();

  let queued = false;
  const update = () => {
    if (!root.isConnected || !header.isConnected || !body.isConnected) return;
    const bodyTop = body.getBoundingClientRect().top;
    const left = header.querySelector(':scope > .left');
    const name = left?.querySelector('.document-name');
    const classLabel = left?.querySelector('.class');
    const textBottom = el => el
      ? el.getBoundingClientRect().bottom + (Number.parseFloat(getComputedStyle(el).marginBottom) || 0)
      : bodyTop;
    const lastTextBottom = Math.max(textBottom(name), textBottom(classLabel));
    const available = Math.max(0, bodyTop - lastTextBottom - NAME_GAP);
    const rise = Math.min(MAX_RISE, Math.floor(available));
    root.style.setProperty('--ir-sidebar-rise', `${rise}px`);
    toggle.setAttribute('aria-expanded', String(!root.classList.contains('sidebar-collapsed')));
    resetNativeScores();
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {queued = false; update();});
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(queue) : null;
  for (const el of [header, body, header.querySelector(':scope > .left')]) if (el) observer?.observe(el);
  const mutation = new MutationObserver(queue);
  mutation.observe(root, {attributes:true, attributeFilter:['class']});
  const names = header.querySelector(':scope > .left');
  if (names) mutation.observe(names, {subtree:true, characterData:true, childList:true});
  layouts.set(root, {main, sidebar, toggle, home, next, observer, mutation, update, tabBody});
  update();
  return true;
}

export function releaseSplitLayout(root) {
  const state = layouts.get(root);
  if (!state) return;
  state.observer?.disconnect();
  state.mutation?.disconnect();
  const scores = root.querySelector('.ability-scores');
  scores?.style.removeProperty('transform');
  scores?.style.removeProperty('clip-path');
  // In case the application is still mounted when the module is deactivated,
  // restore the exact same native control to its original card.
  if (state.home?.isConnected && state.toggle?.isConnected) {
    if (state.next?.parentNode === state.home) state.home.insertBefore(state.toggle, state.next);
    else state.home.append(state.toggle);
  } else if (state.toggle?.isConnected) {
    // ApplicationV2 may replace only the Sidebar PART: never leave an orphan
    // toggle in the main-content when its original card has been removed.
    state.toggle.remove();
  }
  state.toggle?.classList.remove('ir-split-collapse-toggle');
  root.style.removeProperty('--ir-sidebar-rise');
  root.classList.remove('ir-split-layout');
  layouts.delete(root);
}
