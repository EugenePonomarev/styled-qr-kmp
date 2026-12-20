import { createConfig, withOutput, PNG_SIZES } from "./config.mjs";
import { createOptionsAdapter, styleFields } from "./options.mjs";
import * as web from "../../../qrcode-web/build/packages/js/styled-qr-kmp-qrcode-web.mjs";

const adapter = createOptionsAdapter(web);

export function initPlayground(document, analyze = web.analyzeStyledQrScanability) {
  const content = document.querySelector("#content");
  const theme = document.querySelector("#theme");
  const shapeGroup = document.querySelector("#shape");
  const shapeValue = () => shapeGroup.querySelector("input:checked").value;
  const eccGroup = document.querySelector("#ecc");
  const eccValue = () => eccGroup.querySelector("input:checked").value;
  const codePlatformGroup = document.querySelector("#code-platform");
  const codePlatformValue = () => codePlatformGroup.querySelector("input:checked").value;

  const customColors = document.querySelector("#custom-colors");
  const foreground = document.querySelector("#foreground");
  const background = document.querySelector("#background");

  const preview = document.querySelector("#preview");
  const status = document.querySelector("#status");
  const outputGroup = document.querySelector("#output");
  const outputValue = () => outputGroup.querySelector("input:checked").value;
  let revision = 0;

  const download = document.querySelector("#download");
  const scanabilityResult = document.querySelector("#scanability-result");

  const generatedCode = document.querySelector("#generated-code");
  const copyCode = document.querySelector("#copy-code");
  const copyStatus = document.querySelector("#copy-status");
  const platformNote = document.querySelector("#platform-note");

  let currentSvg = null;

  let currentConfig;

  function readConfig() {
    const size = outputValue();
    return createConfig({
      content: content.value,
      themeId: theme.value,
      errorCorrection: eccValue(),
      shape: shapeValue() || null,
      colors: customColors.checked
        ? { foreground: foreground.value, background: background.value }
        : null,
      sizePx: size === "" ? null : Number(size),
    });
  }

  function makeWebCode(config) {
    const png = config.output.format === "png";
    const lines = [
      'import {',
      '  StyledQrOptions,',
      ...(png
        ? ['  StyledQrExportOptions,', '  renderStyledQrPng,']
        : ['  renderStyledQrSvg,']),
      '} from "styled-qr-kmp-web";',
      '',
      `const content = ${JSON.stringify(config.content)};`,
      'const options = new StyledQrOptions();',
      ...Object.entries(styleFields(config)).map(([key, value]) =>
        `options.${key} = ${JSON.stringify(value)};`),
    ];

    lines.push(
      '',
      ...(png ? [
        `const output = new StyledQrExportOptions(${config.output.sizePx}, ${JSON.stringify(config.output.sizeMode)});`,
        'const result = await renderStyledQrPng(content, output, options);',
      ] : ['const result = renderStyledQrSvg(content, options);']),
      '',
      'if (result.error != null) {',
      '  console.error(result.error.code, result.error.message);',
      png ? '} else if (result.dataUri != null) {' : '} else if (result.svg != null) {',
      png ? '  console.log(result.dataUri);' : '  console.log(result.svg);',
      '} else {',
      '  console.log("No QR content");',
      '}',
    );

    return lines.join("\n");
  }

  function kotlinString(value) {
    let result = '"';

    // Work with UTF-16 code units so that supplementary characters
    // are preserved as a pair of Kotlin Unicode escapes.
    for (let index = 0; index < value.length; index++) {
      const character = value[index];
      const code = value.charCodeAt(index);

      switch (character) {
        case '"':
          result += '\\"';
          break;
        case "\\":
          result += "\\\\";
          break;
        case "$":
          result += "\\$";
          break;
        case "\n":
          result += "\\n";
          break;
        case "\r":
          result += "\\r";
          break;
        case "\t":
          result += "\\t";
          break;
        case "\b":
          result += "\\b";
          break;
        default:
          if (code < 0x20 || code > 0x7e) {
            result += "\\u" + code.toString(16).padStart(4, "0");
          } else {
            result += character;
          }
      }
    }

    return result + '"';
  }

  function makeAndroidCode(config) {
    const lines = [
      "import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator",
      "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
      "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
      "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
      "import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer",
      "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
      "",
      `val content = ${kotlinString(config.content)}`,
      "",
      "val configuration = QrStyleConfiguration.fromStyle(",
      `    QrThemes.${selectedThemeName(config)}.createStyle(),`,
      ")",
    ];

    if (config.modules.shape !== null) {
      lines.push(
        `configuration.moduleShape = QrModuleShape.${selectedKotlinShape(config)}`,
      );
    }

    if (config.colors !== null) {
      lines.push(
        `configuration.foregroundHex = ${kotlinString(config.colors.foreground)}`,
      );
      lines.push(
        `configuration.backgroundHex = ${kotlinString(config.colors.background)}`,
      );
    }

    lines.push(
      "",
      "val styleResult = configuration.build()",
      "val style = requireNotNull(styleResult.style) {",
      '    styleResult.error?.message ?: "Invalid QR style"',
      "}",
      "",
      "val svg = if (content.isBlank()) {",
      "    null",
      "} else {",
      "    val qrCode = QrCodeGenerator.encodeText(",
      "        text = content,",
      `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
      "    )",
      "    SvgQrRenderer.render(qrCode, style)",
      "}",
    );

    return lines.join("\n");
  }

  function selectedThemeName(config) {
    return {
      aurora: "Aurora",
      fintech: "Fintech",
      minimal: "Minimal",
      neon: "Neon",
      wedding: "Wedding",
      coffee: "Coffee",
      cyber: "Cyber",
    }[config.themeId];
  }

  function selectedKotlinShape(config) {
    return {
      square: "Square",
      "rounded-square": "RoundedSquare",
      circle: "Circle",
      diamond: "Diamond",
    }[config.modules.shape];
  }

  function kotlinUiConfiguration(config, indent = "") {
    const lines = [
      `${indent}val configuration = QrStyleConfiguration.fromStyle(`,
      `${indent}    QrThemes.${selectedThemeName(config)}.createStyle(),`,
      `${indent})`,
    ];

    if (config.modules.shape !== null) {
      lines.push(
        `${indent}configuration.moduleShape = ` +
          `QrModuleShape.${selectedKotlinShape(config)}`,
      );
    }

    if (config.colors !== null) {
      lines.push(
        `${indent}configuration.foregroundHex = ${kotlinString(config.colors.foreground)}`,
      );
      lines.push(
        `${indent}configuration.backgroundHex = ${kotlinString(config.colors.background)}`,
      );
    }

    lines.push(
      "",
      `${indent}val styleResult = configuration.build()`,
      `${indent}val style = requireNotNull(styleResult.style) {`,
      `${indent}    styleResult.error?.message ?: "Invalid QR style"`,
      `${indent}}`,
    );

    return lines;
  }

  function makeAndroidViewCode(config) {
    return [
      "<!-- res/layout/activity_main.xml -->",
      '<io.github.eugeneponomarev.styledqr.android.StyledQrView',
      '    xmlns:android="http://schemas.android.com/apk/res/android"',
      '    android:id="@+id/qrView"',
      '    android:layout_width="240dp"',
      '    android:layout_height="240dp" />',
      "",
      "// In your Activity, after setContentView(...):",
      "// Imports: StyledQrView, QrThemes, QrStyleConfiguration,",
      "// QrModuleShape and QrErrorCorrectionLevel.",
      "",
      ...kotlinUiConfiguration(config),
      "",
      "val qrView = findViewById<StyledQrView>(R.id.qrView)",
      "qrView.setQrCode(",
      `    content = ${kotlinString(config.content)},`,
      `    errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
      "    style = style,",
      ")",
    ].join("\n");
  }

  function makeComposeCode(config) {
    return [
      "import androidx.compose.runtime.Composable",
      "import androidx.compose.foundation.layout.size",
      "import androidx.compose.ui.Modifier",
      "import androidx.compose.ui.unit.dp",
      "import io.github.eugeneponomarev.styledqr.compose.StyledQrCode",
      "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
      "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
      "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
      "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
      "",
      "@Composable",
      "fun QrExample() {",
      ...kotlinUiConfiguration(config, "    "),
      "",
      "    StyledQrCode(",
      `        content = ${kotlinString(config.content)},`,
      "        modifier = Modifier.size(240.dp),",
      `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
      "        style = style,",
      "    )",
      "}",
    ].join("\n");
  }

  // Swift supports Unicode scalar escapes in the form \u{...}.
  // Return null for isolated UTF-16 surrogates, which Swift strings
  // cannot represent as Unicode scalars.
  function swiftString(value) {
    let result = '"';

    for (const character of value) {
      const code = character.codePointAt(0);

      if (code >= 0xd800 && code <= 0xdfff) {
        return null;
      }

      switch (character) {
        case '"':
          result += '\\"';
          break;
        case "\\":
          result += "\\\\";
          break;
        case "\n":
          result += "\\n";
          break;
        case "\r":
          result += "\\r";
          break;
        case "\t":
          result += "\\t";
          break;
        default:
          if (code < 0x20 || code === 0x7f ||
              code === 0x2028 || code === 0x2029) {
            result += "\\u{" + code.toString(16) + "}";
          } else {
            result += character;
          }
      }
    }

    return result + '"';
  }

  function makeSwiftCode(config) {
    // QrThemes.shared.all is defined in this order in the shared library.
    const themeIndexes = {
      aurora: 0,
      fintech: 1,
      minimal: 2,
      neon: 3,
      wedding: 4,
      coffee: 5,
      cyber: 6,
    };

    const swiftShapes = {
      square: "square",
      "rounded-square": "roundedsquare",
      circle: "circle",
      diamond: "diamond",
    };

    const swiftContent = swiftString(config.content);

    if (swiftContent == null) {
      return "// The input contains an invalid Unicode surrogate.\n" +
        "// Replace it before generating a Swift example.";
    }

    const lines = [
      "import UIKit",
      "import StyledQrKmp",
      "",
      "@MainActor",
      "func makeQrImage() -> QrImageRenderResult {",
      `    let content = ${swiftContent}`,
      `    let theme = QrThemes.shared.all[${themeIndexes[config.themeId]}]`,
      "    let baseStyle = theme.createStyle(logo: nil)",
      "    let options = QrStyleConfiguration.companion.fromStyle(",
      "        style: baseStyle",
      "    )",
    ];

    if (config.modules.shape !== null) {
      lines.push(
        `    options.moduleShape = .${swiftShapes[config.modules.shape]}`,
      );
    }

    if (config.colors !== null) {
      lines.push(
        `    options.foregroundHex = ${swiftString(config.colors.foreground)}`,
      );
      lines.push(
        `    options.backgroundHex = ${swiftString(config.colors.background)}`,
      );
    }

    lines.push(
      "",
      "    return StyledQrImageRenderer().renderWithOptions(",
      "        content: content,",
      "        options: options,",
      "        sizePoints: 240.0,",
      `        errorCorrection: .${config.errorCorrection.toLowerCase()},`,
      "        scale: 0.0,",
      "        logo: nil",
      "    )",
      "}",
      "",
      "// Use result.image on success; inspect result.error on failure.",
      "// result.isEmpty indicates valid blank content.",
    );

    return lines.join("\n");
  }

  const codeLanguage = document.querySelector("#code-language");
  const languageLabels = {
    android: "Kotlin",
    "android-view": "XML + Kotlin",
    compose: "Kotlin · Compose",
    ios: "Swift",
    web: "JavaScript",
  };
  let highlight;
  let copyRevision = 0;
  let copyTimer;

  function updateCodeExample(config) {
    copyRevision++;
    clearTimeout(copyTimer);
    copyCode.textContent = "Copy";
    codeLanguage.textContent = languageLabels[codePlatformValue()] ?? "";
    outputGroup.hidden = codePlatformValue() !== "web";
    switch (codePlatformValue()) {
      case "web":
        generatedCode.textContent = makeWebCode(config);
        platformNote.textContent =
          config.output.format === "png" ? "Install styled-qr-kmp-web and run in a browser ES module with Canvas support."
          : "Install styled-qr-kmp-web to use this example.";
        break;

      case "android":
        generatedCode.textContent = makeAndroidCode(config);
        platformNote.textContent =
          "Use the qrcode-core dependency for this Kotlin SVG example.";
        break;

      case "android-view":
        generatedCode.textContent = makeAndroidViewCode(config);
        platformNote.textContent =
          "Add qrcode-android-view. The Kotlin section runs inside an Activity.";
        break;

      case "compose":
        generatedCode.textContent = makeComposeCode(config);
        platformNote.textContent =
          "Add qrcode-compose to use the Compose adapter.";
        break;

      case "ios":
        generatedCode.textContent = makeSwiftCode(config);
        platformNote.textContent =
          "Add StyledQrKmp.xcframework to your Xcode target.";
        break;

      default:
        generatedCode.textContent = "";
        platformNote.textContent = "Select a supported platform.";
    }

    copyStatus.textContent = "";
    highlight?.(generatedCode, codePlatformValue());
  }

  const metrics = document.querySelector("#metrics");
  const issues = document.querySelector("#issues");
  const checks = document.querySelector("#checks");
  const density = document.querySelector("#density");

  function updateScanability(config) {
    metrics.textContent = "";
    issues.textContent = "";
    density.textContent = "";
    try {
      const options = adapter.scanability(config);
      const result = analyze(config.content, options);
      if (result.error != null) {
        scanabilityResult.textContent =
          `Analysis unavailable: ${result.error.code}: ${result.error.message}`;
        issues.textContent = scanabilityResult.textContent;
        return;
      }
      if (result.report == null) {
        scanabilityResult.textContent = result.isEmpty
          ? "Enter content to run scanability checks."
          : "Scanability analysis is unavailable.";
        return;
      }

      const report = result.report;
      issues.textContent = [...report.errors, ...report.warnings]
        .map(issue => issue.message).join(" ");
      const lines = [report.isRenderable
        ? "No errors found in the checks performed."
        : "The checks found errors."];
      for (const issue of report.errors) {
        lines.push(`Error: ${issue.code} — ${issue.message}`);
      }
      for (const issue of report.warnings) {
        lines.push(`Warning: ${issue.code} — ${issue.message}`);
      }
      const measurements = report.measurements;
      lines.push(`QR version: ${measurements.version} (${measurements.matrixModules} × ${measurements.matrixModules} modules)`);
      lines.push(`Error correction: ${measurements.errorCorrection}`);
      if (measurements.errorCorrection !== config.errorCorrection) {
        lines.push(`Requested minimum: ${config.errorCorrection}. Spare capacity allowed stronger correction.`);
      }
      const contrast = measurements.minContrastRatio;
      metrics.textContent = [
        `${measurements.matrixModules} × ${measurements.matrixModules} modules`,
        contrast == null ? "Contrast unavailable" : `Contrast ${contrast.toFixed(2)}:1`,
        `Correction ${measurements.errorCorrection}`,
      ].join(" · ");
      lines.push(contrast == null
        ? "Contrast: unavailable"
        : `Minimum contrast: ${contrast.toFixed(2)}:1`);
      lines.push(config.output.format === "png"
        ? `Pixels per module: ${measurements.pixelsPerModule ?? "unavailable"}`
        : "Pixels per module: unavailable for SVG without an output size");
      if (checks.open) {
        const values = PNG_SIZES.map(size => {
          const pixels = config.output.sizePx === size
            ? measurements.pixelsPerModule
            : analyze(config.content, adapter.scanability(withOutput(config, size)))
              .report?.measurements.pixelsPerModule;
          return `${size} px → ${pixels ?? "—"}`;
        });
        density.textContent = "PNG pixels per module · " + values.join(" · ");
      }
      scanabilityResult.textContent = lines.join("\n");
    } catch {
      // Diagnostics are independent of rendering and must not block the preview.
      issues.textContent = "Scanability analysis is unavailable.";
      scanabilityResult.textContent = issues.textContent;
    }
  }

  function updatePreview() {
    revision++;
    download.removeAttribute("aria-busy");
    const config = readConfig();
    currentConfig = config;
    foreground.disabled = config.colors === null;
    background.disabled = config.colors === null;

    updateCodeExample(config);
    updateScanability(config);
    const result = web.renderStyledQrSvg(config.content, adapter.style(config));

    if (result.error != null) {
      currentSvg = null;
      download.disabled = true;
      preview.hidden = true;
      preview.removeAttribute("src");

      status.classList.add("error");
      status.textContent =
        `${result.error.code}: ${result.error.message}`;
      return;
    }

    status.classList.remove("error");

    if (result.isEmpty || result.svg == null) {
      currentSvg = null;
      download.disabled = true;
      preview.hidden = true;
      preview.removeAttribute("src");

      status.textContent = "Enter content to generate a QR code.";
      return;
    }

    currentSvg = result.svg;
    download.disabled = false;

    preview.src =
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(currentSvg)}`;
    preview.hidden = false;
    status.textContent = "";
  }

  function selectOutput(size) {
    const config = withOutput(currentConfig, size === "" ? null : Number(size));
    currentConfig = config;
    updateCodeExample(config);
    updateScanability(config);
    return config;
  }

  async function downloadImage(size) {
    if (currentSvg == null || download.disabled) return;
    const selected = Array.from(outputGroup.querySelectorAll("input")).find(input => input.value === size);
    selected.checked = true;
    const config = selectOutput(size);
    status.classList.remove("error");
    status.textContent = "";
    if (config.output.format === "svg") return downloadSvg();

    const request = revision;
    download.disabled = true;
    download.setAttribute("aria-busy", "true");
    status.textContent = `Preparing PNG · ${size} px…`;
    try {
      const result = await web.renderStyledQrPng(
        config.content, adapter.raster(config.output), adapter.style(config),
      );
      if (request !== revision) return;
      if (result.error || !result.dataUri) {
        throw new Error(result.error?.message || "No image returned.");
      }
      const link = document.createElement("a");
      link.href = result.dataUri;
      link.download = `styled-qr-${config.output.sizePx}.png`;
      link.click();
      status.textContent = "PNG ready. Test the downloaded image on your target devices.";
    } catch (error) {
      if (request !== revision) return;
      status.classList.add("error");
      status.textContent = `PNG export failed: ${error.message}. Try another size or SVG.`;
    } finally {
      if (request === revision) {
        download.disabled = false;
        download.removeAttribute("aria-busy");
      }
    }
  }

  function downloadSvg() {
    if (currentSvg == null) return;

    const blob = new Blob([currentSvg], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "styled-qr.svg";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyGeneratedCode() {
    const request = ++copyRevision;
    clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(generatedCode.textContent);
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

  content.addEventListener("input", updatePreview);
  theme.addEventListener("change", updatePreview);
  shapeGroup.addEventListener("change", updatePreview);
  eccGroup.addEventListener("change", updatePreview);
  codePlatformGroup.addEventListener("change", () => updateCodeExample(currentConfig));

  customColors.addEventListener("change", updatePreview);
  foreground.addEventListener("input", updatePreview);
  background.addEventListener("input", updatePreview);

  outputGroup.addEventListener("change", () => {
    selectOutput(outputValue());
  });
  checks.addEventListener("toggle", () => updateScanability(currentConfig));
  for (const button of download.querySelectorAll("button[value]")) {
    button.addEventListener("click", () => downloadImage(button.value));
  }
  copyCode.addEventListener("click", copyGeneratedCode);

  updatePreview();

  // Keep the QR engine and plain-text examples usable without the optional highlighter.
  if (generatedCode.ownerDocument) {
    import("./highlight.mjs").then(({ highlightExample }) => {
      highlight = highlightExample;
      highlight(generatedCode, codePlatformValue());
    }).catch(() => {
      console.warn("Syntax highlighting unavailable. Showing plain text.");
    });
  }
}

export function initStudioControls(document) {
  const override = document.getElementById("custom-colors");
  for (const id of ["foreground", "background"]) {
    const picker = document.getElementById(id);
    const hex = document.getElementById(id + "-hex");
    function sync() {
      hex.disabled = !override.checked;
      hex.value = picker.value.toUpperCase();
      hex.removeAttribute("aria-invalid");
    }
    picker.addEventListener("input", sync);
    override.addEventListener("change", sync);
    hex.addEventListener("input", () => {
      if (!/^#?[a-f0-9]{6}$/i.test(hex.value)) {
        hex.setAttribute("aria-invalid", "true");
        return;
      }
      picker.value = "#" + hex.value.slice(-6);
      picker.dispatchEvent(new Event("input"));
    });
    hex.addEventListener("blur", sync);
    sync();
  }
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
      theme.value = option.value;
      theme.dispatchEvent(new Event("change"));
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
    override.dispatchEvent(new Event("change"));
    syncPresets();
  });
}
