const directions = [
  ["Left to right", 0, 50, 100, 50],
  ["Top to bottom", 50, 0, 50, 100],
  ["Top left to bottom right", 0, 0, 100, 100],
  ["Bottom left to top right", 0, 100, 100, 0],
  ["Right to left", 100, 50, 0, 50],
  ["Bottom to top", 50, 100, 50, 0],
  ["Bottom right to top left", 100, 100, 0, 0],
  ["Top right to bottom left", 100, 0, 0, 100],
];
const presets = [
  ["Iris", "#15329d", "#a01476"],
  ["Lagoon", "#142080", "#007367"],
  ["Ember", "#a53910", "#650659"],
  ["Forest", "#084f46", "#365a0b"],
];

export function createGradientControls(document, refresh) {
  const get = id => document.querySelector("#" + id);
  const mode = get("linear-mode");
  const points = ["startX", "startY", "endX", "endY"];
  const fields = points.map(key => get("gradient-" + key));
  let coords;
  let colors;

  function setPoints(values) {
    coords = values;
    fields.forEach((field, i) => {
      field.value = String(coords[i]);
      field.removeAttribute("aria-invalid");
    });
    get("coords-error").hidden = true;
  }

  const stops = ["start", "end"].map((key, i) => {
    const picker = get("gradient-" + key);
    const hex = get("gradient-" + key + "-hex");
    const error = get("gradient-" + key + "-error");
    function sync() {
      picker.value = colors[i];
      hex.value = colors[i].toUpperCase();
      hex.removeAttribute("aria-invalid");
      error.hidden = true;
    }
    picker.addEventListener("input", () => {
      colors[i] = picker.value;
      sync();
      refresh();
    });
    hex.addEventListener("input", () => {
      const valid = /^#?[a-f0-9]{6}$/i.test(hex.value);
      hex.setAttribute("aria-invalid", String(!valid));
      error.hidden = valid;
      if (!valid) return;
      colors[i] = "#" + hex.value.slice(-6).toLowerCase();
      picker.value = colors[i];
      refresh();
    });
    hex.addEventListener("blur", sync);
    hex.addEventListener("keydown", event => {
      if (event.key === "Enter") hex.blur();
    });
    return sync;
  });

  function setColors(a, b) {
    colors = [a, b];
    stops.forEach(sync => sync());
  }

  function reset() {
    setColors(...presets[0].slice(1));
    setPoints(directions[2].slice(1));
  }
  reset();
  function clear() {
    get("solid-mode").checked = true;
    reset();
  }
  get("reset").addEventListener("click", clear);
  get("reset-colors").addEventListener("click", clear);
  get("paint-mode").addEventListener("change", refresh);
  get("reset-gradient").addEventListener("click", () => { reset(); refresh(); });
  get("swap-stops").addEventListener("click", () => { setColors(colors[1], colors[0]); refresh(); });
  get("reverse-gradient").addEventListener("click", () => {
    setPoints([...coords.slice(2), ...coords.slice(0, 2)]);
    refresh();
  });
  fields.forEach((field, i) => {
    field.addEventListener("input", () => {
      const valid = field.value !== "" && field.validity.valid;
      field.setAttribute("aria-invalid", String(!valid));
      get("coords-error").hidden = valid;
      if (!valid) return;
      coords[i] = field.valueAsNumber;
      refresh();
    });
    field.addEventListener("blur", () => setPoints(coords));
    field.addEventListener("keydown", event => {
      if (event.key === "Enter") field.blur();
    });
  });

  function button(group, name, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.title = name;
    el.setAttribute("aria-label", name);
    el.addEventListener("click", () => { action(); refresh(); });
    get(group).append(el);
    return el;
  }
  const arrows = directions.map(([name, x, y, u, v]) => {
    const el = button("directions", name, () => setPoints([x, y, u, v]));
    el.style.setProperty("--angle", Math.atan2(v - y, u - x) + "rad");
    return el;
  });
  const swatches = presets.map(([name, a, b]) => {
    const el = button("gradient-presets", name, () => setColors(a, b));
    el.textContent = name;
    el.style.setProperty("--paint", `linear-gradient(90deg, ${a}, ${b})`);
    return el;
  });

  function read() {
    get("gradient-options").hidden = !mode.checked;
    get("solid-foreground").hidden = mode.checked;
    get("solid-opacity").hidden = mode.checked;
    get("solid-fields").classList.toggle("background-only", mode.checked);
    if (!mode.checked) return null;
    const [startColor, endColor] = colors;
    const section = get("gradient-options");
    section.style.setProperty("--start", startColor);
    section.style.setProperty("--end", endColor);
    let label = "Custom";
    arrows.forEach((el, i) => {
      const active = coords.every((value, j) => value === directions[i][j + 1]);
      el.setAttribute("aria-pressed", String(active));
      if (active) label = directions[i][0];
    });
    get("direction-label").textContent = label;
    swatches.forEach((el, i) => {
      el.setAttribute("aria-pressed", String(startColor === presets[i][1] && endColor === presets[i][2]));
    });
    return { startColor, endColor, ...Object.fromEntries(points.map((key, i) => [key, coords[i] / 100])) };
  }
  return {
    read,
    snapshot: () => ({ coords: [...coords], colors: [...colors] }),
    restore(state) {
      setPoints([...state.coords]);
      setColors(...state.colors);
    },
  };
}
