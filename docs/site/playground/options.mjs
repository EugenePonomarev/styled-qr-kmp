/** Shared by the Web renderer and the generated JavaScript example.
 * @param {import("./config.mjs").PlaygroundConfig} config
 */
export function styleFields(config) {
  const { shape, functionPatternStyle, moduleScale, roundedModuleRadiusFraction, quietZoneModules } = config.modules;
  const { outer, center } = config.finders;
  return {
    themeId: config.themeId,
    errorCorrection: config.errorCorrection,
    ...(shape === null ? {} : { moduleShape: shape }),
    ...(functionPatternStyle === null ? {} : { functionPatternStyle }),
    ...(moduleScale === null ? {} : { moduleScale }),
    ...(roundedModuleRadiusFraction === null ? {} : { roundedModuleRadiusFraction }),
    ...(quietZoneModules === null ? {} : { quietZoneModules }),
    ...(outer.shape === null ? {} : { finderOuterShape: outer.shape }),
    ...(center.shape === null ? {} : { finderCenterShape: center.shape }),
    ...(outer.colorHex === null ? {} : { finderOuterColorHex: outer.colorHex }),
    ...(center.colorHex === null ? {} : { finderCenterColorHex: center.colorHex }),
    ...(config.colors?.foreground == null ? {} : { foregroundHex: config.colors.foreground }),
    ...(config.colors?.foregroundAlpha == null ? {} : { foregroundAlpha: config.colors.foregroundAlpha }),
    ...(config.colors?.background == null ? {} : { backgroundHex: config.colors.background }),
  };
}

// The entry module resolves the Web package path for both local and published builds.
export function createOptionsAdapter({ StyledQrLogoOptions, StyledQrOptions, StyledQrGradientOptions, StyledQrExportOptions, StyledQrScanabilityOptions }) {
  /** @param {import("./config.mjs").PlaygroundConfig} config */
  function style(config) {
    const options = new StyledQrOptions();
    Object.assign(options, styleFields(config));
    if (config.gradient) {
      const { startColor, endColor, ...points } = config.gradient;
      options.foregroundGradient = Object.assign(new StyledQrGradientOptions(startColor, endColor), points);
    }
    if (config.logo) {
      const { dataUri, ...layout } = config.logo;
      options.logoDataUri = dataUri;
      options.logo = Object.assign(new StyledQrLogoOptions(), layout);
    }
    return options;
  }

  function raster(output) {
    if (output.format !== "png") throw new TypeError("A PNG output size is required.");
    return new StyledQrExportOptions(output.sizePx, output.sizeMode);
  }

  function scanability(config) {
    const options = new StyledQrScanabilityOptions();
    options.style = style(config);
    if (config.output.format === "png") options.output = raster(config.output);
    options.logoIsRendered = config.logo != null;
    return options;
  }

  return { style, raster, scanability };
}
