<!-- Generated from docs/templates/README.md.template. Change VERSION_NAME only in gradle.properties. -->

<a href="https://eugeneponomarev.github.io/dalma-qr/"><img src="docs/assets/hero.png" width="100%" alt="Dalma QR — Every spot in its place. Android, iOS and Web. Scan to explore the gallery and builder."></a>

**Dalma QR is an open-source QR code generator for Android, iOS and Web.**

Design a QR code with your brand colors and logo, then copy the code to recreate it in your app.
Check contrast and logo placement before exporting SVG or PNG. Your QR content stays on your device.

**[Open QR Builder](https://eugeneponomarev.github.io/dalma-qr/playground.html) · [Explore 18 examples](https://eugeneponomarev.github.io/dalma-qr/gallery.html) · [Add to your app](#add-it-to-your-app) · [Docs](https://eugeneponomarev.github.io/dalma-qr/getting-started.html)**

<p align="center">
  <a href="https://central.sonatype.com/artifact/io.github.eugeneponomarev/dalma-qr-core"><img alt="Maven Central" src="https://img.shields.io/maven-central/v/io.github.eugeneponomarev/dalma-qr-core"></a>
  <a href="https://www.npmjs.com/package/dalma-qr"><img alt="npm" src="https://img.shields.io/npm/v/dalma-qr"></a>
  <a href="https://github.com/EugenePonomarev/dalma-qr/releases"><img alt="Release tag" src="https://img.shields.io/github/v/tag/EugenePonomarev/dalma-qr?label=release"></a>
  <a href="https://github.com/EugenePonomarev/dalma-qr/actions/workflows/verify.yml"><img alt="Verify" src="https://github.com/EugenePonomarev/dalma-qr/actions/workflows/verify.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/EugenePonomarev/dalma-qr"></a>
</p>

## Add it to your app

[Jetpack Compose](#jetpack-compose-on-android) · [Android XML](https://eugeneponomarev.github.io/dalma-qr/getting-started.html#views) · [iOS](#ios) · [Web](#web) · [Kotlin/JVM](#generate-an-svg-in-kotlin) · [Migrate from Styled QR KMP](docs/migration.md)

### Jetpack Compose on Android

Add the Compose dependency from Maven Central to your app’s `build.gradle.kts`.

```kotlin
dependencies {
    implementation("io.github.eugeneponomarev:dalma-qr-compose:0.6.0")
}
```

Call `StyledQrCode` inside a composable. Scan the preview to open the Dalma QR website.

```kotlin
StyledQrCode(
    content = "https://eugeneponomarev.github.io/dalma-qr/",
    modifier = Modifier.size(240.dp),
    style = QrThemes.Fintech.createStyle(),
)
```

<a href="https://eugeneponomarev.github.io/dalma-qr/playground.html#theme=fintech"><img width="180" height="180" src="docs/gallery/theme-fintech.svg" alt="Fintech QR code linking to the Dalma QR website"></a>

[Customize Fintech in QR Builder](https://eugeneponomarev.github.io/dalma-qr/playground.html#theme=fintech)

<details>
<summary>Compose imports</summary>

```kotlin
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.github.eugeneponomarev.dalmaqr.compose.StyledQrCode
import io.github.eugeneponomarev.dalmaqr.theme.QrThemes
```

</details>

## Why Dalma QR

| Feature | What you can do |
| --- | --- |
| Design to code | Adjust a theme in [QR Builder](https://eugeneponomarev.github.io/dalma-qr/playground.html), then copy an example for Kotlin, Compose, Android Views, UIKit, SwiftUI, JavaScript or TypeScript. |
| Pre-export checks | Check gradient contrast, logo placement and pixels per module at your export size. |
| Shared styling | Reuse the same themes and styling rules across Android, iOS and Web. See the [cross-platform tests](docs/parity.md). |
| Local generation | Create QR codes in your app or browser without sending content to a server. The encoder requires neither ZXing nor Google Play services. |

Need a camera scanner or a shared Compose UI across platforms? See [how the libraries compare](docs/comparison.md).

### What happens when you add a logo?

A logo can cover encoded data. Dalma QR keeps the logo clear of mandatory QR patterns and checks the Reed–Solomon error correction budget of **each affected block**. If the logo is too large, reduce its size or padding.

## Platform requirements

- Android: API 26 (Android 8.0) or newer; Java 17 bytecode.
- Kotlin/JVM: Java 17 or newer.
- iOS: CocoaPods deployment target iOS 13.0.
- Web: ES modules (ES2015 target); TypeScript declarations included.

See [installation and reference build configuration](docs/installation.md#platform-requirements) for details.

## Install

For Jetpack Compose, use the [Android quick start](#jetpack-compose-on-android). For other targets, choose your platform below.

### Android and JVM

Use `google()` and `mavenCentral()` in your [repository settings](docs/installation.md#maven-central).
Choose one [Maven Central](https://central.sonatype.com/artifact/io.github.eugeneponomarev/dalma-qr-core/0.6.0) dependency. The [Compose module](#jetpack-compose-on-android) already includes the View adapter and core.

```kotlin
dependencies {
    // Android Views and XML
    implementation("io.github.eugeneponomarev:dalma-qr-android-view:0.6.0")

    // For JVM or Android without a UI adapter, use core instead.
    // implementation("io.github.eugeneponomarev:dalma-qr-core:0.6.0")
}
```

### iOS

Download `DalmaQR.xcframework.zip` from the [release](https://github.com/EugenePonomarev/dalma-qr/releases/tag/0.6.0), extract it, add `DalmaQR.xcframework` to your target and use `import DalmaQR`. [Build your first QR code in Swift](docs/ios.md) or see [CocoaPods setup](docs/installation.md#native-ios).

### Web

```bash
npm install dalma-qr@0.6.0
```

In a browser project with a bundler, run this JavaScript or TypeScript module after the page body loads. Scan the image, then replace the URL with your own.

```javascript
import { StyledQrOptions, renderStyledQrSvg } from "dalma-qr";

const options = new StyledQrOptions();
options.themeId = "fintech";

const result = renderStyledQrSvg("https://eugeneponomarev.github.io/dalma-qr/", options);
if (result.error != null) throw new Error(result.error.message);
if (result.svg != null) {
  const image = new Image(240, 240);
  image.alt = "QR code for the Dalma QR website";
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(result.svg);
  document.body.append(image);
}
```

[npm package](https://www.npmjs.com/package/dalma-qr/v/0.6.0) · [JavaScript and TypeScript examples](docs/web.md)

### Generate an SVG in Kotlin

In a Kotlin/JVM project with Java 17 or newer, add `mavenCentral()` to your dependency repositories and the core module to `build.gradle.kts`.

```kotlin
dependencies {
    implementation("io.github.eugeneponomarev:dalma-qr-core:0.6.0")
}
```

Save this as `src/main/kotlin/Main.kt` and run `main` from your IDE.

```kotlin
import io.github.eugeneponomarev.dalmaqr.core.QrCodeGenerator
import io.github.eugeneponomarev.dalmaqr.render.SvgQrRenderer
import io.github.eugeneponomarev.dalmaqr.theme.QrThemes
import java.nio.file.Files
import java.nio.file.Path

fun main() {
    val qrCode = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/dalma-qr/")
    val style = QrThemes.Fintech.createStyle()
    val svg = SvgQrRenderer.render(qrCode, style)
    val output = Files.createTempFile(Path.of("."), "dalma-qr-", ".svg")
    Files.writeString(output, svg)
    println(output.toRealPath())
}
```

Open the printed path in a browser and scan the QR code. It should open the Dalma QR website.
To encode your own URL, change the argument to `encodeText` and run again.

### Platforms

| Platform | Module / API | Use it in |
| --- | --- | --- |
| Kotlin/JVM | `dalma-qr-core` / `SvgQrRenderer` | [Generate an SVG](#generate-an-svg-in-kotlin) |
| Android Views | `dalma-qr-android-view` / `StyledQrView` | Kotlin/Java code and XML layouts |
| Android Compose | `dalma-qr-compose` / `StyledQrCode` | Jetpack Compose |
| iOS UIKit | `dalma-qr-core` / `StyledQrImageRenderer` | UIKit code |
| iOS SwiftUI | `examples/ios/StyledQrCodeView.swift` | `UIViewRepresentable` adapter in the app target |
| Web / JavaScript | `dalma-qr-web` / `renderStyledQrSvg` | Browser applications bundled as ES modules |

The Compose adapter is Android-only. Encoding, matrix decoding and SVG generation also run
on the JVM and in Node.js.

## Scanability report

Check a design before rendering with `analyzeScanability` (Kotlin), `StyledQrScanabilityAnalyzer` (Swift) or `analyzeStyledQrScanability` (Web).
If a logo covers too much data, try a smaller logo or less padding. For PNG exports, check how many pixels represent each QR module at the final size.

[Gradient validation](docs/styling.md) checks every reachable color in the 8-bit interpolation model.
Even if both endpoints pass, a color in between can fall below the required `4.5:1` contrast.
Low contrast in a solid foreground can trigger a warning without blocking rendering.

Always test the final image at its intended size on your target devices. [Read the safety guide](docs/scanability.md).

## Documentation

| Topic | Document |
| --- | --- |
| Design goals and limitations | [docs/positioning.md](docs/positioning.md) |
| Comparison with QRose, qrcode-kotlin, ZXing | [docs/comparison.md](docs/comparison.md) |
| Gallery | [docs/gallery.md](docs/gallery.md) |
| Installation, iOS distribution, quick start, decoding | [docs/installation.md](docs/installation.md) |
| Android View, XML and Compose | [docs/android.md](docs/android.md) |
| iOS UIKit, SwiftUI and safe Swift configuration | [docs/ios.md](docs/ios.md) |
| Web / npm / TypeScript API | [docs/web.md](docs/web.md) |
| Themes and safe linear gradients | [docs/styling.md](docs/styling.md) |
| Scanability report and logo safety rules | [docs/scanability.md](docs/scanability.md) |
| Cross-platform parity and output geometry | [docs/parity.md](docs/parity.md) |
| Build, tests, fixtures and release process | [docs/development.md](docs/development.md) |
| Hero / social preview assets | [docs/assets/README.md](docs/assets/README.md) |

Live tools: [QR Builder](https://eugeneponomarev.github.io/dalma-qr/playground.html) ·
[documentation site](https://eugeneponomarev.github.io/dalma-qr/).

## Build

JDK 17 and the included Gradle wrapper. The README is generated: edit
`docs/templates/README.md.template`, then run `./gradlew updateVersionedDocs` and
`./gradlew checkVersionedDocs`. Full build, test and release instructions:
[docs/development.md](docs/development.md).

## License

[MIT](LICENSE).
