/**
 * Inventory Reimagined — portrait framing.
 *
 * Zoom and position of the picture behind the Paper Doll, saved as a flag on the
 * Actor. The image file, the Actor's image and the token are never changed.
 *
 * A frame is { src, zoom, x, y }. zoom is relative to the size that fills the
 * panel (1 = fill, 0 = show the whole image). x and y go from 0 (left / top edges
 * aligned) to 1 (right / bottom), so one frame works for every panel width.
 */
const MAX_ZOOM = 4;
const DEFAULT_FRAME = Object.freeze({ zoom: 1, x: 0.5, y: 0 });
const PICTURE = ":scope > .portrait > :is(img, video), :scope > .ir-tidy-portrait > :is(img, video)";
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

/** Sizes of the picture for a frame, in the same unit as the panel. */
export function pictureBox(frame, ratio, width, height) {
  const fill = Math.max(width, height * ratio);
  const fit = Math.min(width, height * ratio);
  const w = Math.max(fit, frame.zoom ? fill * frame.zoom : 0);
  return { width: w, height: w / ratio, left: (width - w) * frame.x, top: (height - w / ratio) * frame.y, minZoom: fit / fill };
}

/** Changes the zoom keeping the image point under (px, py) in place. */
export function zoomFrame(frame, zoom, ratio, width, height, px = width / 2, py = height / 2) {
  const before = pictureBox(frame, ratio, width, height);
  const next = { ...frame, zoom: clamp(zoom, before.minZoom, MAX_ZOOM) };
  if (next.zoom <= before.minZoom + 0.001 && before.minZoom < 0.999) return { zoom: 0, x: 0.5, y: 0.5 };
  const after = pictureBox(next, ratio, width, height);
  const axis = (point, start, size, nextSize, panel, fallback) => {
    const room = panel - nextSize;
    if (Math.abs(room) < 0.5) return fallback;
    return clamp((point - ((point - start) / size) * nextSize) / room, 0, 1);
  };
  next.x = axis(px, before.left, before.width, after.width, width, frame.x);
  next.y = axis(py, before.top, before.height, after.height, height, frame.y);
  return next;
}

/** Moves the picture by a distance in pixels, never past its own edges. */
export function moveFrame(frame, dx, dy, ratio, width, height) {
  const box = pictureBox(frame, ratio, width, height);
  const axis = (value, delta, room) => Math.abs(room) < 0.5 ? value : clamp(value + delta / room, 0, 1);
  return { ...frame, x: axis(frame.x, dx, width - box.width), y: axis(frame.y, dy, height - box.height) };
}

export function createPortraitFraming({ MODULE_ID, local, node, canEdit }) {
  const drafts = new WeakMap(); // app -> { src, frame } while it is being adjusted

  function context(paperdoll) {
    const picture = paperdoll?.querySelector(PICTURE);
    const src = picture?.getAttribute("src");
    if (!src || paperdoll.classList.contains("ir-default-portrait")) return null;
    // D&D5e can show the token's art instead: it keeps a frame of its own.
    const flag = picture.parentElement.classList.contains("token") ? "tokenFrame" : "portraitFrame";
    return { picture, src, flag };
  }
  const ratioOf = picture => {
    const width = picture.naturalWidth || picture.videoWidth;
    const height = picture.naturalHeight || picture.videoHeight;
    return width && height ? width / height : null;
  };
  /** A frame belongs to one image: after the image changes, the default applies again. */
  function savedFrame(actor, { src, flag }) {
    const saved = actor.getFlag(MODULE_ID, flag);
    if (!saved || saved.src !== src) return null;
    return { zoom: clamp(number(saved.zoom, 1), 0, MAX_ZOOM), x: clamp(number(saved.x, 0.5), 0, 1), y: clamp(number(saved.y, 0), 0, 1) };
  }

  function apply(paperdoll, picture, frame) {
    const ratio = frame && ratioOf(picture);
    paperdoll.classList.toggle("ir-framed", !!ratio);
    if (!ratio) return;
    picture.style.setProperty("--ir-ratio", ratio);
    picture.style.setProperty("--ir-zoom", frame.zoom);
    picture.style.setProperty("--ir-x", frame.x);
    picture.style.setProperty("--ir-y", frame.y);
  }

  /** Called after every refresh, because the sheets redraw the picture on their own. */
  function refresh(app, root) {
    const paperdoll = root.querySelector(".ir-paperdoll");
    if (!paperdoll) return;
    const current = context(paperdoll);
    const editable = !!current && canEdit(app, root);
    const draft = drafts.get(app);
    if (draft && (!editable || draft.src !== current.src)) drafts.delete(app);
    const editing = drafts.get(app);
    if (current) {
      const { picture } = current;
      apply(paperdoll, picture, editing?.frame ?? savedFrame(app.actor, current));
      if (!ratioOf(picture)) {
        const event = picture.tagName === "VIDEO" ? "loadedmetadata" : "load";
        picture.addEventListener(event, () => { if (picture.isConnected) refresh(app, root); }, { once: true });
      }
    } else paperdoll.classList.remove("ir-framed");
    const button = paperdoll.querySelector(":scope > .ir-frame-button");
    if (!editable) button?.remove();
    else if (!button) paperdoll.append(startButton(app, root));
    paperdoll.classList.toggle("ir-framing", !!editing);
    const editor = paperdoll.querySelector(":scope > .ir-frame-editor");
    if (!editing) editor?.remove();
    else if (!editor && ratioOf(current.picture)) buildEditor(app, root, paperdoll);
  }

  function startButton(app, root) {
    const button = iconButton("ir-frame-button", "fa-crop-simple", local("FrameAdjust"));
    button.addEventListener("click", event => {
      event.preventDefault(); event.stopPropagation();
      const paperdoll = button.closest(".ir-paperdoll");
      const current = context(paperdoll);
      if (!current || !ratioOf(current.picture) || !canEdit(app, root)) return;
      drafts.set(app, { src: current.src, frame: savedFrame(app.actor, current) ?? { ...DEFAULT_FRAME } });
      refresh(app, root);
      paperdoll.querySelector(".ir-frame-editor")?.focus({ preventScroll: true });
    });
    return button;
  }

  function iconButton(className, icon, label, text) {
    const button = node("button", className);
    button.type = "button"; button.title = label; button.setAttribute("aria-label", label);
    button.append(text ? node("span", "", text) : node("i", `fa-solid ${icon}`));
    return button;
  }

  function buildEditor(app, root, paperdoll) {
    const editor = node("div", "ir-frame-editor");
    editor.tabIndex = 0;
    editor.setAttribute("role", "group");
    editor.setAttribute("aria-label", local("FrameAdjust"));
    const slider = node("input", "ir-frame-zoom");
    Object.assign(slider, { type: "range", min: "0", max: "100", step: "1", title: local("FrameZoom") });
    slider.setAttribute("aria-label", local("FrameZoom"));

    const geometry = () => {
      const { picture } = context(paperdoll);
      const rect = editor.getBoundingClientRect();
      return { rect, ratio: ratioOf(picture), width: rect.width, height: rect.height };
    };
    const draft = () => drafts.get(app);
    const show = () => {
      const { ratio, width, height } = geometry();
      const { frame } = draft();
      apply(paperdoll, context(paperdoll).picture, frame);
      const { minZoom } = pictureBox(frame, ratio, width, height);
      // Logarithmic, so every step of the slider looks the same.
      const position = Math.log(Math.max(frame.zoom, minZoom) / minZoom) / Math.log(MAX_ZOOM / minZoom);
      slider.value = String(Math.round(position * 100));
    };
    const change = action => {
      if (!draft()) return;
      const g = geometry();
      if (!g.ratio) return;
      draft().frame = action(draft().frame, g);
      show();
    };
    const zoomBy = (factor, point) => change((frame, g) => {
      const { minZoom } = pictureBox(frame, g.ratio, g.width, g.height);
      return zoomFrame(frame, Math.max(frame.zoom, minZoom) * factor, g.ratio, g.width, g.height, point?.x, point?.y);
    });
    const move = (dx, dy) => change((frame, g) => moveFrame(frame, dx, dy, g.ratio, g.width, g.height));
    const close = () => { drafts.delete(app); refresh(app, root); };

    slider.addEventListener("input", () => change((frame, g) => {
      const { minZoom } = pictureBox(frame, g.ratio, g.width, g.height);
      return zoomFrame(frame, minZoom * (MAX_ZOOM / minZoom) ** (Number(slider.value) / 100), g.ratio, g.width, g.height);
    }));
    const save = iconButton("ir-frame-save", null, local("FrameSave"), local("FrameSave"));
    save.addEventListener("click", async () => {
      const current = context(paperdoll);
      if (!draft() || !current) return;
      const { zoom, x, y } = draft().frame;
      const round = value => Math.round(value * 10000) / 10000;
      save.disabled = true;
      try {
        await app.actor.setFlag(MODULE_ID, current.flag, { src: current.src, zoom: round(zoom), x: round(x), y: round(y) });
        close();
      } catch (error) {
        console.error(`[${MODULE_ID}] The portrait frame could not be saved`, error);
        ui.notifications.error(`Inventory Reimagined: ${local("FrameSaveError")}`);
        save.disabled = false;
      }
    });
    const cancel = iconButton("ir-frame-cancel", "fa-xmark", local("FrameCancel"));
    cancel.addEventListener("click", close);
    const fit = iconButton("ir-frame-fit", null, local("FrameFit"), local("FrameFitShort"));
    fit.addEventListener("click", () => change(() => ({ zoom: 0, x: 0.5, y: 0.5 })));
    const fill = iconButton("ir-frame-fill", null, local("FrameFill"), local("FrameFillShort"));
    fill.addEventListener("click", () => change(() => ({ ...DEFAULT_FRAME })));

    const bar = node("div", "ir-frame-bar");
    const row = node("div", "ir-frame-actions");
    row.append(fit, fill, cancel, save);
    bar.append(slider, row);
    editor.append(node("div", "ir-frame-help", local("FrameHelp")), bar);

    let last = null;
    editor.addEventListener("pointerdown", event => {
      if (event.button !== 0 || bar.contains(event.target)) return;
      event.preventDefault();
      editor.focus({ preventScroll: true });
      editor.setPointerCapture(event.pointerId);
      last = { x: event.clientX, y: event.clientY };
    });
    editor.addEventListener("pointermove", event => {
      if (!last) return;
      move(event.clientX - last.x, event.clientY - last.y);
      last = { x: event.clientX, y: event.clientY };
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) editor.addEventListener(type, () => { last = null; });
    editor.addEventListener("wheel", event => {
      event.preventDefault(); event.stopPropagation();
      const { rect } = geometry();
      zoomBy(event.deltaY < 0 ? 1.08 : 1 / 1.08, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }, { passive: false });
    editor.addEventListener("keydown", event => {
      const keys = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };
      if (event.key === "Tab") return;
      event.stopPropagation(); // Foundry would move the selected token or close the sheet
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (event.target === editor && keys[event.key]) { event.preventDefault(); move(...keys[event.key]); }
      else if (event.target === editor && ["+", "=", "-"].includes(event.key)) { event.preventDefault(); zoomBy(event.key === "-" ? 1 / 1.08 : 1.08); }
    });
    // The native sheet submits itself on any change, and a click would open the image picker.
    for (const type of ["input", "change", "click", "dblclick"]) editor.addEventListener(type, event => event.stopPropagation());
    paperdoll.append(editor);
    show();
  }

  return { refresh, forget: app => drafts.delete(app) };
}
