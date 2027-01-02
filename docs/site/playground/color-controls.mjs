import { percentControl } from "./module-controls.mjs";

// Display defaults only. Tests compare each pair with the actual Web renderer.
// Inherited colors are omitted from the renderer options and code examples.
const palette = {
  aurora: { foreground: "#0b6e69", background: "#f4fbf9" },
  fintech: { foreground: "#0b3a82", background: "#ffffff" },
  minimal: { foreground: "#171717", background: "#ffffff" },
  neon: { foreground: "#5b21b6", background: "#f7f7ff" },
  wedding: { foreground: "#79334f", background: "#fff9f7" },
  coffee: { foreground: "#4e2d20", background: "#fff8ee" },
  cyber: { foreground: "#0b1f3a", background: "#f5faff" },
};

export function createColorControls(document, refresh, slide = refresh) {
  function control(id) {
    const picker = document.querySelector("#" + id);
    const hex = document.querySelector("#" + id + "-hex");
    const reset = document.querySelector("#" + id + "-reset");
    const error = document.querySelector("#" + id + "-error");
    let override = null;

    function syncHex() {
      hex.value = picker.value.toUpperCase();
      hex.removeAttribute("aria-invalid");
      error.hidden = true;
    }

    picker.addEventListener("input", () => {
      override = picker.value;
      refresh();
    });
    hex.addEventListener("input", () => {
      if (!/^#?[a-f0-9]{6}$/i.test(hex.value)) {
        hex.setAttribute("aria-invalid", "true");
        error.hidden = false;
        return;
      }
      hex.removeAttribute("aria-invalid");
      error.hidden = true;
      override = "#" + hex.value.slice(-6).toLowerCase();
      refresh();
    });
    hex.addEventListener("blur", syncHex);
    hex.addEventListener("keydown", event => {
      if (event.key === "Enter") hex.blur();
    });
    function clear() { override = null; }
    reset.addEventListener("click", () => {
      clear();
      refresh();
    });

    return {
      clear,
      snapshot: () => override,
      restore(value) { override = value; },
      read(theme) {
        const value = override ?? theme[id];
        if (picker.value !== value) picker.value = value;
        if (document.activeElement !== hex) syncHex();
        reset.disabled = override === null;
        reset.textContent = reset.disabled ? "Theme" : "Use theme";
        return override;
      },
    };
  }

  const opacity = percentControl(document, "foreground-opacity", refresh, () => {
    if (opacity.percent() === 0) refresh();
    else slide();
  });
  const foreground = control("foreground");
  const background = control("background");
  function clear() {
    opacity.clear();
    foreground.clear();
    background.clear();
  }
  document.querySelector("#reset-colors").addEventListener("click", () => {
    clear();
    refresh();
  });
  // The global reset refreshes once after restoring all controls.
  document.querySelector("#reset").addEventListener("click", clear);

  function read(themeId) {
    const theme = palette[themeId];
    const fg = foreground.read(theme);
    const bg = background.read(theme);
    opacity.show(100);
    const percent = opacity.percent();
    if (fg === null && bg === null && percent === null) return null;
    return {
      foreground: fg,
      background: bg,
      foregroundAlpha: percent === null ? null : Math.round(percent * 255 / 100),
    };
  }
  return {
    read,
    snapshot: () => ({ fg: foreground.snapshot(), bg: background.snapshot(), opacity: opacity.percent() }),
    restore(state) {
      foreground.restore(state.fg);
      background.restore(state.bg);
      opacity.restore(state.opacity);
    },
  };
}
