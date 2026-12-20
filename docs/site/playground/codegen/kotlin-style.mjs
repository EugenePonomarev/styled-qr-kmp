import { kotlinString } from "./escaping.mjs";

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
