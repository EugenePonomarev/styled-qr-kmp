# Scanability: safety contract, report and logo rules

> Part of the [Styled QR KMP documentation](../README.md). Related: [Positioning](positioning.md) · [Parity](parity.md).

## Safety contract

Gradient colours and explicitly customised finder colours must be opaque,
darker than an opaque background and have at least `4.5:1` contrast.
Gradient validation covers every reachable colour in the shared 8-bit
interpolation model.

Logo placement is aligned to whole modules and rejected when it overlaps
mandatory QR patterns or exceeds the permitted ReedвЂ“Solomon correction
budget in any affected block.

Ordinary solid foreground colours are not universally rejected for low contrast.
These checks do not guarantee optical readability in every environment;
test final images on your target devices.

## Scanability report

The APIs in this section are available in the current release and are not part of
the earlier 0.5.0 artifacts.

A scanability report analyzes an encoded matrix and a valid style before rendering.
It reports selected configuration errors, warnings and measurements. It does not
read an image with a camera, validate logo image contents or guarantee that the
result can be rendered or scanned in every environment. Test final images with
real scanning devices and conditions.

### Kotlin (Android and common code)

```kotlin
import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.QrRasterRenderOptions
import io.github.eugeneponomarev.styledqr.render.QrStyle
import io.github.eugeneponomarev.styledqr.render.analyzeScanability

val code = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/styled-qr-kmp/")
val style = QrStyle()
val report = code.analyzeScanability(
    style = style,
    rasterOptions = QrRasterRenderOptions(sizePx = 300),
    logoIsRendered = false,
)

report.errors.forEach { println("Error: ${it.code}: ${it.message}") }
report.warnings.forEach { println("Warning: ${it.code}: ${it.message}") }
println("Pixels per module: ${report.measurements.pixelsPerModule}")
```

`isRenderable` means that `errors` is empty **for the checks performed by this
report**. Warnings do not make it false. The Kotlin entry point accepts an
already encoded `QrCode` and a constructed `QrStyle`; errors while encoding or
constructing a style must be handled before calling it.

### Swift

```swift
import StyledQrKmp

let code = QrCodeGenerator.shared.encodeText(
    text: "https://eugeneponomarev.github.io/styled-qr-kmp/", errorCorrection: .h, minVersion: 1, maxVersion: 40
)
let style = QrStyleConfiguration()
let output = QrRasterRenderOptions(sizePx: 300, sizeMode: .integermodules)
let result = StyledQrScanabilityAnalyzer().analyze(
    code: code, options: style, output: output, logoIsRendered: false
)

if let error = result.error {
    print("Style error: \(error.code): \(error.message)")
} else if let report = result.report {
    print("Checks passed: \(report.isRenderable)")
    for issue in report.errors + report.warnings {
        print("\(issue.code.name): \(issue.message)")
    }
    print("Pixels per module: \(String(describing: report.measurements.pixelsPerModule))")
}
```

The Swift analyzer safely builds the supplied configuration. An invalid style
returns an error and no report. Its `isSuccess` indicates that a report was
created; check `report.isRenderable` separately for errors within that report.
The caller is responsible for encoding the matrix before analysis.

### Web / TypeScript

```typescript
import {
  analyzeStyledQrScanability,
  StyledQrExportOptions,
  StyledQrScanabilityOptions,
} from "styled-qr-kmp-web";

const options = new StyledQrScanabilityOptions();
options.output = new StyledQrExportOptions(300, "fit");
options.logoIsRendered = false;
const result = analyzeStyledQrScanability("https://eugeneponomarev.github.io/styled-qr-kmp/", options);

if (result.error != null) {
  console.error(result.error.code, result.error.message);
} else if (result.report != null) {
  const report = result.report;
  console.log("Checks passed:", report.isRenderable);
  for (const issue of [...report.errors, ...report.warnings]) {
    console.log(issue.code, issue.message);
  }
  console.log("Pixels per module:", report.measurements.pixelsPerModule ?? "unavailable");
} else {
  console.log("No report: input was blank");
}
```

Web `isSuccess` indicates that a report was created, even when that report has
errors. Blank text with valid options returns an empty result. Invalid style,
encoding parameters or a payload that cannot fit return an error and no report.
An invalid raster size is returned inside the report when a matrix was encoded;
invalid Web-only output values may instead produce an input error.

### Interpreting results

- Supply the intended output size to measure `pixelsPerModule`. Without output
  options, or when geometry is invalid, the measurement is unavailable.
- Supply logo options in the style **and** set `logoIsRendered` to `true` when a
  logo will actually be drawn. A configured logo with the flag set to `false` is
  not analyzed. The flag alone does not add missing logo options.
- Logo measurements describe unique codewords in the most affected RS block
  and its allowed budget, including the existing safety margin. Headroom is
  allowed minus affected and can be negative when the budget is exceeded. Values
  are unavailable when no logo is analyzed or an earlier check prevents their
  calculation.
- Contrast is measured for foreground and finder colours against the QR
  background. The logo image and the contrast of an opaque logo background are
  not measured. Relevant transparency without a known backdrop produces the
  `CONTRAST_INDETERMINATE_TRANSPARENCY` warning and null contrast measurements.
  `LOW_CONTRAST` is a warning below 4.5:1; it does not reject a solid style.
- Where both raster geometry and logo layout are invalid, report errors list
  geometry before logo. The report can contain both errors, rather than stopping
  after the first.

Nullable values mean that a measurement is unavailable, not zero. On Web the
exported declarations may allow `null` or `undefined`; on Swift nullable numbers
are bridged as optional Kotlin numeric wrappers.

## Logo safety and design rules

The QR matrix always remains a square grid. The library changes how each dark
module is rendered, not where modules are located. For reliable scanning:

- use `QrFunctionPatternStyle.PreserveAll` for the most conservative output;
- use `QrFunctionPatternStyle.MatchDataModules` for a fully styled output;
- use a light background and a noticeably darker foreground;
- keep the quiet zone at four modules or more;
- use correction level `H` when placing a logo;
- call `calculateLogoLayout()` or let a renderer call it automatically before showing a logo;
- test the final bitmap or image in the devices and lighting conditions your users will have.

QR does not have a standard mechanism for leaving arbitrary central data modules unused. A logo
therefore visually overwrites a small set of encoded codeword bits. The library makes that
operation conservative: it aligns the box to whole modules, refuses to cover a mandatory QR
pattern, counts affected codewords per ReedвЂ“Solomon block, and keeps one correctable codeword as
a safety margin. If the requested logo cannot fit, the direct Kotlin rendering API throws an
`IllegalArgumentException`. The safe iOS `renderWithOptions` API returns a
`LogoValidationFailed` error instead of an image.

Logo images preserve their aspect ratio and fill the inner area after padding.
Excess content is cropped around the centre and clipped to the selected logo
background shape. Layout validation still covers the complete bounding square,
including padding and corners outside a curved background.

```kotlin
val layout = qrCode.calculateLogoLayout(
    QrLogoOptions(
        sizeFraction = 0.16,
    ),
)

println(
    "Logo reserve: " +
        "${layout.sizeModules}Г—${layout.sizeModules} modules",
)
```

The three large finder patterns are not rendered as seven-by-seven grids of dots. They are
composed from an outer 7-module shape, a 5-module background ring, and a 3-module centre. This
creates proper circular, rounded, square, or diamond QR "eyes" instead of square frames made of
individual circles.

The shared `QrStyle` default and the Web API default use `MatchDataModules`, producing a fully
styled result. Use `PreserveAll` when non-finder structural modules should remain square, and
configure `finderPatternShape` separately when using the shared Kotlin API:

```kotlin
QrStyle(
    moduleShape = QrModuleShape.Circle,
    functionPatternStyle =
        QrFunctionPatternStyle.MatchDataModules,
    finderPatternShape =
        QrFinderPatternShape.MatchModuleShape,
)
```

The current encoder intentionally starts with UTF-8 Byte mode. It creates fully valid QR codes,
but does not yet optimise a mixed numeric/alphanumeric payload into the smallest possible version.
That optimisation can be added in a later iteration without changing the public rendering API.
