/* docs.mjs - UX layer for getting-started.html and safety.html.
   Progressive enhancement only: without this module the pages stay fully usable.
   Loaded via <script type="module" src="playground/docs.mjs"></script>. */

const FLAG = "data-docs-enhanced";
if (!document.documentElement.hasAttribute(FLAG)) {
  document.documentElement.setAttribute(FLAG, "");
  initDocs();
}

function initDocs() {
  if (!document.querySelector(".page-nav")) return; // docs pages only
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () => {
    document.documentElement.style.scrollBehavior = reduceMotion.matches ? "" : "smooth";
  };
  applyMotion();
  reduceMotion.addEventListener?.("change", applyMotion);

  const announce = createLiveRegion();
  const blocks = enhanceCodeBlocks(announce);
  const highlighted = enhanceHighlight(blocks);
  const platforms = document.querySelector(".platform-nav");
  if (platforms) initPlatforms(platforms);
  else initScrollSpy(reduceMotion, highlighted);
}

/* --- aria-live status region ---------------------------------------------- */

function createLiveRegion() {
  const el = document.createElement("div");
  el.className = "docs-live";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.setAttribute("aria-atomic", "true");
  document.body.appendChild(el);
  let timer = 0;
  return (message) => {
    clearTimeout(timer);
    el.textContent = "";
    timer = setTimeout(() => { el.textContent = message; }, 80);
  };
}

/* --- Code blocks: language tag + Copy button ------------------------------- */

function enhanceCodeBlocks(announce) {
  // Keep the HTML keyboard fallback when ResizeObserver is unavailable.
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (target.scrollWidth > target.clientWidth || target.scrollHeight > target.clientHeight) {
        target.tabIndex = 0;
      } else {
        target.removeAttribute("tabindex");
      }
    }
  });
  const blocks = [];
  for (const pre of document.querySelectorAll("pre")) {
    if (pre.closest(".code-frame")) continue;
    const code = pre.querySelector("code") || pre;
    const raw = code.textContent.replace(/\n+$/, "");
    if (!raw.trim()) continue;
    const lang = (pre.getAttribute("data-language") || "").trim();

    // Wrapper keeps the tools pinned while <pre> scrolls horizontally.
    const frame = document.createElement("div");
    frame.className = "code-frame";
    pre.replaceWith(frame);
    frame.appendChild(pre);
    observer?.observe(pre);

    const tools = document.createElement("div");
    tools.className = "code-tools";

    if (lang) {
      const label = document.createElement("span");
      label.className = "code-lang";
      label.textContent = lang;
      label.setAttribute("aria-hidden", "true");
      tools.appendChild(label);
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = "Copy";
    let resetTimer = 0;
    button.addEventListener("click", async () => {
      const ok = await copyText(raw);
      clearTimeout(resetTimer);
      button.classList.remove("is-copied", "is-failed");
      button.classList.add(ok ? "is-copied" : "is-failed");
      button.textContent = ok ? "Copied" : "Copy failed";
      announce(ok ? "Copied" : "Copy failed");
      resetTimer = setTimeout(() => {
        button.classList.remove("is-copied", "is-failed");
        button.textContent = "Copy";
      }, 1800);
    });
    tools.appendChild(button);
    frame.appendChild(tools);

    blocks.push({ pre, code, raw, lang });
  }
  return blocks;
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through to the legacy path */ }
  try {
    const previous = document.activeElement;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:-1000px;left:-1000px;opacity:0;";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    const ok = document.execCommand("copy");
    area.remove();
    if (previous && typeof previous.focus === "function") {
      previous.focus({ preventScroll: true });
    }
    return ok;
  } catch {
    return false;
  }
}

/* --- Syntax highlighting: dynamic import, plain-text fallback -------------- */

async function enhanceHighlight(blocks) {
  if (!blocks.length) return;
  try {
    const { highlightExample } = await import("./highlight.mjs");
    if (typeof highlightExample !== "function") return;
    const platformByLanguage = { kotlin: "android", kts: "android", swift: "ios", js: "web" };
    for (const { pre, code, lang } of blocks) {
      const platform = platformByLanguage[lang];
      if (!platform) continue; // bash and unknown languages stay plain
      try {
        highlightExample(code, platform);
        pre.setAttribute("data-highlighted", "");
      } catch { /* keep this block as plain text */ }
    }
  } catch {
    /* import failed - plain text stays fully usable */
  }
}

/* --- Scrollspy for .page-nav ----------------------------------------------- */

function initScrollSpy(reduceMotion, highlighted) {
  const nav = document.querySelector(".page-nav");
  if (!nav) return;

  const pairs = [];
  for (const chip of nav.querySelectorAll('a[href^="#"]')) {
    let id = "";
    try { id = decodeURIComponent(chip.getAttribute("href").slice(1)); } catch { continue; }
    const target = id && document.getElementById(id);
    if (target) pairs.push({ chip, target });
  }
  if (!pairs.length) return;

  const header = document.querySelector("header");
  const stickyHeaderH = () =>
    header && /^(fixed|sticky)$/.test(getComputedStyle(header).position)
      ? Math.round(header.getBoundingClientRect().height)
      : 0;

  let active = null;
  let observer = null;
  let lockUntil = 0;
  const motion = () => (reduceMotion.matches ? "auto" : "smooth");

  function keepChipInView(chip) {
    const nr = nav.getBoundingClientRect();
    const cr = chip.getBoundingClientRect();
    if (cr.left < nr.left + 8) {
      nav.scrollBy({ left: cr.left - nr.left - 16, behavior: motion() });
    } else if (cr.right > nr.right - 8) {
      nav.scrollBy({ left: cr.right - nr.right + 16, behavior: motion() });
    }
  }

  function setActive(pair, scrollChip = true) {
    if (!pair || pair === active) return;
    if (active) active.chip.removeAttribute("aria-current");
    active = pair;
    pair.chip.setAttribute("aria-current", "true");
    if (scrollChip) keepChipInView(pair.chip);
  }

  const lineY = () => stickyHeaderH() + nav.getBoundingClientRect().height + 12;

  function syncStuck() {
    nav.classList.toggle("is-stuck", nav.getBoundingClientRect().top <= stickyHeaderH() + 1);
  }

  function atPageBottom() {
    const doc = document.documentElement;
    return window.innerHeight + window.scrollY >= doc.scrollHeight - 2;
  }

  function pickActive() {
    if (performance.now() < lockUntil) return;
    const line = lineY();
    let current = pairs[0];
    for (const pair of pairs) {
      if (pair.target.getBoundingClientRect().top <= line) current = pair;
    }
    if (atPageBottom()) current = pairs[pairs.length - 1];
    setActive(current);
  }

  function syncNavMetrics() {
    const root = document.documentElement;
    root.style.setProperty("--docs-nav-h", `${Math.round(nav.getBoundingClientRect().height)}px`);
    root.style.setProperty("--docs-sticky-top", `${stickyHeaderH()}px`);
  }

  function buildObserver() {
    if (observer) observer.disconnect();
    observer = null;
    if (!("IntersectionObserver" in window)) return;
    observer = new IntersectionObserver(() => pickActive(), {
      rootMargin: `-${Math.round(lineY())}px 0px 0px 0px`,
      threshold: [0, 1],
    });
    for (const pair of pairs) observer.observe(pair.target);
  }

  // Instant feedback on chip click; native anchor jump does the scrolling.
  for (const pair of pairs) {
    pair.chip.addEventListener("click", () => {
      lockUntil = performance.now() + 1200;
      setActive(pair, false);
    });
  }
  for (const evt of ["wheel", "touchstart", "keydown"]) {
    window.addEventListener(evt, () => { lockUntil = 0; }, { passive: true });
  }
  window.addEventListener("scrollend", () => { lockUntil = 0; pickActive(); });
  window.addEventListener("hashchange", () => { lockUntil = 0; pickActive(); });

  // Lightweight assist: stuck state, page-bottom edge, and a no-IO fallback.
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      syncStuck();
      if (atPageBottom()) setActive(pairs[pairs.length - 1]);
      if (!observer) pickActive();
    });
  }, { passive: true });

  let resizeRaf = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      syncNavMetrics();
      buildObserver();
      syncStuck();
      lockUntil = 0;
      pickActive();
    });
  });

  syncNavMetrics();
  buildObserver();
  syncStuck();

  let initial = null;
  if (location.hash.length > 1) {
    try {
      const id = decodeURIComponent(location.hash.slice(1));
      initial = pairs.find((pair) => pair.target.id === id) || null;
    } catch { /* ignore malformed hash */ }
  }
  if (initial) setActive(initial, false); else pickActive();

  // Layout shifts after highlighting / font loading must not stale the spy.
  highlighted.then(() => requestAnimationFrame(pickActive));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => pickActive());
  }
}
function initPlatforms(nav) {
  const links = [...nav.querySelectorAll("a")];
  const panels = document.querySelectorAll(".quick-start [data-platforms]");
  const aliases = new Map([
    ["android", "compose"], ["android-modules", "compose"], ["web-png", "web"],
  ]);

  function select() {
    const id = location.hash.slice(1);
    const key = aliases.get(id) || id;
    const current = links.find(link => link.hash.slice(1) === key) || links[0];
    for (const link of links) {
      if (link === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const pre of document.querySelectorAll('.quick-start pre[data-language="js"]')) {
      const label = pre.closest(".code-frame")?.querySelector(".code-lang");
      if (label) label.textContent = current.hash === "#typescript" ? "TS" : "JS";
    }
    for (const panel of panels) {
      panel.hidden = !panel.dataset.platforms.split(" ").includes(current.hash.slice(1));
    }
    if (id === "web-png") document.getElementById(id)?.scrollIntoView();
    else if (id && (aliases.has(id) || current.hash.slice(1) === id)) {
      nav.scrollIntoView({ block: "start" });
    }
  }

  for (const link of links) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      select();
    });
  }
  window.addEventListener("hashchange", select);
  select();
}
