// Keep the preview scalable regardless of the selected download format.
export function renderPreview(config, adapter, renderSvg) {
  try {
    const { error, isEmpty, svg } = renderSvg(config.content, adapter.style(config));
    if (error) return { svg: null, message: `${error.code}: ${error.message}`, failed: true };
    if (isEmpty) return { svg: null, message: "Enter content to generate a QR code.", failed: false };
    if (!svg) throw new Error("No SVG returned.");
    return {
      svg,
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      message: "",
      failed: false,
    };
  } catch (error) {
    return { svg: null, message: `Preview failed: ${error.message || error}`, failed: true };
  }
}
