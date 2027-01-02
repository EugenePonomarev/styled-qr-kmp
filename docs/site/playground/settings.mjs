import { dalmaLogo, decodeLogo, logoLimitMessage } from "./logo-controls.mjs";
import { portable, parseSettings, withSettings, styleHash, readHash } from "./config-file.mjs";
import { PRESETS } from "./presets.mjs";

export function bindSettings(document, snapshot, apply, copy) {
  const get = id => document.getElementById(id);
  const status = get("settings-status");
  const remember = get("remember-style");
  const title = get("theme-name");
  const list = get("saved-themes");
  const key = "dalmaqr:" + location.pathname;
  let revision = 0;
  let themes = [];
  function message(text) { status.textContent = text; }
  async function restoreSettings(data, request, persist = true) {
    let galleryImage;
    if (data.galleryLogo) {
      const response = await fetch(`thumbnails/${data.galleryLogo}.png`);
      if (!response.ok) throw new Error("Gallery logo unavailable");
      const blob = await response.blob();
      galleryImage = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
    const asset = galleryImage ? await decodeLogo(galleryImage) : data.image ? await decodeLogo(data.image)
      : data.builtinLogo === "dalma" ? await dalmaLogo() : undefined;
    if (request !== revision) return false;
    if (data.builtinLogo && !asset?.demo) throw new Error("Mismatched logo");
    apply(withSettings(snapshot(), data, asset), persist);
    return true;
  }
  function store(suffix, value) {
    try {
      if (value === null) localStorage.removeItem(key + suffix);
      else localStorage.setItem(key + suffix, JSON.stringify(value));
      return true;
    } catch {
      message("Browser storage unavailable or full. Export a JSON file instead.");
      return false;
    }
  }
  function save(persist = true) {
    revision++;
    if (persist && remember.checked && !store(":last", portable(snapshot()))) remember.checked = false;
  }
  remember.addEventListener("change", () => {
    if (remember.checked) save();
    else if (store(":last", null)) message("Saved style cleared.");
  });

  get("export-settings").addEventListener("click", () => {
    const data = portable(snapshot(), get("include-content").checked, get("include-logo").checked);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "dalma-qr.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    message("Settings exported.");
  });
  const input = get("settings-file");
  get("import-settings").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    const request = ++revision;
    try {
      if (file.size > 8000000) throw new Error("File too large");
      const data = parseSettings(await file.text(), true);
      if (!await restoreSettings(data, request)) return;
      message("Settings imported. Use Undo to restore your previous settings.");
    } catch (error) {
      if (request === revision && error.message === logoLimitMessage) return message("Import failed. " + logoLimitMessage);
      if (request === revision) message("Import failed. Choose a valid Dalma QR v1 file up to 8 MB.");
    }
  });
  get("share-style").addEventListener("click", async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = styleHash(snapshot());
    try {
      await copy(document, url.href, () => true);
      message(snapshot().logo.asset?.demo
        ? "Style link copied with the Dalma logo. QR content excluded."
        : "Style link copied. QR content and uploaded images excluded.");
    } catch {
      const field = get("style-url");
      field.hidden = false;
      field.value = url.href;
      field.select();
      message("Copy the selected link.");
    }
  });

  function renderThemes() {
    list.replaceChildren();
    for (const entry of themes) {
      const row = document.createElement("div");
      const use = document.createElement("button");
      use.type = "button";
      use.textContent = entry.name;
      use.onclick = async () => {
        const request = ++revision;
        try {
          if (await restoreSettings(entry.data, request)) message("Applied " + entry.name + ".");
        } catch {
          if (request === revision) message("Could not load the Dalma logo.");
        }
      };
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.setAttribute("aria-label", "Delete " + entry.name);
      remove.onclick = () => {
        if (!confirm("Delete “" + entry.name + "” from this browser?")) return;
        const next = themes.filter(item => item !== entry);
        if (store(":themes", next)) {
          themes = next;
          renderThemes();
          message("Theme deleted.");
        }
      };
      row.append(use, remove);
      list.append(row);
    }
  }
  get("save-theme").onclick = () => {
    const name = title.value.trim();
    if (!name) return message("Enter a theme name.");
    const next = themes.filter(item => item.name.toLowerCase() !== name.toLowerCase());
    if (next.length < themes.length && !confirm("Replace the saved theme “" + name + "”?")) return;
    next.push({ name, data: portable(snapshot()) });
    if (store(":themes", next)) {
      themes = next;
      title.value = "";
      renderThemes();
      message("Theme saved in this browser.");
    }
  };

  async function loadLink() {
    const request = ++revision;
    if (location.hash === "#story" && document.body.dataset.story) {
      const state = snapshot();
      state.values.content = document.body.dataset.story;
      state.values.theme = "minimal";
      state.selected.ecc = "H";
      apply(state, false);
      return;
    }
    if (location.hash.startsWith("#theme=")) {
      const theme = get("theme");
      const id = location.hash.slice(7);
      if ([...theme.options].some(option => option.value === id)) {
        theme.value = id;
        theme.dispatchEvent(new Event("change"));
      }
      return;
    }
    if (location.hash.startsWith("#preset=")) {
      const name = location.hash.slice("#preset=".length);
      const preset = PRESETS[name];
      if (!preset) { get("settings-panel").open = true; message("Unknown preset: " + name); return; }
      try {
        if (!await restoreSettings(parseSettings(JSON.stringify(preset)), request, false)) return;
        message("Preset applied: " + name);
      } catch {
        if (request !== revision) return;
        get("settings-panel").open = true;
        message("Could not apply this preset.");
      }
      return;
    }    if (!location.hash.startsWith("#style=")) return;
    try {
      if (!await restoreSettings(readHash(location.hash), request, false)) return;
      message("Shared style applied.");
    } catch {
      if (request !== revision) return;
      get("settings-panel").open = true;
      message("Could not open this style. Check the link and the availability of the Dalma logo.");
    }
  }
  window.addEventListener("hashchange", loadLink);
  queueMicrotask(async () => {
    const linked = location.hash === "#story" || /^#(style|theme|preset)=/.test(location.hash);
    if (linked) loadLink();
    try {
      const last = localStorage.getItem(key + ":last");
      if (last) {
        const data = parseSettings(last);
        remember.checked = true;
        if (!linked) await restoreSettings(data, ++revision, false);
      }
      const saved = JSON.parse(localStorage.getItem(key + ":themes") ?? "[]");
      themes = saved.map(({ name, data }) => {
        if (typeof name !== "string" || !name.trim() || name.length > 40) throw new Error("Invalid name");
        return { name, data: parseSettings(JSON.stringify(data)) };
      });
      renderThemes();
    } catch {
      message("Could not read saved settings. JSON import and export are still available.");
    }
  });
  return save;
}
