import { kotlinString } from "./escaping.mjs";
import { finderImports, kotlinStyle } from "./kotlin-style.mjs";

export function makeAndroidCode(config) {
  const styleName = config.logo ? "makeLogoQrStyle" : "makeQrStyle";
  return [
    "import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator",
    "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
    ...finderImports(config),
    ...(config.modules.functionPatternStyle === null ? [] : [
      "import io.github.eugeneponomarev.styledqr.render.QrFunctionPatternStyle",
    ]),
    "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
    "import io.github.eugeneponomarev.styledqr.render.QrStyle",
    "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
    "import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer",
    "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
    "",
    `private fun ${styleName}(): QrStyle {`,
    ...kotlinStyle(config, "    "),
    "    return style",
    "}",
    "",
    config.logo ? "fun renderWithLogo(logoDataUri: String): String? {" : "fun renderQr(): String? {",
    `    val content = ${kotlinString(config.content)}`,
    "    if (content.isBlank()) return null",
    `    val style = ${styleName}()`,
    "    val qrCode = QrCodeGenerator.encodeText(",
    "        text = content,",
    `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
    "    )",
    config.logo
      ? "    return SvgQrRenderer.render(qrCode, style, logoDataUri = logoDataUri)"
      : "    return SvgQrRenderer.render(qrCode, style)",
    "}",
  ].join("\n");
}
