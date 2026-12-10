# Comparison: Styled QR KMP vs QRose, qrcode-kotlin, ZXing

Method: every claim about another project is taken from its public README, checked on
2026-12-11. “—” means *not stated in that README*; it is not a claim that the feature is
impossible or absent. Styled QR KMP claims are backed by this repository's documentation
and tests.

Sources:

- QRose: <https://github.com/alexzhirkevich/qrose> (README, `main`)
- qrcode-kotlin: <https://github.com/g0dkar/qrcode-kotlin> (README, `main`)
- ZXing: <https://github.com/zxing/zxing> (README, `master`)
- Styled QR KMP: [README](../README.md), [scanability.md](scanability.md), [parity.md](parity.md)

## Table

| Capability | Styled QR KMP | QRose | qrcode-kotlin | ZXing |
| --- | --- | --- | --- | --- |
| Focus | Styled QR engine + native UI adapters (KMP) | Compose Multiplatform barcode painters | Simple QR images, backend-friendly | Multi-format barcode image processing (Java) |
| Platforms / UI | Android View/XML + Compose (Android-only), iOS UIKit renderer + SwiftUI example file, Web ES module; core also JVM/Node | Compose MP targets (Android, iOS, JVM, macOS, Web badges); encoders for every Kotlin target + Node | KMP: Java, JavaScript, Android, iOS, tvOS; renders image bytes | Java `core`/`javase`; Android Intent integration; many third-party ports |
| Runtime dependencies | None for core (no ZXing, no GMS); optional Compose adapter adds AndroidX Compose | `compose.ui` only | None, ~115 KB | Java; no GMS required for `core` |
| Styling | Square/rounded/circle/diamond modules, 7 shared themes, validated linear gradients, independent finder layers, validated centre logo | Extensible shape DSL, brushes incl. linear gradients, logo (padding/shape/size) | Squares/circles/rounded/custom shapes, colours incl. linear gradients, logo | Not stated in README |
| Scanability validation + report | Yes: eager gradient/contrast policy, per-block RS logo budget, report API on Kotlin/Swift/Web | — | — | — |
| Frozen cross-platform parity fixtures | Yes: shared by core tests, Web tests, TypeScript consumer | — | — | — (single Java core; ports are separate projects) |
| Barcode formats | QR only | QR, Data Matrix, Aztec, PDF417, UPC, EAN, Code 128/93/39, Codabar, ITF | QR only | Many 1D/2D (UPC/EAN, Code 39/93/128, Codabar, ITF, QR, Data Matrix, Aztec, PDF417, MaxiCode, RSS) |
| Decoding | Matrix decoder (Byte + ECI, RS correction); no camera/image scanning | — | — | Yes: `core` is an image decoding library |
| Payload helpers | UTF-8 text + binary bytes; no Wi-Fi/vCard builders | `QrData`: Wi-Fi, vCard, e-mail, etc. | Text payloads | Formats per table; helpers not detailed in README |
| Distribution | JitPack (Android/JVM), npm (Web), GitHub Release XCFramework + podspec URL (iOS) | Maven Central | Maven Central + npm | Java modules; coordinates not listed in README |
| Maintenance | Active (0.5.x, CI `Verify`) | — | — | “Maintenance mode only”; Barcode Scanner app not published, not Android 14 compatible (README) |

## Where they win

### QRose

- Compose Multiplatform UI beyond Android: desktop/JVM, macOS and Compose Web targets.
- Many barcode formats besides QR.
- Extensible custom shapes for every QR part; painter-based Compose integration.
- Maven Central distribution; payload builders (Wi-Fi, vCard, …); PNG/JPEG/WEBP export.

### qrcode-kotlin

- Maven Central and npm; very small (~115 KB), zero dependencies.
- Backend/Spring recipes; simple builder API; custom shapes; gradients and logo support.
- tvOS support in addition to Android/iOS/JS/JVM.

### ZXing

- Image decoding (camera/photo pipelines) and a large ecosystem of ports.
- Broad 1D/2D format coverage; decades of production use.
- Caveat from its README: the project is in maintenance mode and the Barcode Scanner app
  does not work with Android 14.

## Where Styled QR KMP wins

- A documented scanability contract: eager gradient validation across all reachable
  interpolation colours, module-aligned logo placement checked against the Reed–Solomon
  budget of each affected block, and a scanability report API on all three platforms.
- A public scanability report API on all three platforms (`analyzeScanability`,
  `StyledQrScanabilityAnalyzer`, `analyzeStyledQrScanability`) returning errors, warnings and
  measurements — pixels per module, contrast and Reed–Solomon headroom for the logo — before
  rendering.
- One shared engine with frozen parity fixtures consumed by Android/JVM, Web and TypeScript
  tests, plus explicit output geometry modes.
- Native adapters beyond Compose: Android View/XML, iOS UIKit renderer plus a ready-made
  SwiftUI example, Web ES module with TypeScript declarations; structured safe-error
  results on every platform.
- Local generation without GMS or ZXing on Huawei/AOSP devices.

## Honesty notes

- “No ZXing, no GMS” is a differentiator against ZXing-based and GMS-based stacks. QRose and
  qrcode-kotlin are also dependency-free; do not present this as unique against them.
- Styling itself (shapes, gradients, logos) exists in QRose and qrcode-kotlin too. Our edge
  is validation, the report, parity fixtures and the native adapter set — not styling alone.
- “Equivalent output” refers to the shared encoding/style contract and parity fixtures; raster
  antialiasing can differ between platforms.