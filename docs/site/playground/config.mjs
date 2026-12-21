// These are the choices exposed by the Builder, not limits of the QR engine.
export const PNG_SIZES = Object.freeze([256, 512, 1024, 2048]);
const themes = ["aurora", "fintech", "minimal", "neon", "wedding", "coffee", "cyber"];
const shapes = [null, "square", "rounded-square", "circle", "diamond"];
const functionPatternStyles = [
  null, "match-data-modules", "preserve-finders-and-alignment", "preserve-all",
];
const corrections = ["L", "M", "Q", "H"];

function choice(name, value, allowed) {
  if (!allowed.includes(value)) throw new RangeError(`Unsupported ${name}: ${value}`);
  return value;
}

function optionalNumber(name, value, min, max) {
  if (value === null) return null;
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a finite number between ${min} and ${max}.`);
  }
  return value;
}

// Keep overrides separate from theme defaults. Zero is a valid radius or margin.
function createModules({ shape = null, moduleScale = null, roundedModuleRadiusFraction = null,
  quietZoneModules = null, functionPatternStyle = null }) {
  // Web accepts a Kotlin Int. The renderer checks the total size for the actual QR matrix.
  if (quietZoneModules !== null &&
      (!Number.isInteger(quietZoneModules) || quietZoneModules < 0 || quietZoneModules > 2_147_483_647)) {
    throw new RangeError("quietZoneModules must be a non-negative 32-bit signed integer.");
  }
  return Object.freeze({
    shape: choice("module shape", shape, shapes),
    functionPatternStyle: choice("function pattern style", functionPatternStyle, functionPatternStyles),
    moduleScale: optionalNumber("moduleScale", moduleScale, 0.55, 1),
    roundedModuleRadiusFraction: optionalNumber("roundedModuleRadiusFraction", roundedModuleRadiusFraction, 0, 0.5),
    quietZoneModules,
  });
}

function alpha(value, name = "foregroundAlpha") {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new RangeError(`${name} must be an integer between 0 and 255.`);
  }
  return value;
}

function hex(value) {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new TypeError("Expected a six-digit hex color.");
  }
  return value;
}

// Null omits an override and preserves the selected theme's finder layer.
function createFinderLayer(shape = null, colorHex = null) {
  return Object.freeze({
    shape: choice("finder shape", shape, shapes),
    colorHex: colorHex === null ? null : hex(colorHex),
  });
}

function createFinders(input) {
  return Object.freeze({
    outer: createFinderLayer(input.finderOuterShape, input.finderOuterColorHex),
    center: createFinderLayer(input.finderCenterShape, input.finderCenterColorHex),
  });
}

export function createOutput(sizePx) {
  if (sizePx === null) return Object.freeze({ format: "svg", sizePx: null });
  return Object.freeze({
    format: "png",
    sizePx: choice("PNG size", sizePx, PNG_SIZES),
    sizeMode: "integer-modules",
  });
}

function createLogo(logo) {
  if (logo == null) return null;
  const { dataUri, sizeFraction, paddingFraction, backgroundShape } = logo;
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUri)) throw new TypeError("Invalid logo data URI");
  return Object.freeze({
    dataUri,
    sizeFraction: optionalNumber("logo size", sizeFraction ?? 0.16, 0.05, 0.25),
    paddingFraction: optionalNumber("logo padding", paddingFraction ?? 0.02, 0, 0.12),
    ...(logo.backgroundHex == null ? {} : { backgroundHex: hex(logo.backgroundHex) }),
    ...(logo.backgroundAlpha == null ? {} : { backgroundAlpha: alpha(logo.backgroundAlpha, "logo.backgroundAlpha") }),
    ...(backgroundShape !== "rounded-square" || logo.cornerRadiusFraction == null ? {} : {
      cornerRadiusFraction: optionalNumber("logo corner radius", logo.cornerRadiusFraction, 0, 0.5),
    }),
    backgroundShape: choice("logo shape", backgroundShape, ["square", "rounded-square", "circle"]),
  });
}

function createGradient(gradient) {
  if (gradient == null) return null;
  const { startColor, endColor, startX, startY, endX, endY } = gradient;
  for (const value of [startX, startY, endX, endY]) {
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError("Invalid gradient coordinate");
  }
  // The Web API validates coincident points and contrast across the full gradient.
  return Object.freeze({ startColor: hex(startColor), endColor: hex(endColor), startX, startY, endX, endY });
}

/**
 * @typedef {object} PlaygroundConfig
 * @property {string} content Unmodified payload, including whitespace.
 * @property {string} themeId
 * @property {"L"|"M"|"Q"|"H"} errorCorrection Requested minimum.
 * @property {ReturnType<typeof createModules>} modules Each null field inherits the theme.
 * @property {ReturnType<typeof createFinders>} finders
 * @property {{foreground: string|null, foregroundAlpha: number|null, background: string|null}|null} colors
 * @property {ReturnType<typeof createLogo>} logo
 * @property {ReturnType<typeof createGradient>} gradient
 * @property {ReturnType<typeof createOutput>} output
 */

/** @returns {PlaygroundConfig} */
export function createConfig(input) {
  const { content, themeId, errorCorrection, colors = null, sizePx = null } = input;
  const gradient = createGradient(input.gradient);
  if (typeof content !== "string") throw new TypeError("Expected text content.");
  return Object.freeze({
    content,
    themeId: choice("theme", themeId, themes),
    errorCorrection: choice("error correction", errorCorrection, corrections),
    modules: createModules(input),
    finders: createFinders(input),
    gradient,
    logo: createLogo(input.logo),
    colors: colors === null ? null : Object.freeze({
      foreground: gradient || colors.foreground == null ? null : hex(colors.foreground),
      foregroundAlpha: gradient ? null : alpha(colors.foregroundAlpha),
      background: colors.background == null ? null : hex(colors.background),
    }),
    output: createOutput(sizePx),
  });
}

/** Changing the output preserves the exact style and payload used for preview. */
export function withOutput(config, sizePx) {
  return Object.freeze({ ...config, output: createOutput(sizePx) });
}
