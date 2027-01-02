import { kotlinString } from "./escaping.mjs";
import { bitmapResult, finderImports, hasVersionBounds, kotlinStyle } from "./kotlin-style.mjs";

export function makeComposeCode(config) {
  const bounded = hasVersionBounds(config);
  return [
    "import androidx.compose.runtime.Composable",
    "import androidx.compose.foundation.layout.size",
    "import androidx.compose.ui.Modifier",
    "import androidx.compose.ui.unit.dp",
    ...(bounded ? [
      "import androidx.compose.runtime.remember",
      "import androidx.compose.ui.platform.LocalDensity",
      "import androidx.compose.ui.viewinterop.AndroidView",
    ] : ["import io.github.eugeneponomarev.dalmaqr.compose.StyledQrCode"]),
    "import io.github.eugeneponomarev.dalmaqr.core.QrErrorCorrectionLevel",
    ...finderImports(config),
    ...(config.modules.functionPatternStyle === null ? [] : [
      "import io.github.eugeneponomarev.dalmaqr.render.QrFunctionPatternStyle",
    ]),
    "import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape",
    "import io.github.eugeneponomarev.dalmaqr.render.QrStyleConfiguration",
    "import io.github.eugeneponomarev.dalmaqr.theme.QrThemes",
    "",
    "@Composable",
    config.logo ? "fun QrExample(logo: android.graphics.Bitmap) {" : "fun QrExample() {",
    ...(bounded ? [
      "    val sizePx = with(LocalDensity.current) { 240.dp.roundToPx() }",
      `    val result = remember(sizePx${config.logo ? ", logo" : ""}) {`,
      ...bitmapResult(config, "        "),
      "    }",
      "    val bitmap = result.bitmap ?: return // Handle result.error or empty input here.",
      "    AndroidView(",
      "        modifier = Modifier.size(240.dp),",
      '        factory = { android.widget.ImageView(it).apply { contentDescription = "QR code" } },',
      "        update = { it.setImageBitmap(bitmap) },",
      "    )",
    ] : [
      ...kotlinStyle(config, "    "),
      "",
      "    StyledQrCode(",
      `        content = ${kotlinString(config.content)},`,
      "        modifier = Modifier.size(240.dp),",
      `        errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
      "        style = style,",
      ...(config.logo ? ["        logo = logo,"] : []),
      "    )",
    ]),
    "}",
  ].join("\n");
}
