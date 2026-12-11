# iOS: UIKit, SwiftUI and safe Swift configuration

> Part of the [Styled QR KMP documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

## iOS UIKit and SwiftUI

The generated KMP framework is named `StyledQrKmp`. Kotlin/Native cannot make a Kotlin subclass
of `UIImageView` a usable Swift type, so the iOS public API is the Swift-importable
`StyledQrImageRenderer`. It returns a native `UIImage` that belongs in an ordinary UIKit view.

```swift
let renderer = StyledQrImageRenderer()
renderer.content = "https://eugeneponomarev.github.io/styled-qr-kmp/"
imageView.image = renderer.render(sizePoints: 240, scale: 0)
```

If generation returns `nil`, inspect `renderer.lastRenderError`; a blank value simply produces no
image. The renderer keeps all QR encoding, styling, and safe-logo validation in the shared KMP
library.

For a reusable native `UIImageView` and a SwiftUI `UIViewRepresentable`, add the ready-made
`examples/ios/StyledQrCodeView.swift` file to the iOS app target, then use:

```swift
StyledQrCodeView(content: "https://eugeneponomarev.github.io/styled-qr-kmp/")
    .frame(width: 240, height: 240)
```

### Safe configuration from Swift (0.4.0)

Use `QrStyleConfiguration` when style values come from application input.
Its setters store values without validation; `build()` and
`renderWithOptions` validate them inside Kotlin and return structured errors.
This avoids constructing an invalid `QrStyle`, `QrLogoOptions`, or
`QrLinearGradient` directly from Swift, where Kotlin validation exceptions
cannot be handled with Swift `do`/`catch`.

```swift
import UIKit
import StyledQrKmp

let renderer = StyledQrImageRenderer()
let options = QrStyleConfiguration()
options.foregroundHex = "#143A5A"
options.moduleShape = .roundedsquare
options.moduleScale = 0.92

let result = renderer.renderWithOptions(
    content: "https://eugeneponomarev.github.io/styled-qr-kmp/",
    options: options,
    sizePoints: 240.0,
    errorCorrection: .h,
    scale: 0.0,
    logo: nil
)

if let image = result.image {
    // Assign the native UIImage to your UIImageView or SwiftUI Image.
    print("Rendered QR: \(image.size)")
} else if let error = result.error {
    print("QR error: \(error.code): \(error.message)")
} else if result.isEmpty {
    // Blank content with valid options produces no image and no error.
    print("No QR content")
}
```

`QrImageRenderResult.isSuccess` indicates an image without an error.
`renderWithOptions` updates `lastRenderError` and `lastRenderErrorCode`,
but leaves the renderer's stored content, style, correction level, and logo
unchanged. Style configuration and basic size/scale checks run even for
blank content, so an invalid style is reported before an empty result.

| `QrRenderErrorCode` (Kotlin name) | Meaning |
| --- | --- |
| `InvalidStyle` | Invalid colour, module, gradient, or logo configuration. |
| `InvalidRenderParameters` | Invalid image size, scale, or computed pixel dimensions. |
| `PayloadTooLong` | The payload cannot fit at the selected correction level. |
| `LogoValidationFailed` | The logo overlaps required patterns or exceeds the correction budget. |
| `RenderFailed` | Image generation failed after validation. |

For gradients and logos, assign `QrGradientConfiguration` and
`QrLogoConfiguration` to `options.foregroundGradient` and `options.logo`.
Pass the actual logo image separately through `renderWithOptions(..., logo:)`.
Do not mutate a configuration concurrently with building or rendering.

The SwiftUI adapter accepts the same configuration:

```swift
StyledQrCodeView(
    content: "https://eugeneponomarev.github.io/styled-qr-kmp/",
    configuration: options
)
.frame(width: 240, height: 240)
```

## Swift compatibility

Kotlin/Native exports the `QrStyle` constructor to Swift. Swift callers
constructing `QrStyle` directly must supply all arguments in the generated
initializer, including `foregroundGradient` and `finderPatternAppearance`.

For configurable input, prefer `QrStyleConfiguration` and a safe render method.
Configuration assignments defer validation until building or rendering.

Kotlin callers can omit these constructor arguments because they have defaults.
