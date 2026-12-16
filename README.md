<!-- Generated from docs/templates/README.md.template. Change VERSION_NAME only in gradle.properties. -->

<p align="center">
  <img src="docs/assets/hero.png" width="832" alt="Three styled QR codes rendered by Styled QR KMP: circular modules with a centre logo, a validated linear gradient with a centre logo, and the Aurora theme">
</p>

# Styled QR KMP

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/EugenePonomarev/styled-qr-kmp"></a>
  <a href="https://github.com/EugenePonomarev/styled-qr-kmp/releases"><img alt="Release tag" src="https://img.shields.io/github/v/tag/EugenePonomarev/styled-qr-kmp?label=release"></a>
  <a href="https://jitpack.io/#EugenePonomarev/styled-qr-kmp"><img alt="JitPack" src="https://jitpack.io/v/EugenePonomarev/styled-qr-kmp.svg"></a>
  <a href="https://www.npmjs.com/package/styled-qr-kmp-web"><img alt="npm" src="https://img.shields.io/npm/v/styled-qr-kmp-web"></a>
  <a href="https://github.com/EugenePonomarev/styled-qr-kmp/actions/workflows/verify.yml"><img alt="Verify" src="https://github.com/EugenePonomarev/styled-qr-kmp/actions/workflows/verify.yml/badge.svg"></a>
</p>

**Styled QR codes with a scanability contract:** validated gradients, logo placement
checked against the Reed–Solomon budget, equivalent output on Android, iOS and Web.
**No ZXing, no Google Play services.**

```kotlin
import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer
import io.github.eugeneponomarev.styledqr.theme.QrThemes

val qrCode = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/styled-qr-kmp/")
val style = QrThemes.Fintech.createStyle()
val svg = SvgQrRenderer.render(qrCode, style)
```

**[QR Builder](https://eugeneponomarev.github.io/styled-qr-kmp/playground.html)** ·
**[Documentation](https://eugeneponomarev.github.io/styled-qr-kmp/)** ·
[Positioning](docs/positioning.md) · [Comparison](docs/comparison.md) · [Gallery](docs/gallery.md)

## Why Styled QR KMP

1. **Safety contract + scanability report.** Gradient colours are validated across every
   reachable interpolation colour (opaque, dark-on-light, at least `4.5:1` contrast). Logo
   placement is aligned to whole modules, kept away from mandatory QR patterns and checked
   against the Reed–Solomon budget of every affected block. `analyzeScanability` reports
   errors, warnings and measurements before you render. → [Scanability](docs/scanability.md)
2. **Works without Google Play services.** Encoding and rendering run locally on any Android
   device, including Huawei and AOSP builds. No ZXing runtime, no GMS.
   → [Positioning](docs/positioning.md)
3. **One engine, three platforms.** Android, iOS and Web share the encoder, themes, style
   validation and frozen parity fixtures. Same payload and settings give equivalent output.
   UI adapters are native per platform; the Compose adapter is Android-only.
   → [Parity contract](docs/parity.md)

## How it compares

Verified against each project's public README (December 2026). “—” means *not stated in the
README*, not a claim of absence. Full table with sources: [docs/comparison.md](docs/comparison.md).

| | Styled QR KMP | QRose | qrcode-kotlin | ZXing |
| --- | --- | --- | --- | --- |
| Scanability validation + report | Yes | — | — | — |
| Runtime dependencies | None (core) | `compose.ui` only | None | Java core |
| Native UI adapters | View/XML, Compose (Android), UIKit + SwiftUI example, Web ES module | Compose Multiplatform | Image bytes (no UI adapters stated) | Intent integration |
| Frozen cross-platform parity fixtures | Yes | — | — | — |
| Barcode formats | QR | QR, Data Matrix, Aztec, PDF417, 1D family | QR | Many 1D/2D |
| Camera/image decoding | No (matrix decoder only) | — | — | Yes |
| Distribution | JitPack, npm, XCFramework | Maven Central | Maven Central, npm | Java modules |

QRose and qrcode-kotlin are also dependency-free; “no ZXing/GMS” separates this library from
ZXing- and GMS-based stacks, not from them. Choose QRose for Compose Multiplatform UI or extra
barcode formats, qrcode-kotlin for a tiny backend generator, ZXing for decoding.

## Install

For Android and JVM, the examples below use JitPack. For Maven Central coordinates
and version availability, see the [installation guide](docs/installation.md).

Add JitPack once in `settings.gradle.kts`:

```kotlin
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}
```

Pick the smallest module you need:

```kotlin
dependencies {
    // Android XML layouts and imperative View code:
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-android-view:0.5.5")
    // Or Jetpack Compose (also brings the Android View adapter):
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-compose:0.5.5")
    // Encoder, SVG renderer, and Android Bitmap renderer only:
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-core:0.5.5")
}
```

**iOS:** every GitHub Release ships `StyledQrKmp.xcframework.zip`; a standalone podspec is
available at the release tag. **Web:** `npm install styled-qr-kmp-web@0.5.5`.
Details and feature list: [docs/installation.md](docs/installation.md).

## Platforms

| Platform | Module / API | Use it in |
| --- | --- | --- |
| Android Views | `qrcode-android-view` / `StyledQrView` | Kotlin/Java code and XML layouts |
| Android Compose | `qrcode-compose` / `StyledQrCode` | Jetpack Compose |
| iOS UIKit | `qrcode-core` / `StyledQrImageRenderer` | UIKit code |
| iOS SwiftUI | `examples/ios/StyledQrCodeView.swift` | `UIViewRepresentable` adapter in the app target |
| Web / JavaScript | `qrcode-web` / `renderStyledQrSvg` | Browser applications bundled as ES modules |

The Compose adapter is Android-only. Encoding, matrix decoding and SVG generation also run
on the JVM and in Node.js.

## Safety contract

- Gradient colours and explicitly customised finder colours must be opaque, darker than an
  opaque background and have at least `4.5:1` contrast. Validation covers every reachable
  colour in the shared 8-bit interpolation model.
- Logo placement is aligned to whole modules and rejected when it overlaps mandatory QR
  patterns or exceeds the permitted Reed–Solomon correction budget in any affected block.
- Ordinary solid foreground colours are not universally rejected for low contrast.
- These checks do not guarantee optical readability in every environment; test final images
  on your target devices.

Seven themes (Aurora, Fintech, Minimal, Neon, Wedding, Coffee, Cyber), custom module shapes,
linear gradients and independent finder layers are shared by all platforms:
[docs/styling.md](docs/styling.md).

## Scanability report

`analyzeScanability` (Kotlin), `StyledQrScanabilityAnalyzer` (Swift) and
`analyzeStyledQrScanability` (Web) analyze an encoded matrix and a valid style before
rendering: configuration errors, warnings, pixels-per-module, contrast and Reed–Solomon
headroom for the logo. → [docs/scanability.md](docs/scanability.md)

## Documentation

| Topic | Document |
| --- | --- |
| Positioning, hooks, honest boundaries | [docs/positioning.md](docs/positioning.md) |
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

Live tools: [QR Builder](https://eugeneponomarev.github.io/styled-qr-kmp/playground.html) ·
[documentation site](https://eugeneponomarev.github.io/styled-qr-kmp/).

## Build

JDK 17 and the included Gradle wrapper. The README is generated: edit
`docs/templates/README.md.template`, then run `./gradlew updateVersionedDocs` and
`./gradlew checkVersionedDocs`. Full build, test and release instructions:
[docs/development.md](docs/development.md).

## License

[MIT](LICENSE).
