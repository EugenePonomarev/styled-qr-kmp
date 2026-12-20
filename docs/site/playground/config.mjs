// These are the choices exposed by the Builder, not limits of the QR engine.
export const PNG_SIZES = Object.freeze([256, 512, 1024, 2048]);
const themes = ["aurora", "fintech", "minimal", "neon", "wedding", "coffee", "cyber"];
const shapes = [null, "square", "rounded-square", "circle", "diamond"];
const corrections = ["L", "M", "Q", "H"];

function choice(name, value, allowed) {
  if (!allowed.includes(value)) throw new RangeError(`Unsupported ${name}: ${value}`);
  return value;
}

function hex(value) {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new TypeError("Expected a six-digit hex color.");
  }
  return value;
}

export function createOutput(sizePx) {
  if (sizePx === null) return Object.freeze({ format: "svg", sizePx: null });
  return Object.freeze({
    format: "png",
    sizePx: choice("PNG size", sizePx, PNG_SIZES),
    sizeMode: "integer-modules",
  });
}

/**
 * @typedef {object} PlaygroundConfig
 * @property {string} content Unmodified payload, including whitespace.
 * @property {string} themeId
 * @property {"L"|"M"|"Q"|"H"} errorCorrection Requested minimum.
 * @property {{shape: string|null}} modules Null inherits the theme.
 * @property {{foreground: string, background: string}|null} colors
 * @property {ReturnType<typeof createOutput>} output
 */

/** @returns {PlaygroundConfig} */
export function createConfig({ content, themeId, errorCorrection, shape = null, colors = null, sizePx = null }) {
  if (typeof content !== "string") throw new TypeError("Expected text content.");
  return Object.freeze({
    content,
    themeId: choice("theme", themeId, themes),
    errorCorrection: choice("error correction", errorCorrection, corrections),
    modules: Object.freeze({ shape: choice("module shape", shape, shapes) }),
    colors: colors === null ? null : Object.freeze({
      foreground: hex(colors.foreground),
      background: hex(colors.background),
    }),
    output: createOutput(sizePx),
  });
}

/** Changing the output preserves the exact style and payload used for preview. */
export function withOutput(config, sizePx) {
  return Object.freeze({ ...config, output: createOutput(sizePx) });
}
