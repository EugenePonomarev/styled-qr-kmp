# iOS: UIKit, SwiftUI and safe Swift configuration

> Part of the [Dalma QR documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

## Requirements

The CocoaPods specification declares iOS 13.0 and Swift 5.0. For direct XCFramework integration, check the framework deployment metadata and use an Xcode toolchain compatible with the framework. See [installation](installation.md#native-ios).

## iOS UIKit and SwiftUI

### Add Dalma QR to your app

1. Download `DalmaQR.xcframework.zip` and `DalmaQR.xcframework.sha256` from the [0.6.0 release](https://github.com/EugenePonomarev/dalma-qr/releases/tag/0.6.0). In the download directory, run `shasum -a 256 -c DalmaQR.xcframework.sha256` before extracting the ZIP.
2. In Xcode, select the app target → General → Frameworks, Libraries, and Embedded Content. Add the extracted `DalmaQR.xcframework` and choose **Do Not Embed** for this static framework.
3. Build the app with `import DalmaQR` in a Swift file in the app target. If Xcode cannot find the module, check that the framework is linked to that target.

If you use [CocoaPods](installation.md#native-ios), skip the manual framework steps. When migrating, remove the old framework or pod and update the Swift imports.

### UIKit

Add this controller to your app target and present `WebsiteQrController()` from an existing view controller. The renderer returns a native image for a standard `UIImageView`.

```swift
import UIKit
import DalmaQR

final class WebsiteQrController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let renderer = StyledQrImageRenderer()
        renderer.content = "https://eugeneponomarev.github.io/dalma-qr/"
        guard let image = renderer.render(sizePoints: 240, scale: 0) else {
            print(renderer.lastRenderError ?? "No QR content")
            return
        }
        let imageView = UIImageView(image: image)
        imageView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(imageView)
        NSLayoutConstraint.activate([
            imageView.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            imageView.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            imageView.widthAnchor.constraint(equalToConstant: 240),
            imageView.heightAnchor.constraint(equalToConstant: 240)
        ])
    }
}
```

Blank content produces no image. For a rendering failure, inspect `lastRenderError` and `lastRenderErrorCode`.

### SwiftUI

Copy [StyledQrCodeView.swift from tag 0.6.0](https://github.com/EugenePonomarev/dalma-qr/blob/0.6.0/examples/ios/StyledQrCodeView.swift) into your project and select the app in **Target Membership**. This adapter lives in your app. Importing the framework alone does not define `StyledQrCodeView`.

```swift
import SwiftUI
import DalmaQR

struct WebsiteQrScreen: View {
    var body: some View {
        StyledQrCodeView(content: "https://eugeneponomarev.github.io/dalma-qr/")
            .frame(width: 240, height: 240)
    }
}
```

Use `WebsiteQrScreen()` in your existing SwiftUI view hierarchy. For either example, run the app and scan the code with another device. It should open the Dalma QR website.

### Safe configuration from Swift (0.4.0)

Use `QrStyleConfiguration` when style values come from application input.
Its setters store values without validation; `build()` and
`renderWithOptions` validate them inside Kotlin and return structured errors.
This avoids constructing an invalid `QrStyle`, `QrLogoOptions`, or
`QrLinearGradient` directly from Swift, where Kotlin validation exceptions
cannot be handled with Swift `do`/`catch`.

```swift
import UIKit
import DalmaQR

let renderer = StyledQrImageRenderer()
let options = QrStyleConfiguration()
options.foregroundHex = "#143A5A"
options.moduleShape = .roundedsquare
options.moduleScale = 0.92

let result = renderer.renderWithOptions(
    content: "https://eugeneponomarev.github.io/dalma-qr/",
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
    content: "https://eugeneponomarev.github.io/dalma-qr/",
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
