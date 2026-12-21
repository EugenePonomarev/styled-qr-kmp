import { kotlinString } from "./escaping.mjs";
import { finderImports, kotlinStyle } from "./kotlin-style.mjs";

export function makeComposeCode(config) {
  return [
    "import androidx.compose.runtime.Composable",
    "import androidx.compose.foundation.layout.size",
    "import androidx.compose.ui.Modifier",
    "import androidx.compose.ui.unit.dp",
    "import io.github.eugeneponomarev.styledqr.compose.StyledQrCode",
    "import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel",
    ...finderImports(config),
    ...(config.modules.functionPatternStyle === null ? [] : [
      "import io.github.eugeneponomarev.styledqr.render.QrFunctionPatternStyle",
    ]),
    "import io.github.eugeneponomarev.styledqr.render.QrModuleShape",
    "import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration",
    "import io.github.eugeneponomarev.styledqr.theme.QrThemes",
    "",
    "@Composable",
    config.logo ? "fun QrExample(logo: android.graphics.Bitmap) {" : "fun QrExample() {",
    ...kotlinStyle(config, "    "),
    "",
    "    StyledQrCode(",
    `        content = ${kotlinString(config.content)},`,
    "        modifier = Modifier.size(240.dp),",
    `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
    "        style = style,",
    ...(config.logo ? ["        logo = logo,"] : []),
    "    )",
    "}",
  ].join("\n");
}
