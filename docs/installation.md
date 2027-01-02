# Installation and quick start

> Part of the [Dalma QR documentation](../README.md). Related: [Android](android.md) · [iOS](ios.md) · [Web](web.md).

## Platform requirements

| Platform | Requirements |
| --- | --- |
| Android (Core, View, Compose) | minSdk 26 (Android 8.0); Java 17 bytecode |
| Kotlin/JVM | Java 17 or newer |
| iOS | CocoaPods deployment target iOS 13.0 |
| Web | ES modules, ES2015 compilation target; browser DOM APIs for browser examples and PNG export |
| TypeScript | Bundled `.d.mts` declarations |

### Reference build configuration

The repository uses Kotlin 2.2.20, Android Gradle Plugin 8.12.3, compileSdk 36, Java 17 and Compose BOM 2025.09.01. The Maven consumer fixtures use Kotlin 2.2.20 and AGP 8.12.3. These are reference versions, not independently established minimum consumer versions. The minimum supported Node.js, browser, Kotlin and Compose versions have not been established by a compatibility matrix. The iOS deployment target above is declared in the podspec; consult the framework metadata for direct XCFramework integration.

## Android and JVM

The 0.6.0 examples use the new Dalma QR names. See the [migration guide](migration.md) for older projects. Choose one distribution channel for all modules.

### Maven Central

Add `google()` and `mavenCentral()` to the dependency repositories in `settings.gradle.kts`.
Choose **one** module from [Maven Central](https://central.sonatype.com/artifact/io.github.eugeneponomarev/dalma-qr-core).
The examples use version `0.6.0`.

```kotlin
dependencies {
    // Compose includes the View adapter and core.
    implementation("io.github.eugeneponomarev:dalma-qr-compose:0.6.0")

    // For XML or View code without Compose, use this instead.
    // implementation("io.github.eugeneponomarev:dalma-qr-android-view:0.6.0")

    // For encoding, decoding and SVG on JVM or Android, use core alone.
    // implementation("io.github.eugeneponomarev:dalma-qr-core:0.6.0")
}
```

Gradle selects the Android or JVM variant of `dalma-qr-core` automatically.
When migrating from JitPack, update the group and artifact IDs on every direct dependency.
Remove the JitPack repository only if no other dependencies need it.

### JitPack

Use these coordinates only after a Dalma QR tag builds successfully on JitPack. Add its repository once in
the consuming project's `settings.gradle.kts`:

```kotlin
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}
```

Then choose the smallest module that provides the UI you need:

```kotlin
dependencies {
    // Android XML layouts and imperative View code:
    implementation("com.github.EugenePonomarev.dalma-qr:dalma-qr-android-view:<version>")

    // Or Jetpack Compose (also brings the Android View adapter):
    implementation("com.github.EugenePonomarev.dalma-qr:dalma-qr-compose:<version>")

    // Encoder, SVG renderer, and Android Bitmap renderer only:
    implementation("com.github.EugenePonomarev.dalma-qr:dalma-qr-core:<version>")
}
```

Replace `<version>` with a tag that has a successful [JitPack build](https://jitpack.io/#EugenePonomarev/dalma-qr).

## Native iOS

Replace `TAG` in the podspec URL with the GitHub release tag.

For 0.6.0, look for `DalmaQR.xcframework.zip`, built on macOS for iPhone devices
and Intel/Apple Silicon simulators. Add the extracted `DalmaQR.xcframework` to an Xcode target
under **Frameworks, Libraries, and Embedded Content**, then import `DalmaQR`.

For CocoaPods without a private token, reference the standalone podspec at the public release tag:

```ruby
pod "DalmaQR",
    :podspec => "https://raw.githubusercontent.com/EugenePonomarev/dalma-qr/TAG/DalmaQR.podspec"
```

The standalone podspec downloads the matching XCFramework from that GitHub Release. Do not use
`:git` here: it checks out the Kotlin source repository and cannot obtain the separately published
framework archive.

Run `pod install`, then open the generated `.xcworkspace` file.

To update an existing installation, change the podspec URL to the desired
release tag and run `pod update DalmaQR`.

Features include:

- QR versions 1–40 and error-correction levels L, M, Q, and H;
- UTF-8 text and URLs through Byte mode with UTF-8 ECI;
- automatic version and mask selection;
- standard Reed–Solomon error correction;
- QR matrix decoding for Byte-mode payloads and ECI, with Reed–Solomon error correction;
- common SVG output with colours, circles, rounded modules, diamonds, quiet zone, and a validated central logo;
- safe QR-wide foreground linear gradients with shared validation;
- Android `Bitmap` output using only Android's `Canvas` API;
- iOS `UIImage` output using UIKit/CoreGraphics.

## Modules and platforms

The common Kotlin encoding and styling code is independent of platform UI
frameworks. The `dalma-qr-core` module also provides native Android and iOS
renderers. Choose the platform layer that matches the host application:

| Platform | Module / API | Use it in |
| --- | --- | --- |
| JVM | `dalma-qr-core` / `QrCodeGenerator` | QR encoding, matrix decoding and SVG output |
| Android Views | `dalma-qr-android-view` / `StyledQrView` | Kotlin/Java code and XML layouts |
| Android Compose | `dalma-qr-compose` / `StyledQrCode` | Jetpack Compose |
| iOS UIKit | `dalma-qr-core` / `StyledQrImageRenderer` | UIKit code |
| iOS SwiftUI | `examples/ios/StyledQrCodeView.swift` | `UIViewRepresentable` adapter in the app target |
| Web / JavaScript | `dalma-qr-web` / `renderStyledQrSvg` | Browser applications bundled as ES modules |

## Quick start

After adding core or either Android adapter, use the following Kotlin code to generate an SVG string. No image assets or network requests are required.

```kotlin
import io.github.eugeneponomarev.dalmaqr.core.QrCodeGenerator
import io.github.eugeneponomarev.dalmaqr.render.SvgQrRenderer
import io.github.eugeneponomarev.dalmaqr.theme.QrThemes

val qrCode = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/dalma-qr/")
val style = QrThemes.Fintech.createStyle()
val svg = SvgQrRenderer.render(qrCode, style)
```

On Android, add `import io.github.eugeneponomarev.dalmaqr.android.toBitmap` alongside the imports above. Reuse the same matrix and style.

```kotlin
val bitmap = qrCode.toBitmap(sizePx = 1024, style = style)
```

For examples with a logo, see [Android rendering](android.md).

### Decode a QR matrix

`QrCodeDecoder` accepts an already sampled square QR module matrix without a quiet
zone. It is a matrix decoder, not an image or camera scanner: QR detection,
binarisation, and perspective correction are outside this API.

The initial decoder supports Byte-mode payloads and ECI, including UTF-8 QR codes
created by `QrCodeGenerator`.

```kotlin
val decoded = io.github.eugeneponomarev.dalmaqr.core.QrCodeDecoder.decode(qrCode.copyModules())

println(decoded.utf8TextOrNull())
println("Corrected codeword errors: ${decoded.correctedErrorCount}")
```

Use `copyBytes()` when the payload is binary or does not declare UTF-8 through ECI.
