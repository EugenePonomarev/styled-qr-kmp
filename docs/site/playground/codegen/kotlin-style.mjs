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

function selectedKotlinShape(config) {
  return {
    square: "Square",
    "rounded-square": "RoundedSquare",
    circle: "Circle",
    diamond: "Diamond",
  }[config.modules.shape];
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
        `QrModuleShape.${selectedKotlinShape(config)}`,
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
