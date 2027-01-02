# Android: View, XML and Compose

> Part of the [Dalma QR documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

Follow the [Maven Central setup](installation.md#maven-central) and replace `<version>` with the Dalma QR version you use, for example `0.6.0`.

Choose [Android View or XML](#android-view-and-xml) for a View layout or [Jetpack Compose](#jetpack-compose) for a composable screen. Add only the dependency for your chosen UI.

## Requirements

Android API 26 (Android 8.0) or newer. The Android artifacts target Java 17 bytecode. See the [reference build configuration](installation.md#reference-build-configuration) for Kotlin, AGP, compileSdk and Compose versions.

## Android View and XML

Add the View module to your app’s `build.gradle.kts`.

```kotlin
dependencies {
    implementation("io.github.eugeneponomarev:dalma-qr-android-view:<version>")
}
```

Add this helper to a Kotlin file in your app. Place the imports after the package declaration.

```kotlin
import android.app.Activity
import android.view.Gravity
import android.widget.FrameLayout
import io.github.eugeneponomarev.dalmaqr.android.StyledQrView
import io.github.eugeneponomarev.dalmaqr.core.QrErrorCorrectionLevel
import io.github.eugeneponomarev.dalmaqr.render.QrColor
import io.github.eugeneponomarev.dalmaqr.render.QrFunctionPatternStyle
import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape
import io.github.eugeneponomarev.dalmaqr.render.QrStyle

fun Activity.showQrCode() {
    val qrView = StyledQrView(this)
    qrView.setQrCode(
        content = "https://eugeneponomarev.github.io/dalma-qr/",
        errorCorrection = QrErrorCorrectionLevel.H,
        style = QrStyle(
            foreground = QrColor.fromHex("#14532D"),
            moduleShape = QrModuleShape.Circle,
            moduleScale = 0.92,
            functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
        ),
    )
    val size = (240 * resources.displayMetrics.density).toInt()
    val root = FrameLayout(this)
    root.addView(qrView, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
    setContentView(root)
}
```

Call `showQrCode()` after `super.onCreate(savedInstanceState)` in a dedicated Activity. This replaces its content. In an existing layout, add the view to its parent instead.

### XML layout

Alternatively, save the following layout as `res/layout/activity_qr.xml` and call `setContentView(R.layout.activity_qr)` in your Activity. The optional `qrLogo` attribute accepts a bitmap, vector, or other Android
drawable resource. Its logo area is still validated by the shared renderer.

```xml
<FrameLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <io.github.eugeneponomarev.dalmaqr.android.StyledQrView
        android:layout_gravity="center"
        android:layout_width="240dp"
        android:layout_height="240dp"
        app:qrContent="https://eugeneponomarev.github.io/dalma-qr/"
        app:qrErrorCorrection="h"
        app:qrForegroundColor="#14532D"
        app:qrModuleShape="circle"
        app:qrModuleScale="0.92"
        app:qrFunctionPatternStyle="matchDataModules" />
</FrameLayout>
```

A safe foreground gradient can also be configured directly from XML:

```xml
<io.github.eugeneponomarev.dalmaqr.android.StyledQrView
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="240dp"
    android:layout_height="240dp"
    app:qrContent="https://eugeneponomarev.github.io/dalma-qr/"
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
See `dalma-qr-android-view/src/main/res/values/attrs.xml` for the complete list.

`app:qrFunctionPatternStyle` is optional. When omitted, it defaults to `matchDataModules`,
matching the shared `QrStyle` default. Explicit `preserveAll` and
`preserveFindersAndAlignment` values keep their existing meanings.

`QrStyle` validates its configuration eagerly. Invalid gradient coordinates,
alpha values, or contrast throw `IllegalArgumentException` when the style is
constructed. These construction-time errors occur before rendering and therefore
are not reported through renderer properties such as `StyledQrView.lastRenderError`.

## Jetpack Compose

`dalma-qr-compose` is optional: it is the only module that brings an AndroidX Compose UI dependency.
It delegates to `StyledQrView`, so styling and logo-safety rules stay identical to XML and
imperative code.

```kotlin
dependencies {
    implementation("io.github.eugeneponomarev:dalma-qr-compose:<version>")
}
```

In a Compose-enabled app, add this function to a Kotlin file and call `WebsiteQr()` from your screen’s composable.

```kotlin
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.github.eugeneponomarev.dalmaqr.compose.StyledQrCode
import io.github.eugeneponomarev.dalmaqr.render.QrColor
import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape
import io.github.eugeneponomarev.dalmaqr.render.QrStyle

@Composable
fun WebsiteQr() {
    StyledQrCode(
        content = "https://eugeneponomarev.github.io/dalma-qr/",
        modifier = Modifier.size(240.dp),
        style = QrStyle(
            foreground = QrColor.fromHex("#143A5A"),
            moduleShape = QrModuleShape.RoundedSquare,
            moduleScale = 0.92,
        ),
    )
}
```

Run the app and scan the displayed code with a second device. It should open the Dalma QR website.

## Android XML logo backing

The XML adapter also supports an independent logo background, shape and radius:

```xml
<io.github.eugeneponomarev.dalmaqr.android.StyledQrView
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="240dp"
    android:layout_height="240dp"
    app:qrContent="https://eugeneponomarev.github.io/dalma-qr/"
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
