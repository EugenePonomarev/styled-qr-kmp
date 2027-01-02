import { PNG_SIZES, withOutput } from "./config.mjs";
import { effectiveModuleShape } from "./module-controls.mjs";

function unavailable(details, issues = details, state = "Unavailable") {
  return { state, details, issues, metrics: "", density: "" };
}

// Keep the renderer's diagnostics, shortening only numeric contrast ratios.
export function diagnosticText(message) {
  return message.replace(/\b(\d+\.\d{3,}):1/g, (_, raw) => {
    const value = Number(raw);
    const rounded = value.toFixed(2);
    return value < 4.5 && rounded === "4.50" ? "< 4.50:1" : rounded + ":1";
  });
}

function contrastText({ minContrastRatio, contrastMargin }) {
  if (minContrastRatio == null) return null;
  const rounded = minContrastRatio.toFixed(2);
  // Preserve the side of the engine's threshold even when rounding hides a shortfall.
  if (contrastMargin < 0 && rounded === (minContrastRatio - contrastMargin).toFixed(2)) {
    return "< " + rounded + ":1";
  }
  return rounded + ":1";
}

function guidance(issue, contrast, measurements) {
  if (issue.code === "LOW_CONTRAST" && contrast && measurements.contrastMargin != null) {
    const minimum = measurements.minContrastRatio - measurements.contrastMargin;
    return `Low contrast (${contrast}). Aim for at least ${Number(minimum.toFixed(2))}:1. Try a darker foreground or a lighter background.`;
  }
  if (issue.code === "CONTRAST_INDETERMINATE_TRANSPARENCY") {
    return "Contrast depends on the final background. Test the exported code on its intended surface.";
  }
  return diagnosticText(issue.message);
}

function logoBudget({ errors, measurements }) {
  const used = measurements.logoAffectedCodewordsInMostLoadedBlock;
  const limit = measurements.logoAllowedCodewordsPerBlock;
  const remaining = measurements.remainingLogoCodewordHeadroom;
  const failure = errors.find(issue => issue.code.startsWith("LOGO_"));
  const advice = {
    LOGO_AREA_DOES_NOT_FIT: "The logo does not fit. Reduce the size or padding.",
    LOGO_OVERLAPS_FUNCTION_PATTERN: "The logo covers a function pattern. Reduce the size or padding, or remove the logo.",
    LOGO_NO_CORRECTION_BUDGET: "No correction budget is available. Try higher error correction or remove the logo.",
    LOGO_EXCEEDS_RS_BUDGET: "Reduce the size or padding to stay within the correction limit.",
  }[failure?.code];
  const measured = used != null && limit > 0 && remaining != null;
  if (!measured) return { advice: advice ?? "Logo impact unavailable.", error: Boolean(failure) };

  const margin = remaining < 0 ? `${-remaining} over the limit` : `${remaining} remaining`;
  const tip = advice ?? (remaining === 0
    ? "Reduce the size or padding to leave room for damage."
    : "Test the exported code on your target devices.");
  return {
    used, limit, error: Boolean(failure) || remaining < 0,
    advice: `Most affected block · ${margin}. ${tip}`,
  };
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
      const message = diagnosticText(result.error.message);
      return unavailable(`${result.error.code}: ${message}`, message, "Error");
    }
    if (result?.isEmpty) return unavailable("Enter content to run scanability checks.", "");
    if (!result?.report) return unavailable("Scanability analysis is unavailable.");

    const report = result.report;
    const measurements = report.measurements;
    const contrast = contrastText(measurements);
    const errors = report.errors.length > 0 || !report.isRenderable;
    const smallMargin = measurements.quietZoneModules < 4;
    const messages = [...report.errors, ...report.warnings]
      .map(issue => guidance(issue, contrast, measurements));
    if (smallMargin) messages.push("Leave at least 4 clear modules on each side.");
    // Builder heuristic for integer PNG exports. This is not a decoder limit.
    const pixels = measurements.pixelsPerModule;
    const targetPitch = 3;
    const lowResolution = !errors && output.format === "png" && pixels > 0 && pixels < targetPitch;
    if (lowResolution) {
      // IntegerModules includes both margins. Avoid extra analyses in compact mode.
      const modules = measurements.matrixModules + 2 * measurements.quietZoneModules;
      const size = PNG_SIZES.find(px => px > output.sizePx && px >= modules * targetPitch);
      const advice = size
        ? `Try ${size} px (${Math.floor(size / modules)} px per module).`
        : `No PNG preset reaches ${targetPitch} px per module. Try SVG or reduce the module count.`;
      messages.push(`This PNG has only ${pixels} px per module. ${advice} Test at the intended display or print size.`);
    }
    const diamond = !errors && effectiveModuleShape(config.themeId, config.modules.shape) === "diamond";
    if (diamond) {
      messages.push("Diamond modules can be harder to scan. Try square modules if detection is slow, then test at the intended size.");
    }
    // Inherited diamonds already have module guidance. Explicit finder overrides
    // can also be selected independently on a non-diamond design.
    if (!errors) {
      const frame = config.finders.outer.shape === "diamond";
      const center = config.finders.center.shape === "diamond";
      if (frame || center) {
        const layer = frame && center ? "frame and center" : frame ? "frame" : "center";
        messages.push(`Diamond finder ${layer}: test scanning on your target devices. If detection is slow, try square finder shapes.`);
      }
    }
    const state = errors ? "Error" : messages.length ? "Warning" : contrast === null ? "Unavailable" : "Passed";
    const lines = [];
    if (state === "Passed") lines.push("No errors found in the checks performed.");
    for (const issue of report.errors) lines.push(`Error: ${issue.code}`);
    for (const issue of report.warnings) lines.push(`Warning: ${issue.code}`);
    if (lowResolution) lines.push("Builder tip: Low PNG resolution can make individual modules harder to distinguish.");
    if (diamond) {
      const tip = output.format === "png"
        ? "A larger PNG can improve resolution, but it keeps the same module shape."
        : "Test the SVG at its final display or print size.";
      lines.push(`Builder tip: These checks do not decode the image. ${tip}`);
    }
    lines.push(`QR version: ${measurements.version} (${measurements.matrixModules} × ${measurements.matrixModules} modules)`);
    lines.push(`Quiet zone: ${measurements.quietZoneModules} modules per side`);
    if (measurements.quietZoneModules < 4) {
      lines.push("Builder tip: Leave at least 4 modules of clear space on each side.");
    }
    lines.push(`Error correction: ${measurements.errorCorrection}`);
    if (measurements.errorCorrection !== config.errorCorrection) {
      lines.push(`Requested minimum: ${config.errorCorrection}. Spare capacity allowed stronger correction.`);
    }
    if (config.logo && measurements.logoAllowedCodewordsPerBlock != null) {
      lines.push(`Logo codewords in most affected block: ${measurements.logoAffectedCodewordsInMostLoadedBlock} of ${measurements.logoAllowedCodewordsPerBlock}`);
      const remaining = measurements.remainingLogoCodewordHeadroom;
      if (remaining != null) lines.push(remaining < 0
        ? `Logo codewords over budget: ${-remaining}`
        : `Remaining logo codeword budget: ${remaining}`);
    }
    const metrics = [
      `${measurements.matrixModules} × ${measurements.matrixModules} modules`,
      contrast == null ? "Contrast unavailable" : `Contrast ${contrast}`,
      `Correction ${measurements.errorCorrection}`,
    ].join(" · ");
    lines.push(contrast == null
      ? "Contrast: unavailable"
      : `Minimum contrast: ${contrast}`);
    lines.push(output.format === "png"
      ? `Pixels per module: ${measurements.pixelsPerModule ?? "unavailable"}`
      : "Pixels per module: unavailable for SVG without an output size");
    const values = expanded ? PNG_SIZES.map(size => {
      const pixels = measure(size)?.report?.measurements.pixelsPerModule;
      return { size, pixels };
    }) : [];
    return {
      metrics,
      measurements,
      contrast,
      sizes: values,
      logoBudget: config.logo ? logoBudget(report) : null,
      state,
      issues: messages.join(" "),
      details: lines.join("\n"),
      density: expanded ? "PNG pixels per module · " + values.map(
        ({ size, pixels }) => `${size} px → ${pixels ?? "—"}`,
      ).join(" · ") : "",
    };
  };
}

function marginText(value) {
  if (value == null) return "—";
  if (value === 0) return "0.00";
  if (Math.abs(value) < 0.005) return value < 0 ? "−0.01 to 0" : "0 to +0.01";
  return (value > 0 ? "+" : "−") + Math.abs(value).toFixed(2);
}

export function renderMeasurements(document, container, report, config) {
  container.replaceChildren();
  const { measurements: m, contrast, sizes, logoBudget } = report;
  if (!m) {
    container.textContent = report.details;
    return;
  }

  function add(parent, tag, text = "", className = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function section(title, subtitle) {
    const group = add(container, "section");
    const heading = add(group, "h3", title);
    if (subtitle) add(heading, "small", subtitle);
    return group;
  }

  function row(group, label, value, caution = false) {
    const line = add(group, "div", "", caution ? "reading caution" : "reading");
    add(line, "span", label);
    add(line, "b", value);
  }

  const qr = section("QR structure");
  row(qr, "Version", m.version);
  row(qr, "Matrix", `${m.matrixModules} × ${m.matrixModules}`);
  row(qr, "Correction", m.errorCorrection === config.errorCorrection
    ? m.errorCorrection : `${m.errorCorrection} (min ${config.errorCorrection})`);
  row(qr, "Quiet zone", `${m.quietZoneModules} modules`, m.quietZoneModules < 4);

  const colors = section("Contrast");
  const gap = m.contrastMargin;
  const required = gap == null || m.minContrastRatio == null
    ? "—" : Number((m.minContrastRatio - gap).toFixed(2)) + ":1";
  row(colors, "Minimum", contrast ?? "Unavailable", gap < 0);
  row(colors, "Required", required);
  row(colors, "Margin", marginText(gap), gap < 0);
  if (gap == null) add(colors, "small", "Test on the intended surface.");

  const png = section("PNG export", "Pixels per module");
  const grid = add(png, "div", "", "px-grid");
  for (const { size, pixels } of sizes) {
    const selected = config.output.sizePx === size;
    const cell = add(grid, "div", "", selected ? "selected" : "");
    if (selected) cell.setAttribute("aria-current", "true");
    add(cell, "span", size + " px");
    add(cell, "b", pixels ?? "—");
  }

  if (logoBudget) {
    const { used, limit, error, advice } = logoBudget;
    const logo = section("Logo impact", limit ? `${used} / ${limit} codewords` : "");
    if (limit) {
      const bar = add(logo, "progress", "", error ? "over" : "");
      bar.max = limit;
      bar.value = Math.min(used, limit);
      bar.setAttribute("aria-label", "Codewords in the most affected block");
    }
    add(logo, "small", advice);
  }
}
