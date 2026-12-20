import {
  StyledQrOptions,
  StyledQrExportOptions,
  renderStyledQrPng,
  StyledQrScanabilityOptions,
  analyzeStyledQrScanability,
  renderStyledQrSvg,
} from "../../../qrcode-web/build/packages/js/styled-qr-kmp-qrcode-web.mjs";

export function initPlayground(document, analyze = analyzeStyledQrScanability) {
  const content = document.querySelector("#content");
  const theme = document.querySelector("#theme");
  const shape = document.querySelector("#shape");
  const ecc = document.querySelector("#ecc");
  const codePlatform = document.querySelector("#code-platform");

  const customColors = document.querySelector("#custom-colors");
  const foreground = document.querySelector("#foreground");
  const background = document.querySelector("#background");

  const preview = document.querySelector("#preview");
  const status = document.querySelector("#status");
  const output = document.querySelector("#output");
  let revision = 0;

  function exportOptions() {
    return new StyledQrExportOptions(Number(output.value), "integer-modules");
  }

  const download = document.querySelector("#download");
  const scanabilityResult = document.querySelector("#scanability-result");

  const generatedCode = document.querySelector("#generated-code");
  const copyCode = document.querySelector("#copy-code");
  const copyStatus = document.querySelector("#copy-status");
  const platformNote = document.querySelector("#platform-note");

  let currentSvg = null;

  function makeOptions() {
    const options = new StyledQrOptions();

    options.themeId = theme.value;
    options.errorCorrection = ecc.value;

    if (shape.value !== "") {
      options.moduleShape = shape.value;
    }

    if (customColors.checked) {
      options.foregroundHex = foreground.value;
      options.backgroundHex = background.value;
    }

    return options;
  }

  function makeWebCode() {
    const lines = [
      'import {',
      '  StyledQrOptions,',
      ...(output.value
        ? ['  StyledQrExportOptions,', '  renderStyledQrPng,']
        : ['  renderStyledQrSvg,']),
      '} from "styled-qr-kmp-web";',
      '',
      `const content = ${JSON.stringify(content.value)};`,
      'const options = new StyledQrOptions();',
      `options.themeId = ${JSON.stringify(theme.value)};`,
      `options.errorCorrection = ${JSON.stringify(ecc.value)};`,
    ];

    if (shape.value !== "") {
      lines.push(
        `options.moduleShape = ${JSON.stringify(shape.value)};`,
      );
    }

    if (customColors.checked) {
      lines.push(
        `options.foregroundHex = ${JSON.stringify(foreground.value)};`,
      );
      lines.push(
        `options.backgroundHex = ${JSON.stringify(background.value)};`,
      );
    }

    lines.push(
      '',
      ...(output.value ? [
        `const output = new StyledQrExportOptions(${output.value}, "integer-modules");`,
        'const result = await renderStyledQrPng(content, output, options);',
      ] : ['const result = renderStyledQrSvg(content, options);']),
      '',
      'if (result.error != null) {',
      '  console.error(result.error.code, result.error.message);',
      output.value ? '} else if (result.dataUri != null) {' : '} else if (result.svg != null) {',
      output.value ? '  console.log(result.dataUri);' : '  console.log(result.svg);',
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

  function makeAndroidCode() {
    const themeNames = {
      aurora: "Aurora",
      fintech: "Fintech",
      minimal: "Minimal",
      neon: "Neon",
      wedding: "Wedding",
      coffee: "Coffee",
      cyber: "Cyber",
    };

    const shapeNames = {
      square: "Square",
      "rounded-square": "RoundedSquare",
      circle: "Circle",
      diamond: "Diamond",
    };

    const lines = [
      "import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator",
      "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
      "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
      "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
      "import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer",
      "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
      "",
      `val content = ${kotlinString(content.value)}`,
      "",
      "val configuration = QrStyleConfiguration.fromStyle(",
      `    QrThemes.${themeNames[theme.value]}.createStyle(),`,
      ")",
    ];

    if (shape.value !== "") {
      lines.push(
        `configuration.moduleShape = QrModuleShape.${shapeNames[shape.value]}`,
      );
    }

    if (customColors.checked) {
      lines.push(
        `configuration.foregroundHex = ${kotlinString(foreground.value)}`,
      );
      lines.push(
        `configuration.backgroundHex = ${kotlinString(background.value)}`,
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
      `        errorCorrection = QrErrorCorrectionLevel.${ecc.value},`,
      "    )",
      "    SvgQrRenderer.render(qrCode, style)",
      "}",
    );

    return lines.join("\n");
  }

  function selectedThemeName() {
    return {
      aurora: "Aurora",
      fintech: "Fintech",
      minimal: "Minimal",
      neon: "Neon",
      wedding: "Wedding",
      coffee: "Coffee",
      cyber: "Cyber",
    }[theme.value];
  }

  function selectedKotlinShape() {
    return {
      square: "Square",
      "rounded-square": "RoundedSquare",
      circle: "Circle",
      diamond: "Diamond",
    }[shape.value];
  }

  function kotlinUiConfiguration(indent = "") {
    const lines = [
      `${indent}val configuration = QrStyleConfiguration.fromStyle(`,
      `${indent}    QrThemes.${selectedThemeName()}.createStyle(),`,
      `${indent})`,
    ];

    if (shape.value !== "") {
      lines.push(
        `${indent}configuration.moduleShape = ` +
          `QrModuleShape.${selectedKotlinShape()}`,
      );
    }

    if (customColors.checked) {
      lines.push(
        `${indent}configuration.foregroundHex = ${kotlinString(foreground.value)}`,
      );
      lines.push(
        `${indent}configuration.backgroundHex = ${kotlinString(background.value)}`,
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

  function makeAndroidViewCode() {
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
      ...kotlinUiConfiguration(),
      "",
      "val qrView = findViewById<StyledQrView>(R.id.qrView)",
      "qrView.setQrCode(",
      `    content = ${kotlinString(content.value)},`,
      `    errorCorrection = QrErrorCorrectionLevel.${ecc.value},`,
      "    style = style,",
      ")",
    ].join("\n");
  }

  function makeComposeCode() {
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
      ...kotlinUiConfiguration("    "),
      "",
      "    StyledQrCode(",
      `        content = ${kotlinString(content.value)},`,
      "        modifier = Modifier.size(240.dp),",
      `        errorCorrection = QrErrorCorrectionLevel.${ecc.value},`,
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

  function makeSwiftCode() {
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

    const swiftContent = swiftString(content.value);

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
      `    let theme = QrThemes.shared.all[${themeIndexes[theme.value]}]`,
      "    let baseStyle = theme.createStyle(logo: nil)",
      "    let options = QrStyleConfiguration.companion.fromStyle(",
      "        style: baseStyle",
      "    )",
    ];

    if (shape.value !== "") {
      lines.push(
        `    options.moduleShape = .${swiftShapes[shape.value]}`,
      );
    }

    if (customColors.checked) {
      lines.push(
        `    options.foregroundHex = ${swiftString(foreground.value)}`,
      );
      lines.push(
        `    options.backgroundHex = ${swiftString(background.value)}`,
      );
    }

    lines.push(
      "",
      "    return StyledQrImageRenderer().renderWithOptions(",
      "        content: content,",
      "        options: options,",
      "        sizePoints: 240.0,",
      `        errorCorrection: .${ecc.value.toLowerCase()},`,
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

  function updateCodeExample() {
    switch (codePlatform.value) {
      case "web":
        generatedCode.textContent = makeWebCode();
        platformNote.textContent =
          output.value ? "Install styled-qr-kmp-web and run in a browser ES module with Canvas support."
          : "Install styled-qr-kmp-web to use this example.";
        break;

      case "android":
        generatedCode.textContent = makeAndroidCode();
        platformNote.textContent =
          "Use the qrcode-core dependency for this Kotlin SVG example.";
        break;

      case "android-view":
        generatedCode.textContent = makeAndroidViewCode();
        platformNote.textContent =
          "Add qrcode-android-view. The Kotlin section runs inside an Activity.";
        break;

      case "compose":
        generatedCode.textContent = makeComposeCode();
        platformNote.textContent =
          "Add qrcode-compose to use the Compose adapter.";
        break;

      case "ios":
        generatedCode.textContent = makeSwiftCode();
        platformNote.textContent =
          "Add StyledQrKmp.xcframework to your Xcode target.";
        break;

      default:
        generatedCode.textContent = "";
        platformNote.textContent = "Select a supported platform.";
    }

    copyStatus.textContent = "";
  }

  function updateScanability(qrOptions) {
    const options = new StyledQrScanabilityOptions();
    options.style = qrOptions;
    if (output.value) options.output = exportOptions();
    options.logoIsRendered = false;

    try {
      const result = analyze(content.value, options);
      if (result.error != null) {
        scanabilityResult.textContent =
          `Analysis unavailable: ${result.error.code}: ${result.error.message}`;
        return;
      }
      if (result.report == null) {
        scanabilityResult.textContent = result.isEmpty
          ? "Enter content to run scanability checks."
          : "Scanability analysis is unavailable.";
        return;
      }

      const report = result.report;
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
      const contrast = measurements.minContrastRatio;
      lines.push(contrast == null
        ? "Contrast: unavailable"
        : `Minimum contrast: ${contrast.toFixed(2)}:1`);
      lines.push(output.value
        ? `Pixels per module: ${measurements.pixelsPerModule ?? "unavailable"}`
        : "Pixels per module: unavailable for SVG without an output size");
      scanabilityResult.textContent = lines.join("\n");
    } catch {
      // Diagnostics are independent of rendering and must not block the preview.
      scanabilityResult.textContent = "Scanability analysis is unavailable.";
    }
  }

  function updatePreview() {
    revision++;
    download.textContent = output.value ? "Download PNG" : "Download SVG";
    foreground.disabled = !customColors.checked;
    background.disabled = !customColors.checked;

    updateCodeExample();

    const options = makeOptions();
    updateScanability(options);
    const result = renderStyledQrSvg(content.value, options);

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
    status.textContent = customColors.checked
      ? "QR generated. Check contrast and scan the final image on target devices."
      : "QR code generated in your browser.";
  }

  async function downloadImage() {
    if (!output.value) return downloadSvg();
    if (currentSvg == null || download.disabled) return;

    const request = revision;
    download.disabled = true;
    status.classList.remove("error");
    status.textContent = "Preparing PNG…";
    try {
      const result = await renderStyledQrPng(content.value, exportOptions(), makeOptions());
      if (request !== revision) return;
      if (result.error || !result.dataUri) {
        throw new Error(result.error?.message || "No image returned.");
      }
      const link = document.createElement("a");
      link.href = result.dataUri;
      link.download = `styled-qr-${output.value}.png`;
      link.click();
      status.textContent = "PNG ready. Test the downloaded image on your target devices.";
    } catch (error) {
      if (request !== revision) return;
      status.classList.add("error");
      status.textContent = `PNG export failed: ${error.message}. Try another size or SVG.`;
    } finally {
      if (request === revision) download.disabled = false;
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
    try {
      await navigator.clipboard.writeText(generatedCode.textContent);
      copyStatus.textContent = "Code copied.";
    } catch {
      copyStatus.textContent =
        "Could not copy automatically. Select and copy the code above.";
    }
  }

  content.addEventListener("input", updatePreview);
  theme.addEventListener("change", updatePreview);
  shape.addEventListener("change", updatePreview);
  ecc.addEventListener("change", updatePreview);
  codePlatform.addEventListener("change", updateCodeExample);

  customColors.addEventListener("change", updatePreview);
  foreground.addEventListener("input", updatePreview);
  background.addEventListener("input", updatePreview);

  output.addEventListener("change", updatePreview);
  download.addEventListener("click", downloadImage);
  copyCode.addEventListener("click", copyGeneratedCode);

  updatePreview();
}
