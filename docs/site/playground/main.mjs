import { bindHistory } from "./state.mjs";
import { createLogoControls } from "./logo-controls.mjs";
import { createGradientControls } from "./gradient-controls.mjs";
import { createColorControls } from "./color-controls.mjs";
import { createFinderControls } from "./finder-controls.mjs";
import { createModuleControls } from "./module-controls.mjs";
import { renderPreview } from "./renderer.mjs";
import { createExporter, browserDownload } from "./exporter.mjs";
import { createChecks, diagnosticText, renderMeasurements } from "./scanability.mjs";
import { createConfig, withOutput } from "./config.mjs";
import { generateExample } from "./codegen/index.mjs";
import { createOptionsAdapter } from "./options.mjs";
import * as web from "../../../dalma-qr-web/build/packages/js/dalma-qr-dalma-qr-web.mjs";

const adapter = createOptionsAdapter(web);

// Keep the visible example, selection and keyboard focus untouched.
async function copyPlainText(document, text, isCurrent) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    if (!isCurrent() || typeof document.execCommand !== "function") throw error;
    // Older browsers can supply plain text directly during the copy event.
    let handled = false;
    function onCopy(event) {
      if (!event.clipboardData) return;
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      handled = true;
    }
    document.addEventListener("copy", onCopy, { once: true });
    try {
      if (!document.execCommand("copy") || !handled) throw error;
    } finally {
      document.removeEventListener("copy", onCopy);
    }
  }
}

function bindInspector(document, preview, readConfig) {
  const dialog = document.getElementById("large-qr");
  const image = dialog.querySelector("img");
  const zoom = dialog.querySelector("input");
  const copy = document.getElementById("copy-image");
  const status = dialog.querySelector("p");

  for (const button of document.querySelectorAll("[data-jump]")) {
    button.onclick = () => {
      const target = document.getElementById(button.dataset.jump);
      target.scrollIntoView({ block: "start" });
      if (target.tagName === "FIELDSET") target.querySelector("input:checked")?.focus({ preventScroll: true });
      else target.focus({ preventScroll: true });
    };
  }

  document.getElementById("expand-qr").onclick = () => {
    zoom.value = "100";
    image.style.width = "100%";
    image.src = preview.src;
    status.textContent = "";
    dialog.showModal();
    dialog.scrollTo(0, 0);
  };
  zoom.oninput = () => { image.style.width = zoom.value + "%"; };
  dialog.onclose = () => image.removeAttribute("src");

  async function png(config) {
    const output = withOutput(config, 1024).output;
    const result = await web.renderStyledQrPng(config.content, adapter.raster(output), adapter.style(config));
    if (!result.dataUri || result.error) throw new Error("PNG unavailable");
    return (await fetch(result.dataUri)).blob();
  }

  copy.hidden = !navigator.clipboard?.write || !window.ClipboardItem;
  copy.onclick = async () => {
    copy.disabled = true;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png(readConfig()) })]);
      status.textContent = "PNG copied.";
    } catch {
      status.textContent = "Copy unavailable. Close this view and download the PNG.";
    } finally {
      copy.disabled = false;
    }
  };
}

export function initPlayground(document, analyze = web.analyzeStyledQrScanability) {
  const content = document.querySelector("#content");
  const theme = document.querySelector("#theme");
  const shapeGroup = document.querySelector("#shape");
  const shapeValue = () => shapeGroup.querySelector("input:checked").value;
  const eccGroup = document.querySelector("#ecc");
  const eccValue = () => eccGroup.querySelector("input:checked").value;
  const codePlatformGroup = document.querySelector("#code-platform");
  const codePlatformValue = () => codePlatformGroup.querySelector("input:checked").value;

  const logoControls = createLogoControls(document, updatePreview, scheduleSliderPreview);
  const gradientControls = createGradientControls(document, updatePreview);
  const colorControls = createColorControls(document, updatePreview, scheduleSliderPreview);

  const preview = document.querySelector("#preview");
  const status = document.querySelector("#status");
  const outputGroup = document.querySelector("#output");
  const outputValue = () => outputGroup.querySelector("input:checked").value;
  const exporter = createExporter(adapter, web.renderStyledQrPng, browserDownload(document));

  const download = document.querySelector("#download");
  const scanabilityResult = document.querySelector("#scanability-result");

  const generatedCode = document.querySelector("#generated-code");
  const copyCode = document.querySelector("#copy-code");
  const copyStatus = document.querySelector("#copy-status");
  const platformNote = document.querySelector("#platform-note");

  let currentSvg = null;
  let describeChecks;
  let currentConfig;

  const modules = createModuleControls(document, updatePreview, scheduleSliderPreview);

  const finders = createFinderControls(document, updatePreview, adapter, web.renderStyledQrSvg);

  function readConfig() {
    const size = outputValue();
    const layers = finders.read();
    return createConfig({
      content: content.value,
      themeId: theme.value,
      errorCorrection: eccValue(),
      minVersion: Number(document.getElementById("min-version").value),
      maxVersion: Number(document.getElementById("max-version").value),
      ...layers,
      ...modules.read(theme.value, shapeValue(), layers),
      gradient: gradientControls.read(),
      logo: logoControls.read(),
      colors: colorControls.read(theme.value),
      sizePx: size === "" ? null : Number(size),
    });
  }

  const codeLanguage = document.querySelector("#code-language");
  let highlight;
  let copyRevision = 0;
  let copyTimer;

  function updateCodeExample(config) {
    copyRevision++;
    clearTimeout(copyTimer);
    copyCode.textContent = "Copy";
    const platform = codePlatformValue();
    outputGroup.hidden = platform !== "web" && platform !== "typescript";
    copyStatus.textContent = "";
    copyCode.disabled = !currentSvg;
    if (!currentSvg) {
      generatedCode.textContent = "";
      codeLanguage.textContent = "";
      platformNote.textContent = "Enter valid QR content to generate code.";
      return;
    }
    const example = generateExample(platform, config);
    codeLanguage.textContent = example.language;
    generatedCode.textContent = example.code;
    platformNote.textContent = example.note;
    highlight?.(generatedCode, platform);
  }

  let previewFailed = false;
  const checkState = document.querySelector("#check-state");
  const metrics = document.querySelector("#metrics");
  const issues = document.querySelector("#issues");
  const checks = document.querySelector("#checks");
  const density = document.querySelector("#density");
  const measurements = document.querySelector("#measurements");

  function updateScanability(config) {
    const report = describeChecks(config.output, checks.open);
    // Avoid periodic gaps when crispEdges snaps a nearly integral module pitch.
    // Keep the existing viewport constraints and never shrink a dense code by >5%.
    const m = report.measurements;
    const grid = m && m.matrixModules + 2 * m.quietZoneModules;
    const limit = 284; // #preview width cap in studio.css
    const aligned = grid && Math.floor(limit / grid) * grid;
    preview.style.maxWidth = aligned >= limit * 0.95 ? `${aligned}px` : "";
    const budget = report.logoBudget;
    const panel = document.querySelector("#logo-budget");
    const meter = document.querySelector("#logo-meter");
    panel.hidden = !config.logo;
    panel.setAttribute("data-error", String(Boolean(budget?.error)));
    meter.hidden = budget?.limit == null;
    if (!meter.hidden) {
      meter.max = budget.limit;
      meter.value = Math.min(budget.used, budget.limit);
    }
    document.querySelector("#logo-usage").textContent = meter.hidden ? "" : `${budget.used} / ${budget.limit} codewords`;
    document.querySelector("#logo-advice").textContent = budget?.advice ?? (config.logo ? "Logo impact unavailable." : "");
    metrics.textContent = report.metrics;
    // Render failures already have a message in the preview status.
    const state = previewFailed || config.colors?.foregroundAlpha === 0 ? "Error" : report.state;
    checkState.textContent = state;
    checkState.setAttribute("data-state", state);
    issues.setAttribute("data-state", state);
    issues.textContent = currentSvg ? report.issues : "";
    if (checks.open) renderMeasurements(document, measurements, report, config);
    density.textContent = report.density;
    scanabilityResult.textContent = report.details;
  }

  function setStatus({ failed, message }) {
    if (failed) status.classList.add("error");
    else status.classList.remove("error");
    status.textContent = diagnosticText(message);
  }

  let record;
  let previewTimer;
  let previewDeadline;

  function cancelPendingPreview() {
    clearTimeout(previewTimer);
    clearTimeout(previewDeadline);
    previewTimer = previewDeadline = undefined;
    preview.removeAttribute("aria-busy");
  }

  function flushPendingPreview() {
    if (previewTimer !== undefined) updatePreview();
  }

  function scheduleSliderPreview() {
    schedulePreview(60, 200);
  }

  function onContentInput(event) {
    // Keep paste, IME, short edits, error recovery and programmatic updates immediate.
    const typing = ["insertText", "deleteContentBackward", "deleteContentForward"].includes(event?.inputType);
    if (!typing || event.isComposing || !currentSvg || content.value.length < 128 || !content.value.trim()) {
      updatePreview();
      return;
    }
    schedulePreview(105, 320);
  }

  function schedulePreview(delay, deadline) {
    if (!generatedCode.ownerDocument || currentConfig?.colors?.foregroundAlpha === 0) return updatePreview();
    // Keep control values and the undo group current on every input.
    exporter.invalidate();
    download.removeAttribute("aria-busy");
    currentConfig = readConfig();
    record?.();
    preview.setAttribute("aria-busy", "true");
    clearTimeout(previewTimer);
    previewTimer = setTimeout(flushPendingPreview, delay);
    // Bound the wait even during continuous input.
    previewDeadline ??= setTimeout(flushPendingPreview, deadline);
  }

  function updatePreview() {
    if (previewTimer !== undefined) cancelPendingPreview();
    exporter.invalidate();
    download.removeAttribute("aria-busy");
    const config = readConfig();
    currentConfig = config;
    record?.();
    finders.sync(config, modules.manualRadius());

    const result = renderPreview(config, adapter, web.renderStyledQrSvg);
    currentSvg = result.svg;
    previewFailed = result.failed;
    updateCodeExample(config);
    download.disabled = !currentSvg || config.colors?.foregroundAlpha === 0;
    preview.hidden = !currentSvg;
    if (generatedCode.ownerDocument) document.getElementById("expand-qr").disabled = download.disabled;
    // A rounded preview must never clip the outer modules of a borderless QR.
    preview.classList.toggle("tight-zone", (config.modules.quietZoneModules ?? 4) < 4);
    if (currentSvg) preview.src = result.src;
    else preview.removeAttribute("src");
    if (currentSvg && config.colors?.foregroundAlpha === 0) {
      setStatus({ failed: true, message: "Data modules are invisible. Increase foreground opacity to download." });
    } else {
      setStatus(result);
    }

    describeChecks = createChecks(config, adapter, analyze);
    updateScanability(config);
  }

  function selectOutput(size) {
    const config = withOutput(currentConfig, size === "" ? null : Number(size));
    currentConfig = config;
    record?.();
    updateCodeExample(config);
    updateScanability(config);
    return config;
  }

  async function downloadImage(size, button) {
    if (currentSvg == null || download.disabled) return;
    const selected = Array.from(outputGroup.querySelectorAll("input")).find(input => input.value === size);
    selected.checked = true;
    const config = selectOutput(size);
    const restoreFocus = document.activeElement === button;
    download.disabled = true;
    download.setAttribute("aria-busy", "true");
    if (config.output.format === "png") {
      setStatus({ failed: false, message: `Preparing PNG · ${size} px…` });
    }
    const result = await exporter.download(config, currentSvg);
    if (!result) return;
    download.disabled = false;
    if (restoreFocus && document.activeElement === document.body) {
      button.focus({ preventScroll: true });
    }
    download.removeAttribute("aria-busy");
    setStatus(result);
  }

  async function copyGeneratedCode() {
    if (!currentSvg) return;
    const request = ++copyRevision;
    clearTimeout(copyTimer);
    try {
      await copyPlainText(document, generatedCode.textContent, () => request === copyRevision);
      if (request !== copyRevision) return;
      copyCode.textContent = "Copied";
      copyStatus.textContent = "Code copied.";
    } catch {
      if (request !== copyRevision) return;
      copyCode.textContent = "Copy failed";
      copyStatus.textContent =
        "Could not copy automatically. Select and copy the code above.";
    }
    copyTimer = setTimeout(() => {
      copyCode.textContent = "Copy";
      copyStatus.textContent = "";
    }, 2000);
  }

  content.addEventListener("input", onContentInput);
  theme.addEventListener("change", event => {
    // Only a deliberate preset selection replaces visual overrides.
    if (event?.detail === "apply-theme") {
      for (const name of ["shape", "patterns", "finder-outer", "finder-center"]) {
        document.querySelector('input[name="' + name + '"][value=""]').checked = true;
      }
      for (const id of ["finder-outer-custom", "finder-center-custom"]) {
        document.getElementById(id).checked = false;
      }
      document.getElementById("solid-mode").checked = true;
      modules.restore({ ...modules.snapshot(), scale: null, radius: null });
      colorControls.restore({ fg: null, bg: null, opacity: null });
    }
    updatePreview();
  });
  shapeGroup.addEventListener("change", updatePreview);
  eccGroup.addEventListener("change", updatePreview);
  const minVersion = document.getElementById("min-version");
  const maxVersion = document.getElementById("max-version");
  minVersion.addEventListener("change", () => {
    if (Number(minVersion.value) > Number(maxVersion.value)) maxVersion.value = minVersion.value;
    updatePreview();
  });
  maxVersion.addEventListener("change", () => {
    if (Number(maxVersion.value) < Number(minVersion.value)) minVersion.value = maxVersion.value;
    updatePreview();
  });
  codePlatformGroup.addEventListener("change", () => updateCodeExample(currentConfig));


  outputGroup.addEventListener("change", () => {
    selectOutput(outputValue());
  });
  checks.addEventListener("toggle", () => updateScanability(currentConfig));
  for (const button of download.querySelectorAll("button[value]")) {
    button.addEventListener("click", () => downloadImage(button.value, button));
  }
  copyCode.addEventListener("click", copyGeneratedCode);

  updatePreview();

  if (generatedCode.ownerDocument) {
    // Finish before export, copy, history or a change of output format.
    for (const event of ["click", "change", "focusout", "pointerup", "pointercancel"]) {
      document.addEventListener(event, flushPendingPreview, true);
    }
    bindInspector(document, preview, () => currentConfig);
    record = bindHistory(document, { modules, colors: colorControls, gradient: gradientControls, logo: logoControls }, copyPlainText);

    // Keep the QR engine and plain-text examples usable without the optional highlighter.
    import("./highlight.mjs").then(({ highlightExample }) => {
      highlight = highlightExample;
      highlight(generatedCode, codePlatformValue());
    }).catch(() => {
      console.warn("Syntax highlighting unavailable. Showing plain text.");
    });
  }
}

export function initStudioControls(document) {
  const autoShape = document.querySelector('#shape input[value=""]');
  document.getElementById("reset-modules").addEventListener("click", () => {
    autoShape.checked = true;
    autoShape.dispatchEvent(new Event("change", { bubbles: true }));
  });

  const theme = document.getElementById("theme");
  const presets = document.getElementById("presets");
  const assets = new URL(document.body.dataset.gallery, document.baseURI);
  const syncPresets = () => {
    for (const button of presets.children) {
      button.setAttribute("aria-pressed", String(button.value === theme.value));
    }
  };
  for (const option of theme.options) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = option.value;
    const image = document.createElement("img");
    image.alt = "";
    image.src = new URL(`theme-${option.value}.svg`, assets);
    button.append(image, option.text);
    button.addEventListener("click", () => {
      if (theme.value === option.value) return;
      theme.value = option.value;
      theme.dispatchEvent(new CustomEvent("change", { detail: "apply-theme" }));
    });
    presets.append(button);
  }
  theme.addEventListener("change", syncPresets);
  syncPresets();
  document.getElementById("theme-field").hidden = true;
  presets.hidden = false;
  document.getElementById("reset").addEventListener("click", () => {
    for (const select of document.querySelectorAll(".builder select")) {
      select.selectedIndex = Array.from(select.options).findIndex(option => option.defaultSelected);
      if (select.selectedIndex < 0) select.selectedIndex = 0;
    }
    for (const input of document.querySelectorAll(".builder input, #output input")) {
      if (input.type === "checkbox" || input.type === "radio") input.checked = input.defaultChecked;
      else input.value = input.defaultValue;
    }
    theme.dispatchEvent(new Event("change"));
  });
}
