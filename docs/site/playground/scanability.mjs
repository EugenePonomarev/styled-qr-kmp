import { PNG_SIZES, withOutput } from "./config.mjs";

function unavailable(details, issues = details) {
  return { details, issues, metrics: "", density: "" };
}

// A new preview gets a new cache. Only the five output choices can share it.
export function createChecks(config, adapter, analyze) {
  const results = new Map();

  function measure(size) {
    if (results.has(size)) return results.get(size);
    try {
      const options = adapter.scanability(withOutput(config, size));
      const result = analyze(config.content, options);
      if (result.report) results.set(size, result);
      return result;
    } catch {
      return null;
    }
  }

  return function describe(output, expanded) {
    const result = measure(output.sizePx);
    if (result?.error) {
      return unavailable(`Analysis unavailable: ${result.error.code}: ${result.error.message}`);
    }
    if (result?.isEmpty) return unavailable("Enter content to run scanability checks.", "");
    if (!result?.report) return unavailable("Scanability analysis is unavailable.");

    const report = result.report;
    const issues = [...report.errors, ...report.warnings]
      .map(issue => issue.message).join(" ");
    const lines = [report.isRenderable
      ? "No errors found in the checks performed."
      : "The checks found errors."];
    for (const issue of report.errors) {
      lines.push(`Error: ${issue.code} — ${issue.message}`);
    }
    for (const issue of report.warnings) {
      lines.push(`Warning: ${issue.code} — ${issue.message}`);
    }
    const measurements = report.measurements;
    lines.push(`QR version: ${measurements.version} (${measurements.matrixModules} × ${measurements.matrixModules} modules)`);
    lines.push(`Quiet zone: ${measurements.quietZoneModules} modules per side`);
    if (measurements.quietZoneModules < 4) {
      lines.push("Builder tip: Leave at least 4 modules of clear space on each side.");
    }
    lines.push(`Error correction: ${measurements.errorCorrection}`);
    if (measurements.errorCorrection !== config.errorCorrection) {
      lines.push(`Requested minimum: ${config.errorCorrection}. Spare capacity allowed stronger correction.`);
    }
    const contrast = measurements.minContrastRatio;
    const metrics = [
      `${measurements.matrixModules} × ${measurements.matrixModules} modules`,
      contrast == null ? "Contrast unavailable" : `Contrast ${contrast.toFixed(2)}:1`,
      `Correction ${measurements.errorCorrection}`,
    ].join(" · ");
    lines.push(contrast == null
      ? "Contrast: unavailable"
      : `Minimum contrast: ${contrast.toFixed(2)}:1`);
    lines.push(output.format === "png"
      ? `Pixels per module: ${measurements.pixelsPerModule ?? "unavailable"}`
      : "Pixels per module: unavailable for SVG without an output size");
    const values = expanded ? PNG_SIZES.map(size => {
      const pixels = measure(size)?.report?.measurements.pixelsPerModule;
      return `${size} px → ${pixels ?? "—"}`;
    }) : [];
    return {
      metrics,
      issues,
      details: lines.join("\n"),
      density: expanded ? "PNG pixels per module · " + values.join(" · ") : "",
    };
  };
}
