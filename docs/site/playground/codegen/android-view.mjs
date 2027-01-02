import { kotlinString } from "./escaping.mjs";
import { bitmapResult, finderImports, hasVersionBounds, kotlinStyle } from "./kotlin-style.mjs";

export function makeAndroidViewCode(config) {
  const bounded = hasVersionBounds(config);
  return [
    "<!-- res/layout/activity_main.xml -->",
    bounded ? '<ImageView' : '<io.github.eugeneponomarev.dalmaqr.android.StyledQrView',
    '    xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:id="@+id/qrView"',
    '    android:layout_width="240dp"',
    '    android:layout_height="240dp" />',
    "",
    "// In your Activity, after setContentView(...):",
    bounded ? "// Imports: QrThemes, QrStyleConfiguration," : "// Imports: StyledQrView, QrThemes, QrStyleConfiguration,",
    config.modules.functionPatternStyle === null
      ? "// QrModuleShape and QrErrorCorrectionLevel."
      : "// QrModuleShape, QrFunctionPatternStyle and QrErrorCorrectionLevel.",
    ...finderImports(config).map(line => `// ${line}`),
    "",
    ...(config.logo ? ["fun showQr(logo: android.graphics.Bitmap) {"] : []),
    ...(bounded ? [
      "val qrView = findViewById<android.widget.ImageView>(R.id.qrView)",
      'qrView.contentDescription = "QR code"',
      "val sizePx = Math.round(240f * qrView.resources.displayMetrics.density)",
      "val result = run {",
      ...bitmapResult(config, "    "),
      "}",
      "qrView.setImageBitmap(result.bitmap)",
      'result.error?.let { android.util.Log.w("DalmaQR", it.message) }',
    ].map(line => config.logo ? "    " + line : line) : [
      ...kotlinStyle(config, config.logo ? "    " : ""),
      "",
      ...[
        "val qrView = findViewById<StyledQrView>(R.id.qrView)",
        "qrView.setQrCode(",
        `    content = ${kotlinString(config.content)},`,
        `    errorCorrection = QrErrorCorrectionLevel.${config.errorCorrection},`,
        "    style = style,",
        ...(config.logo ? ["    logo = logo,"] : []),
        ")",
      ].map(line => config.logo ? "    " + line : line),
    ]),
    ...(config.logo ? ["}"] : []),
  ].join("\n");
}
