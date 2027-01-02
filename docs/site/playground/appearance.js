// Resolve the interface theme before loading styles. QR colors remain independent.
(() => {
  const key = "dalmaqr:appearance";
  const root = document.documentElement;
  root.dataset.palette = "violet";
  const system = matchMedia("(prefers-color-scheme: dark)");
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
    // Preserve the Builder preset or theme encoded in the URL fragment.
    document.querySelector(".skip-link")?.addEventListener("click", event => {
      const main = document.getElementById("main-content");
      if (!main) return;
      event.preventDefault();
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: "start" });
    });
    document.getElementById("appearance")?.addEventListener("click", () => {
      override = root.dataset.appearance === "dark" ? "light" : "dark";
      render();
      try { localStorage.setItem(key, override); } catch { /* Session only. */ }
    });
  });
})();
