import { makeWebCode } from "./javascript.mjs";
import { makeAndroidCode } from "./kotlin.mjs";
import { makeAndroidViewCode } from "./android-view.mjs";
import { makeComposeCode } from "./compose.mjs";
import { makeSwiftCode } from "./swift.mjs";

export function generateExample(platform, config) {
  switch (platform) {
    case "web":
      return {
        language: "JavaScript",
        code: makeWebCode(config),
        note: config.output.format === "png" ? "Install styled-qr-kmp-web and run in a browser ES module with Canvas support."
          : "Install styled-qr-kmp-web to use this example.",
      };
    case "android":
      return {
        language: "Kotlin",
        code: makeAndroidCode(config),
        note: "Use the qrcode-core dependency for this Kotlin SVG example.",
      };
    case "android-view":
      return {
        language: "XML + Kotlin",
        code: makeAndroidViewCode(config),
        note: "Add qrcode-android-view. The Kotlin section runs inside an Activity.",
      };
    case "compose":
      return {
        language: "Kotlin · Compose",
        code: makeComposeCode(config),
        note: "Add qrcode-compose to use the Compose adapter.",
      };
    case "ios":
      return {
        language: "Swift",
        code: makeSwiftCode(config),
        note: "Add StyledQrKmp.xcframework to your Xcode target.",
      };
    default:
      return { language: "", code: "", note: "Select a supported platform." };
  }
}
