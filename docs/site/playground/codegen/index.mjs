import { makeWebCode } from "./javascript.mjs";
import { makeAndroidCode } from "./kotlin.mjs";
import { makeAndroidViewCode } from "./android-view.mjs";
import { makeComposeCode } from "./compose.mjs";
import { makeSwiftCode } from "./swift.mjs";

export function generateExample(platform, config) {
  const example = platformExample(platform, config);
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
        note: "Install styled-qr-kmp-web. Compile as an ES module with DOM types and run in a browser.",
      };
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
        note: config.logo ? "Add qrcode-core for SVG rendering."
          : "Add qrcode-core and call renderQr() to get the SVG. Blank input returns null.",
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
    case "swiftui":
      return {
        language: "Swift · SwiftUI",
        code: makeSwiftCode(config, { swiftUI: true }),
        note: "Add StyledQrKmp.xcframework to your iOS target. Render once per configuration and pass the result to QrCodeView.",
      };
    case "ios":
      return {
        language: "Swift · UIKit",
        code: makeSwiftCode(config),
        note: "Add StyledQrKmp.xcframework to your Xcode target.",
      };
    default:
      return { language: "", code: "", note: "Select a supported platform." };
  }
}
