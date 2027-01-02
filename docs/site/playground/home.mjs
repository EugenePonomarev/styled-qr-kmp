import { styleHash } from "./config-file.mjs";
import { homeConfig, presetState, setGradient } from "./home-design.mjs";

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
const listing = get("#start pre");
let platform = "compose";
let currentConfig;
let generate;
let highlight;

// Reveal the changed setting inside the scrollable example without moving the page.
function revealSetting(control) {
  const field = {
    shapes: "moduleShape", frames: "finderOuterShape",
    paint: currentConfig.gradient ? "foregroundGradient" : "foregroundHex",
    mark: currentConfig.logo ? "sizeFraction" : "moduleShape",
  }[control];
  const code = document.getElementById(platform);
  const offset = code.textContent.indexOf(field);
  if (offset < 0) return;
  const nodes = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  let start = 0;
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (start + node.length > offset) {
      const range = document.createRange();
      range.setStart(node, offset - start);
      range.setEnd(node, offset - start + 1);
      listing.scrollTop += range.getBoundingClientRect().top - listing.getBoundingClientRect().top - listing.clientHeight / 3;
      return;
    }
    start += node.length;
  }
}

function updateCode() {
  const active = document.getElementById(platform);
  for (const block of listing.querySelectorAll("code")) block.hidden = block !== active;
  if (currentConfig) {
    const example = generate(platform, currentConfig);
    active.textContent = example.code;
    get("#demo-note").textContent = example.note;
    get("#demo-language").textContent = example.language;
    get("#logo-asset").hidden = !currentConfig.logo;
  } else {
    get("#demo-language").textContent = get('#tabs button[value="' + platform + '"]').textContent;
    get("#studio .canvas").hidden = platform === "ios" || platform === "swiftui";
  }
  highlight?.(active, platform);
  copy.textContent = "Copy code";
}
choose(get("#tabs"), button => {
  platform = button.value;
  updateCode();
  listing.scrollTop = listing.scrollLeft = 0;
});
copy.hidden = !navigator.clipboard?.writeText;
copy.onclick = async () => {
  const target = document.getElementById(platform);
  const text = target.textContent;
  const done = label => {
    if (!target.hidden && target.textContent === text) copy.textContent = label;
  };
  try {
    await navigator.clipboard.writeText(text);
    done("Copied");
  } catch {
    done("Copy unavailable");
  }
};
import("./highlight.mjs").then(({ highlightExample }) => {
  highlight = highlightExample;
  highlight(document.getElementById(platform), platform);
}).catch(() => console.warn("Syntax highlighting unavailable."));

function fromSwatch(button) {
  return presetState(button.dataset, button.style.getPropertyValue("--c").trim());
}

const dialog = get("dialog");
for (const tile of document.querySelectorAll(".tile")) {
  const link = tile.querySelector("[data-theme]");
  const key = link.dataset.theme;
  const preset = get('.palette [aria-label="' + key + '"]');
  if (key === "story") link.hash = "story";
  else if (preset) link.hash = styleHash(fromSwatch(preset));
  else if (key === "gradient") {
    const style = fromSwatch(get(".palette button"));
    style.logo.asset = null;
    style.modules.scale = 90;
    style.modules.radius = 22;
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

const sheet = get(".sheet");
let selectDesign;
let swatch;
choose(get(".palette"), button => {
  swatch = button;
  if (sheet.getAttribute("src") !== button.dataset.file) sheet.src = button.dataset.file;
  get("#open-builder").hash = styleHash(fromSwatch(button));
  selectDesign?.(button);
});

async function demos() {
  const [web, { createOptionsAdapter }, { dalmaLogo }, { createChecks }, { generateExample }] = await Promise.all([
    import("../web/dalma-qr-dalma-qr-web.mjs"), import("./options.mjs"),
    import("./logo-controls.mjs"), import("./scanability.mjs"), import("./codegen/index.mjs"),
  ]);
  const adapter = createOptionsAdapter(web);
  const asset = await dalmaLogo();
  generate = generateExample;

  function render(config, image) {
    const result = web.renderStyledQrSvg(config.content, adapter.style(config));
    image.hidden = !result.svg;
    if (result.svg) {
      const svg = result.svg.replace(/shape-rendering="crispEdges"/g, 'shape-rendering="geometricPrecision"');
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    } else {
      image.removeAttribute("src");
    }
    return createChecks(config, adapter, web.analyzeStyledQrScanability)(config.output, false);
  }

  let state;
  function refresh(control) {
    currentConfig = homeConfig(state, sheet.dataset.content, asset.dataUri);
    const report = render(currentConfig, get("#live"));
    get("#demo-status").textContent = report.issues || "";
    get("#continue").hash = styleHash(state);
    updateCode();
    if (control) revealSetting(control);
  }
  const controls = {
    shapes: value => { state.selected.shape = value; },
    frames: value => {
      state.selected["finder-outer"] = value === "mixed" ? "rounded-square" : value;
      state.selected["finder-center"] = value === "mixed" ? "circle" : value;
    },
    paint: value => setGradient(state, value === "gradient"),
    mark: value => { state.logo.asset = value === "on" ? { demo: true } : null; },
  };
  function syncControls() {
    const selected = state.selected;
    const values = {
      shapes: selected.shape,
      frames: selected["finder-outer"] === selected["finder-center"] ? selected["finder-outer"] : "mixed",
      paint: state.checked["linear-mode"] ? "gradient" : "solid",
      mark: state.logo.asset ? "on" : "off",
    };
    for (const [id, value] of Object.entries(values)) {
      for (const button of get("#" + id).querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.value === value));
      }
    }
  }
  for (const [id, apply] of Object.entries(controls)) {
    for (const button of get("#" + id).querySelectorAll("button")) {
      button.onclick = () => {
        apply(button.value);
        syncControls();
        refresh(id);
      };
    }
  }
  selectDesign = button => {
    state = fromSwatch(button);
    syncControls();
    refresh();
  };
  get("#studio .canvas").hidden = false;
  selectDesign(swatch);
  get("#controls").hidden = false;
  get("#demo-intro").textContent = "Change the shape, color or logo. The preview and code update together. Copy the full example or continue in QR Builder.";

  // Keep the comparison independent so changing a risk factor never changes the code above.
  const size = get("#demo-size");
  const padding = get("#demo-padding");
  const sample = fromSwatch(get(".palette button"));
  function measure() {
    sample.logo.size = size.value;
    sample.logo.padding = padding.value;
    get("#demo-padding-percent").textContent = padding.value + "%";
    get("#demo-percent").textContent = size.value + "%";
    const report = render(homeConfig(sample, sheet.dataset.content, asset.dataUri), get("#proof"));
    get("#proof-error").hidden = !get("#proof").hidden;
    const box = get("#measure");
    const budget = report.logoBudget;
    const bar = get("#demo-budget");
    bar.hidden = !budget?.limit;
    if (!bar.hidden) {
      bar.max = budget.limit;
      bar.value = Math.min(budget.used, budget.limit);
      bar.dataset.over = String(budget.error);
    }
    get("#demo-count").textContent = bar.hidden ? "Unavailable" : budget.used + " / " + budget.limit + " codewords";
    box.dataset.state = report.state;
    box.textContent = [report.state, report.metrics, "Quiet zone: " + sample.selected.zone + " modules",
      report.issues, budget?.advice].filter(Boolean).join("\n");
  }
  choose(get("#compare"), button => {
    const before = button.value === "before";
    sample.selected.zone = before ? "2" : "4";
    sample.colors.fg = before ? "#909090" : "#18181e";
    size.value = before ? "19" : "14";
    padding.value = "2";
    measure();
  });
  let frame;
  size.oninput = padding.oninput = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };
  get("#impact").hidden = false;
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
  }, { rootMargin: "240px" });
  observer.observe(get("#start"));
  observer.observe(get("#safety-demo"));
} else start();
