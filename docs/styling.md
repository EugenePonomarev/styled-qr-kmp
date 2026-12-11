# Themes and safe linear gradients

> Part of the [Styled QR KMP documentation](../README.md). Related: [Scanability](scanability.md) · [Gallery](gallery.md).

## Built-in themes

Seven themes are available on all rendering platforms:
Aurora, Fintech, Minimal, Neon, Wedding, Coffee, and Cyber.

```kotlin
val style = QrThemes.Fintech.createStyle()

val styleWithLogo = QrThemes.Fintech.createStyle(
    logo = QrThemes.Fintech.createLogoOptions(),
)
```

A built-in theme can also be used as the base for a custom safe gradient:
```kotlin
val gradientStyle = QrThemes.Fintech.createGradientStyle(
    gradient = QrLinearGradient(
        startColor = QrColor.fromHex("#075985"),
        endColor = QrColor.fromHex("#6D28D9"),
    ),
)
```

Web applications can select a theme directly:

```typescript
import {
  getStyledQrThemeIds,
  generateThemedQrSvg,
  generateThemedQrSvgWithLogo,
} from "styled-qr-kmp-web";

const themes = getStyledQrThemeIds();
const svg = generateThemedQrSvg("https://eugeneponomarev.github.io/styled-qr-kmp/", "fintech");

// logoDataUri contains a complete base64 PNG, JPEG, or WebP data URI.
const svgWithLogo = generateThemedQrSvgWithLogo(
  "https://eugeneponomarev.github.io/styled-qr-kmp/",
  "fintech",
  logoDataUri,
);
```

Error correction defaults to H. Supply `errorCorrection` as the third argument
to `generateThemedQrSvg`, or the fourth argument to `generateThemedQrSvgWithLogo`,
to select another level.

For a custom style with a logo, use `generateStyledQrSvgWithLogo`.
All logo placements use the shared layout validation and may be rejected
when they overlap mandatory QR patterns or exceed the correction budget.

## Safe linear gradients

Safe Linear Gradients are introduced in version 0.3.0.

`QrStyle.foregroundGradient` fills dark modules and both dark finder layers with one
global gradient. `foreground` remains the solid fallback when the gradient is absent.

Coordinates range from `(0, 0)` at the top left of the QR matrix to `(1, 1)` at
the bottom right, excluding the quiet zone. The background, quiet zone, finder
middle rings, and logo background remain solid.

```kotlin
val qrCode = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/styled-qr-kmp/")

val style = QrStyle(
    background = QrColor.White,
    moduleShape = QrModuleShape.RoundedSquare,
    moduleScale = 0.90,
    foregroundGradient = QrLinearGradient(
        startColor = QrColor.fromHex("#075985"),
        endColor = QrColor.fromHex("#6D28D9"),
        start = QrGradientPoint(0.0, 0.0),
        end = QrGradientPoint(1.0, 1.0),
    ),
)

val svg = qrCode.toSvg(style)

// Android:
// qrCode.toBitmap(sizePx = 512, style = style)

// iOS:
// qrCode.toUIImage(sizePoints = 240.0, style = style)
```

Safe gradients currently use a conservative dark-on-light policy: every gradient
colour must remain darker than the background. Light-on-dark and inverse-polarity
QR gradients are intentionally rejected in version 0.3.0.

Version 0.3.0 uses a fixed conservative minimum contrast ratio of `4.5:1` for
Safe Linear Gradients. This is a library safety policy, not a claim that
ISO/IEC 18004 defines QR contrast using WCAG ratios.

Gradient validation covers every colour reachable by the shared 8-bit sRGB
interpolation model. A channel-wise upper bound proves simple gradients safe;
otherwise validation checks every interval where the rounded RGB colour is
constant and every rounding boundary. Intermediate colours can have lower
contrast than both endpoints.

Gradient colours and the background must be fully opaque.

`QrStyle` validates these rules eagerly. Invalid coordinates, alpha values, or
contrast throw `IllegalArgumentException` while the style is being constructed,
before rendering begins.

Web consumers can use the separate export without changing existing calls to
`generateStyledQrSvg`:

```ts
import {
  StyledQrLinearGradientOptions,
  generateStyledQrSvgWithLinearGradient,
} from "styled-qr-kmp-web";

const options = new StyledQrLinearGradientOptions(
  "#075985",
  "#6D28D9",
);

options.startX = 0.0;
options.startY = 0.0;
options.endX = 1.0;
options.endY = 1.0;
options.background = "#FFFFFF";
options.moduleShape = "rounded-square";
options.moduleScale = 0.90;
options.errorCorrection = "H";

const svg = generateStyledQrSvgWithLinearGradient(
  "https://eugeneponomarev.github.io/styled-qr-kmp/",
  options,
);
```

StyledQrLinearGradientOptions requires the start and end colours. Other
properties are mutable options with safe defaults: startX, startY, endX,
endY, background, moduleShape, moduleScale, functionPatternStyle,
errorCorrection, and logoDataUri.

Logo placement retains its existing safety checks. Scan the final image on target
devices before release.
