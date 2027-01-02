// The Web facade exposes theme IDs only. These display values are checked
// against the real renderer. Inherited settings always stay null in config.
const themes = {
  aurora: { shape: "circle", scale: 86 },
  fintech: { shape: "rounded-square", scale: 90 },
  minimal: { shape: "square", scale: 94 },
  neon: { shape: "diamond", scale: 84 },
  wedding: { shape: "circle", scale: 86 },
  coffee: { shape: "rounded-square", scale: 90 },
  cyber: { shape: "diamond", scale: 82 },
};

export function effectiveModuleShape(themeId, shape) {
  return shape || themes[themeId].shape;
}

// The Web renderer shares a radius across rounded data and finder shapes.
export function finderGeometry(themeId, outer, center) {
  const inherited = themeId === "coffee" ? "rounded-square" : themeId === "neon" ? "diamond" : null;
  const frame = outer || inherited;
  const dot = center || inherited;
  return {
    rounded: frame === "rounded-square" || dot === "rounded-square",
    diamondFrame: frame === "diamond" && dot === "rounded-square",
  };
}

export function percentControl(document, id, refresh, slide = refresh) {
  const slider = document.querySelector("#" + id);
  const number = document.querySelector("#" + id + "-number");
  const reset = document.querySelector("#" + id + "-reset");
  const error = document.querySelector("#" + id + "-error");
  let override = null;
  let inherited;

  let source;
  function show(value, label = "Theme") {
    source = label;
    inherited = value;
    const percent = override ?? inherited;
    slider.value = String(percent);
    slider.setAttribute("aria-valuetext", percent + "%");
    if (document.activeElement !== number) {
      number.value = String(percent);
      number.removeAttribute("aria-invalid");
      error.hidden = true;
    }
    reset.disabled = override === null;
    reset.textContent = (reset.disabled ? label : "Use " + label.toLowerCase()) + " · " + inherited + "%";
    reset.setAttribute("aria-label", reset.textContent + " for " + id.replace("-", " "));
  }

  slider.addEventListener("input", () => {
    override = Number(slider.value);
    slide();
  });
  number.addEventListener("input", () => {
    if (number.value === "" || !number.validity.valid) {
      number.setAttribute("aria-invalid", "true");
      error.hidden = false;
      return;
    }
    number.removeAttribute("aria-invalid");
    error.hidden = true;
    override = number.valueAsNumber;
    refresh();
  });
  number.addEventListener("blur", () => show(inherited, source));
  number.addEventListener("keydown", event => {
    if (event.key === "Enter") number.blur();
  });
  reset.addEventListener("click", () => {
    override = null;
    refresh();
  });
  return {
    show,
    clear() { override = null; },
    restore(value) { override = value; },
    percent() { return override; },
    fraction() { return override === null ? null : override / 100; },
  };
}

function quietZoneControl(document, refresh) {
  const group = document.querySelector("#zone");
  const custom = document.querySelector("#zone-custom");
  const number = document.querySelector("#zone-number");
  const error = document.querySelector("#zone-error");
  const value = document.querySelector("#zone-value");
  const warning = document.querySelector("#zone-warning");
  let lastCustom = 4;

  function restore() {
    number.value = String(lastCustom);
    number.removeAttribute("aria-invalid");
    error.hidden = true;
  }

  group.addEventListener("change", refresh);
  number.addEventListener("input", () => {
    if (number.value === "" || !number.validity.valid) {
      number.setAttribute("aria-invalid", "true");
      error.hidden = false;
      return;
    }
    lastCustom = number.valueAsNumber;
    number.removeAttribute("aria-invalid");
    error.hidden = true;
    refresh();
  });
  number.addEventListener("blur", restore);
  number.addEventListener("keydown", event => {
    if (event.key === "Enter") number.blur();
  });
  return {
    snapshot: () => lastCustom,
    restore(value) { lastCustom = value; restore(); },
    clear() {
      group.querySelector('input[value=""]').checked = true;
      lastCustom = 4;
      restore();
    },
    read() {
      const selected = group.querySelector("input:checked").value;
      custom.hidden = selected !== "custom";
      number.disabled = custom.hidden;
      const modules = selected === "" ? null : selected === "custom" ? lastCustom : Number(selected);
      const count = modules ?? 4;
      value.textContent = (modules === null ? "Theme · " : "") + count + (count === 1 ? " module" : " modules");
      warning.hidden = count >= 4;
      return modules;
    },
  };
}

export function createModuleControls(document, refresh, slide = refresh) {
  const scale = percentControl(document, "module-scale", refresh, slide);
  const radius = percentControl(document, "corner-radius", refresh, slide);
  const zone = quietZoneControl(document, refresh);
  const diamondTip = document.querySelector("#diamond-tip");
  const patterns = document.querySelector("#patterns");
  const help = document.querySelector("#pattern-help");
  const descriptions = {
    "": "Auto uses the theme’s function pattern style.",
    "match-data-modules": "Timing and alignment patterns follow the data modules.",
    "preserve-finders-and-alignment": "Alignment markers stay square. Timing modules follow the data style.",
    "preserve-all": "Timing, alignment and other function modules stay square and full size.",
  };
  patterns.addEventListener("change", refresh);
  const radiusGroup = document.querySelector("#radius-group");
  function clear() {
    scale.clear();
    radius.clear();
    zone.clear();
    patterns.querySelector('input[value=""]').checked = true;
  }
  // The studio reset handlers subsequently dispatch a single preview update.
  document.querySelector("#reset").addEventListener("click", clear);
  document.querySelector("#reset-modules").addEventListener("click", clear);

  function readModules(themeId, shape, finders) {
    const theme = themes[themeId];
    const effectiveShape = effectiveModuleShape(themeId, shape);
    diamondTip.hidden = effectiveShape !== "diamond";
    scale.show(theme.scale);
    const geometry = finderGeometry(themeId, finders.finderOuterShape, finders.finderCenterShape);
    if (geometry.diamondFrame) radius.show(35, "Recommended");
    else radius.show(22);
    radiusGroup.hidden = effectiveShape !== "rounded-square" && !geometry.rounded;
    const pattern = patterns.querySelector("input:checked").value;
    const hint = descriptions[pattern] + " Corner markers are styled separately.";
    if (help.textContent !== hint) help.textContent = hint;
    return {
      shape: shape || null,
      functionPatternStyle: pattern || null,
      moduleScale: scale.fraction(),
      quietZoneModules: zone.read(),
      roundedModuleRadiusFraction: radiusGroup.hidden ? null
        : radius.fraction() ?? (geometry.diamondFrame ? 0.35 : null),
    };
  }
  return {
    read: readModules, manualRadius: radius.fraction,
    snapshot: () => ({ scale: scale.percent(), radius: radius.percent(), custom: zone.snapshot() }),
    restore(state) {
      scale.restore(state.scale);
      radius.restore(state.radius);
      zone.restore(state.custom);
    },
  };
}
