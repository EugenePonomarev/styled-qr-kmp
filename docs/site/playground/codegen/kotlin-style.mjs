import { kotlinString } from "./escaping.mjs";

// Kotlin requires a floating-point literal even at 0% and 100%.
function doubleLiteral(value) {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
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

function kotlinShape(shape) {
  return {
    square: "Square",
    "rounded-square": "RoundedSquare",
    circle: "Circle",
    diamond: "Diamond",
  }[shape];
}

export function finderImports({ finders }) {
  return finders.outer.shape || finders.center.shape
    ? ["import io.github.eugeneponomarev.styledqr.render.QrFinderPatternLayerShape"]
    : [];
}

export function kotlinStyle(config, indent = "") {
  const lines = [
    `${indent}val configuration = QrStyleConfiguration.fromStyle(`,
    `${indent}    QrThemes.${selectedThemeName(config)}.createStyle(),`,
    `${indent})`,
  ];

  if (config.modules.shape !== null) {
    lines.push(
      `${indent}configuration.moduleShape = ` +
        `QrModuleShape.${kotlinShape(config.modules.shape)}`,
    );
  }

  if (config.modules.functionPatternStyle !== null) {
    const name = {
      "match-data-modules": "MatchDataModules",
      "preserve-finders-and-alignment": "PreserveFindersAndAlignment",
      "preserve-all": "PreserveAll",
    }[config.modules.functionPatternStyle];
    lines.push(`${indent}configuration.functionPatternStyle = QrFunctionPatternStyle.${name}`);
  }

  for (const [name, layer] of [["Outer", config.finders.outer], ["Center", config.finders.center]]) {
    if (layer.shape !== null) {
      lines.push(`${indent}configuration.finder${name}Shape = QrFinderPatternLayerShape.${kotlinShape(layer.shape)}`);
    }
    if (layer.colorHex !== null) {
      lines.push(`${indent}configuration.finder${name}ColorHex = ${kotlinString(layer.colorHex)}`);
    }
  }

  const { moduleScale, roundedModuleRadiusFraction, quietZoneModules } = config.modules;
  if (moduleScale !== null) {
    lines.push(`${indent}configuration.moduleScale = ${doubleLiteral(moduleScale)}`);
  }
  if (roundedModuleRadiusFraction !== null) {
    lines.push(`${indent}configuration.roundedModuleRadiusFraction = ${doubleLiteral(roundedModuleRadiusFraction)}`);
  }
  if (quietZoneModules !== null) {
    lines.push(`${indent}configuration.quietZoneModules = ${quietZoneModules}`);
  }

  if (config.gradient) {
    const { startColor, endColor, ...points } = config.gradient;
    lines.push(
      `${indent}configuration.foregroundGradient = io.github.eugeneponomarev.styledqr.render.QrGradientConfiguration().apply {`,
      `${indent}    startColorHex = ${kotlinString(startColor)}`,
      `${indent}    endColorHex = ${kotlinString(endColor)}`,
      ...Object.entries(points).map(([key, value]) => `${indent}    ${key} = ${doubleLiteral(value)}`),
      `${indent}}`,
    );
  }

  if (config.colors?.foreground != null) {
    lines.push(
      `${indent}configuration.foregroundHex = ${kotlinString(config.colors.foreground)}`,
    );
  }
  if (config.colors?.foregroundAlpha != null) {
    lines.push(`${indent}configuration.foregroundAlpha = ${config.colors.foregroundAlpha}`);
  }
  if (config.colors?.background != null) {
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
