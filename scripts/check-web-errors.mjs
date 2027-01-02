import assert from "node:assert/strict";
import {
  StyledQrExportOptions, StyledQrLogoOptions, StyledQrOptions,
  renderStyledQrSvg, renderStyledQrSvgForExport,
} from "dalma-qr";

const options = new StyledQrOptions();
const render = (content = "test") => renderStyledQrSvg(content, options);

function failure(result, code) {
  assert.equal(result.isSuccess, false);
  assert.equal(result.isEmpty, false);
  assert.ok(result.svg == null);
  assert.equal(result.error?.code, code);
  assert.ok(result.error.message.length > 0);
}

function success(result) {
  assert.equal(result.isSuccess, true);
  assert.equal(result.isEmpty, false);
  assert.ok(result.error == null);
  assert.match(result.svg, /<svg\b/);
}

success(render());
const empty = render("  ");
assert.equal(empty.isEmpty, true);
assert.equal(empty.isSuccess, false);
assert.ok(empty.error == null && empty.svg == null);

options.moduleScale = 0;
failure(render("  "), "InvalidStyle");
options.moduleScale = 1;
failure(render("a".repeat(5000)), "PayloadTooLong");
failure(renderStyledQrSvgForExport("test", new StyledQrExportOptions(1), options),
  "InvalidRenderParameters");
success(renderStyledQrSvgForExport("test", new StyledQrExportOptions(512), options));

options.errorCorrection = "L";
options.logoDataUri = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const logo = new StyledQrLogoOptions();
options.logo = logo;
logo.sizeFraction = 0.95;
failure(render(), "InvalidStyle");
logo.sizeFraction = 0.25;
logo.paddingFraction = 0.04;
const payload = "a".repeat(100);
failure(render(payload), "LogoValidationFailed");
options.logoDataUri = null;
options.logo = null;
success(render(payload));
console.log("Web SVG empty, validation priority, error codes and recovery: PASS");
