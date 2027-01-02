# Consistent output across platforms

> Part of the [Dalma QR documentation](../README.md). Related: [Scanability](scanability.md) · [Development](development.md).

The options-based APIs in this section are available in the current release.

SVG numeric values use canonical serialization. Output may differ byte-for-byte
from earlier library versions; repository-main gallery files can also change after
a release.

The shared `QrStyle`, `QrLogoOptions`, `QrStyleConfiguration`, encoder and
validation rules define the visual contract. Use the same payload, explicit
encoding parameters, visual settings and output geometry to request equivalent
results on Android, iOS and Web.

Bitmap, UIImage and rasterized SVG output can differ in antialiasing.
Binary equality of platform image files is not part of this contract.

## Defaults and compatibility

Existing entry points retain their signatures, defaults and historical
behaviour:

- Android's existing bitmap renderer keeps its centred integer module grid.
- Existing point-based iOS entry points keep their sizing behaviour.
- Existing Web SVG functions remain available.
- Historical custom Web logo helpers retain their QR-coloured logo backing.

For the new Web options API, settings are applied in this order:

1. Shared base defaults.
2. The selected built-in theme.
3. Explicit overrides.

Create options with the exported classes. An absent nullable override, including
`null` or `undefined`, retains the inherited value.

When a logo image is supplied:

- Without a theme, logo defaults come from `QrLogoOptions()`.
- With a theme, defaults come from that theme's `createLogoOptions()`.
- Explicit logo fields override those defaults.

The base logo defaults are:

| Property | Default |
| --- | --- |
| Size fraction | `0.18` |
| Padding fraction | `0.04` |
| Background | Opaque white |
| Background shape | Rounded square |
| Corner radius fraction | `0.18` |

The logo background is independent of the QR background. This matters on
coloured QR backgrounds.

Native callers using a theme should pass its logo options explicitly to obtain
the same themed defaults:

```kotlin
val theme = QrThemes.Fintech
val configuration = QrStyleConfiguration.fromStyle(
    theme.createStyle(logo = theme.createLogoOptions()),
)
```

A supplied native logo image without `style.logo` retains the historical
`QrLogoOptions()` fallback.

## Finder inheritance and overrides

Finder patterns remain composed 7:5:3 eyes.

- `finderPatternShape = MatchModuleShape` uses the selected module shape.
- An outer or centre layer with shape `Inherit` uses `finderPatternShape`.
- The centre layer inherits from `finderPatternShape`, independently of an
  explicit outer-layer shape.
- The middle layer follows the outer-layer shape and uses the QR background.
- A missing finder colour uses the foreground gradient, when present, or the
  solid foreground.
- An explicit finder colour replaces the gradient for that layer.

`functionPatternStyle` controls non-finder function modules. It does not replace
the finder-layer settings. An explicit `functionPatternStyle` takes precedence
over the legacy `preserveFunctionPatterns` shorthand.

Web `finderPatternShape` accepts `match-module-shape`, `square`,
`rounded-square`, `circle` and `diamond`.

`finderOuterShape` and `finderCenterShape` accept `inherit`, `square`,
`rounded-square`, `circle` and `diamond`.

To remove an inherited Web setting, use:

```typescript
options.clearForegroundGradient = true;
options.clearFinderOuterColor = true;
options.clearFinderCenterColor = true;
```

Do not combine a clear flag with a replacement override for the same setting.
Such conflicting settings return `InvalidStyle` through the safe API.

Leave `logoDataUri` absent to render without a logo image. Themes provide logo
styling defaults, not image data.

## Colours and validation

Configuration hex colours use six-digit RGB values such as `#123C66`.
Supply alpha separately through the corresponding alpha property, in `0..255`.

Transparency is supported wherever the shared model permits it. Gradients and
explicit finder colours require opaque colours and an opaque QR background,
with the existing dark-on-light and minimum `4.5:1` contrast validation.

Logo size, padding, shape and radius use the shared validation rules. Placement
also checks mandatory QR patterns and the correction budget of each affected
Reed–Solomon block.

Mutable configuration objects defer style validation to `build()` or a safe
render method. Direct `QrStyle` construction retains eager validation.

## Explicit output geometry

Output dimensions are separate from visual styling.

Native renderers accept `QrRasterRenderOptions`; Web export accepts
`StyledQrExportOptions`.

| Mode | Native value | Web value | Geometry |
| --- | --- | --- | --- |
| Integer grid | `IntegerModules` | `integer-modules` | Whole physical pixels per module; centred grid |
| Fit | `Fit` | `fit` | Fills the output side using fractional module sizes |

New output-options APIs default to the integer grid. Both modes require at
least one physical pixel per module, including the quiet zone. Insufficient
dimensions are rejected rather than enlarged.

For version 1, a 21×21 matrix, quiet zone 4 and output side 300 px:

- Total grid: 29×29 modules.
- Integer mode: 10 px per module.
- Additional outer offset: 5 px.
- Matrix origin: 45 px from the top and left.

When the remaining space is odd, the extra pixel goes to the right and bottom.

On iOS, `sizePx` is the physical pixel side. The UIImage side in points is
`sizePx / effectiveScale`. A scale of `0` selects the screen scale.

| Requested pixels | Scale | UIImage side in points |
| --- | --- | --- |
| 300 | 1 | 300 |
| 300 | 2 | 150 |
| 300 | 3 | 100 |

Web PNG export creates a Canvas bitmap of exactly the requested dimensions.
Sized SVG establishes the same geometry when rasterized at that pixel side.
Subsequent CSS scaling or browser zoom can change pixel alignment.

## Equivalent Android, Swift and TypeScript examples

These examples request the same version-4 matrix and visual settings, with
410×410 physical output pixels. Supply the same decoded logo image on each
platform. The logo may be rectangular; renderers preserve its aspect ratio,
centre-crop it and clip it to the selected shape.

Android:

```kotlin
fun renderParityQr(
    logoBitmap: android.graphics.Bitmap,
): io.github.eugeneponomarev.dalmaqr.android.QrBitmapRenderResult {
    val options = QrStyleConfiguration().apply {
        backgroundHex = "#FFF0CC"
        quietZoneModules = 4
        moduleShape = QrModuleShape.RoundedSquare
        moduleScale = 0.84
        roundedModuleRadiusFraction = 0.22
        functionPatternStyle = QrFunctionPatternStyle.MatchDataModules

        finderOuterShape = QrFinderPatternLayerShape.Circle
        finderCenterShape = QrFinderPatternLayerShape.Diamond
        finderOuterColorHex = "#123C66"
        finderCenterColorHex = "#0F4C5C"

        foregroundGradient = QrGradientConfiguration().apply {
            startColorHex = "#075985"
            endColorHex = "#6D28D9"
        }

        logo = QrLogoConfiguration().apply {
            sizeFraction = 0.18
            paddingFraction = 0.04
            backgroundHex = "#DDEEFF"
            backgroundShape = QrLogoBackgroundShape.RoundedSquare
            cornerRadiusFraction = 0.22
        }
    }

    return StyledQrBitmapRenderer().renderWithOptions(
        content = "x",
        options = options,
        output = QrRasterRenderOptions(
            sizePx = 410,
            sizeMode = QrRasterSizeMode.IntegerModules,
        ),
        errorCorrection = QrErrorCorrectionLevel.H,
        logo = logoBitmap,
        minVersion = 4,
        maxVersion = 4,
    )
}
```

The renderer and result are in
`io.github.eugeneponomarev.dalmaqr.android`, encoding types are in `.core`,
and style/output types are in `.render`.

Swift:

```swift
import UIKit
import DalmaQR

@MainActor
func renderParityQr(logoImage: UIImage) -> QrImageRenderResult {
    let options = QrStyleConfiguration()
    options.backgroundHex = "#FFF0CC"
    options.quietZoneModules = 4
    options.moduleShape = .roundedsquare
    options.moduleScale = 0.84
    options.roundedModuleRadiusFraction = 0.22
    options.functionPatternStyle = .matchdatamodules

    options.finderOuterShape = .circle
    options.finderCenterShape = .diamond
    options.finderOuterColorHex = "#123C66"
    options.finderCenterColorHex = "#0F4C5C"

    let gradient = QrGradientConfiguration()
    gradient.startColorHex = "#075985"
    gradient.endColorHex = "#6D28D9"
    options.foregroundGradient = gradient

    let logoOptions = QrLogoConfiguration()
    logoOptions.sizeFraction = 0.18
    logoOptions.paddingFraction = 0.04
    logoOptions.backgroundHex = "#DDEEFF"
    logoOptions.backgroundShape = .roundedsquare
    logoOptions.cornerRadiusFraction = 0.22
    options.logo = logoOptions

    return StyledQrImageRenderer().renderWithRasterOptions(
        content: "x",
        options: options,
        output: QrRasterRenderOptions(
            sizePx: 410,
            sizeMode: .integermodules
        ),
        errorCorrection: .h,
        scale: 3,
        logo: logoImage,
        minVersion: 4,
        maxVersion: 4
    )
}
```

The Swift example requests 410 physical pixels at scale 3, so its UIImage
logical side is approximately 136.67 points.

TypeScript, in a browser:

```typescript
import {
  StyledQrOptions,
  StyledQrLogoOptions,
  StyledQrGradientOptions,
  StyledQrExportOptions,
  renderStyledQrPng,
} from "dalma-qr";
import type { StyledQrPngResult } from "dalma-qr";

function renderParityQr(
  logoDataUri: string,
): Promise<StyledQrPngResult> {
  const options = new StyledQrOptions();
  options.errorCorrection = "H";
  options.minVersion = 4;
  options.maxVersion = 4;
  options.backgroundHex = "#FFF0CC";
  options.quietZoneModules = 4;
  options.moduleShape = "rounded-square";
  options.moduleScale = 0.84;
  options.roundedModuleRadiusFraction = 0.22;
  options.functionPatternStyle = "match-data-modules";

  options.finderOuterShape = "circle";
  options.finderCenterShape = "diamond";
  options.finderOuterColorHex = "#123C66";
  options.finderCenterColorHex = "#0F4C5C";

  options.foregroundGradient = new StyledQrGradientOptions(
    "#075985",
    "#6D28D9",
  );

  const logo = new StyledQrLogoOptions();
  logo.sizeFraction = 0.18;
  logo.paddingFraction = 0.04;
  logo.backgroundHex = "#DDEEFF";
  logo.backgroundShape = "rounded-square";
  logo.cornerRadiusFraction = 0.22;
  options.logo = logo;
  options.logoDataUri = logoDataUri;

  return renderStyledQrPng(
    "x",
    new StyledQrExportOptions(410, "integer-modules"),
    options,
  );
}
```

`logoDataUri` must contain a complete base64 PNG, JPEG or WebP image.
PNG export decodes the image before rendering.

The gradient configuration in all three examples uses its default diagonal
from `(0, 0)` to `(1, 1)`.


## Safe results and error handling

| Platform | Safe entry point | Output property |
| --- | --- | --- |
| Android | `StyledQrBitmapRenderer.renderWithOptions` | `bitmap` |
| iOS | `StyledQrImageRenderer.renderWithRasterOptions` | `image` |
| Web SVG | `renderStyledQrSvg`, `renderStyledQrSvgForExport` | `svg` |
| Web PNG | `renderStyledQrPng` | `dataUri` |

Each result distinguishes:

- Success: `isSuccess` is true, with output and no error.
- Empty: `isEmpty` is true, with no output and no error.
- Failure: both flags are false, with an error containing `code` and `message`.

Valid blank input, including whitespace, returns an empty result from these
high-level APIs. Style and independent generation/output parameters are
validated before the blank-input check. Payload-dependent checks, including
logo placement and image decoding, are skipped for an empty result.

| Error category | Meaning |
| --- | --- |
| `InvalidStyle` | Invalid visual configuration, colour, gradient or contrast |
| `InvalidRenderParameters` | Invalid dimensions, scale, version bounds or generation options |
| `PayloadTooLong` | Payload does not fit the allowed versions and correction level |
| `LogoValidationFailed` | Invalid Web logo data, undecodable PNG-export logo or unsafe placement |
| `RenderFailed` | Other rendering or backend failure |

Native results expose `QrRenderErrorCode`; Web results expose its entry name
as a string. Swift imports the enum cases using names such as `.invalidstyle`
and `.payloadtoolong`.

### Recovering from a failed render

Clear the previous QR image whenever the current request fails or returns empty.
Otherwise a user could scan a valid code for the previous payload. Use the error
code to choose a recovery action. Message text can change between releases.

| Code | What to try |
| --- | --- |
| `InvalidStyle` | Reset the invalid override. A logo fraction outside the allowed range fails here, before placement is checked. |
| `InvalidRenderParameters` | Check the version range and output size. For raster output, allow at least one pixel per module including the quiet zone. This only establishes that the image can be rendered. |
| `PayloadTooLong` | Shorten the content or raise a restrictive maximum QR version. Increasing PNG dimensions alone cannot increase payload capacity. |
| `LogoValidationFailed` | Check the logo data, then reduce the logo or its padding. Try the same content without a logo. |
| `RenderFailed` | Check the rendering backend and record the platform and error code without logging the payload. |

These codes apply to the result APIs listed above. For Kotlin Core,
`QrCodeGenerator.encodeText` throws `IllegalArgumentException` for invalid
version bounds or content that does not fit. Validate bounds first and handle
the exception at the encoding call. A directly constructed `QrStyle` can
also fail before rendering.

On Android, `StyledQrView.lastRenderError` provides a message after rendering.
The Compose `StyledQrCode` adapter has no error callback. Use
`StyledQrBitmapRenderer.renderWithOptions` when the UI needs a structured
result. On iOS, use the image result or inspect `lastRenderErrorCode` after
calling `render`.

For example, handle a browser PNG result explicitly:

```typescript
const result = await renderParityQr(logoDataUri);

if (result.error) {
  imageElement.removeAttribute("src");
  console.error(result.error.code);
} else if (result.isEmpty) {
  imageElement.removeAttribute("src");
} else if (result.dataUri != null) {
  imageElement.src = result.dataUri;
}
```

SVG generation validates logo data-URI syntax and shared placement safety.
The browser decodes embedded images when displaying the SVG. A successful SVG
result alone does not confirm that embedded image bytes are decodable.

Successful PNG export requires browser Canvas 2D support. Encoding, matrix
decoding and SVG generation are also usable from Node.js.
