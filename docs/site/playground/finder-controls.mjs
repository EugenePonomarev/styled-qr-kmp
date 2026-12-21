import { finderGeometry } from "./module-controls.mjs";

// Crop the top-left marker with one module of padding from a fixed sample.
// The sample never includes the user's content or export dimensions.
function thumbnail(config, field, value, adapter, renderSvg, manualRadius) {
  const options = adapter.style({ ...config, logo: null, gradient: null, colors: null });
  options.backgroundHex = "#ffffff";
  options.foregroundHex = options.finderOuterColorHex = options.finderCenterColorHex = "#000000";
  options.quietZoneModules = 4;
  options[field] = value || null;
  const geometry = finderGeometry(config.themeId, options.finderOuterShape, options.finderCenterShape);
  options.roundedModuleRadiusFraction = geometry.rounded ? manualRadius ?? (geometry.diamondFrame ? 0.35 : null) : null;
  const { svg } = renderSvg("Dalma QR", options);
  if (!svg) return null;
  const marker = svg.replace(/viewBox="[^"]+"/, 'viewBox="3 3 9 9"');
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(marker);
}

export function createFinderControls(document, refresh, adapter, renderSvg) {
  function row(id, field) {
    const custom = document.querySelector(id + "-custom");
    const picker = document.querySelector(id + "-color");
    const hex = document.querySelector(id + "-hex");
    const error = document.querySelector(id + "-error");
    function syncColor() {
      picker.disabled = hex.disabled = !custom.checked;
      hex.value = custom.checked ? picker.value.toUpperCase() : "";
      hex.removeAttribute("aria-invalid");
      error.hidden = true;
    }
    custom.addEventListener("change", refresh);
    picker.addEventListener("input", refresh);
    hex.addEventListener("input", () => {
      if (!/^#?[a-f0-9]{6}$/i.test(hex.value)) {
        hex.setAttribute("aria-invalid", "true");
        error.hidden = false;
        return;
      }
      picker.value = "#" + hex.value.slice(-6).toLowerCase();
      hex.removeAttribute("aria-invalid");
      error.hidden = true;
      refresh();
    });
    hex.addEventListener("blur", syncColor);
    const group = document.querySelector(id);
    const inputs = Array.from(group.querySelectorAll("input"));
    group.addEventListener("change", refresh);
    let previous;
    return {
      read: () => group.querySelector("input:checked").value || null,
      color: () => custom.checked ? picker.value : null,
      reset() {
        custom.checked = false;
        picker.value = picker.defaultValue;
        inputs[0].checked = true;
      },
      sync(config, otherShape, manualRadius) {
        if (document.activeElement !== hex) syncColor();
        const key = JSON.stringify([config.themeId, manualRadius, otherShape]);
        if (previous === key) return;
        previous = key;
        for (const input of inputs) {
          const image = input.nextElementSibling.querySelector("img");
          try {
            const src = thumbnail(config, field, input.value, adapter, renderSvg, manualRadius);
            image.hidden = !src;
            if (src) image.src = src;
          } catch {
            // A failed sample must not disable the main preview or downloads.
            image.hidden = true;
          }
        }
      },
    };
  }

  const frame = row("#finder-outer", "finderOuterShape");
  const dot = row("#finder-center", "finderCenterShape");
  const warning = document.querySelector("#finder-warning");
  document.querySelector("#reset-finders").addEventListener("click", () => {
    frame.reset();
    dot.reset();
    refresh();
  });
  return {
    read: () => ({
      finderOuterShape: frame.read(), finderCenterShape: dot.read(),
      finderOuterColorHex: frame.color(), finderCenterColorHex: dot.color(),
    }),
    sync(config, manualRadius) {
      const { outer, center } = config.finders;
      frame.sync(config, center.shape, manualRadius);
      dot.sync(config, outer.shape, manualRadius);
      warning.hidden = outer.shape !== "diamond" && center.shape !== "diamond";
    },
  };
}
