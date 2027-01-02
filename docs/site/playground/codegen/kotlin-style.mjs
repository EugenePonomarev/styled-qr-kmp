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
    ? ["import io.github.eugeneponomarev.dalmaqr.render.QrFinderPatternLayerShape"]
    : [];
}

function kotlinConfiguration(config, indent) {
  const theme = `QrThemes.${selectedThemeName(config)}`;
  const lines = [
    `${indent}val configuration = QrStyleConfiguration.fromStyle(`,
    config.logo
      ? `${indent}    ${theme}.createStyle(logo = ${theme}.createLogoOptions()),`
      : `${indent}    ${theme}.createStyle(),`,
    `${indent})`,
  ];

  if (config.logo) {
    const { sizeFraction, paddingFraction, backgroundShape, backgroundHex, backgroundAlpha, cornerRadiusFraction } = config.logo;
    lines.push(
      `${indent}requireNotNull(configuration.logo).apply {`,
      `${indent}    sizeFraction = ${doubleLiteral(sizeFraction)}`,
      `${indent}    paddingFraction = ${doubleLiteral(paddingFraction)}`,
      `${indent}    backgroundShape = io.github.eugeneponomarev.dalmaqr.render.QrLogoBackgroundShape.${kotlinShape(backgroundShape)}`,
    );
    if (backgroundHex != null) lines.push(`${indent}    backgroundHex = ${kotlinString(backgroundHex)}`);
    if (backgroundAlpha != null) lines.push(`${indent}    backgroundAlpha = ${backgroundAlpha}`);
    if (cornerRadiusFraction != null) lines.push(`${indent}    cornerRadiusFraction = ${doubleLiteral(cornerRadiusFraction)}`);
    lines.push(`${indent}}`);
  }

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
      `${indent}configuration.foregroundGradient = io.github.eugeneponomarev.dalmaqr.render.QrGradientConfiguration().apply {`,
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

  return lines;
}

export function kotlinStyle(config, indent = "") {
  const lines = kotlinConfiguration(config, indent);
  lines.push(
    "",
    `${indent}val styleResult = configuration.build()`,
    `${indent}val style = requireNotNull(styleResult.style) {`,
    `${indent}    styleResult.error?.message ?: "Invalid QR style"`,
    `${indent}}`,
  );

  return lines;
}

export function hasVersionBounds(config) {
  return config.minVersion !== 1 || config.maxVersion !== 40;
}

// Both Android adapters use the same renderer when the encoder needs version bounds.
export function bitmapResult(config, indent) {
  return [
    ...kotlinConfiguration(config, indent),
    `${indent}io.github.eugeneponomarev.dalmaqr.android.StyledQrBitmapRenderer().renderWithOptions(`,
    `${indent}    content = ${kotlinString(config.content)},`,
    `${indent}    options = configuration,`,
    `${indent}    output = io.github.eugeneponomarev.dalmaqr.render.QrRasterRenderOptions(`,
    `${indent}        sizePx = sizePx,`,
    `${indent}        sizeMode = io.github.eugeneponomarev.dalmaqr.render.QrRasterSizeMode.IntegerModules,`,
    `${indent}    ),`,
    `${indent}    errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
    ...(config.logo ? [`${indent}    logo = logo,`] : []),
    `${indent}    minVersion = ${config.minVersion},`,
    `${indent}    maxVersion = ${config.maxVersion},`,
    `${indent})`,
  ];
}
