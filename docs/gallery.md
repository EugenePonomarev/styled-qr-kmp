# Gallery

> Part of the [Styled QR KMP documentation](../README.md). Related: [Scanability](scanability.md) · [Styling](styling.md).

**Generated from repository main.** These visual APIs are available in the current release. Gallery files illustrate the current repository and are not
byte snapshots of a particular published release.

## High-density codes, shaped modules and logos

Scan any gallery code to open the [Styled QR KMP project site](https://eugeneponomarev.github.io/styled-qr-kmp/).
These four examples use QR version 20, error correction H and a 97 Г— 97 module matrix.
Each SVG is exported at 1260 Г— 1260 pixels with integer module sizing.
Open a preview to view the full-size SVG.

| Circular modules + lighthouse | Gradient + monogram |
| --- | --- |
| <a href="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-circle-logo.svg"><img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-circle-logo.svg" alt="QR code with blue circular modules and a central lighthouse illustration" width="360" height="360"></a> | <a href="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-gradient-logo.svg"><img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-gradient-logo.svg" alt="QR code with a blue-to-purple gradient and a central monogram" width="360" height="360"></a> |

Compare the same URL with
[square modules](https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-square.svg)
or [circular modules without a logo](https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/story-circle.svg).
The gallery URL is defined in
[GalleryPayloads.kt](https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/tools/gallery-generator/src/main/kotlin/io/github/eugeneponomarev/styledqr/gallery/GalleryPayloads.kt).

## Centre logos

These URL examples combine theme styles with a circular logo background.

| Fintech + monogram | Aurora + lighthouse |
| --- | --- |
| <a href="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/logo-monogram.svg"><img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/logo-monogram.svg" alt="Fintech QR code with a central circular monogram" width="240" height="240"></a> | <a href="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/logo-lighthouse.svg"><img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/logo-lighthouse.svg" alt="Aurora QR code with a central lighthouse illustration" width="240" height="240"></a> |

Some IDE SVG previews omit embedded logo images. Open the SVG directly in a
browser to inspect the complete image.

## Themes and finder styles

| Aurora | Fintech | Minimal |
| --- | --- | --- |
| <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-aurora.svg" alt="Aurora theme QR code" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-fintech.svg" alt="Fintech theme QR code" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-minimal.svg" alt="Minimal theme QR code" width="176" height="176"> |

| Neon | Wedding | Coffee |
| --- | --- | --- |
| <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-neon.svg" alt="Neon theme QR code" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-wedding.svg" alt="Wedding theme QR code" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-coffee.svg" alt="Coffee theme QR code" width="176" height="176"> |

| Cyber | Linear gradient | Branded finders |
| --- | --- | --- |
| <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/theme-cyber.svg" alt="Cyber theme QR code" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/linear-gradient.svg" alt="QR code with a blue-to-purple linear gradient" width="176" height="176"> | <img src="https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/main/docs/gallery/branded-finders.svg" alt="QR code with rounded outer finders and circular centres" width="176" height="176"> |

Additional examples:
[backed centre logo](https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/docs/gallery/logo-backed.svg),
[512 px integer modules](https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/docs/gallery/raster-integer-modules.svg),
[512 px fit sizing](https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/docs/gallery/raster-fit.svg).

Both sizing examples are SVG files with explicit pixel geometry.

## Start with a theme

```kotlin
import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer
import io.github.eugeneponomarev.styledqr.theme.QrThemes

val qrCode = QrCodeGenerator.encodeText("https://eugeneponomarev.github.io/styled-qr-kmp/")
val style = QrThemes.Fintech.createStyle()
val svg = SvgQrRenderer.render(qrCode, style)
```

Use the same theme style with the native Android and iOS renderers.
