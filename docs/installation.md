# Installation and quick start

> Part of the [Styled QR KMP documentation](../README.md). Related: [Android](android.md) · [iOS](ios.md) · [Web](web.md).

## Android and JVM

Use one distribution channel for all Styled QR modules in an application.
Use JitPack for current releases.

### JitPack

The public Android and JVM artifacts are distributed through JitPack. Add its repository once in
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
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-android-view:<version>")

    // Or Jetpack Compose (also brings the Android View adapter):
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-compose:<version>")

    // Encoder, SVG renderer, and Android Bitmap renderer only:
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-core:<version>")
}
```

Use the Git tag shown in GitHub Releases in place of `<version>`. JitPack builds a public tag on the
first request; its status page is linked from the repository's README badge after the first release.

### Maven Central

**Publication is configured. The first Maven Central release is pending.**

The coordinates below are for migration planning. A GitHub release may appear
before the corresponding Maven Central publication.
Check the [Maven Central listing](https://central.sonatype.com/artifact/io.github.eugeneponomarev/qrcode-core)
for the version you need. If it is missing, use JitPack or wait for publication.

Keep `google()` and `mavenCentral()` in `settings.gradle.kts`. Replace `<version>`
with a published Central version and choose **one** dependency:

```kotlin
dependencies {
    // Compose includes the View adapter and core.
    implementation("io.github.eugeneponomarev:qrcode-compose:<version>")

    // For XML or View code without Compose, use this instead.
    // implementation("io.github.eugeneponomarev:qrcode-android-view:<version>")

    // For encoding, decoding and SVG on JVM or Android, use core alone.
    // implementation("io.github.eugeneponomarev:qrcode-core:<version>")
}
```

Gradle selects the Android or JVM variant of `qrcode-core` automatically.
When migrating from JitPack, replace the group on every direct Styled QR dependency.
Remove the JitPack repository only if no other dependencies need it.

## Native iOS

Replace `TAG` in the podspec URL with the GitHub release tag.

Every GitHub Release contains `StyledQrKmp.xcframework.zip`, built on macOS for iPhone devices
and Intel/Apple Silicon simulators. Add the extracted `StyledQrKmp.xcframework` to an Xcode target
under **Frameworks, Libraries, and Embedded Content**, then import `StyledQrKmp`.

For CocoaPods without a private token, reference the standalone podspec at the public release tag:

```ruby
pod "StyledQrKmp",
    :podspec => "https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/TAG/StyledQrKmp.podspec"
```

The standalone podspec downloads the matching XCFramework from that GitHub Release. Do not use
`:git` here: it checks out the Kotlin source repository and cannot obtain the separately published
framework archive.

Run `pod install`, then open the generated `.xcworkspace` file.

To update an existing installation, change the podspec URL to the desired
release tag and run `pod update StyledQrKmp`.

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
frameworks. The `qrcode-core` module also provides native Android and iOS
renderers. Choose the platform layer that matches the host application:

| Platform | Module / API | Use it in |
| --- | --- | --- |
| JVM | `qrcode-core` / `QrCodeGenerator` | QR encoding, matrix decoding and SVG output |
| Android Views | `qrcode-android-view` / `StyledQrView` | Kotlin/Java code and XML layouts |
| Android Compose | `qrcode-compose` / `StyledQrCode` | Jetpack Compose |
| iOS UIKit | `qrcode-core` / `StyledQrImageRenderer` | UIKit code |
| iOS SwiftUI | `examples/ios/StyledQrCodeView.swift` | `UIViewRepresentable` adapter in the app target |
| Web / JavaScript | `qrcode-web` / `renderStyledQrSvg` | Browser applications bundled as ES modules |

## Quick start

```kotlin
val qrCode = QrCodeGenerator.encodeText(
    text = "https://eugeneponomarev.github.io/styled-qr-kmp/",
    errorCorrection = QrErrorCorrectionLevel.H,
)

val svg = qrCode.toSvg(
    style = QrStyle(
        foreground = QrColor.fromHex("#143A5A"),
        background = QrColor.White,
        moduleShape = QrModuleShape.Circle,
        moduleScale = 0.92,
        logo = QrLogoOptions(sizeFraction = 0.16),
    ),
    logoDataUri = "data:image/png;base64,...",
)
```

On Android:

```kotlin
val bitmap = qrCode.toBitmap(
    sizePx = 1024,
    style = QrStyle(
        foreground = QrColor.fromHex("#143A5A"),
        moduleShape = QrModuleShape.RoundedSquare,
        logo = QrLogoOptions(),
    ),
    logo = myBitmap,
)
```

### Decode a QR matrix

`QrCodeDecoder` accepts an already sampled square QR module matrix without a quiet
zone. It is a matrix decoder, not an image or camera scanner: QR detection,
binarisation, and perspective correction are outside this API.

The initial decoder supports Byte-mode payloads and ECI, including UTF-8 QR codes
created by `QrCodeGenerator`.

```kotlin
val decoded = QrCodeDecoder.decode(qrCode.copyModules())

println(decoded.utf8TextOrNull())
println("Corrected codeword errors: ${decoded.correctedErrorCount}")
```

Use `copyBytes()` when the payload is binary or does not declare UTF-8 through ECI.
