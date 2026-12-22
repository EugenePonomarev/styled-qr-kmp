// Resolve the interface theme before loading styles. QR colors remain independent.
(() => {
  const key = "dalmaqr:appearance";
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const paletteKey = "dalmaqr:palette";
  function palette(value) {
    root.dataset.palette = value === "mono" ? "mono" : "violet";
    const select = document.getElementById("ui-palette");
    if (select) select.value = root.dataset.palette;
  }
  try { palette(localStorage.getItem(paletteKey)); } catch { palette("violet"); }
  window.addEventListener("storage", event => {
    if (event.key === paletteKey) palette(event.newValue);
  });
  let override;
  try { override = localStorage.getItem(key); } catch { /* Session only. */ }

  function render() {
    const dark = override === "dark" || (override !== "light" && system.matches);
    root.dataset.appearance = dark ? "dark" : "light";
    const button = document.getElementById("appearance");
    if (button) {
      button.setAttribute("aria-pressed", String(dark));
      button.dataset.tip = dark ? "Light mode" : "Dark mode";
    }
  }
  render();
  system.addEventListener("change", render);
  document.addEventListener("DOMContentLoaded", () => {
    render();
    palette(root.dataset.palette);
    document.getElementById("ui-palette")?.addEventListener("change", event => {
      palette(event.target.value);
      try { localStorage.setItem(paletteKey, root.dataset.palette); } catch { /* Session only. */ }
    });
    document.getElementById("appearance")?.addEventListener("click", () => {
      override = root.dataset.appearance === "dark" ? "light" : "dark";
      render();
      try { localStorage.setItem(key, override); } catch { /* Session only. */ }
    });
  });
})();
