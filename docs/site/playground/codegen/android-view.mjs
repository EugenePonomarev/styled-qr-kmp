import { kotlinString } from "./escaping.mjs";
import { finderImports, kotlinStyle } from "./kotlin-style.mjs";

export function makeAndroidViewCode(config) {
  return [
    "<!-- res/layout/activity_main.xml -->",
    '<io.github.eugeneponomarev.styledqr.android.StyledQrView',
    '    xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:id="@+id/qrView"',
    '    android:layout_width="240dp"',
    '    android:layout_height="240dp" />',
    "",
    "// In your Activity, after setContentView(...):",
    "// Imports: StyledQrView, QrThemes, QrStyleConfiguration,",
    config.modules.functionPatternStyle === null
      ? "// QrModuleShape and QrErrorCorrectionLevel."
      : "// QrModuleShape, QrFunctionPatternStyle and QrErrorCorrectionLevel.",
    ...finderImports(config).map(line => `// ${line}`),
    "",
    ...(config.logo ? ["fun showQr(logo: android.graphics.Bitmap) {"] : []),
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
    ...(config.logo ? ["}"] : []),
  ].join("\n");
}
