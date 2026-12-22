import { bindSettings } from "./settings.mjs";
import { createHistory } from "./history.mjs";

// Keep dormant overrides and custom values even when the renderer omits them.
export function bindHistory(document, controls, copy) {
  const get = id => document.getElementById(id);
  const undo = get("undo");
  const redo = get("redo");
  const fields = ["content", "theme", "finder-outer-color", "finder-center-color"];
  const toggles = ["finder-outer-custom", "finder-center-custom", "linear-mode", "solid-mode"];
  const groups = ["shape", "patterns", "zone", "finder-outer", "finder-center", "ecc", "surface", "output"];
  const radios = groups.map(name => [name, Array.from(document.getElementsByName(name))]);
  const parts = Object.entries(controls);

  function snapshot() {
    return {
      values: Object.fromEntries(fields.map(id => [id, get(id).value])),
      checked: Object.fromEntries(toggles.map(id => [id, get(id).checked])),
      selected: Object.fromEntries(radios.map(([name, inputs]) => [name, inputs.find(input => input.checked).value])),
      ...Object.fromEntries(parts.map(([key, control]) => [key, control.snapshot()])),
    };
  }

  const history = createHistory(snapshot());
  let restoring = false;
  let editing = null;
  let timer;
  function sync() {
    undo.disabled = !history.canUndo;
    redo.disabled = !history.canRedo;
  }
  function finish() {
    clearTimeout(timer);
    editing = null;
    history.finish();
  }
  function record() {
    if (restoring) return;
    history.record(snapshot(), editing);
    save();
    sync();
  }
  function restore(state, persist = true) {
    if (!state) return;
    finish();
    restoring = true;
    try {
      for (const id of fields) get(id).value = state.values[id];
      for (const id of toggles) get(id).checked = state.checked[id];
      for (const [name, inputs] of radios) {
        inputs.find(input => input.value === state.selected[name]).checked = true;
      }
      for (const [key, control] of parts) control.restore(state[key]);
      // Notify the preset selector and run the normal preview/export pipeline once.
      get("theme").dispatchEvent(new Event("change"));
    } finally {
      restoring = false;
      save(persist);
      sync();
    }
  }

  document.addEventListener("input", ({ target }) => {
    if (!["range", "color", "text", "number", "textarea"].includes(target.type)) return;
    editing = target;
    clearTimeout(timer);
    if (target.type !== "range" && target.type !== "color") timer = setTimeout(finish, 750);
  }, true);
  // An asynchronous logo load must never merge with the last text edit.
  document.addEventListener("input", () => { editing = null; });
  for (const event of ["change", "focusout", "pointerdown"]) {
    document.addEventListener(event, finish, true);
  }
  get("preview-surface").addEventListener("change", record);
  undo.addEventListener("click", () => restore(history.undo()));
  redo.addEventListener("click", () => restore(history.redo()));
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const target = event.target;
    if (target.isContentEditable || target.matches('textarea, input[type="number"], input[type="text"], input:not([type])')) return;
    // Physical keys also work with a Cyrillic keyboard layout.
    const letter = event.key.toLowerCase();
    const key = /^[a-z]$/.test(letter) ? letter : event.code.slice(3).toLowerCase();
    const forward = (key === "z" && event.shiftKey) || (key === "y" && event.ctrlKey && !event.shiftKey);
    if (!forward && key !== "z") return;
    event.preventDefault();
    restore(forward ? history.redo() : history.undo());
  });
  sync();
  const save = bindSettings(document, snapshot, (state, persist) => {
    finish();
    restore(state, persist);
    history.record(snapshot());
    sync();
  }, copy);
  return record;
}
