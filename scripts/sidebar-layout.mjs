/**
 * Sidebar-only placement for the native D&D5e 6.1.2 CharacterActorSheet.
 *
 * Never resize or restyle the global sheet-header, ability scores, tab-body,
 * or main-content.  We relocate the existing sidebar node (not a copy) into
 * a sheet-body overlay.  Its normal grid cell is replaced by a spacer, so the
 * native tab geometry stays identical.  The original collapse button and its
 * native data-action remain intact; a small accessible proxy activates it
 * because the scrollable overlay would otherwise clip its outside tab.
 */
const placements = new WeakMap();
const GAP_AFTER_CLASS = 10;
const MAX_RISE = 68;
const MAX_NAME_OVERFLOW_OFFSET = 90;

export function mountSidebarOverlay(root) {
  if (!(root instanceof HTMLElement)) return false;
  const body = root.querySelector('.sheet-body:not(.ir-sidebar-portal)');
  const main = body?.querySelector(':scope > .main-content');
  const header = root.querySelector('.sheet-header');
  const windowContent = root.querySelector('.window-content');
  if (!body || !main || !header || !windowContent) return false;

  let state = placements.get(root);
  const freshSidebar = main.querySelector(':scope > .sidebar');
  if (state && state.body !== body) {
    state.observer?.disconnect();
    state.classObserver?.disconnect();
    placements.delete(root);
    state = null;
  }
  if (!freshSidebar && state?.sidebar?.isConnected && state.portal?.isConnected) {
    state.update();
    return true;
  }
  if (!freshSidebar) return false;

  if (state) {
    state.observer?.disconnect();
    state.classObserver?.disconnect();
    state.portal?.remove();
    state.spacer?.remove();
    state.proxy?.remove();
  }

  const portal = document.createElement('div');
  // Match native sidebar descendants' sheet-body selectors, without touching
  // the real sheet-body or introducing styles into the central tab area.
  portal.className = 'sheet-body ir-sidebar-portal';
  portal.setAttribute('aria-label', 'Character equipment and details');
  const spacer = document.createElement('div');
  spacer.className = 'ir-sidebar-spacer';
  spacer.setAttribute('aria-hidden', 'true');
  const nativeToggle = freshSidebar.querySelector('.sidebar-collapser[data-action="toggleSidebar"]');
  const proxy = document.createElement('button');
  proxy.type = 'button';
  proxy.className = 'ir-sidebar-collapse-toggle';
  proxy.innerHTML = '<i class="fas fa-caret-left" aria-hidden="true"></i>';
  proxy.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    nativeToggle?.click(); // Invoke the unchanged D&D5e data-action handler.
  });

  main.insertBefore(spacer, freshSidebar);
  portal.appendChild(freshSidebar); // Move, never clone, native controls/listeners.
  windowContent.append(portal, proxy); // Preserve native window-content action delegation.
  root.classList.add('ir-sidebar-floating');

  let scheduled = false;
  const update = () => {
    if (!portal.isConnected || !header.isConnected) return;
    const bodyTop = body.getBoundingClientRect().top;
    const classNode = header.querySelector(':scope > .left .class');
    const nameNode = header.querySelector(':scope > .left .document-name');
    const bottom = Math.max(
      classNode?.getBoundingClientRect().bottom ?? 0,
      nameNode?.getBoundingClientRect().bottom ?? 0,
      header.getBoundingClientRect().top
    );
    const rise = Math.max(-MAX_NAME_OVERFLOW_OFFSET, Math.min(MAX_RISE, Math.floor(bodyTop - bottom - GAP_AFTER_CLASS)));
    const anchor = portal.offsetParent ?? root;
    const anchorBox = anchor.getBoundingClientRect();
    const bodyBox = body.getBoundingClientRect();
    root.style.setProperty('--ir-sidebar-rise', `${rise}px`);
    root.style.setProperty('--ir-sidebar-origin-top', `${bodyBox.top - anchorBox.top}px`);
    root.style.setProperty('--ir-sidebar-origin-left', `${bodyBox.left - anchorBox.left + 8}px`);
    root.style.setProperty('--ir-sidebar-height', `${bodyBox.height}px`);
    const collapsed = root.classList.contains('sidebar-collapsed');
    proxy.title = collapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
    proxy.setAttribute('aria-label', proxy.title);
  };
  const queueUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; update(); });
  };
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(queueUpdate) : null;
  for (const target of [header, body, header.querySelector(':scope > .left .document-name'), header.querySelector(':scope > .left .class')]) {
    if (target) observer?.observe(target);
  }
  const classObserver = new MutationObserver(queueUpdate);
  classObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
  state = { body, portal, spacer, sidebar: freshSidebar, proxy, observer, classObserver, update };
  placements.set(root, state);
  update();
  return true;
}

export function releaseSidebarOverlay(root) {
  const state = placements.get(root);
  if (!state) return;
  state.observer?.disconnect();
  state.classObserver?.disconnect();
  // If our layout is deactivated without a sheet re-render, put back the
  // original native sidebar rather than leaving the character sheet broken.
  const main = state.body?.querySelector(':scope > .main-content');
  if (main && state.sidebar?.isConnected && state.spacer?.isConnected)
    main.replaceChild(state.sidebar, state.spacer);
  state.portal?.remove();
  state.proxy?.remove();
  for (const property of ['--ir-sidebar-rise','--ir-sidebar-origin-top','--ir-sidebar-origin-left','--ir-sidebar-height'])
    root.style.removeProperty(property);
  root.classList.remove('ir-sidebar-floating');
  placements.delete(root);
}
