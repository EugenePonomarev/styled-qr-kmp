package io.github.eugeneponomarev.styledqr.gallery

import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.nio.file.LinkOption
import java.nio.file.Path
import java.nio.file.StandardCopyOption
import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator

import io.github.eugeneponomarev.styledqr.core.QrErrorCorrectionLevel
import io.github.eugeneponomarev.styledqr.theme.QrThemes
import io.github.eugeneponomarev.styledqr.render.QrModuleShape
import io.github.eugeneponomarev.styledqr.render.QrFunctionPatternStyle
import io.github.eugeneponomarev.styledqr.render.QrLogoBackgroundShape
import io.github.eugeneponomarev.styledqr.render.QrFinderPatternLayerShape
import io.github.eugeneponomarev.styledqr.render.QrStyleConfiguration
import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer
import java.util.Base64

private data class HomeStyle(
    val id: String,
    val color: String,
    val shape: QrModuleShape,
    val scale: Int,
    val radius: Int,
    val frame: QrFinderPatternLayerShape,
    val center: QrFinderPatternLayerShape = frame,
    val backing: QrLogoBackgroundShape = QrLogoBackgroundShape.RoundedSquare,
) {
    val file = "playground/home-$id.svg"
    val patterns = if (shape == QrModuleShape.Square) {
        QrFunctionPatternStyle.PreserveAll
    } else {
        QrFunctionPatternStyle.MatchDataModules
    }

    fun style() = QrStyleConfiguration.fromStyle(
        QrThemes.Fintech.createStyle(logo = QrThemes.Fintech.createLogoOptions()),
    ).apply {
        foregroundHex = color
        moduleShape = shape
        moduleScale = scale / 100.0
        roundedModuleRadiusFraction = radius / 100.0
        finderOuterShape = frame
        finderCenterShape = center
        functionPatternStyle = patterns
        requireNotNull(logo).apply {
            sizeFraction = 0.16
            paddingFraction = 0.02
            backgroundShape = backing
            cornerRadiusFraction = 0.18
        }
    }.build().let { requireNotNull(it.style) { it.error.toString() } }

    fun button(): String {
        fun key(value: Enum<*>) = value.name.replace("RoundedSquare", "rounded-square").lowercase()
        val mode = if (patterns == QrFunctionPatternStyle.PreserveAll) "preserve-all" else "match-data-modules"
        return """
            <button aria-label="$id" style="--c:$color" data-file="$file" data-shape="${key(shape)}"
              data-scale="$scale" data-radius="$radius" data-frame="${key(frame)}" data-center="${key(center)}"
              data-backing="${key(backing)}" data-patterns="$mode"></button>
        """.trimIndent()
    }
}

private val homeStyles = listOf(
    HomeStyle("ink", "#18181e", QrModuleShape.RoundedSquare, 92, 30, QrFinderPatternLayerShape.RoundedSquare),
    HomeStyle(
        "violet", "#6542cf", QrModuleShape.Circle, 98, 35, QrFinderPatternLayerShape.Circle,
        backing = QrLogoBackgroundShape.Circle,
    ),
    HomeStyle(
        "forest", "#006959", QrModuleShape.Square, 100, 0, QrFinderPatternLayerShape.Square,
        backing = QrLogoBackgroundShape.Square,
    ),
    HomeStyle(
        "berry", "#b43255", QrModuleShape.RoundedSquare, 94, 45,
        QrFinderPatternLayerShape.RoundedSquare, QrFinderPatternLayerShape.Circle,
    ),
)

internal val docsWebModules = listOf(
    "kotlin_org_jetbrains_kotlin_kotlin_dom_api_compat.mjs",
    "kotlin-kotlin-stdlib.mjs",
    "styled-qr-kmp-qrcode-core.mjs",
    "styled-qr-kmp-qrcode-web.mjs",
)

private val copiedAssets = listOf(
    "playground/logo.png",
    "playground/studio.css",
    "playground/design.css",
    "playground/docs.mjs",
    "playground/appearance.js",
    "playground/home.mjs",
    "playground/home.css",
    "playground/gallery.mjs",
    "playground/gallery.css",
    "playground/config.mjs",
    "playground/history.mjs",
    "playground/state.mjs",
    "playground/config-file.mjs",
    "playground/settings.mjs",
    "playground/presets.mjs",
    "playground/safety-demo.mjs",
    "playground/module-controls.mjs",
    "playground/finder-controls.mjs",
    "playground/color-controls.mjs",
    "playground/gradient-controls.mjs",
    "playground/logo-controls.mjs",
    "playground/options.mjs",
    "playground/codegen/android-view.mjs",
    "playground/codegen/compose.mjs",
    "playground/codegen/escaping.mjs",
    "playground/codegen/index.mjs",
    "playground/codegen/javascript.mjs",
    "playground/codegen/kotlin-style.mjs",
    "playground/codegen/kotlin.mjs",
    "playground/codegen/swift.mjs",
    "playground/renderer.mjs",
    "playground/exporter.mjs",
    "playground/scanability.mjs",
    "playground/highlight.mjs",
    "playground/prism.mjs",
)
private const val storyFile = "playground/home-story.svg"
private const val storyText = "Dalma QR — Every spot in its place. " +
    "Create QR codes for Android, iOS and Web with one open-source library. " +
    "Try different module shapes, add a logo and compare scanability before exporting. " +
    "Explore the examples at " + GalleryPayloads.projectUrl

internal val playgroundAssets = copiedAssets + homeStyles.map { it.file } + storyFile
internal val safetyAssets = listOf(
    "safety/contrast-good.svg",
    "safety/contrast-low.svg",
    "safety/quiet-zone-good.svg",
    "safety/quiet-zone-bad.svg",
)

private fun safetyStyle(fg: String, zone: Int) =
    QrStyleConfiguration.fromStyle(QrThemes.Minimal.createStyle()).apply {
        foregroundHex = fg
        quietZoneModules = zone
        moduleShape = QrModuleShape.Square
    }.build().let { requireNotNull(it.style) { it.error.toString() } }
internal const val PLAYGROUND_ENTRY = "playground/main.mjs"

private const val LOCAL_PREVIEW_IMPORT =
    "../../../qrcode-web/build/packages/js/styled-qr-kmp-qrcode-web.mjs"

internal const val SITE_PLAYGROUND_IMPORT =
    "../web/styled-qr-kmp-qrcode-web.mjs"

private fun escapeHtml(value: String): String = buildString {
    value.forEach { character ->
        when (character) {
            '&' -> append("&amp;")
            '<' -> append("&lt;")
            '>' -> append("&gt;")
            '"' -> append("&quot;")
            '\'' -> append("&#39;")
            else -> append(character)
        }
    }
}

private fun sitePage(
    title: String,
    currentPage: String,
    content: String,
    extraHead: String = "",
    footer: String = defaultFooter(),
): String {
    val navigation = listOf(
        "gallery.html" to "Gallery",
        "playground.html" to "QR Builder",
        "getting-started.html" to "Documentation",
        "safety.html" to "Safety",
    ).joinToString("\n") { (href, label) ->
        val current = if (href == currentPage) """ aria-current="page"""" else ""
        """      <a href="$href"$current>$label</a>"""
    }

    return """
        <!doctype html>
        <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <meta name="color-scheme" content="light dark">
          <title>${escapeHtml(title)} · Dalma QR</title>
          <script src="playground/appearance.js"></script>
          <link rel="stylesheet" href="playground/design.css">
        $extraHead
        </head>
        <body>
          <header class="site-bar">
            <a class="brand" href="index.html">
              <img src="playground/logo.png" alt="" width="34" height="34">
              Dalma QR
            </a>
            <nav aria-label="Primary">
        $navigation
            </nav>
            <div class="site-tools">
              <button type="button" id="appearance" class="icon-button" aria-label="Dark mode" aria-pressed="false" data-tip="Dark mode">
                <svg class="dalma-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg>
              </button>
              <a class="github" href="https://github.com/EugenePonomarev/styled-qr-kmp">GitHub</a>
            </div>
          </header>
          <main>
        $content
          </main>
        $footer
        <script type="module" src="playground/docs.mjs"></script>
</body>
        </html>
    """.trimIndent() + "\n"
}

private fun galleryCards(): String =
    GalleryCatalog.recipes.joinToString("\n") { recipe ->
        val fileName = escapeHtml(recipe.fileName)
        val caption = escapeHtml(recipe.caption)
        """
        <a href="gallery/$fileName">
          <img src="gallery/$fileName" alt="$caption QR code" width="180" height="180" loading="lazy">
          $caption
        </a>
        """.trimIndent()
    }

private fun defaultFooter(): String = """
    <footer class="site-bottom">
              <a class="brand" href="index.html"><img src="playground/logo.png" width="32" height="33" alt="">Dalma QR</a>
              <a href="gallery.html">Gallery</a>
              <a href="playground.html">QR Builder</a>
              <a href="getting-started.html">Documentation</a>
              <a href="safety.html">Safety</a>
              <a href="https://github.com/EugenePonomarev/styled-qr-kmp">GitHub ↗</a>
            </footer>
""".trimIndent()

private fun homeFooter(version: String): String = """
    <footer class="site-bottom links">
      <div>
        <a class="brand" href="index.html"><img src="playground/logo.png" width="32" height="33" alt="">Dalma QR</a>
        <span>Every spot in its place.</span>
        <a href="https://github.com/EugenePonomarev/styled-qr-kmp/releases">Version ${escapeHtml(version)}</a>
      </div>
      <div><b>Explore</b><a href="playground.html">QR Builder</a><a href="gallery.html">Gallery</a>
        <a href="#studio">Styling</a></div>
      <div><b>Developers</b><a href="getting-started.html">Documentation</a>
        <a href="#start">Quick start</a><a href="safety.html">Scan safety</a></div>
      <div><b>Project</b>
        <a href="https://github.com/EugenePonomarev/styled-qr-kmp">GitHub ↗</a>
        <a href="https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/CHANGELOG.md">Changelog</a>
        <a href="https://github.com/EugenePonomarev/styled-qr-kmp/issues">Report an issue</a>
        <a href="https://github.com/EugenePonomarev/styled-qr-kmp/blob/main/LICENSE">License</a>
      </div>
    </footer>
""".trimIndent()

private fun homeContent(version: String): String = """
    <div class="hero">
      <div>
        <h1>QR codes<br>with <em>character.</em></h1>
        <p>Create distinctive, scannable QR codes for Android, iOS and Web with one open-source library.</p>
        <div class="row">
          <a class="btn primary" href="playground.html" id="open-builder">Open QR Builder</a>
          <a class="btn" href="getting-started.html">Get started</a>
        </div>
        <small>Open source · Kotlin Multiplatform · SVG &amp; PNG</small>
      </div>
      <div class="art">
        <i></i><i></i><i></i>
        <img class="sheet" fetchpriority="high" src="${homeStyles.first().file}" alt="QR code for the Dalma QR website"
          data-content="${GalleryPayloads.projectUrl}">
        <div class="palette" role="group" aria-label="QR style" hidden>
          ${homeStyles.joinToString("\n") { it.button() }}
        </div>
      </div>
    </div>

    <section id="start" data-version="${escapeHtml(version)}">
      <div class="split">
        <h2>Quick start</h2>
      </div>
      <div>
        <div class="row" id="tabs" role="group" aria-label="Platform" hidden>
          <button value="compose">Compose</button>
          <button value="android-view">Android View</button>
          <button value="ios">UIKit</button>
          <button value="swiftui">SwiftUI</button>
          <button value="web">JavaScript</button>
          <button value="typescript">TypeScript</button>
          <button value="android">Kotlin</button>
        </div>
      </div>
      <div class="snippet">
        <button id="copy-start" hidden>Copy</button>
        <pre tabindex="0"><code id="compose">StyledQrCode(
    content = "${GalleryPayloads.projectUrl}",
    modifier = Modifier.size(240.dp),
    errorCorrection = QrErrorCorrectionLevel.H,
    style = QrThemes.Fintech.createStyle(),
)</code><code id="ios" hidden>let renderer = StyledQrImageRenderer()
renderer.content = "${GalleryPayloads.projectUrl}"
imageView.image = renderer.render(sizePoints: 240, scale: 0)</code><code id="web" hidden>import { StyledQrOptions, renderStyledQrSvg } from "styled-qr-kmp-web"

const options = new StyledQrOptions()
options.themeId = "fintech"
const result = renderStyledQrSvg("${GalleryPayloads.projectUrl}", options)</code><code id="android-view" hidden>val qrView = StyledQrView(context).apply {
    setQrCode(
        content = "${GalleryPayloads.projectUrl}",
        errorCorrection = QrErrorCorrectionLevel.H,
        style = QrThemes.Fintech.createStyle(),
    )
}</code><code id="swiftui" hidden>// Add examples/ios/StyledQrCodeView.swift to your app target.
StyledQrCodeView(content: "${GalleryPayloads.projectUrl}")</code><code id="android" hidden>val qr = QrCodeGenerator.encodeText(
    "${GalleryPayloads.projectUrl}", QrErrorCorrectionLevel.H,
)
val svg = SvgQrRenderer.render(qr, QrThemes.Fintech.createStyle())</code><code id="typescript" hidden>import { StyledQrOptions, renderStyledQrSvg } from "styled-qr-kmp-web"

const options: StyledQrOptions = new StyledQrOptions()
options.themeId = "fintech"
const result = renderStyledQrSvg("${GalleryPayloads.projectUrl}", options)</code></pre>
      </div>
      <div class="row">
        <a href="getting-started.html">Installation guide</a> · <a href="safety.html">Scan safety</a>
      </div>
    </section>

    <section class="duo" id="studio">
      <div>
        <h2>Style every detail.</h2>
        <p>Change the modules, corner markers and colors. Take the result into QR Builder to fine-tune it.</p>
        <div id="controls" hidden>
          <fieldset><legend>Modules</legend>
            <div class="row" id="shapes">
              <button value="rounded-square">Rounded</button><button value="square">Square</button>
              <button value="circle">Circle</button><button value="diamond">Diamond</button>
            </div>
          </fieldset>
          <fieldset><legend>Corner markers</legend>
            <div class="row" id="frames">
              <button value="rounded-square">Rounded</button><button value="square">Square</button>
              <button value="circle">Circle</button>
            </div>
          </fieldset>
          <div class="row">
            <fieldset><legend>Color</legend><div id="paint" class="row">
              <button value="gradient">Gradient</button><button value="solid">Solid</button>
            </div></fieldset>
            <fieldset><legend>Logo</legend><div id="mark" class="row">
              <button value="on">On</button><button value="off">Off</button>
            </div></fieldset>
          </div>
        </div>
        <p role="status" id="demo-status"></p>
        <a class="btn primary" id="continue" href="playground.html">Continue in QR Builder →</a>
      </div>
      <div class="canvas"><img id="live" alt="Your styled QR code" src="gallery/linear-gradient.svg"></div>
    </section>

    <section class="duo" id="safety-demo">
      <div class="canvas"><img id="proof" alt="Scanability example" src="gallery/theme-minimal.svg"></div>
      <div>
        <h2>Designed to be scanned.</h2>
        <p>Compare the same content with different contrast, clear space and logo sizes.</p>
        <div id="compare" class="row" role="group" aria-label="Scanability comparison" hidden>
          <button value="before">Before</button><button value="after">After</button>
        </div>
        <div id="measure" role="status"></div>
        <p>These checks cannot guarantee scanning. Test the final image at its intended size.</p>
        <a href="safety.html">Explore scanability checks →</a>
      </div>
    </section>

    <section>
      <div class="split">
        <h2>Made with Dalma QR</h2>
        <a class="btn" href="gallery.html">View all ${GalleryCatalog.recipes.size} examples</a>
      </div>
      <div class="tiles">
        <div class="tile">
          <a class="picture" href="gallery/theme-aurora.svg" aria-label="Preview Aurora">
            <img src="gallery/theme-aurora.svg" alt="Aurora QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Aurora</b>
            <a href="playground.html" data-theme="aurora" aria-label="Customize Aurora">Customize</a>
          </div>
        </div>
        <div class="tile">
          <a class="picture" href="gallery/linear-gradient.svg" aria-label="Preview Linear gradient">
            <img src="gallery/linear-gradient.svg" alt="Linear gradient QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Linear gradient</b>
            <a href="playground.html" data-theme="gradient" aria-label="Customize Linear gradient">Customize</a>
          </div>
        </div>
        <div class="tile">
          <a class="picture" href="playground/home-ink.svg" aria-label="Preview Dalma logo">
            <img src="playground/home-ink.svg" alt="Dalma logo QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Dalma logo</b>
            <a href="playground.html" data-theme="ink" aria-label="Customize Dalma logo">Customize</a>
          </div>
        </div>
        <div class="tile">
          <a class="picture" href="playground/home-violet.svg" aria-label="Preview Circle finders">
            <img src="playground/home-violet.svg" alt="Circle finders QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Circle finders</b>
            <a href="playground.html" data-theme="violet" aria-label="Customize Circle finders">Customize</a>
          </div>
        </div>
        <div class="tile">
          <a class="picture" href="$storyFile" aria-label="Preview Long text">
            <img src="$storyFile" alt="Long text QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Long text</b>
            <a href="playground.html" data-theme="story" aria-label="Customize Long text">Customize</a>
          </div>
        </div>
        <div class="tile">
          <a class="picture" href="gallery/theme-minimal.svg" aria-label="Preview Minimal">
            <img src="gallery/theme-minimal.svg" alt="Minimal QR code" loading="lazy">
          </a>
          <div class="split">
            <b>Minimal</b>
            <a href="playground.html" data-theme="minimal" aria-label="Customize Minimal">Customize</a>
          </div>
        </div>
      </div>
    </section>
    <section class="features">
      <h2>Built for developers.</h2>
      <div>
        <div><h3>One shared engine</h3><p>Use the same styling model across Android, iOS and the web.</p></div>
        <div><h3>Local processing</h3><p>Generate codes in your app or browser without uploading the content.</p></div>
        <div><h3>SVG and PNG</h3><p>Keep artwork scalable or export a bitmap with whole pixels per module.</p></div>
        <div><h3>Open source</h3><p>Inspect the renderer and tests on <a href="https://github.com/EugenePonomarev/styled-qr-kmp">GitHub ↗</a>.</p></div>
      </div>
    </section>
    <section class="end">
      <h2>Every spot in its place.</h2>
      <div class="row"><a class="btn primary" href="playground.html">Open QR Builder</a>
        <a class="btn" href="getting-started.html">Read the documentation</a>
      </div>
    </section>
    <dialog aria-label="QR preview">
      <form method="dialog"><button aria-label="Close">✕</button></form>
      <img alt="QR preview">
      <div class="split"><b></b><a href="playground.html">Customize</a></div>
    </dialog>
    <script type="module" src="playground/home.mjs"></script>
""".trimIndent()

private fun galleryContent(): String = """
    <section class="hero">
      <div class="reveal in">
        <span class="eyebrow">Examples · Shared Kotlin engine</span>
        <h1>QR gallery<em>.</em></h1>
        <p class="lead">Every style below is a real, scannable QR code rendered by the same engine that ships on Android, iOS and Web. Open a preview to inspect its recipe, save the SVG, or load it straight into the QR Builder.</p>
        <div class="scan-hint">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm10 0h2v2h-2zm4 0h2v2h-2zm-4 4h2v2h-2zm4 0h2v2h-2zm-2-2h2v2h-2z"/></svg>
          Scan any example to open the project site
        </div>
        <div class="hero-stats">
          <div class="stat"><b>${GalleryCatalog.recipes.size}</b><span>Examples</span></div>
          <div class="stat"><b>7</b><span>Themes</span></div>
          <div class="stat"><b>H</b><span>Error correction</span></div>
          <div class="stat"><b>v6–20</b><span>QR versions</span></div>
        </div>
      </div>
      <div class="specimen reveal in" id="specimen">
        <div class="bar-track"><div class="bar" id="spec-bar"></div></div>
        <span class="live"><i></i> Live specimen</span>
        <div class="sheet" id="spec-sheet" role="button" tabindex="0" aria-label="Open current theme preview"></div>
        <div class="meta">
          <span class="meta-pill" id="spec-name">Aurora</span>
          <span class="meta-pill dots" id="spec-dots"></span>
          <span class="meta-pill" id="spec-meta">v6 · 41×41</span>
          <button type="button" class="meta-pill meta-toggle" id="spec-toggle" aria-pressed="false" aria-label="Pause rotation">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>
          </button>
        </div>
      </div>
    </section>

    <div class="toolbar" role="region" aria-label="Gallery filters">
      <div class="dalma-tabs" id="chips" role="group" aria-label="Filter by category"></div>
      <div class="view-ctrl">
        <span class="count" id="count" aria-live="polite"></span>
      </div>
    </div>

    <div id="sections"></div>

    <section class="section reveal" id="compare-section" style="--hue:#0b3a82">
      <div class="dalma-card compare">
        <h3>Same payload, two module shapes</h3>
        <p>Both codes encode the project URL at version 20 (97 × 97, ECC H). Drag the divider to compare square modules against circular modules with branded finders — then scan either side.</p>
        <div class="compare-stage" id="compare-stage">
          <div class="layer" id="cmp-a"></div>
          <div class="layer top" id="cmp-b"></div>
          <span class="lbl l">Square</span><span class="lbl r">Circular</span>
          <div class="handle"></div>
        </div>
        <input class="compare-range" id="cmp-range" type="range" min="0" max="100" value="50" aria-label="Comparison split">
        <div class="compare-foot">
          <span>Circular reveal <span class="pct" id="cmp-pct">50%</span></span>
          <button class="dalma-button" id="cmp-save-a" style="margin-left:auto">Save square SVG</button>
          <button class="dalma-button" id="cmp-save-b">Save circular SVG</button>
        </div>
      </div>
    </section>

    <noscript>
      <div class="ns">
        The live specimen, comparison slider and recipe previews need JavaScript.
        Every example below is still a real SVG — open or save it directly, or scan it with your camera.
        <div class="ns-grid">
          ${galleryCards()}
        </div>
      </div>
    </noscript>

    <dialog class="spec" id="spec" aria-labelledby="spec-title">
      <button class="dalma-button icon spec-close" id="spec-close" aria-label="Close preview">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z"/></svg>
      </button>
      <div class="spec-wrap">
        <div class="spec-left">
          <div class="spec-mat" id="spec-mat"></div>
          <div class="anatomy-legend" id="anatomy-legend" hidden>
            <span><i style="background:#0e7490"></i> Quiet zone</span>
            <span><i style="background:#583dd2"></i> Finder 7·5·3</span>
            <span><i style="background:#d97706"></i> Logo reserve</span>
          </div>
          <button class="dalma-button" id="anatomy-toggle" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5c-1.7-4.4-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>
            Show anatomy
          </button>
        </div>
        <div class="spec-right">
          <div>
            <span class="spec-kicker" id="spec-kicker"></span>
            <h2 id="spec-title"></h2>
          </div>
          <p class="spec-desc" id="spec-desc"></p>
          <dl class="spec-grid" id="spec-grid"></dl>
          <div class="palette-row" id="spec-palette"></div>
          <div class="spec-code-wrap">
            <div class="code-head"><span>Kotlin · shared API</span><button type="button" id="spec-copy">Copy</button></div>
            <pre class="dalma-code spec-code"><code id="spec-code"></code></pre>
          </div>
          <div class="spec-actions">
            <a class="dalma-button primary" id="spec-customize" href="playground.html">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75zM20.7 7a1 1 0 0 0 0-1.4L18.4 3.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.75 3.75z"/></svg>
              Customize
            </a>
            <button class="dalma-button" id="spec-save">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16 6 10h4V4h4v6h4zm-8 2h16v2H4z"/></svg>
              Save SVG
            </button>
          </div>
          <div class="spec-nav">
            <span class="pos" id="spec-pos"></span>
            <div class="arrows">
              <button class="dalma-button icon" id="spec-prev" aria-label="Previous example"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6 9 12l6 6z"/></svg></button>
              <button class="dalma-button icon" id="spec-next" aria-label="Next example"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6z"/></svg></button>
            </div>
          </div>
        </div>
      </div>
      <div class="toasts" id="spec-toasts" aria-live="polite"></div>
    </dialog>

    <div class="toasts" id="toasts" aria-live="polite"></div>

    <script>
      window.addEventListener("load", () => {
        if (document.body.dataset.gallery) return;
        document.getElementById("count").textContent = "Unable to load the gallery engine. Reload the page.";
      }, { once: true });
    </script>
    <script type="module">
      import { initGallery } from "./playground/gallery.mjs";
      initGallery(document);
    </script>
""".trimIndent()

private fun gettingStartedContent(version: String): String = """
    <section class="page-intro docs-intro">
      <p class="eyebrow">GETTING STARTED</p>
      <h1>From dependency<br>to your first QR.</h1>
      <p class="lead">
        Choose your platform, add the library and start with a shared theme.
      </p>
      <p class="version-note">
        Examples use published version <a href="https://github.com/EugenePonomarev/styled-qr-kmp/releases/tag/${escapeHtml(version)}">${escapeHtml(version)}</a>.
      </p>
      
    </section>

    <nav class="page-nav" aria-label="Choose a platform">
        <a href="#android">Android &amp; Kotlin</a>
        <a href="#ios">iOS</a>
        <a href="#web">Web / npm</a>
      </nav>

    <section class="prose docs-content">
      <div class="docs-section">
        <p class="eyebrow">01 / ANDROID &amp; KOTLIN</p>
        <h2 id="android">Add the shared engine.<a class="heading-anchor" href="#android" aria-label="Link to this section">#</a></h2>
        <p>
          Add JitPack to the dependency repositories in
          <code>settings.gradle.kts</code>:
        </p>
        <pre data-language="kts"><code>dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}</code></pre>

                <p>JitPack builds a public tag on the first request; the first resolution can take a few minutes.</p>

        <h3 id="android-modules">Choose the Android module<a class="heading-anchor" href="#android-modules" aria-label="Link to this section">#</a></h3>
        <p>Pick the artifact that matches how you render the QR:</p>
        <p><code>qrcode-core</code> — Encoding + SVG/Bitmap output; bring your own UI.</p>
        <pre data-language="kts"><code>dependencies {
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-core:${escapeHtml(version)}")
}</code></pre>
        <p><code>qrcode-android-view</code> — StyledQrView for XML layouts and imperative View code.</p>
        <pre data-language="kts"><code>dependencies {
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-android-view:${escapeHtml(version)}")
}</code></pre>
        <p><code>qrcode-compose</code> — StyledQrCode composable; includes the View adapter and Compose UI.</p>
        <pre data-language="kts"><code>dependencies {
    implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-compose:${escapeHtml(version)}")
}</code></pre>

        <p>The example below uses qrcode-core.</p>
        <a class="text-link" href="playground.html#theme=fintech">Open in QR Builder →</a>
        <p>Encode text, choose a theme and render an SVG:</p>
        <pre data-language="kotlin"><code>import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer
import io.github.eugeneponomarev.styledqr.theme.QrThemes

val qrCode = QrCodeGenerator.encodeText("${GalleryPayloads.projectUrl}")
val style = QrThemes.Fintech.createStyle()
val svg = SvgQrRenderer.render(qrCode, style)</code></pre>

        <p>
          Building an Android interface? See the
          <a href="https://github.com/EugenePonomarev/styled-qr-kmp#ui-components">
            View and Compose examples
          </a>.
        </p>
      </div>

      <div class="docs-section">
        <p class="eyebrow">02 / iOS</p>
        <h2 id="ios">Render a native image.<a class="heading-anchor" href="#ios" aria-label="Link to this section">#</a></h2>
        <p>
          Download <code>StyledQrKmp.xcframework.zip</code> from a GitHub
          Release. Add the extracted framework to your Xcode target and
          import <code>StyledQrKmp</code>.
        </p>
        <pre data-language="swift"><code>import UIKit
import StyledQrKmp

let renderer = StyledQrImageRenderer()
renderer.content = "${GalleryPayloads.projectUrl}"

let image = renderer.render(
    sizePoints: 240,
    scale: 0
)</code></pre>
        <p>
          If rendering returns <code>nil</code>, inspect
          <code>renderer.lastRenderError</code>. See the
          <a href="https://github.com/EugenePonomarev/styled-qr-kmp#ios-uikit-and-swiftui">
            UIKit and SwiftUI guide
          </a>
          for integration examples.
        </p>
        <details>
          <summary>Install with CocoaPods</summary>
          <p>Add the pod to your Podfile, referencing the public release tag:</p>
          <pre data-language="ruby"><code>pod "StyledQrKmp",
    :podspec => "https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/${escapeHtml(version)}/StyledQrKmp.podspec"</code></pre>
          <p>Run <code>pod install</code> and open the generated <code>.xcworkspace</code>.
             To update, change the tag in the URL and run <code>pod update StyledQrKmp</code>.</p>
        </details>
      </div>

      <div class="docs-section">
        <p class="eyebrow">03 / WEB</p>
        <h2 id="web">Generate SVG in the browser.<a class="heading-anchor" href="#web" aria-label="Link to this section">#</a></h2>
        <p>Install the published ES module:</p>
        <pre data-language="bash"><code>npm install styled-qr-kmp-web@${escapeHtml(version)}</code></pre>

        <p>Create options and render a themed QR:</p>
        <pre data-language="js"><code>import {
  StyledQrOptions,
  renderStyledQrSvg,
} from "styled-qr-kmp-web";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.errorCorrection = "H";

const result = renderStyledQrSvg(
  "${GalleryPayloads.projectUrl}",
  options,
);

if (result.error != null) {
  throw new Error(result.error.message);
}

if (result.svg != null) {
  console.log(result.svg);
}</code></pre>
        <p>
          The result can also represent empty input without an SVG or error.
          For a complete browser example, see the
          <a href="https://github.com/EugenePonomarev/styled-qr-kmp#web--npm">
            Web quick start
          </a>.
        </p>
        <h3 id="web-png">Export a PNG in the browser<a class="heading-anchor" href="#web-png" aria-label="Link to this section">#</a></h3>
        <p>
          Use SVG when the graphic needs to scale. For a fixed-size bitmap,
          run this example in a browser ES module with Canvas 2D support.
          The image is 512 × 512 pixels. Integer sizing keeps each QR module
          on whole pixels and leaves any extra space around the code.
        </p>
        <pre data-language="js"><code>import {
  StyledQrOptions,
  StyledQrExportOptions,
  renderStyledQrPng,
} from "styled-qr-kmp-web";

const style = new StyledQrOptions();
style.themeId = "fintech";
style.errorCorrection = "H";

const png = await renderStyledQrPng(
  "${GalleryPayloads.projectUrl}",
  new StyledQrExportOptions(512, "integer-modules"),
  style,
);

if (png.error != null) {
  throw new Error(png.error.message);
}
if (png.dataUri != null) {
  const image = new Image();
  image.alt = "QR code for the project website";
  image.src = png.dataUri;
  document.body.append(image);
}</code></pre>
        <p>
          Try different PNG sizes in the <a href="playground.html">QR Builder</a>.
          Check pixels per module and scan the exported file at its intended size.
        </p>
      </div>
    </section>

    <section class="docs-next">
      <div>
        <p class="eyebrow">NEXT STEP</p>
        <h2>Make it yours.</h2>
        <p>Explore themes and styling examples, then test the final image.</p>
      </div>
      <div class="actions">
        <a class="button" href="gallery.html">Explore the gallery →</a>
        <a class="button button-secondary" href="safety.html">Safety guide →</a>
      </div>
    </section>
""".trimIndent()

private fun safetyContent(): String = """
    <section class="page-intro docs-intro">
      <p class="eyebrow">SAFETY GUIDE</p>
      <h1>Made to look good.<br>Built to be tested.</h1>
      <p class="lead">
        A successful QR design balances visual identity with readability.
        Start with these principles and test the final image on target devices.
      </p>
      
    </section>

    <nav class="page-nav" aria-label="Safety topics">
        <a href="#contrast">Contrast</a>
        <a href="#patterns">Function patterns</a>
        <a href="#logos">Centre logos</a>
        <a href="#testing">Testing</a>
        <a href="#scanability">Scanability</a>
      </nav>

    <section class="prose docs-content">
      <div class="docs-section">
        <p class="eyebrow">01 / COLOUR &amp; SPACING</p>
        <h2 id="contrast">Keep the code clear.<a class="heading-anchor" href="#contrast" aria-label="Link to this section">#</a></h2>
        <p>
          Use a light background, a visibly darker foreground and a quiet zone
          of at least four modules. Ordinary solid foreground colours are not
          universally rejected for low contrast.
        </p>
        <div class="docs-callout">
          <strong>Gradient and finder colour validation</strong>
          <p>
            Gradients and explicitly customised finder colours must be opaque,
            darker than an opaque background and have at least a 4.5:1 contrast
            ratio.
          </p>
        </div>
        <div class="docs-compare">
          <figure><img src="safety/contrast-good.svg" alt="QR code with strong contrast" width="220" height="220" loading="lazy">
            <figcaption>Strong contrast — scans reliably.</figcaption></figure>
          <figure><img src="safety/contrast-low.svg" alt="QR code with low contrast" width="220" height="220" loading="lazy">
            <figcaption>Low contrast still renders: the library warns, it does not reject. Scanning may fail.</figcaption></figure>
        </div>
        <a class="text-link" href="playground.html#preset=low-contrast">Try low contrast in QR Builder →</a>
        <div id="contrast-demo" class="docs-demo" hidden>
          <label for="demo-fg">Foreground lightness</label>
          <input type="range" id="demo-fg" min="0" max="100" value="20" aria-describedby="demo-verdict">
          <img id="demo-qr" alt="Live QR code preview" width="220" height="220">
          <p id="demo-verdict" role="status" aria-live="polite"></p>
        </div>
        <div class="docs-compare">
          <figure><img src="safety/quiet-zone-good.svg" alt="QR code with a four-module quiet zone" width="220" height="220" loading="lazy">
            <figcaption>Four modules of clear space — scanners lock on easily.</figcaption></figure>
          <figure><img src="safety/quiet-zone-bad.svg" alt="QR code with no quiet zone" width="220" height="220" loading="lazy">
            <figcaption>No quiet zone: still valid, but scanners need clear space around the code.</figcaption></figure>
        </div>
        <a class="text-link" href="playground.html#preset=quiet-zone-0">Try no quiet zone →</a>
      </div>

      <div class="docs-section">
        <p class="eyebrow">02 / STRUCTURE</p>
        <h2 id="patterns">Preserve the important patterns.<a class="heading-anchor" href="#patterns" aria-label="Link to this section">#</a></h2>
        <p>
          Function patterns help scanners locate and interpret the code.
          Use <code>QrFunctionPatternStyle.PreserveAll</code> when you want
          non-finder function modules to remain square.
        </p>
        <a class="text-link" href="playground.html#preset=preserve-all">Try it in QR Builder →</a>
      </div>

      <div class="docs-section">
        <p class="eyebrow">03 / CENTRE LOGOS</p>
        <h2 id="logos">Give your logo a safe space.<a class="heading-anchor" href="#logos" aria-label="Link to this section">#</a></h2>
        <p>
          Logo placement is aligned to whole modules. The library rejects
          placements that overlap mandatory QR patterns or exceed its
          per-block Reed–Solomon correction budget.
        </p>
        <p>
          Use error correction H for logo examples and keep the logo area
          small enough for the selected payload and QR version.
        </p>
        <a class="text-link" href="playground.html#preset=logo-safe">Try a safe logo →</a>
      </div>

      <div class="docs-section">
        <p class="eyebrow">04 / REAL-WORLD CHECKS</p>
        <h2 id="testing">Scan the final result.<a class="heading-anchor" href="#testing" aria-label="Link to this section">#</a></h2>
        <p>
          Validation does not guarantee optical readability in every situation.
          Test the final image at the intended size, on target devices and under
          realistic lighting conditions.
        </p>
      </div>
      <div class="docs-section">
        <p class="eyebrow">05 / PROGRAMMATIC CHECKS</p>
        <h2 id="scanability">Check before you render.<a class="heading-anchor" href="#scanability" aria-label="Link to this section">#</a></h2>
        <p>The library can produce a scanability report (errors, warnings, measurements) before rendering.
           See the <a href="https://github.com/EugenePonomarev/styled-qr-kmp#scanability-report">Scanability report</a> guide.</p>
        <pre data-language="kotlin"><code>import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.QrRasterRenderOptions
import io.github.eugeneponomarev.styledqr.render.QrStyle
import io.github.eugeneponomarev.styledqr.render.analyzeScanability

val code = QrCodeGenerator.encodeText("${GalleryPayloads.projectUrl}")
val report = code.analyzeScanability(QrStyle(), QrRasterRenderOptions(sizePx = 300), logoIsRendered = false)
report.warnings.forEach { println(it.message) }</code></pre>
        <pre data-language="js"><code>import { analyzeStyledQrScanability, StyledQrScanabilityOptions, StyledQrExportOptions } from "styled-qr-kmp-web";

const options = new StyledQrScanabilityOptions();
options.output = new StyledQrExportOptions(300, "fit");
const result = analyzeStyledQrScanability("${GalleryPayloads.projectUrl}", options);
if (result.report) console.log(result.report.isRenderable, result.report.warnings);</code></pre>
      </div>
    </section>

    <section class="docs-next">
      <div>
        <p class="eyebrow">SEE IT IN PRACTICE</p>
        <h2>Explore the possibilities.</h2>
        <p>See themes, gradients, finder styles and logo examples.</p>
      </div>
      <div class="actions">
        <a class="button" href="gallery.html">Explore the gallery →</a>
        <a class="button button-secondary" href="getting-started.html">Documentation →</a>
      </div>
    </section>

    <script type="module" src="playground/safety-demo.mjs"></script>
""".trimIndent()

internal fun buildDocsSite(
    galleryDirectory: Path,
    outputDirectory: Path,
    stylesheet: Path,
    playgroundTemplate: Path,
    webPackageDirectory: Path,
    version: String,
) {
    require(version.isNotBlank()) {
        "Library version must not be blank"
    }

    require(Files.isRegularFile(stylesheet, LinkOption.NOFOLLOW_LINKS)) {
        "Missing site stylesheet: $stylesheet"
    }

    require(Files.isRegularFile(playgroundTemplate, LinkOption.NOFOLLOW_LINKS)) {
        "Missing playground template: $playgroundTemplate"
    }

    val webPackage = webPackageDirectory.toAbsolutePath().normalize()

    docsWebModules.forEach { fileName ->
        val source = webPackage.resolve(fileName)

        require(Files.isRegularFile(source, LinkOption.NOFOLLOW_LINKS)) {
            "Missing Web module: $source"
        }
    }

    val entry = playgroundTemplate.resolveSibling(PLAYGROUND_ENTRY)
    require(Files.isRegularFile(entry, LinkOption.NOFOLLOW_LINKS)) { "Missing playground entry: $entry" }
    val playgroundSource = Files.readString(
        entry,
        StandardCharsets.UTF_8,
    )

    require(playgroundSource.split(LOCAL_PREVIEW_IMPORT).size == 2) {
        "Playground must contain exactly one local preview import"
    }

    val playgroundModule = playgroundSource.replace(
        LOCAL_PREVIEW_IMPORT,
        SITE_PLAYGROUND_IMPORT,
    )

    val gallery = galleryDirectory.toAbsolutePath().normalize()
    val output = outputDirectory.toAbsolutePath().normalize()

    require(!output.startsWith(gallery) && !gallery.startsWith(output)) {
        "Gallery and site output directories must not overlap"
    }

    val fileNames = GalleryCatalog.recipes.map { it.fileName } + "manifest.json"

    fileNames.forEach { fileName ->
        requireGalleryFileName(fileName)

        val source = gallery.resolve(fileName).normalize()

        require(source.parent == gallery) {
            "Gallery file escapes its input directory: $fileName"
        }
        require(Files.isRegularFile(source, LinkOption.NOFOLLOW_LINKS)) {
            "Missing gallery file: $source"
        }
    }

    val pages = linkedMapOf(
        "index.html" to sitePage(
            title = "QR codes with character",
            currentPage = "index.html",
            content = homeContent(version),
            extraHead = """  <link rel="stylesheet" href="playground/home.css">""",
            footer = homeFooter(version),
        ),
        "gallery.html" to sitePage(
            title = "Gallery",
            currentPage = "gallery.html",
            content = galleryContent(),
            extraHead = """  <link rel="stylesheet" href="playground/gallery.css">""",
        ),
        "getting-started.html" to sitePage(
            title = "Getting started",
            currentPage = "getting-started.html",
            content = gettingStartedContent(version),
            extraHead = """  <link rel="stylesheet" href="style.css">""",
        ),
        "safety.html" to sitePage(
            title = "Safety",
            currentPage = "safety.html",
            content = safetyContent(),
            extraHead = """  <link rel="stylesheet" href="style.css">""",
        ),
    )

    val galleryOutput = output.resolve("gallery")
    Files.createDirectories(galleryOutput)

    Files.copy(
        stylesheet,
        output.resolve("style.css"),
        StandardCopyOption.REPLACE_EXISTING,
    )

    fileNames.forEach { fileName ->
        Files.copy(
            gallery.resolve(fileName),
            galleryOutput.resolve(fileName),
            StandardCopyOption.REPLACE_EXISTING,
        )
    }

    pages.forEach { (fileName, html) ->
        Files.writeString(
            output.resolve(fileName),
            html,
            StandardCharsets.UTF_8,
        )
    }

    val webOutput = output.resolve("web")
    Files.createDirectories(webOutput)

    docsWebModules.forEach { fileName ->
        Files.copy(
            webPackage.resolve(fileName),
            webOutput.resolve(fileName),
            StandardCopyOption.REPLACE_EXISTING,
        )
    }

    Files.createDirectories(output.resolve(PLAYGROUND_ENTRY).parent)
    copiedAssets.forEach { asset ->
        val source = playgroundTemplate.resolveSibling(asset)
        require(Files.isRegularFile(source, LinkOption.NOFOLLOW_LINKS)) { "Missing asset: $asset" }
        val target = output.resolve(asset)
        Files.createDirectories(target.parent)
        Files.copy(source, target, StandardCopyOption.REPLACE_EXISTING)
    }
    val logo = Base64.getEncoder().encodeToString(Files.readAllBytes(output.resolve("playground/logo.png")))
    val matrix = QrCodeGenerator.encodeText(GalleryPayloads.projectUrl, QrErrorCorrectionLevel.H)
    homeStyles.forEach { preset ->
        val svg = SvgQrRenderer.render(matrix, preset.style(), "data:image/png;base64,$logo")
            .replace("shape-rendering=\"crispEdges\"", "shape-rendering=\"geometricPrecision\"")
        Files.writeString(output.resolve(preset.file), svg, StandardCharsets.UTF_8)
    }
    val safetyOutput = output.resolve("safety")
    Files.createDirectories(safetyOutput)
    listOf(
        "safety/contrast-good.svg" to safetyStyle("#15151b", 4),
        "safety/contrast-low.svg" to safetyStyle("#9a9aa3", 4),
        "safety/quiet-zone-good.svg" to safetyStyle("#15151b", 4),
        "safety/quiet-zone-bad.svg" to safetyStyle("#15151b", 0),
    ).forEach { (file, style) ->
        Files.writeString(output.resolve(file), SvgQrRenderer.render(matrix, style), StandardCharsets.UTF_8)
    }
    val story = QrCodeGenerator.encodeText(storyText, QrErrorCorrectionLevel.H)
    Files.writeString(output.resolve(storyFile), SvgQrRenderer.render(story, QrThemes.Minimal.createStyle()))
    Files.writeString(output.resolve(PLAYGROUND_ENTRY), playgroundModule, StandardCharsets.UTF_8)
    val html = Files.readString(playgroundTemplate)
        .replace("""data-gallery="../gallery/"""", """data-gallery="gallery/" data-story="${escapeHtml(storyText)}"""")
    Files.writeString(output.resolve("playground.html"), html, StandardCharsets.UTF_8)
}

fun main(args: Array<String>) {
    require(args.size == 6) {
        "Usage: docs-site-generator " +
                "<gallery-directory> <output-directory> <stylesheet> " +
                "<playground-template> <web-package-directory> <version>"
    }

    buildDocsSite(
        galleryDirectory = Path.of(args[0]),
        outputDirectory = Path.of(args[1]),
        stylesheet = Path.of(args[2]),
        playgroundTemplate = Path.of(args[3]),
        webPackageDirectory = Path.of(args[4]),
        version = args[5],
    )

    println(
        "Built documentation site with " +
                "${GalleryCatalog.recipes.size} gallery cases and a QR builder.",
    )
}