# Android: View, XML and Compose

> Part of the [Styled QR KMP documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

## Android View and XML

Add the Android View module, then create `StyledQrView` exactly as any other Android view:

```kotlin
dependencies {
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-android-view:<version>")
}

val qrView = StyledQrView(context).apply {
    setQrCode(
        content = "https://eugeneponomarev.github.io/styled-qr-kmp/",
        errorCorrection = QrErrorCorrectionLevel.H,
        style = QrStyle(
            foreground = QrColor.fromHex("#14532D"),
            moduleShape = QrModuleShape.Circle,
            moduleScale = 0.92,
            functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
        ),
    )
}
```

The same component supports XML. Its `qrLogo` attribute accepts a bitmap, vector, or other Android
drawable resource. Its logo area is still validated by the shared renderer.

```xml
<io.github.eugeneponomarev.styledqr.android.StyledQrView
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="240dp"
    android:layout_height="240dp"
    app:qrContent="https://eugeneponomarev.github.io/styled-qr-kmp/"
    app:qrErrorCorrection="h"
    app:qrForegroundColor="#14532D"
    app:qrModuleShape="circle"
    app:qrModuleScale="0.92"
    app:qrFunctionPatternStyle="matchDataModules" />
```

A safe foreground gradient can also be configured directly from XML:

```xml
<io.github.eugeneponomarev.styledqr.android.StyledQrView
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="240dp"
    android:layout_height="240dp"
    app:qrContent="https://eugeneponomarev.github.io/styled-qr-kmp/"
    app:qrGradientStartColor="#075985"
    app:qrGradientEndColor="#6D28D9"
    app:qrGradientStartX="0.0"
    app:qrGradientStartY="0.0"
    app:qrGradientEndX="1.0"
    app:qrGradientEndY="1.0" />
```

Both gradient colours must be provided together. The coordinate attributes are
optional and default to the full diagonal from `(0, 0)` to `(1, 1)`.
The same safety validation as the shared `QrStyle` API applies during inflation.

This example shows a subset of the supported XML attributes.
See `qrcode-android-view/src/main/res/values/attrs.xml` for the complete list.

`app:qrFunctionPatternStyle` is optional. When omitted, it defaults to `matchDataModules`,
matching the shared `QrStyle` default. Explicit `preserveAll` and
`preserveFindersAndAlignment` values keep their existing meanings.

`QrStyle` validates its configuration eagerly. Invalid gradient coordinates,
alpha values, or contrast throw `IllegalArgumentException` when the style is
constructed. These construction-time errors occur before rendering and therefore
are not reported through renderer properties such as `StyledQrView.lastRenderError`.

## Jetpack Compose

`qrcode-compose` is optional: it is the only module that brings an AndroidX Compose UI dependency.
It delegates to `StyledQrView`, so styling and logo-safety rules stay identical to XML and
imperative code.

```kotlin
dependencies {
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-compose:<version>")
}

StyledQrCode(
    content = "https://eugeneponomarev.github.io/styled-qr-kmp/",
    modifier = Modifier.size(240.dp),
    style = QrStyle(
        foreground = QrColor.fromHex("#143A5A"),
        moduleShape = QrModuleShape.RoundedSquare,
        moduleScale = 0.92,
    ),
)
```

## Android XML logo backing

The XML adapter also supports an independent logo background, shape and radius:

```xml
<io.github.eugeneponomarev.styledqr.android.StyledQrView
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="240dp"
    android:layout_height="240dp"
    app:qrContent="https://eugeneponomarev.github.io/styled-qr-kmp/"
    app:qrErrorCorrection="h"
    app:qrBackgroundColor="#FFF0CC"
    app:qrLogo="@drawable/logo"
    app:qrLogoSizeFraction="0.18"
    app:qrLogoPaddingFraction="0.04"
    app:qrLogoBackgroundColor="#DDEEFF"
    app:qrLogoBackgroundShape="roundedSquare"
    app:qrLogoCornerRadiusFraction="0.22" />
```

Background shapes are `square`, `roundedSquare` and `circle`.
Android XML colour literals use Android's colour syntax, including
`#AARRGGBB` when alpha is supplied.
