import { swiftString } from "./escaping.mjs";

export function makeSwiftCode(config, { swiftUI = false } = {}) {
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
    ...(swiftUI ? ["import SwiftUI"] : []),
    "import UIKit",
    "import DalmaQR",
    "",
    "@MainActor",
    config.logo
      ? "func makeQrImage(logo: UIImage) -> QrImageRenderResult {"
      : "func makeQrImage() -> QrImageRenderResult {",
    `    let content = ${swiftContent}`,
    `    let theme = QrThemes.shared.all[${themeIndexes[config.themeId]}]`,
    config.logo
      ? "    let baseStyle = theme.createStyle(logo: theme.createLogoOptions())"
      : "    let baseStyle = theme.createStyle(logo: nil)",
    "    let options = QrStyleConfiguration.companion.fromStyle(",
    "        style: baseStyle",
    "    )",
  ];

  if (config.logo) {
    const { sizeFraction, paddingFraction, backgroundShape, backgroundHex, backgroundAlpha, cornerRadiusFraction } = config.logo;
    lines.push(
      `    options.logo?.sizeFraction = ${sizeFraction}`,
      `    options.logo?.paddingFraction = ${paddingFraction}`,
      `    options.logo?.backgroundShape = .${swiftShapes[backgroundShape]}`,
    );
    if (backgroundHex != null) lines.push(`    options.logo?.backgroundHex = ${swiftString(backgroundHex)}`);
    if (backgroundAlpha != null) lines.push(`    options.logo?.backgroundAlpha = ${backgroundAlpha}`);
    if (cornerRadiusFraction != null) lines.push(`    options.logo?.cornerRadiusFraction = ${cornerRadiusFraction}`);
  }

  if (config.modules.shape !== null) {
    lines.push(
      `    options.moduleShape = .${swiftShapes[config.modules.shape]}`,
    );
  }

  if (config.modules.functionPatternStyle !== null) {
    const name = {
      "match-data-modules": "matchdatamodules",
      "preserve-finders-and-alignment": "preservefindersandalignment",
      "preserve-all": "preserveall",
    }[config.modules.functionPatternStyle];
    lines.push(`    options.functionPatternStyle = .${name}`);
  }

  for (const [name, layer] of [["Outer", config.finders.outer], ["Center", config.finders.center]]) {
    if (layer.shape !== null) {
      lines.push(`    options.finder${name}Shape = .${swiftShapes[layer.shape]}`);
    }
    if (layer.colorHex !== null) {
      lines.push(`    options.finder${name}ColorHex = ${swiftString(layer.colorHex)}`);
    }
  }

  const { moduleScale, roundedModuleRadiusFraction, quietZoneModules } = config.modules;
  if (moduleScale !== null) {
    lines.push(`    options.moduleScale = ${moduleScale}`);
  }
  if (roundedModuleRadiusFraction !== null) {
    lines.push(`    options.roundedModuleRadiusFraction = ${roundedModuleRadiusFraction}`);
  }
  if (quietZoneModules !== null) {
    lines.push(`    options.quietZoneModules = ${quietZoneModules}`);
  }

  if (config.gradient) {
    const { startColor, endColor, ...points } = config.gradient;
    lines.push(
      "    let gradient = QrGradientConfiguration()",
      `    gradient.startColorHex = ${swiftString(startColor)}`,
      `    gradient.endColorHex = ${swiftString(endColor)}`,
      ...Object.entries(points).map(([key, value]) => `    gradient.${key} = ${value}`),
      "    options.foregroundGradient = gradient",
    );
  }

  if (config.colors?.foreground != null) {
    lines.push(
      `    options.foregroundHex = ${swiftString(config.colors.foreground)}`,
    );
  }
  if (config.colors?.foregroundAlpha != null) {
    lines.push(`    options.foregroundAlpha = ${config.colors.foregroundAlpha}`);
  }
  if (config.colors?.background != null) {
    lines.push(
      `    options.backgroundHex = ${swiftString(config.colors.background)}`,
    );
  }

  const bounded = config.minVersion !== 1 || config.maxVersion !== 40;
  const method = bounded ? "renderWithRasterOptions" : "renderWithOptions";
  lines.push(
    "",
    `    return StyledQrImageRenderer().${method}(`,
    "        content: content,",
    "        options: options,",
    ...(bounded ? [
      "        output: QrRasterRenderOptions(",
      "            sizePx: Int32((240.0 * UIScreen.main.scale).rounded()),",
      "            sizeMode: .integermodules",
      "        ),",
    ] : ["        sizePoints: 240.0,"]),
    `        errorCorrection: .${config.errorCorrection.toLowerCase()},`,
    "        scale: 0.0,",
    `        logo: ${config.logo ? "logo" : "nil"}${bounded ? "," : ""}`,
    ...(bounded ? [
      `        minVersion: ${config.minVersion},`,
      `        maxVersion: ${config.maxVersion}`,
    ] : []),
    "    )",
    "}",
    "",
  );

  const call = config.logo ? "makeQrImage(logo: logo)" : "makeQrImage()";
  if (swiftUI) {
    lines.push(
      "@MainActor",
      "struct QrCodeView: View {",
      "    let result: QrImageRenderResult",
      "",
      "    var body: some View {",
      "        if let image = result.image {",
      "            Image(uiImage: image)",
      "                .interpolation(.none)",
      '                .accessibility(label: Text("QR code"))',
      "        } else if let error = result.error {",
      "            Text(verbatim: error.message)",
      "        } else {",
      "            EmptyView()",
      "        }",
      "    }",
      "}",
      "",
      `// When the configuration changes, store the result of ${call}.`,
      "// In your view body, use QrCodeView(result: result).",
    );
  } else {
    lines.push(
      "@MainActor",
      "func showQr(_ result: QrImageRenderResult, in imageView: UIImageView) {",
      "    imageView.contentMode = .scaleAspectFit",
      "    imageView.image = result.image",
      "    if let error = result.error {",
      "        print(error.message)",
      "    }",
      "}",
      "",
      `// In your view controller, call showQr(${call}, in: imageView).`,
    );
  }

  return lines.join("\n");
}
