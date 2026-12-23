import { styleHash } from "./config-file.mjs";

const get = selector => document.querySelector(selector);

function choose(group, callback) {
  const buttons = [...group.querySelectorAll("button")];
  function select(button) {
    if (callback(button) === false) return;
    for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
  }
  for (const item of buttons) item.onclick = () => select(item);
  select(buttons[0]);
  group.hidden = false;
}

const copy = get("#copy-start");
let platform = "compose";
let active;

function updateCode() {
  active = document.getElementById(platform);
  for (const block of document.querySelectorAll("pre code")) block.hidden = block !== active;
  copy.textContent = "Copy";
}
choose(get("#tabs"), button => { platform = button.value; updateCode(); });
copy.hidden = !navigator.clipboard?.writeText;
copy.onclick = async () => {
  const target = active;
  const text = target.textContent;
  try {
    await navigator.clipboard.writeText(text);
    if (target === active && target.textContent === text) copy.textContent = "Copied";
  } catch {
    if (target === active && target.textContent === text) copy.textContent = "Copy unavailable";
  }
};
import("./highlight.mjs").then(({ highlightExample }) => {
  for (const code of document.querySelectorAll("pre code")) highlightExample(code, code.id);
}).catch(() => console.warn("Syntax highlighting unavailable."));

const dialog = get("dialog");
for (const tile of document.querySelectorAll(".tile")) {
  const link = tile.querySelector("[data-theme]");
  const key = link.dataset.theme;
  const preset = get('.palette [aria-label="' + key + '"]');
  if (key === "story") link.hash = "story";
  else if (preset) link.hash = styleHash(presetState(preset));
  else if (key === "gradient") {
    const style = presetState(get(".palette button"));
    style.logo.asset = null;
    style.modules.scale = 90;
    style.modules.radius = 22;
    style.selected.patterns = "preserve-all";
    style.selected["finder-outer"] = style.selected["finder-center"] = "rounded-square";
    setGradient(style, true);
    link.hash = styleHash(style);
  } else link.hash = "theme=" + key;
  tile.querySelector(".picture").onclick = event => {
    if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    dialog.querySelector("img").src = tile.querySelector("img").src;
    dialog.querySelector("b").textContent = tile.querySelector("b").textContent;
    dialog.querySelector("a").href = link.href;
    dialog.showModal();
  };
}

function presetState(button) {
  const d = button.dataset;
  const fg = button.style.getPropertyValue("--c");
  return {
    values: { theme: "fintech", "finder-outer-color": fg, "finder-center-color": fg },
    checked: { "finder-outer-custom": false, "finder-center-custom": false, "solid-mode": true, "linear-mode": false },
    selected: { shape: d.shape, "finder-outer": d.frame, "finder-center": d.center, ecc: "H",
      zone: "", patterns: d.patterns, surface: "lavender", output: "" },
    modules: { scale: Number(d.scale), radius: Number(d.radius), custom: 4 },
    colors: { fg, bg: null, opacity: null },
    gradient: { colors: ["#075985", "#6d28d9"], coords: [0, 0, 100, 100] },
    logo: { asset: { demo: true }, shape: d.backing, backgroundHex: null,
      size: "16", padding: "2", radius: "18", opacity: "100" },
  };
}

function setGradient(state, enabled) {
  state.checked["solid-mode"] = !enabled;
  state.checked["linear-mode"] = enabled;
}

const sheet = get(".sheet");
choose(get(".palette"), button => {
  if (sheet.getAttribute("src") !== button.dataset.file) sheet.src = button.dataset.file;
  get("#open-builder").hash = styleHash(presetState(button));
});

async function demos() {
  const [web, { createConfig }, { createOptionsAdapter }, { dalmaLogo }, { createChecks }] = await Promise.all([
    import("../web/styled-qr-kmp-qrcode-web.mjs"), import("./config.mjs"), import("./options.mjs"),
    import("./logo-controls.mjs"), import("./scanability.mjs"),
  ]);
  const adapter = createOptionsAdapter(web);
  const asset = await dalmaLogo();

  function render(state, image) {
    const { selected, logo, modules, colors, gradient } = state;
    const config = createConfig({
      content: sheet.dataset.content, themeId: state.values.theme, errorCorrection: selected.ecc,
      shape: selected.shape, moduleScale: modules.scale / 100, roundedModuleRadiusFraction: modules.radius / 100,
      finderOuterShape: selected["finder-outer"], finderCenterShape: selected["finder-center"],
      functionPatternStyle: selected.patterns, quietZoneModules: Number(selected.zone || 4), colors: { foreground: colors.fg },
      gradient: state.checked["linear-mode"] ? {
        startColor: gradient.colors[0], endColor: gradient.colors[1], startX: 0, startY: 0, endX: 1, endY: 1,
      } : null,
      logo: logo.asset ? { dataUri: asset.dataUri, backgroundShape: logo.shape,
        sizeFraction: Number(logo.size) / 100, paddingFraction: Number(logo.padding) / 100,
        cornerRadiusFraction: Number(logo.radius) / 100 } : null,
    });
    const result = web.renderStyledQrSvg(config.content, adapter.style(config));
    image.hidden = !result.svg;
    if (result.svg) {
      const smoothSvg = result.svg.replace(/shape-rendering="crispEdges"/g, 'shape-rendering="geometricPrecision"');
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(smoothSvg);
    }
    return createChecks(config, adapter, web.analyzeStyledQrScanability)(config.output, false);
  }

  const state = presetState(get(".palette button"));
  function refresh() {
    const report = render(state, get("#live"));
    get("#demo-status").textContent = report.issues || "";
    get("#continue").hash = styleHash(state);
  }
  let ready = false;
  function bind(id, set) {
    choose(get(id), button => {
      set(button.value);
      if (ready) refresh();
    });
  }
  bind("#shapes", value => { state.selected.shape = value; });
  bind("#frames", value => { state.selected["finder-outer"] = state.selected["finder-center"] = value; });
  bind("#paint", value => setGradient(state, value === "gradient"));
  bind("#mark", value => { state.logo.asset = value === "on" ? { demo: true } : null; });
  ready = true;
  refresh();
  get("#controls").hidden = false;

  choose(get("#compare"), button => {
    const before = button.value === "before";
    const sample = presetState(get(".palette button"));
    sample.selected.zone = before ? "2" : "4";
    sample.colors.fg = before ? "#909090" : "#18181e";
    sample.logo.size = before ? "19" : "14";
    const report = render(sample, get("#proof"));
    const box = get("#measure");
    box.dataset.state = report.state;
    box.textContent = [report.state, report.metrics, "Quiet zone: " + sample.selected.zone +
      " modules · Logo: " + sample.logo.size + "%", report.issues].filter(Boolean).join("\n");
  });
}

function start() {
  demos().catch(() => { get("#demo-status").textContent = "Interactive preview unavailable. Try QR Builder."; });
}
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      start();
    }
  }, { rootMargin: "160px" });
  observer.observe(get("#studio"));
} else start();
