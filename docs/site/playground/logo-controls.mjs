const formats = ["image/png", "image/jpeg", "image/webp"];

const maxSide = 2048;
export const logoLimitMessage = "Use a PNG, JPEG or WebP up to 5 MB and 2048 px per side.";

function checkSize(width, height) {
  if (width > maxSide || height > maxSide) throw new RangeError(logoLimitMessage);
  if (!(width > 0 && height > 0)) throw new Error("Invalid logo dimensions");
}

// Read the encoded canvas before handing any user image to the browser decoder.
function checkHeader(raw, type) {
  const byte = i => raw.charCodeAt(i);
  const be16 = i => byte(i) * 256 + byte(i + 1);
  const be32 = i => be16(i) * 65536 + be16(i + 2);
  const le24 = i => byte(i) + byte(i + 1) * 256 + byte(i + 2) * 65536;
  if (type === "png" && raw.startsWith("\x89PNG\r\n\x1a\n") && raw.slice(12, 16) === "IHDR") {
    return checkSize(be32(16), be32(20));
  }
  if (type === "jpeg" && raw.startsWith("\xff\xd8")) {
    let i = 2;
    while (i < raw.length && byte(i) === 255) {
      while (byte(i) === 255) i++;
      const marker = byte(i++);
      if (marker === 0xda || marker === 0xd9) break;
      const length = be16(i);
      if (!(length >= 2 && i + length <= raw.length)) break;
      // Start of frame markers, excluding DHT, JPG and DAC.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        if (length < 8) break;
        return checkSize(be16(i + 5), be16(i + 3));
      }
      i += length;
    }
  }
  if (type === "webp" && raw.startsWith("RIFF") && raw.slice(8, 12) === "WEBP") {
    const chunk = raw.slice(12, 16);
    if (chunk === "VP8X") return checkSize(le24(24) + 1, le24(27) + 1);
    if (chunk === "VP8L" && byte(20) === 0x2f && raw.length >= 25) {
      const bits = le24(21) + byte(24) * 16777216;
      return checkSize((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
    if (chunk === "VP8 " && raw.length >= 30 && raw.slice(23, 26) === "\x9d\x01\x2a") {
      return checkSize(byte(26) + (byte(27) & 63) * 256, byte(28) + (byte(29) & 63) * 256);
    }
  }
  throw new Error("Invalid logo header");
}

export async function decodeLogo(uri, name = "Imported logo") {
  const raw = atob(uri.split(",")[1]);
  if (raw.length > 5_000_000) throw new RangeError(logoLimitMessage);
  checkHeader(raw, uri.slice(11, uri.indexOf(";")));
  const image = new Image();
  image.src = uri;
  await image.decode();
  checkSize(image.naturalWidth, image.naturalHeight);
  return identifyLogo({ dataUri: uri, name, demo: false,
    dimensions: `${image.naturalWidth} × ${image.naturalHeight} px` });
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

let dalma;
export function dalmaLogo() {
  // Resolve only the packaged asset, never a URL supplied by a style or file.
  dalma ??= fetch("playground/logo.png").then(async response => {
    if (!response.ok) throw new Error("Missing Dalma logo");
    const image = new Image();
    image.src = await readImage(await response.blob());
    await image.decode();
    return Object.freeze({
      dataUri: image.src, name: "Dalma QR", demo: true,
      dimensions: `${image.naturalWidth} × ${image.naturalHeight} px`,
    });
  }).catch(error => {
    dalma = null;
    throw error;
  });
  return dalma;
}

export async function identifyLogo(asset) {
  if (!asset.dataUri.startsWith("data:image/png;base64,")) return asset;
  const original = await dalmaLogo().catch(() => null);
  return original?.dataUri === asset.dataUri ? original : asset;
}

export function createLogoControls(document, refresh, slide = refresh) {
  const get = id => document.querySelector("#logo-" + id);
  const file = get("file");
  const drop = get("drop");
  const size = get("size");
  const padding = get("padding");
  const radius = get("radius");
  const opacity = get("opacity");
  const color = get("color");
  const hex = get("hex");
  let backgroundHex = null;
  const shapes = get("shapes").children;
  let shape = "rounded-square";
  let dataUri = null;
  let revision = 0;

  function updateLabels() {
    get("size-label").textContent = size.value + "%";
    get("padding-label").textContent = padding.value + "%";
    get("radius-row").hidden = shape !== "rounded-square";
    get("radius-label").textContent = radius.value + "%";
    get("opacity-label").textContent = opacity.value + "%";
    get("opacity-note").hidden = Number(opacity.value) === 100;
    for (const button of shapes) button.setAttribute("aria-pressed", String(button.value === shape));
  }

  function sync() {
    updateLabels();
    refresh();
  }

  function setColor(value) {
    backgroundHex = value;
    color.value = value ?? "#ffffff";
    hex.value = value?.toUpperCase() ?? "";
    get("color-error").hidden = true;
    hex.setAttribute("aria-invalid", "false");
  }

  let asset = null;
  function setAsset(value) {
    asset = value;
    dataUri = asset?.dataUri ?? null;
    if (asset) get("thumb").src = dataUri;
    else get("thumb").removeAttribute("src");
    get("name").textContent = asset?.name ?? "";
    get("dimensions").textContent = asset?.dimensions ?? "";
    get("message").textContent = "";
    get("selected").hidden = get("settings").hidden = get("remove").hidden = !asset;
    get("empty").hidden = !!asset;
    get("demo").hidden = asset?.demo ?? false;
    get("choose").textContent = asset ? "Replace image" : "Choose image";
  }

  function reset() {
    revision++;
    setAsset(null);
    radius.value = "18";
    opacity.value = "100";
    setColor(null);
    size.value = "16";
    padding.value = "2";
    shape = "rounded-square";
    updateLabels();
  }

  async function load(imageFile) {
    const request = ++revision;
    get("message").textContent = "Loading image…";
    let asset;
    try {
      if (imageFile) {
        if (!formats.includes(imageFile.type) || imageFile.size > 5_000_000) throw new Error("Invalid logo file");
        asset = await decodeLogo(await readImage(imageFile), imageFile.name);
      } else {
        asset = await dalmaLogo();
      }
    } catch {
      if (request === revision) get("message").textContent = logoLimitMessage;
      return;
    }
    // A newer selection or reset takes precedence over a slow decode.
    if (request !== revision) return;
    setAsset(asset);
    sync();
  }

  get("demo").addEventListener("click", () => load(null));
  get("choose").addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    if (file.files.length) load(file.files[0]);
    file.value = "";
  });
  drop.addEventListener("dragover", event => {
    event.preventDefault();
    drop.classList.add("over");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", event => {
    event.preventDefault();
    drop.classList.remove("over");
    if (event.dataTransfer.files.length) load(event.dataTransfer.files[0]);
  });
  for (const button of shapes) button.addEventListener("click", () => {
    shape = button.value;
    sync();
  });
  get("inherit").addEventListener("click", () => {
    setColor(null);
    sync();
  });
  color.addEventListener("input", () => {
    setColor(color.value);
    sync();
  });
  hex.addEventListener("input", () => {
    const value = hex.value.trim().replace(/^#/, "");
    if (!/^[a-f0-9]{6}$/i.test(value)) {
      hex.setAttribute("aria-invalid", "true");
      get("color-error").hidden = false;
      return;
    }
    setColor("#" + value.toLowerCase());
    sync();
  });
  hex.addEventListener("blur", () => setColor(backgroundHex));
  for (const control of [radius, opacity, size, padding]) {
    control.addEventListener("input", () => {
      updateLabels();
      slide();
    });
  }
  get("remove").addEventListener("click", () => { reset(); refresh(); });
  get("reset").addEventListener("click", () => { reset(); refresh(); });
  document.querySelector("#reset").addEventListener("click", reset);
  const read = () => dataUri === null ? null : {
    dataUri, sizeFraction: size.value / 100, paddingFraction: padding.value / 100, backgroundShape: shape,
    backgroundHex,
    backgroundAlpha: Math.round(opacity.value * 255 / 100),
    cornerRadiusFraction: shape === "rounded-square" ? radius.value / 100 : null,
  };
  return {
    read,
    snapshot: () => ({
      asset, shape, backgroundHex, size: size.value, padding: padding.value,
      radius: radius.value, opacity: opacity.value,
    }),
    restore(state) {
      revision++;
      if (asset !== state.asset) setAsset(state.asset);
      get("message").textContent = "";
      shape = state.shape;
      size.value = state.size;
      padding.value = state.padding;
      radius.value = state.radius;
      opacity.value = state.opacity;
      setColor(state.backgroundHex);
      updateLabels();
    },
  };
}
