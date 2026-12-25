// safety-demo.mjs - interactive contrast demo (progressive enhancement).
// Hidden by default; stays hidden if the engine fails to load. Static pair remains.
const root = document.getElementById("contrast-demo");
if (root) {
  try {
    const web = await import("../web/styled-qr-kmp-qrcode-web.mjs");
    initDemo(web, root);
  } catch { /* keep hidden; static pair remains */ }
}

function initDemo(web, root) {
  const { renderStyledQrSvg, analyzeStyledQrScanability, StyledQrOptions, StyledQrScanabilityOptions, StyledQrExportOptions } = web;
  const slider = root.querySelector("#demo-fg");
  const img = root.querySelector("#demo-qr");
  const verdict = root.querySelector("#demo-verdict");
  const content = "https://eugeneponomarev.github.io/styled-qr-kmp/";
  const gray = v => { const h = Math.round(v * 255 / 100).toString(16).padStart(2, "0"); return "#" + h + h + h; };
  function update() {
    const fg = gray(Number(slider.value));
    const opts = new StyledQrOptions();
    opts.themeId = "minimal"; opts.foregroundHex = fg; opts.backgroundHex = "#ffffff";
    const rendered = renderStyledQrSvg(content, opts);
    if (rendered.svg) img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(rendered.svg);
    const a = new StyledQrScanabilityOptions();
    a.style.themeId = "minimal"; a.style.foregroundHex = fg; a.style.backgroundHex = "#ffffff";
    a.output = new StyledQrExportOptions(220, "integer-modules");
    const res = analyzeStyledQrScanability(content, a);
    const low = res.report && res.report.warnings.some(w => w.code === "LOW_CONTRAST");
    verdict.textContent = low ? "Low contrast — scanning may fail." : "Contrast OK — scans reliably.";
  }
  let raf = 0;
  slider.addEventListener("input", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); });
  root.hidden = false;
  update();
}