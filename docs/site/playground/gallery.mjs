// Dalma QR gallery — adaptive port of the approved mockup onto the shared engine.
// Tiles and comparison layers use gallery assets. The rotating specimen uses the Builder engine.
// Recipes, measurements and Builder deep links come from gallery/manifest.json.
import { createConfig } from "./config.mjs";
import { createOptionsAdapter } from "./options.mjs";
import { styleHash } from "./config-file.mjs";
import { createChecks } from "./scanability.mjs";
import { makeAndroidCode } from "./codegen/kotlin.mjs";
import * as web from "../web/dalma-qr-dalma-qr-web.mjs";

const PROJECT_URL = "https://eugeneponomarev.github.io/dalma-qr/";
const adapter = createOptionsAdapter(web);
const SHAPE = { Square: "square", RoundedSquare: "rounded-square", Circle: "circle", Diamond: "diamond" };
const PATTERN = { MatchDataModules: "match-data-modules", PreserveAll: "preserve-all", PreserveFindersAndAlignment: "preserve-finders-and-alignment" };
const LOGO_SHAPE = { Square: "square", RoundedSquare: "rounded-square", Circle: "circle" };
const THEME_NAME = { aurora:"Aurora",fintech:"Fintech",minimal:"Minimal",neon:"Neon",wedding:"Wedding",coffee:"Coffee",cyber:"Cyber" };

function hexOf(c) { return c == null ? null : "#" + c.slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join(""); }
function alphaOf(c) { return c && c[3] < 255 ? c[3] : null; }
function finderShape(layer, patternShape, moduleShape) {
  if (layer !== "Inherit") return SHAPE[layer] ?? null;
  if (patternShape === "MatchModuleShape") return SHAPE[moduleShape] ?? null;
  if (patternShape === "Square") return "square";
  return null;
}

// Keep Auto for unmodified themes. Fintech recipes and the square comparison
// override their library defaults, so the Builder must receive their explicit mode.
function recipePatterns(entry) {
  if (entry.themeId && entry.themeId !== "fintech" && entry.id !== "story-square") return null;
  return PATTERN[entry.style.functionPatternStyle] ?? null;
}

/** Map a manifest entry to a Builder PlaygroundConfig (drives the Kotlin example). */
export function manifestToConfig(entry) {
  const s = entry.style, themed = entry.themeId != null;
  return createConfig({
    content: entry.encoding.payload,
    themeId: entry.themeId ?? "fintech",
    errorCorrection: entry.encoding.requestedErrorCorrection,
    minVersion: entry.encoding.minVersion, maxVersion: entry.encoding.maxVersion,
    galleryRaster: entry.rasterOptions,
    shape: themed ? null : SHAPE[s.moduleShape] ?? null,
    moduleScale: themed ? null : s.moduleScale,
    roundedModuleRadiusFraction: themed ? null : s.roundedModuleRadiusFraction,
    functionPatternStyle: recipePatterns(entry),
    quietZoneModules: themed ? null : s.quietZoneModules,
    finderOuterShape: themed ? null : finderShape(s.finderPatternAppearance.outerShape, s.finderPatternShape, s.moduleShape),
    finderCenterShape: themed ? null : finderShape(s.finderPatternAppearance.centerShape, s.finderPatternShape, s.moduleShape),
    finderOuterColorHex: themed ? null : hexOf(s.finderPatternAppearance.outerColor),
    finderCenterColorHex: themed ? null : hexOf(s.finderPatternAppearance.centerColor),
    colors: themed ? null : { foreground: hexOf(s.foreground), background: hexOf(s.background), foregroundAlpha: alphaOf(s.foreground) },
    gradient: s.foregroundGradient ? {
      startColor: hexOf(s.foregroundGradient.startColor), endColor: hexOf(s.foregroundGradient.endColor),
      startX: s.foregroundGradient.start.x, startY: s.foregroundGradient.start.y,
      endX: s.foregroundGradient.end.x, endY: s.foregroundGradient.end.y,
    } : null,
    logo: s.logo ? {
      dataUri: "data:image/png;base64,",
      sizeFraction: s.logo.sizeFraction, paddingFraction: s.logo.paddingFraction,
      backgroundShape: LOGO_SHAPE[s.logo.backgroundShape] ?? "rounded-square",
      backgroundHex: hexOf(s.logo.background), backgroundAlpha: alphaOf(s.logo.background),
      cornerRadiusFraction: s.logo.cornerRadiusFraction,
    } : null,
  });
}

/** Shareable Builder UI state for a manifest entry (public gallery logos are referenced separately). */
export function recipeState(entry) {
  const s = entry.style, themed = entry.themeId != null, g = s.foregroundGradient;
  const outerHex = themed ? null : hexOf(s.finderPatternAppearance.outerColor);
  const centerHex = themed ? null : hexOf(s.finderPatternAppearance.centerColor);
  const pct = v => Math.round(v * 100);
  return {
    values: { "min-version": String(entry.encoding.minVersion), "max-version": String(entry.encoding.maxVersion), theme: entry.themeId ?? "fintech", "finder-outer-color": outerHex ?? "#0b3a82", "finder-center-color": centerHex ?? "#0b3a82" },
    checked: { "finder-outer-custom": outerHex != null, "finder-center-custom": centerHex != null, "solid-mode": !g, "linear-mode": Boolean(g) },
    selected: {
      shape: themed ? "" : SHAPE[s.moduleShape] ?? "",
      "finder-outer": themed ? "" : finderShape(s.finderPatternAppearance.outerShape, s.finderPatternShape, s.moduleShape) ?? "",
      "finder-center": themed ? "" : finderShape(s.finderPatternAppearance.centerShape, s.finderPatternShape, s.moduleShape) ?? "",
      patterns: recipePatterns(entry) ?? "",
      zone: themed ? "" : String(s.quietZoneModules),
      ecc: entry.encoding.requestedErrorCorrection, surface: "lavender",
      output: entry.rasterOptions?.sizePx === 512 ? "512" : "",
    },
    modules: { scale: themed ? null : pct(s.moduleScale), radius: themed ? null : pct(s.roundedModuleRadiusFraction), custom: 4 },
    colors: { fg: themed ? null : hexOf(s.foreground), bg: themed ? null : hexOf(s.background), opacity: null },
    gradient: g ? { colors: [hexOf(g.startColor), hexOf(g.endColor)], coords: [pct(g.start.x), pct(g.start.y), pct(g.end.x), pct(g.end.y)] }
                : { colors: ["#15329d", "#a01476"], coords: [0, 0, 100, 100] },
    logo: { asset: null, shape: s.logo ? LOGO_SHAPE[s.logo.backgroundShape] ?? "rounded-square" : "rounded-square",
      backgroundHex: s.logo ? hexOf(s.logo.background) : null, size: s.logo ? String(pct(s.logo.sizeFraction)) : "16",
      padding: s.logo ? String(pct(s.logo.paddingFraction)) : "2", radius: s.logo ? String(pct(s.logo.cornerRadiusFraction)) : "18", opacity: s.logo ? String(Math.round((s.logo.background?.[3] ?? 255) / 255 * 100)) : "100" },
  };
}

function recipeHash(entry) {
  const hash = styleHash(recipeState(entry));
  if (!entry.logoSource) return hash;
  const data = JSON.parse(atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/")));
  data.galleryLogo = entry.logoSource.split("/").pop().replace(/\.svg$/, "");
  return "#style=" + btoa(JSON.stringify(data)).replaceAll("+", "-").replaceAll("/", "_");
}

export function kotlinRecipe(entry) { return makeAndroidCode(manifestToConfig(entry)); }

export function anatomyBoxes(entry) {
  const size = entry.encoding.matrixSize, qz = entry.style.quietZoneModules, total = size + 2 * qz;
  const finders = [{ x: qz, y: qz }, { x: qz + size - 7, y: qz }, { x: qz, y: qz + size - 7 }].map(p => ({ ...p, w: 7, h: 7 }));
  const logo = entry.logoLayout ? { x: qz + entry.logoLayout.leftModule, y: qz + entry.logoLayout.topModule, w: entry.logoLayout.sizeModules, h: entry.logoLayout.sizeModules } : null;
  return { total, qz, size, finders, logo };
}

// ---- Presentation metadata (categories, copy) keyed by recipe id. ----
const SECTIONS = [
  { cat: "themes", label: "Themes", hue: "#0e7490", desc: "Seven theme-based examples sharing one styling API.",
    ids: ["theme-aurora","theme-neon","theme-coffee","theme-fintech","theme-wedding","theme-minimal","theme-cyber"] },
  { cat: "styling", label: "Styling", hue: "#6d28d9", desc: "Safe gradients and independent finder layers.",
    ids: ["linear-gradient","branded-finders"] },
  { cat: "logos", label: "Logos", hue: "#a01476", desc: "Centre logos with validated, module-aligned placement.",
    ids: ["logo-monogram","logo-lighthouse","logo-backed"] },
  { cat: "density", label: "High density", hue: "#0b3a82", desc: "Version 20 · 97 × 97 · ECC H, exported at 1260 px.",
    ids: ["story-square","story-circle","story-circle-logo","story-gradient-logo"] },
  { cat: "sizing", label: "Sizing", hue: "#784000", desc: "Fit vs integer-module output geometry at 512 px.",
    ids: ["raster-fit","raster-integer-modules"] },
];
const DESCRIPTIONS = {
  "theme-aurora":"Cool teal circles on a mint field. A calm, fully styled theme with circular finder eyes.",
  "theme-neon":"Electric violet diamonds at version 10 with square finders and diamond timing patterns.",
  "theme-coffee":"Warm espresso rounded modules on cream. Soft corners, cozy contrast.",
  "theme-fintech":"Trustworthy navy rounded squares with square finders.",
  "theme-wedding":"Rose circles on blush. An elegant, fully styled look for invitations and keepsakes.",
  "theme-minimal":"Near-black squares on white with preserved function patterns. The conservative baseline.",
  "theme-cyber":"Deep navy diamonds with square finder frames. Technical edge, safe contrast.",
  "linear-gradient":"A validated diagonal gradient from sky to violet. Every interpolated colour stays darker than the background at ≥ 4.5:1.",
  "branded-finders":"Rounded outer frames in sky blue with circular violet centres — independent finder layers over rounded data modules.",
  "logo-monogram":"Fintech with a circular logo reserve. Placement is aligned to whole modules and checked against the Reed–Solomon budget.",
  "logo-lighthouse":"Aurora circles with square finders and a padded lighthouse logo.",
  "logo-backed":"A compact rounded-square logo backing. The engine reserves whole modules and keeps a correctable-codeword safety margin.",
  "story-square":"High-density version 20 (97 × 97) with square modules, exported at 1260 px on an integer module grid.",
  "story-circle":"The same payload with circular modules and branded finders — sky frames, violet centres — at 1260 px.",
  "story-circle-logo":"Version 20 circular modules with a lighthouse logo reserve, validated across every affected RS block.",
  "story-gradient-logo":"Version 20 with a safe diagonal gradient and a circular monogram — the full styling stack at high density.",
  "raster-fit":"Minimal at 512 px using fit sizing: fractional modules fill the output side exactly.",
  "raster-integer-modules":"Minimal at 512 px on an integer grid: whole pixels per module, centred, for crisp edges.",
};
const TITLES = {
  "theme-aurora":"Aurora","theme-neon":"Neon","theme-coffee":"Coffee","theme-fintech":"Fintech",
  "theme-wedding":"Wedding","theme-minimal":"Minimal","theme-cyber":"Cyber",
  "linear-gradient":"Safe linear gradient","branded-finders":"Branded finders",
  "logo-monogram":"Circular monogram","logo-lighthouse":"Lighthouse illustration","logo-backed":"Backed centre logo",
  "story-square":"Square · v20","story-circle":"Circular · v20","story-circle-logo":"Circular + lighthouse",
  "story-gradient-logo":"Gradient + monogram","raster-fit":"Fit · 512 px","raster-integer-modules":"Integer · 512 px",
};

export function initGallery(document) {
  document.body.dataset.gallery = "ready";
  const get = id => document.getElementById(id);
  const dialog = get("spec");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function toast(message) {
      const box = get(dialog?.open ? "spec-toasts" : "toasts"); if (!box) return;
      const el = document.createElement("div");
      el.className = "toast"; el.textContent = message;
      box.append(el);
      setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 320); }, 2200);
    }

  const cases = new Map();
  const order = SECTIONS.flatMap(s => s.ids);
  let activeCat = "all", compact = false, mats = true;

  function tagsFor(entry) {
    const t = [SHAPE[entry.style.moduleShape], "v" + entry.encoding.actualVersion, "ECC " + entry.encoding.actualErrorCorrection];
    if (entry.style.foregroundGradient) t.push("gradient");
    if (entry.style.logo) t.push("logo");
    if (entry.rasterOptions) t.push(entry.rasterOptions.sizePx + " px");
    return t.filter(Boolean);
  }
  function buildTiles() {
    const root = get("sections"); root.replaceChildren();
    let shown = 0;
    for (const section of SECTIONS) {
      const entries = section.ids.map(id => cases.get(id)).filter(Boolean);
      if (!entries.length) continue;
      const visible = activeCat === "all" || activeCat === section.cat;
      const sec = document.createElement("section");
      sec.className = "section reveal"; sec.style.setProperty("--hue", section.hue);
      sec.dataset.cat = section.cat; sec.hidden = !visible;
      const head = document.createElement("div"); head.className = "section-head";
      head.innerHTML = `<span class="num">${String(SECTIONS.indexOf(section) + 1).padStart(2, "0")}</span><h2></h2><span class="rule"></span><p></p>`;
      head.querySelector("h2").textContent = section.label;
      head.querySelector("p").textContent = section.desc;
      sec.append(head);
      const grid = document.createElement("div"); grid.className = "tiles" + (compact ? " compact" : "");
      for (const entry of entries) { shown += visible ? 1 : 0; grid.append(tileFor(entry, section.hue)); }
      sec.append(grid); root.append(sec);
    }
    get("count").textContent = shown + (shown === 1 ? " example" : " examples");
    observeReveals();
  }
  function tileFor(entry, hue) {
    const id = entry.id, file = `gallery/${entry.filename}`;
    const tile = document.createElement("article");
    tile.className = "tile reveal"; tile.dataset.cat = SECTIONS.find(s => s.ids.includes(id))?.cat ?? "";
    tile.style.setProperty("--hue", hue);
    const bg = entry.style.background ? hexOf(entry.style.background) : "#ffffff";
    const picture = document.createElement("div"); picture.className = "picture";
    if (mats) picture.style.background = `color-mix(in srgb, ${bg} 70%, var(--panel))`;
    const img = document.createElement("img");
    img.decoding = "async";
    img.src = entry.encoding.matrixSize >= 57 ? `thumbnails/${entry.filename.replace(/\.svg$/, ".png")}` : file; img.alt = (TITLES[id] ?? entry.caption) + " QR code"; img.width = 240; img.height = 240; img.loading = "lazy";
    const open = document.createElement("button"); open.className = "open"; open.type = "button";
    open.setAttribute("aria-label", "Preview " + (TITLES[id] ?? entry.caption));
    open.addEventListener("click", () => openSpec(id));
    picture.append(img, open);
    const split = document.createElement("div"); split.className = "split";
    const b = document.createElement("b"); b.textContent = TITLES[id] ?? entry.caption;
    const customize = document.createElement("a"); customize.href = "playground.html" + recipeHash(entry); customize.textContent = "Customize →";
    split.append(b, customize);
    const meta = document.createElement("p"); meta.className = "meta";
    meta.textContent = `Version ${entry.encoding.actualVersion} · ${entry.encoding.matrixSize} × ${entry.encoding.matrixSize} · ECC ${entry.encoding.actualErrorCorrection}`;
    const tags = document.createElement("div"); tags.className = "tags";
    for (const t of tagsFor(entry)) { const s = document.createElement("span"); s.className = "tag"; s.textContent = t; tags.append(s); }
    const foot = document.createElement("div"); foot.className = "foot";
    const save = document.createElement("a"); save.className = "dalma-button"; save.href = file; save.download = ""; save.textContent = "Save SVG";
    const preview = document.createElement("button"); preview.className = "dalma-button"; preview.type = "button"; preview.textContent = "Preview";
    preview.addEventListener("click", () => openSpec(id));
    foot.append(save, preview);
    tile.append(picture, split, meta, tags, foot);
    return tile;
  }

  function buildChips() {
    const chips = get("chips"); chips.replaceChildren();
    const cats = [{ id: "all", label: "All" }, ...SECTIONS.map(s => ({ id: s.cat, label: s.label }))];
    for (const c of cats) {
      const n = c.id === "all" ? order.length : SECTIONS.find(s => s.cat === c.id).ids.length;
      const btn = document.createElement("button"); btn.type = "button";
      btn.setAttribute("aria-pressed", String(c.id === activeCat));
      btn.innerHTML = `${c.label} <span class="n">${n}</span>`;
      btn.addEventListener("click", () => { activeCat = c.id; buildChips(); buildTiles(); });
      chips.append(btn);
    }
  }

  let observer;
  function observeReveals() {
    if (reduceMotion || typeof IntersectionObserver !== "function") {
      document.querySelectorAll(".reveal").forEach(el => el.classList.add("in")); return;
    }
    observer?.disconnect();
    observer = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); observer.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal:not(.in)").forEach(el => observer.observe(el));
  }

  // ---- live specimen (rotates through the seven themes) ----
  const specSheet = get("spec-sheet");
  const specBar = get("spec-bar");
  let specIndex = 0, specPaused = reduceMotion, specTimer = null;
  const themeIds = Object.keys(THEME_NAME);
  function restartBar() {
    if (!specBar) return;
    specBar.style.transition = "none";
    specBar.style.transform = "scaleX(0)";
    void specBar.offsetWidth;
    if (!specPaused) {
      specBar.style.transition = "transform 2600ms linear";
      specBar.style.transform = "scaleX(1)";
    }
  }
  const specCache = new Map();
  let currentSpecimen;
  function renderSpecimen() {
    const theme = themeIds[specIndex];
    const entry = cases.get("theme-" + theme);
    const config = entry ? manifestToConfig(entry) : createConfig({ content: PROJECT_URL, themeId: theme, errorCorrection: "H" });
    // The initial theme may already match the newly loaded manifest.
    const key = JSON.stringify(config);
    let e = specCache.get(theme);
    if (!e || e.key !== key || !e.svg) {
      const svg = web.renderStyledQrSvg(config.content, adapter.style(config)).svg;
      const m = createChecks(config, adapter, web.analyzeStyledQrScanability)(config.output, false).measurements;
      e = { key, svg, meta: m ? `v${m.version} · ${m.matrixModules}×${m.matrixModules}` : "" };
      specCache.set(theme, e);
    }
    if (currentSpecimen === e) return;
    currentSpecimen = e;
    if (e.svg) specSheet.innerHTML = e.svg;
    get("spec-name").textContent = THEME_NAME[theme];
    get("spec-meta").textContent = e.meta;
    const dots = get("spec-dots"); dots.replaceChildren();
    themeIds.forEach((t, i) => {
      const d = document.createElement("i");
      d.style.background = i === specIndex ? "var(--accent)" : "var(--line)";
      d.title = THEME_NAME[t]; dots.append(d);
    });
    restartBar();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopSpec(); else if (!specPaused) startSpec();
  });
  function specTick() { specIndex = (specIndex + 1) % themeIds.length; renderSpecimen(); }
  function startSpec() { if (!specPaused && !specTimer) specTimer = setInterval(specTick, 2600); }
  function stopSpec() { clearInterval(specTimer); specTimer = null; }
  if (specSheet) {
    renderSpecimen(); startSpec();
    specSheet.addEventListener("click", () => openSpec("theme-" + themeIds[specIndex]));
    get("spec-toggle").addEventListener("click", () => {
      specPaused = !specPaused;
      get("spec-toggle").setAttribute("aria-pressed", String(specPaused));
      get("spec-toggle").setAttribute("aria-label", specPaused ? "Resume rotation" : "Pause rotation");
      if (specPaused) { stopSpec(); if (specBar) { specBar.style.transition = "none"; specBar.style.transform = "scaleX(0)"; } }
      else { restartBar(); startSpec(); }
    });
  }

  // ---- comparison (version 20, square vs circular + branded finders) ----
  const stage = get("compare-stage");
  const layers = [
    { id: "a", src: "gallery/story-square.svg", name: "cozy-square.svg", label: "Square" },
    { id: "b", src: "gallery/story-circle.svg", name: "cozy-circle.svg", label: "Circular" },
  ];
  function setSplit(v) { stage.style.setProperty("--split", v + "%"); get("cmp-pct").textContent = v + "%"; }
  let observeComparison;
  if (stage) {
    // Decode the static artwork without creating thousands of inline SVG nodes.
    let comparisonObserver;
    let started = false;
    function ensureComparison() {
      if (started) return;
      started = true;
      comparisonObserver?.disconnect();
      for (const { id, src, label } of layers) {
        const image = document.createElement("img");
        image.alt = label + " QR code";
        image.draggable = false;
        image.decoding = "async";
        image.src = src;
        get("cmp-" + id).replaceChildren(image);
      }
    }
    if (typeof IntersectionObserver === "function") {
      comparisonObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) ensureComparison();
      }, { rootMargin: "600px 0px" });
      // Before the tiles exist the stage can briefly be above the fold.
      observeComparison = () => {
        if (!started) comparisonObserver.observe(stage);
      };
    } else {
      ensureComparison();
    }
    setSplit(50);
    const range = get("cmp-range");
    range.addEventListener("focus", ensureComparison);
    range.addEventListener("input", () => { ensureComparison(); setSplit(Number(range.value)); });
    let dragging = false;
    const move = clientX => {
      const rect = stage.getBoundingClientRect();
      const v = Math.max(0, Math.min(100, Math.round((clientX - rect.left) / rect.width * 100)));
      range.value = String(v); setSplit(v);
    };
    stage.addEventListener("pointerdown", e => { ensureComparison(); dragging = true; stage.setPointerCapture(e.pointerId); move(e.clientX); });
    stage.addEventListener("pointermove", e => { if (dragging) move(e.clientX); });
    stage.addEventListener("pointerup", () => { dragging = false; });
    for (const { id, src, name, label } of layers) {
      get("cmp-save-" + id).addEventListener("click", () => {
        const link = document.createElement("a");
        link.href = src;
        link.download = name;
        link.click();
        toast(label + " SVG download started");
      });
    }
  }

  // ---- spec dialog ----
  let specId = null;
  function specColors(entry) {
    const s = entry.style, row = get("spec-palette"); row.replaceChildren();
    const add = (label, color) => {
      if (!color) return;
      const hex = hexOf(color);
      const sw = document.createElement("button"); sw.type = "button"; sw.className = "swatch";
      sw.innerHTML = `<i style="background:${hex}"></i>${label} ${hex}`;
      sw.addEventListener("click", async () => { try { await navigator.clipboard.writeText(hex); toast(hex + " copied"); } catch {} });
      row.append(sw);
    };
    add("FG", s.foreground); add("BG", s.background);
    add("Finder", s.finderPatternAppearance.outerColor); add("Centre", s.finderPatternAppearance.centerColor);
    if (s.foregroundGradient) { add("Grad A", s.foregroundGradient.startColor); add("Grad B", s.foregroundGradient.endColor); }
  }
  function specGrid(entry) {
    const e = entry.encoding, s = entry.style, grid = get("spec-grid");
    const rows = [
      ["Version", e.actualVersion], ["Matrix", `${e.matrixSize} × ${e.matrixSize}`],
      ["Correction", e.actualErrorCorrection], ["Quiet zone", s.quietZoneModules + " modules"],
      ["Module shape", SHAPE[s.moduleShape]], ["Scale", Math.round(s.moduleScale * 100) + "%"],
    ];
    if (entry.rasterOptions) rows.push(["Output", `${entry.rasterOptions.sizePx} px · ${entry.rasterOptions.sizeMode}`]);
    grid.replaceChildren();
    for (const [k, v] of rows) { const d = document.createElement("div"); d.innerHTML = `<dt></dt><dd></dd>`; d.querySelector("dt").textContent = k; d.querySelector("dd").textContent = v; grid.append(d); }
  }
  function drawAnatomy(entry) {
    const mat = get("spec-mat");
    mat.querySelector(".anatomy")?.remove();
    const { total, qz, size, finders, logo } = anatomyBoxes(entry);
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "anatomy"); svg.setAttribute("viewBox", `0 0 ${total} ${total}`);
    const rect = (x, y, w, h, fill) => { const r = document.createElementNS(ns, "rect"); r.setAttribute("x", x); r.setAttribute("y", y); r.setAttribute("width", w); r.setAttribute("height", h); r.setAttribute("fill", fill); r.setAttribute("fill-opacity", ".18"); r.setAttribute("stroke", fill); r.setAttribute("stroke-width", ".4"); svg.append(r); };
    rect(0, 0, total, qz, "#0e7490"); rect(0, total - qz, total, qz, "#0e7490");
    rect(0, qz, qz, size, "#0e7490"); rect(total - qz, qz, qz, size, "#0e7490");
    for (const f of finders) rect(f.x, f.y, f.w, f.h, "#583dd2");
    if (logo) rect(logo.x, logo.y, logo.w, logo.h, "#d97706");
    mat.append(svg);
    const legend = get("anatomy-legend");
    legend.hidden = false;
    legend.children[2].hidden = !logo;
  }
  function openSpec(id) {
    const entry = cases.get(id); if (!entry || !dialog.showModal) return;
    specId = id;
    const mat = get("spec-mat");
    mat.classList.remove("show-anatomy");
    mat.innerHTML = `<img src="gallery/${entry.filename}" alt="${TITLES[id] ?? entry.caption} QR code" style="width:100%;height:100%">`;
    get("spec-kicker").textContent = SECTIONS.find(s => s.ids.includes(id))?.label ?? "Example";
    get("spec-title").textContent = TITLES[id] ?? entry.caption;
    get("spec-desc").textContent = DESCRIPTIONS[id] ?? entry.caption;
    specGrid(entry); specColors(entry); drawAnatomy(entry);
    get("anatomy-toggle").setAttribute("aria-pressed", "false");
    get("spec-code").textContent = kotlinRecipe(entry);
    get("spec-customize").href = "playground.html" + recipeHash(entry);
    get("spec-pos").textContent = (order.indexOf(id) + 1) + " / " + order.length;
    import("./highlight.mjs").then(({ highlightExample }) => highlightExample(get("spec-code"), "android")).catch(() => {});
    dialog.showModal();
  }
  get("spec-close")?.addEventListener("click", () => dialog.close());
  get("anatomy-toggle")?.addEventListener("click", () => {
    const mat = get("spec-mat"), on = !mat.classList.contains("show-anatomy");
    mat.classList.toggle("show-anatomy", on);
    get("anatomy-toggle").setAttribute("aria-pressed", String(on));
  });
  get("spec-copy")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(get("spec-code").textContent); toast("Kotlin copied"); }
    catch { toast("Copy unavailable — select the code"); }
  });
  get("spec-save")?.addEventListener("click", () => {
    const entry = cases.get(specId); if (!entry) return;
    const a = document.createElement("a"); a.href = `gallery/${entry.filename}`; a.download = ""; a.click();
    toast("SVG saved");
  });
  function step(delta) {
    const i = order.indexOf(specId); if (i < 0) return;
    openSpec(order[(i + delta + order.length) % order.length]);
  }
  get("spec-prev")?.addEventListener("click", () => step(-1));
  get("spec-next")?.addEventListener("click", () => step(1));
  dialog?.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

  // A stalled manifest must not leave the comparison blank indefinitely.
  const comparisonFallback = observeComparison && setTimeout(observeComparison, 2000);
  fetch("gallery/manifest.json").then(r => { if (!r.ok) throw new Error("manifest"); return r.json(); })
    .then(data => {
      for (const c of data.cases) cases.set(c.id, c);
      const versions = data.cases.map(c => c.encoding.actualVersion);
      const range = get("gallery-versions");
      if (range && versions.length) {
        range.textContent = `v${Math.min(...versions)}–${Math.max(...versions)}`;
      }
      buildChips(); buildTiles();
      if (specSheet) renderSpecimen();
    })
    .catch(() => { get("count").textContent = "Examples load from gallery/manifest.json"; observeReveals(); })
    .finally(() => {
      clearTimeout(comparisonFallback);
      observeComparison?.();
    });
  observeReveals();
}