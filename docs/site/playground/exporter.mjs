export function browserDownload(document) {
  return (href, filename) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = filename;
    link.click();
  };
}

function saveSvg(svg, save) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    save(url, "styled-qr.svg");
  } finally {
    // Give the browser time to start reading the object URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// Each Builder owns its pending request. Editing the QR invalidates it;
// switching the code example does not change the requested download.
export function createExporter(adapter, renderPng, save) {
  let pending = null;

  async function download(config, svg) {
    if (!svg || pending) return null;
    const { output } = config;
    const request = {};
    pending = request;
    try {
      if (output.format === "svg") {
        saveSvg(svg, save);
        return { failed: false, message: "" };
      }
      const result = await renderPng(config.content, adapter.raster(output), adapter.style(config));
      if (pending !== request) return null;
      if (result.error || !result.dataUri) {
        throw new Error(result.error?.message || "No image returned.");
      }
      save(result.dataUri, `styled-qr-${output.sizePx}.png`);
      return { failed: false, message: "PNG ready. Test the downloaded image on your target devices." };
    } catch (error) {
      if (pending !== request) return null;
      const hint = output.format === "png" ? " Try another size or SVG." : "";
      return {
        failed: true,
        message: `${output.format.toUpperCase()} export failed: ${error.message || error}.${hint}`,
      };
    } finally {
      if (pending === request) pending = null;
    }
  }

  return { download, invalidate() { pending = null; } };
}
