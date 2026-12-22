// Version 1 stores editor settings in UI units. Only explicit file exports may carry private data.
export function portable(state, includeContent = false, includeImage = false) {
  const { content, ...values } = state.values;
  const { asset, ...logo } = state.logo;
  return {
    version: 1,
    ...(asset?.demo ? { builtinLogo: "dalma" } : {}),
    style: { ...state, values, logo },
    ...(includeContent ? { content } : {}),
    ...(includeImage && asset ? { image: asset.dataUri } : {}),
  };
}

const oneOf = (...values) => value => values.includes(value);
const integer = (min, max) => n => Number.isInteger(n) && n >= min && n <= max;
const nullable = check => value => value === null || check(value);
const hex = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const bool = oneOf(true, false);
const shape = oneOf("", "square", "rounded-square", "circle", "diamond");
const list = (length, check) => a => Array.isArray(a) && a.length === length && a.every(check);
const slider = (min, max) => s => typeof s === "string" && String(Number(s)) === s && integer(min, max)(Number(s));

const schema = {
  values: {
    theme: oneOf("fintech", "aurora", "coffee", "cyber", "neon", "minimal", "wedding"),
    "finder-outer-color": hex, "finder-center-color": hex,
  },
  checked: {
    "finder-outer-custom": bool, "finder-center-custom": bool, "solid-mode": bool, "linear-mode": bool,
  },
  selected: {
    shape, "finder-outer": shape, "finder-center": shape,
    patterns: oneOf("", "match-data-modules", "preserve-all", "preserve-finders-and-alignment"),
    zone: oneOf("", "0", "2", "4", "6", "8", "custom"), ecc: oneOf("L", "M", "Q", "H"),
    surface: oneOf("lavender", "white", "dark", "checkerboard"),
    output: oneOf("", "256", "512", "1024", "2048"),
  },
  modules: { scale: nullable(integer(55, 100)), radius: nullable(integer(0, 50)), custom: integer(0, 2147483647) },
  colors: { fg: nullable(hex), bg: nullable(hex), opacity: nullable(integer(0, 100)) },
  gradient: { colors: list(2, hex), coords: list(4, n => Number.isFinite(n) && n >= 0 && n <= 100) },
  logo: {
    shape: oneOf("square", "rounded-square", "circle"), backgroundHex: nullable(hex),
    size: slider(5, 25), padding: slider(0, 12), radius: slider(0, 50), opacity: slider(0, 100),
  },
};

function matches(value, rule) {
  if (typeof rule === "function") return rule(value);
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === Object.keys(rule).length
    && Object.entries(rule).every(([key, child]) => Object.hasOwn(value, key) && matches(value[key], child));
}

export function parseSettings(text, allowPrivate = false) {
  const data = JSON.parse(text);
  if (data?.version !== 1) throw new Error("Unsupported settings version.");
  const allowed = allowPrivate ? ["version", "style", "content", "image"] : ["version", "style"];
  allowed.push("builtinLogo");
  if (("builtinLogo" in data && data.builtinLogo !== "dalma")
      || !Object.keys(data).every(key => allowed.includes(key)) || !matches(data.style, schema)
      || data.style.checked["solid-mode"] === data.style.checked["linear-mode"]
      || ("content" in data && (typeof data.content !== "string" || data.content.length > 100000))
      || ("image" in data && (typeof data.image !== "string" || data.image.length > 6666700
        || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data.image)))) {
    throw new Error("Invalid settings.");
  }
  return data;
}

// A missing payload or image leaves the current private value intact.
export function withSettings(current, data, asset = current.logo.asset) {
  return {
    ...data.style,
    values: { ...data.style.values, content: data.content ?? current.values.content },
    logo: { ...data.style.logo, asset },
  };
}

export function styleHash(state) {
  return "#style=" + btoa(JSON.stringify(portable(state))).replaceAll("+", "-").replaceAll("/", "_");
}

export function readHash(hash) {
  if (hash.length > 4096 || !hash.startsWith("#style=")) throw new Error("Invalid style link.");
  return parseSettings(atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/")));
}
