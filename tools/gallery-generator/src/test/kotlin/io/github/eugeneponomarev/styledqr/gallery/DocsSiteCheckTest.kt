package io.github.eugeneponomarev.styledqr.gallery

import java.nio.file.Files
import java.nio.file.Path
import kotlin.test.Test
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

class DocsSiteCheckTest {
    private val logoInputs: Path
        get() = Path.of(
            requireNotNull(System.getProperty("gallery.logoInputs")) {
                "Run gallery tests through Gradle"
            },
        )

    @Test
    fun generatedSitePassesChecks() = withSite { site ->
        checkDocsSite(site)
    }

    @Test
    fun homeHasReadyToDisplayArtworkAndPlatformExamples() = withSite { site ->
        val page = Files.readString(site.resolve("index.html"))
        assertTrue(page.contains("""src="playground/home-ink.svg""""))
        val styles = listOf("ink", "violet", "forest", "berry").map { id ->
            val path = "playground/home-$id.svg"
            assertTrue(page.contains("""data-file="$path""""))
            Files.readString(site.resolve(path)).also {
                assertTrue(it.contains("data:image/png;base64,"))
            }
        }
        assertTrue(styles.distinct().size == styles.size)
        listOf("compose", "android-view", "ios", "swiftui", "web", "typescript", "android").forEach {
            assertTrue(page.contains("""<code id="$it""""))
        }
    }

    @Test
    fun brokenLocalLinkIsReported() = withSite { site ->
        val page = site.resolve("index.html")
        val original = Files.readString(page)

        Files.writeString(
            page,
            original.replace(
                """href="gallery.html"""",
                """href="missing.html"""",
            ),
        )

        val failure = assertFailsWith<IllegalArgumentException> {
            checkDocsSite(site)
        }

        assertTrue(failure.message.orEmpty().contains("missing.html"))
    }

    @Test
    fun brokenPlaygroundImportIsReported() = withSite { site ->
        Files.writeString(site.resolve(PLAYGROUND_ENTRY), "import './missing.mjs';")
        val failure = assertFailsWith<IllegalArgumentException> { checkDocsSite(site) }
        assertTrue(failure.message.orEmpty().contains("Web module import"))
    }

    private fun withSite(block: (Path) -> Unit) {
        val temporaryDirectory = Files.createTempDirectory("styled-qr-docs-site-")

        try {
            val gallery = temporaryDirectory.resolve("gallery-input")
            val site = temporaryDirectory.resolve("site")
            val stylesheet = temporaryDirectory.resolve("style.css")

            val playground = temporaryDirectory.resolve("playground.html")
            val webPackage = temporaryDirectory.resolve("web-package")

            Files.createDirectories(webPackage)

            docsWebModules.forEach { fileName ->
                Files.writeString(
                    webPackage.resolve(fileName),
                    "// Test fixture: $fileName\n",
                )
            }

            Files.writeString(
                playground,
                """
                <!doctype html>
                <html lang="en">
                <head><title>Builder</title></head>
                <body>
                  <a href="index.html">Home</a>
                  <script type="module">
                    import { initPlayground } from "./playground/main.mjs";
                  </script>
                </body>
                </html>
                """.trimIndent() + "\n",
            )
            val entry = temporaryDirectory.resolve(PLAYGROUND_ENTRY)
            Files.createDirectories(entry.parent)
            Files.writeString(
                entry,
                """import { StyledQrOptions } from "../../../qrcode-web/build/packages/js/styled-qr-kmp-qrcode-web.mjs";""",
            )
            playgroundAssets.forEach { name ->
                val target = temporaryDirectory.resolve(name)
                Files.createDirectories(target.parent)
                Files.writeString(target, "fixture")
            }

            val generated = generateGallery(logoInputs)
            writeGallery(gallery, generated.files)
            Files.writeString(stylesheet, "body { margin: 0; }\n")

            buildDocsSite(
                galleryDirectory = gallery,
                outputDirectory = site,
                stylesheet = stylesheet,
                version = "0.5.0",
                playgroundTemplate = playground,
                webPackageDirectory = webPackage,
            )

            block(site)
        } finally {
            temporaryDirectory.toFile().deleteRecursively()
        }
    }
    // === Docs UX layer tests (PR #52) ===
    private val validDocsPage = """
        <nav class="page-nav"><a href="#setup">Setup</a><a href="#usage">Usage</a></nav>
        <h2 id="setup">Setup<a class="heading-anchor" href="#setup" aria-label="Link to this section">#</a></h2>
        <pre data-language="kts"><code>implementation("io.github.eugeneponomarev:styled-qr-kmp:1.2.3")</code></pre>
        <h3 id="usage">Usage<a class="heading-anchor" href="#usage" aria-label="Link to this section">#</a></h3>
        <pre data-language="kotlin"><code>val qr = StyledQr()</code></pre>
        <script type="module" src="playground/docs.mjs"></script>
    """.trimIndent()

    @Test
    fun validDocsPageHasNoUxViolations() {
        assertTrue(docsUxViolations("page.html", validDocsPage).isEmpty())
    }

    @Test
    fun preWithoutLanguageIsReported() {
        val html = validDocsPage.replace("""<pre data-language="kts">""", "<pre>")
        assertTrue(docsUxViolations("page.html", html).any { "missing data-language" in it })
    }

    @Test
    fun unsupportedLanguageIsReported() {
        val html = validDocsPage.replace("""data-language="kts"""", """data-language="python"""")
        assertTrue(docsUxViolations("page.html", html).any { "unsupported data-language 'python'" in it })
    }

    @Test
    fun headingWithoutIdIsReported() {
        val html = validDocsPage.replace("""<h2 id="setup">""", "<h2>")
        assertTrue(docsUxViolations("page.html", html).any { "<h2> is missing id" in it })
    }

    @Test
    fun duplicateHeadingIdsAreReported() {
        val html = validDocsPage.replace("""<h3 id="usage">""", """<h3 id="setup">""")
        assertTrue(docsUxViolations("page.html", html).any { "duplicate heading id 'setup'" in it })
    }

    @Test
    fun missingDocsModuleIsReported() {
        val html = validDocsPage.replace("""<script type="module" src="playground/docs.mjs"></script>""", "")
        assertTrue(docsUxViolations("page.html", html).any { "docs.mjs is not attached" in it })
    }

    @Test
    fun missingHeadingAnchorIsReported() {
        val html = validDocsPage.replace(
            """<a class="heading-anchor" href="#usage" aria-label="Link to this section">#</a>""",
            "",
        )
        assertTrue(docsUxViolations("page.html", html).any { "heading '#usage' is missing an anchor link" in it })
    }

    @Test
    fun versionNoteWithReleaseLinkPasses() {
        val html = validDocsPage +
            """<p class="version-note">Version <a href="https://github.com/EugenePonomarev/styled-qr-kmp/releases/tag/v1.2.3"><code>1.2.3</code></a></p>"""
        assertTrue(docsUxViolations("page.html", html).isEmpty())
    }

    @Test
    fun versionNoteWithoutReleaseLinkIsReported() {
        val html = validDocsPage + """<p class="version-note">Version 1.2.3</p>"""
        assertTrue(docsUxViolations("page.html", html).any { "version-note does not link to a release tag" in it })
    }

    @Test
    fun gluedEyebrowIsReported() {
        val html = validDocsPage + """<p class="eyebrow">Safety<h1>Getting started</h1>"""
        assertTrue(docsUxViolations("page.html", html).any { "eyebrow" in it })
    }

    @Test
    fun cleanEyebrowPasses() {
        val html = validDocsPage + """<p class="eyebrow">Safety</p>"""
        assertTrue(docsUxViolations("page.html", html).isEmpty())
    }

    @Test
    fun headingsOutsideDocsContentAreNotRequiredToHaveIds() {
        val html = """
            <div class="docs-content">
            <h2 id="setup">Setup<a class="heading-anchor" href="#setup" aria-label="Link to this section">#</a></h2>
            <pre data-language="kotlin"><code>val x = 1</code></pre>
            </div>
            <h2>Ready to build?</h2>
            <script type="module" src="playground/docs.mjs"></script>
        """.trimIndent()
        assertTrue(docsUxViolations("page.html", html).isEmpty())
    }

    private val validGettingStarted = """
        <p class="version-note">Version <a href="https://github.com/EugenePonomarev/styled-qr-kmp/releases/tag/0.5.5">0.5.5</a>.</p>
        <pre data-language="kts"><code>implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-core:0.5.5")</code></pre>
        <pre data-language="kts"><code>implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-android-view:0.5.5")</code></pre>
        <pre data-language="kts"><code>implementation("com.github.EugenePonomarev.styled-qr-kmp:qrcode-compose:0.5.5")</code></pre>
        <details><summary>Install with CocoaPods</summary>
        <pre data-language="ruby"><code>pod "StyledQrKmp", :podspec => "https://raw.githubusercontent.com/EugenePonomarev/styled-qr-kmp/0.5.5/StyledQrKmp.podspec"</code></pre>
        </details>
    """.trimIndent()

    @Test
    fun missingComposeModuleIsReported() {
        val html = validGettingStarted.replace("qrcode-compose", "qrcode-core")
        assertTrue(gettingStartedContentViolations(html).any { "missing Android module choice" in it })
    }

    @Test
    fun missingCocoaPodsIsReported() {
        val html = validGettingStarted.replace("<details>", "").replace("StyledQrKmp.podspec", "")
        assertTrue(gettingStartedContentViolations(html).any { "missing CocoaPods alternative" in it })
    }

    @Test
    fun rubyLanguageIsAccepted() {
        val html = validDocsPage + """<pre data-language="ruby"><code>pod "StyledQrKmp"</code></pre>"""
        assertTrue(docsUxViolations("page.html", html).none { "unsupported" in it })
    }

    @Test
    fun versionDriftIsReported() {
        val html = validGettingStarted.replace("qrcode-core:0.5.5", "qrcode-core:0.0.1")
        assertTrue(gettingStartedContentViolations(html).any { "version drift" in it })
    }

    @Test
    fun safetyPairsAreRendered() = withSite { site ->
        val page = Files.readString(site.resolve("safety.html"))
        safetyAssets.forEach { asset ->
            assertTrue(page.contains("src=\"$asset\""))
            val svg = Files.readString(site.resolve(asset))
            assertTrue(svg.startsWith("<svg"))
            assertTrue(svg.isNotEmpty())
        }
    }

    @Test
    fun missingScanabilityIsReported() = withSite { site ->
        val html = Files.readString(site.resolve("safety.html")).replace("id=\"scanability\"", "id=\"other\"")
        assertTrue(safetyContentViolations(html).any { "scanability" in it })
    }

    @Test
    fun readmeHasScanabilityAnchor() {
        val readme = logoInputs.resolve("../..").normalize().resolve("README.md")
        assertTrue(Files.readString(readme).contains("Scanability report"))
    }

    @Test
    fun missingPresetLinkIsReported() = withSite { site ->
        val html = Files.readString(site.resolve("safety.html")).replace("playground.html#preset=", "playground.html#x=")
        assertTrue(safetyContentViolations(html).any { "open-in-builder" in it })
    }

    @Test
    fun deepLinkFragmentIsNotAnAnchorError() = withSite { site ->
        val page = site.resolve("safety.html")
        val html = Files.readString(page)
        Files.writeString(page, html.replace("</body>", "<a href=\"playground.html#preset=preserve-all\">x</a></body>"))
        checkDocsSite(site)
    }

    @Test
    fun missingContrastDemoIsReported() = withSite { site ->
        val html = Files.readString(site.resolve("safety.html")).replace("id=\"contrast-demo\"", "id=\"x\"")
        assertTrue(safetyContentViolations(html).any { "contrast demo" in it })
    }
}