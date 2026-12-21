import { kotlinString } from "./escaping.mjs";
import { finderImports, kotlinStyle } from "./kotlin-style.mjs";

export function makeAndroidCode(config) {
  const lines = [
    "import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator",
    "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
    ...finderImports(config),
    ...(config.modules.functionPatternStyle === null ? [] : [
      "import io.github.eugeneponomarev.styledqr.render.QrFunctionPatternStyle",
    ]),
    "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
    "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
    "import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer",
    "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
    "",
    `val content = ${kotlinString(config.content)}`,
    "",
    ...kotlinStyle(config),
    "",
    "val svg = if (content.isBlank()) {",
    "    null",
    "} else {",
    "    val qrCode = QrCodeGenerator.encodeText(",
    "        text = content,",
    `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
    "    )",
    config.logo
      ? "    SvgQrRenderer.render(qrCode, style, logoDataUri = logoDataUri)"
      : "    SvgQrRenderer.render(qrCode, style)",
    "}",
  ];

  if (config.logo) {
    const body = lines.splice(lines.indexOf("") + 1);
    lines.push(
      "fun renderWithLogo(logoDataUri: String): String? {",
      ...body.map(line => line ? "    " + line : ""),
      "    return svg",
      "}",
    );
  }
  return lines.join("\n");
}
