import { hasVersionBounds } from "./kotlin-style.mjs";
import { makeWebCode } from "./javascript.mjs";
import { makeAndroidCode } from "./kotlin.mjs";
import { makeAndroidViewCode } from "./android-view.mjs";
import { makeComposeCode } from "./compose.mjs";
import { makeSwiftCode } from "./swift.mjs";

export function generateExample(platform, config) {
  const example = platformExample(platform, config);
  if (config.output?.format === "png") {
    const sizing = {
      android: "Kotlin Core returns SVG.",
      "android-view": "The Android view measures 240 dp.",
      compose: "The Compose example uses 240 dp.",
      ios: "UIKit uses 240 points at the screen scale.",
      swiftui: "SwiftUI uses 240 points at the screen scale.",
    };
    if (typeof sizing[platform] === "string") {
      example.note += ` The ${config.output.sizePx} px setting controls PNG export. ${sizing[platform]}`;
    }
  }
  if (config.logo) {
    const hints = {
      web: "Call renderWithLogo with a base64 image data URI.",
      typescript: "Call renderWithLogo with a base64 image data URI.",
      android: "Pass a base64 image data URI to renderWithLogo.",
      "android-view": "Call showQr with your Bitmap after setContentView.",
      compose: "Pass your logo as an Android Bitmap.",
      ios: "Pass your logo as a UIImage.",
      swiftui: "Pass your logo as a UIImage.",
    };
    if (hints[platform]) example.note += " " + hints[platform];
  }
  return example;
}

function platformExample(platform, config) {
  switch (platform) {
    case "typescript":
      return {
        language: "TypeScript",
        code: makeWebCode(config, { typed: true }),
        note: "Install dalma-qr. Compile as an ES module with DOM types and run in a browser.",
      };
    case "web":
      return {
        language: "JavaScript",
        code: makeWebCode(config),
        note: config.output.format === "png" ? "Install dalma-qr and run in a browser ES module with Canvas support."
          : "Install dalma-qr to use this example.",
      };
    case "android":
      return {
        language: "Kotlin",
        code: makeAndroidCode(config),
        note: config.logo ? "Add dalma-qr-core for SVG rendering."
          : "Add dalma-qr-core and call renderQr() to get the SVG. Blank input returns null.",
      };
    case "android-view":
      return {
        language: "XML + Kotlin",
        code: makeAndroidViewCode(config),
        note: hasVersionBounds(config)
          ? "Add dalma-qr-android-view. Use ImageView in your Activity to preserve QR version bounds."
          : "Add dalma-qr-android-view. The Kotlin section runs inside an Activity.",
      };
    case "compose":
      return {
        language: "Kotlin · Compose",
        code: makeComposeCode(config),
        note: hasVersionBounds(config)
          ? "Add dalma-qr-compose. AndroidView displays a bitmap with the selected QR version bounds."
          : "Add dalma-qr-compose to use the Compose adapter.",
      };
    case "swiftui":
      return {
        language: "Swift · SwiftUI",
        code: makeSwiftCode(config, { swiftUI: true }),
        note: "Add DalmaQR.xcframework to your iOS target. Render once per configuration and pass the result to QrCodeView.",
      };
    case "ios":
      return {
        language: "Swift · UIKit",
        code: makeSwiftCode(config),
        note: "Add DalmaQR.xcframework to your Xcode target.",
      };
    default:
      return { language: "", code: "", note: "Select a supported platform." };
  }
}
