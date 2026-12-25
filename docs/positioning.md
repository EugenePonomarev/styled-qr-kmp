# Positioning

Canonical positioning of Styled QR KMP. Keep this file in sync with the README
one-liner, the repository description and the About text in docs/assets/README.md.

## Formula

> Styled QR codes with a scanability contract: validated gradients, logo placement
> checked against the Reed–Solomon budget, equivalent output on Android, iOS and Web.
> No ZXing, no Google Play services.

## Three hooks

### 1. Safety contract + scanability report

- Safe linear gradients: every reachable colour of the shared 8-bit interpolation model
  must be opaque, darker than the opaque background and keep at least `4.5:1` contrast.
  Invalid styles fail eagerly at construction time.
- Logo placement is aligned to whole modules, never covers mandatory QR patterns and is
  checked against the Reed–Solomon correction budget of every affected block, with one
  correctable codeword kept as a safety margin.
- `analyzeScanability` (Kotlin), `StyledQrScanabilityAnalyzer` (Swift) and
  `analyzeStyledQrScanability` (Web) return errors, warnings and measurements
  (pixels per module, contrast, RS headroom) before rendering.
- Details: [scanability.md](scanability.md).

### 2. Works without GMS (Huawei / AOSP)

- Encoding and rendering are local and dependency-free: no ZXing runtime, no Google Play
  services, no network. Works on Huawei and AOSP devices.
- Honest note: QRose and qrcode-kotlin are also dependency-free. This hook differentiates
  Styled QR KMP from ZXing-based and GMS-based stacks, not from those two libraries.
  See [comparison.md](comparison.md).

### 3. One engine and parity fixtures on three platforms

- Android, iOS and Web share the encoder, themes, `QrStyle` validation and logo rules.
- Frozen parity fixtures (`tests/fixtures/qr-parity.json`) are consumed by the core tests,
  the Web tests and the TypeScript consumer test.
- Explicit output geometry (`IntegerModules` / `Fit`) makes requested results equivalent.
- Honest note: raster antialiasing may differ between platforms; byte-identical image files
  are not part of the contract. See [parity.md](parity.md).

## Honest boundaries — what we do NOT do

- Not a camera or image scanner. `QrCodeDecoder` decodes an already sampled module matrix
  (Byte mode + ECI, with Reed–Solomon correction). No detection, binarisation or perspective
  correction.
- QR only. No Data Matrix, Aztec, PDF417 or 1D barcodes.
- Encoding uses UTF-8 Byte mode with ECI. No numeric/alphanumeric segment optimisation and
  no Wi-Fi/vCard payload builders.
- Gradients are linear, opaque, dark-on-light, ≥ `4.5:1`. Light-on-dark and inverse-polarity
  gradients are rejected. Low-contrast solid foregrounds are warned about, not rejected.
- No guarantee of optical readability in every environment; test on target devices.
- The Compose adapter is Android-only. No Compose Desktop/iOS/Web UI adapter.
- Distribution: JitPack for Android/JVM (Maven Central configured, first publication pending),
  GitHub Release XCFramework zip +
  standalone podspec URL for iOS (no Swift Package Manager distribution, no CocoaPods trunk),
  npm for Web.
- Logos occupy a central square box; images are aspect-preserved, centre-cropped and clipped.
  Validation covers the full bounding square.
- “Equivalent output” means the shared encoding/style contract plus parity fixtures, not
  byte-identical raster files.
