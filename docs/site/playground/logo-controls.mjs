const formats = ["image/png", "image/jpeg", "image/webp"];

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function createLogoControls(document, refresh) {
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

  function sync() {
    get("size-label").textContent = size.value + "%";
    get("padding-label").textContent = padding.value + "%";
    get("radius-row").hidden = shape !== "rounded-square";
    get("radius-label").textContent = radius.value + "%";
    get("opacity-label").textContent = opacity.value + "%";
    get("opacity-note").hidden = Number(opacity.value) === 100;
    for (const button of shapes) button.setAttribute("aria-pressed", String(button.value === shape));
    refresh();
  }

  function setColor(value) {
    backgroundHex = value;
    color.value = value ?? "#ffffff";
    hex.value = value?.toUpperCase() ?? "";
    get("color-error").hidden = true;
    hex.setAttribute("aria-invalid", "false");
  }

  function reset() {
    revision++;
    dataUri = null;
    get("thumb").removeAttribute("src");
    get("name").textContent = get("dimensions").textContent = get("message").textContent = "";
    get("selected").hidden = get("settings").hidden = get("remove").hidden = true;
    get("empty").hidden = get("demo").hidden = false;
    get("choose").textContent = "Choose image";
    radius.value = "18";
    opacity.value = "100";
    setColor(null);
    size.value = "16";
    padding.value = "2";
    shape = "rounded-square";
    sync();
  }

  async function load(imageFile) {
    const request = ++revision;
    get("message").textContent = "Loading image…";
    const image = new Image();
    try {
      if (imageFile && (!formats.includes(imageFile.type) || imageFile.size > 5_000_000)) {
        throw new Error("Invalid logo file");
      }
      const source = imageFile ?? await fetch("playground/logo.png").then(response => response.blob());
      image.src = await readImage(source);
      await image.decode();
    } catch {
      if (request === revision) get("message").textContent = "Choose a valid PNG, JPEG or WebP up to 5 MB.";
      return;
    }
    // A newer selection or reset takes precedence over a slow decode.
    if (request !== revision) return;
    dataUri = image.src;
    get("message").textContent = "";
    get("thumb").src = dataUri;
    get("name").textContent = imageFile ? imageFile.name : "Dalma QR";
    get("dimensions").textContent = `${image.naturalWidth} × ${image.naturalHeight} px`;
    get("selected").hidden = get("settings").hidden = get("remove").hidden = false;
    get("empty").hidden = true;
    get("demo").hidden = !imageFile;
    get("choose").textContent = "Replace image";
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
  radius.addEventListener("input", sync);
  opacity.addEventListener("input", sync);
  size.addEventListener("input", sync);
  padding.addEventListener("input", sync);
  get("remove").addEventListener("click", reset);
  get("reset").addEventListener("click", reset);
  document.querySelector("#reset").addEventListener("click", reset);
  return () => dataUri === null ? null : {
    dataUri, sizeFraction: size.value / 100, paddingFraction: padding.value / 100, backgroundShape: shape,
    backgroundHex,
    backgroundAlpha: Math.round(opacity.value * 255 / 100),
    cornerRadiusFraction: shape === "rounded-square" ? radius.value / 100 : null,
  };
}
