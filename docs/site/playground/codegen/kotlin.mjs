import { kotlinString } from "./escaping.mjs";
import { kotlinStyle } from "./kotlin-style.mjs";

export function makeAndroidCode(config) {
  const lines = [
    "import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator",
    "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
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
    "    SvgQrRenderer.render(qrCode, style)",
    "}",
  ];

  return lines.join("\n");
}
