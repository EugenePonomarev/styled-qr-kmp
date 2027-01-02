package io.github.eugeneponomarev.dalmaqr.gallery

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
    fun rebuildAddsSitemapToPreviousSite() = withSite(beforeBuild = { site, generate ->
        generate()
        Files.delete(site.resolve("sitemap.xml"))
    }) { site ->
        checkDocsSite(site)
        val sitemap = Files.readString(site.resolve("sitemap.xml"))
        val base = "https://eugeneponomarev.github.io/dalma-qr/"
        assertTrue("<loc>$base</loc>" in sitemap && "index.html" !in sitemap)
        assertTrue("<loc>${base}playground.html</loc>" in sitemap)
        assertTrue(sitemap.split("<loc>").size == 6)
        assertTrue("application/ld+json" in Files.readString(site.resolve("index.html")))
        Files.writeString(site.resolve("sitemap.xml"), "<urlset/>")
        assertFailsWith<IllegalArgumentException> { checkDocsSite(site) }
    }

    @Test
    fun quickStartsShowPlatformOutput() = withSite { site ->
        val page = Files.readString(site.resolve("getting-started.html"))
        val nav = page.substringAfter("class=\"page-nav platform-nav\"").substringBefore("</nav>")
        for (id in listOf("compose", "views", "jvm", "ios", "swiftui", "web", "typescript")) {
            assertTrue("href=\"#$id\"" in nav && "id=\"$id\"" in page, "Missing platform: $id")
        }
        assertTrue("gallery/theme-fintech.svg" in page)
        listOf(
            "fun DalmaExample()", "app:qrContent=", "writeText(svg)",
            "view.addSubview(imageView)", "StyledQrCodeView(content:",
            "document.body.append(image)",
        ).forEach { assertTrue(it in page, "Missing quick start: $it") }
        assertTrue("document.body.append(image)" in page.substringBefore("id=\"web-png\""))
    }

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

    @Test
    fun rebuildingSiteRemovesObsoleteFiles() = withSite(beforeBuild = { site, generate ->
        generate()
        listOf("core", "web").forEach { module ->
            Files.delete(site.resolve("web/dalma-qr-dalma-qr-$module.mjs"))
            Files.writeString(site.resolve("web/styled-qr-kmp-qrcode-$module.mjs"), "obsolete")
        }
    }) { site ->
        checkDocsSite(site)
    }

    @Test
    fun rebuildUpgradesCompleteP01Site() = withSite(beforeBuild = { site, generate ->
        generate()
        Files.delete(site.resolve("playground/home-design.mjs"))
    }) { site ->
        checkDocsSite(site)
    }

    @Test
    fun incompleteP01SiteIsLeftIntact() = withSite(beforeBuild = { site, generate ->
        generate()
        val module = site.resolve("playground/home-design.mjs")
        val page = site.resolve("gallery.html")
        Files.delete(module)
        Files.delete(page)
        assertFailsWith<IllegalArgumentException> { generate() }
        assertTrue(!Files.exists(module) && !Files.exists(page))
        Files.writeString(page, "restore previous layout")
    }) { site -> checkDocsSite(site) }

    @Test
    fun unrelatedOutputIsLeftIntact() = withSite(beforeBuild = { site, generate ->
        Files.createDirectories(site)
        val index = site.resolve("index.html")
        Files.writeString(index, "another project")
        assertFailsWith<IllegalArgumentException> { generate() }
        assertTrue(Files.readString(index) == "another project")
        assertTrue(!Files.exists(site.resolve("gallery")))
        Files.delete(index)
    }) { site -> checkDocsSite(site) }

    @Test
    fun unexpectedFileStopsCleanupBeforeAnyChanges() = withSite(beforeBuild = { site, generate ->
        generate()
        val legacy = site.resolve("web/styled-qr-kmp-qrcode-web.mjs")
        val extra = site.resolve("gallery/notes.txt")
        Files.writeString(legacy, "obsolete")
        Files.writeString(extra, "keep")
        Files.writeString(site.resolve("index.html"), "unchanged")
        assertFailsWith<IllegalArgumentException> { generate() }
        assertTrue(Files.readString(extra) == "keep")
        assertTrue(Files.readString(legacy) == "obsolete")
        assertTrue(Files.readString(site.resolve("index.html")) == "unchanged")
        Files.delete(extra)
    }) { site -> checkDocsSite(site) }

    private fun withSite(
        beforeBuild: (Path, () -> Unit) -> Unit = { _, _ -> },
        block: (Path) -> Unit,
    ) {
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
                  <a class="skip-link" href="#main-content">Skip to main content</a>
                  <header class="site-bar">
                    <a href="index.html">Home</a>
                  </header>
                  <main id="main-content" tabindex="-1"></main>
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
                """import { StyledQrOptions } from "../../../dalma-qr-web/build/packages/js/dalma-qr-dalma-qr-web.mjs";""",
            )
            playgroundAssets.forEach { name ->
                val target = temporaryDirectory.resolve(name)
                Files.createDirectories(target.parent)
                Files.writeString(target, "fixture")
            }

            val generated = generateGallery(logoInputs)
            writeGallery(gallery, generated.files)
            Files.writeString(stylesheet, "body { margin: 0; }\n")

            fun generate() = buildDocsSite(
                galleryDirectory = gallery,
                outputDirectory = site,
                stylesheet = stylesheet,
                version = "0.5.0",
                playgroundTemplate = playground,
                webPackageDirectory = webPackage,
            )

            beforeBuild(site, ::generate)
            generate()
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
            """<p class="version-note">Version <a href="https://github.com/EugenePonomarev/dalma-qr/releases/tag/v1.2.3"><code>1.2.3</code></a></p>"""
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
        <p>Requires Android API 26 or newer.</p>
        <p>Requires Java 17 or newer.</p>
        <p>CocoaPods deployment target: iOS 13.0.</p>
        <p>ES modules (ES2015 target).</p>
        <p class="version-note">Version <a href="https://github.com/EugenePonomarev/dalma-qr/releases/tag/0.5.5">0.5.5</a>.</p>
        <pre data-language="kts"><code>implementation("io.github.eugeneponomarev:dalma-qr-core:0.5.5")</code></pre>
        <pre data-language="kts"><code>implementation("io.github.eugeneponomarev:dalma-qr-android-view:0.5.5")</code></pre>
        <pre data-language="kts"><code>implementation("io.github.eugeneponomarev:dalma-qr-compose:0.5.5")</code></pre>
        <a href="playground.html#theme=fintech">Open in QR Builder</a>
        <details><summary>Install with CocoaPods</summary>
        <pre data-language="ruby"><code>pod "DalmaQR", :podspec => "https://raw.githubusercontent.com/EugenePonomarev/dalma-qr/0.5.5/DalmaQR.podspec"</code></pre>
        </details>
    """.trimIndent()

    @Test
    fun gettingStartedRequiresMavenCentralCoordinates() {
        assertTrue(gettingStartedContentViolations(validGettingStarted).isEmpty())
        val oldGroup = validGettingStarted.replace("io.github.eugeneponomarev:", "com.github.EugenePonomarev.dalma-qr:")
        assertTrue(gettingStartedContentViolations(oldGroup).any { "missing Android module choice" in it })
    }

    @Test
    fun missingPlatformRequirementsAreReported() {
        listOf(
            "Android API 26",
            "Java 17",
            "iOS 13.0",
            "ES2015 target",
        ).forEach { requirement ->
            val html = validGettingStarted.replace(requirement, "")

            assertTrue(
                gettingStartedContentViolations(html).any {
                    "missing platform requirement $requirement" in it
                },
            )
        }
    }

    @Test
    fun missingComposeModuleIsReported() {
        val html = validGettingStarted.replace("dalma-qr-compose", "dalma-qr-core")
        assertTrue(gettingStartedContentViolations(html).any { "missing Android module choice" in it })
    }

    @Test
    fun missingCocoaPodsIsReported() {
        val html = validGettingStarted.replace("<details>", "").replace("DalmaQR.podspec", "")
        assertTrue(gettingStartedContentViolations(html).any { "missing CocoaPods alternative" in it })
    }

    @Test
    fun rubyLanguageIsAccepted() {
        val html = validDocsPage + """<pre data-language="ruby"><code>pod "DalmaQR"</code></pre>"""
        assertTrue(docsUxViolations("page.html", html).none { "unsupported" in it })
    }

    @Test
    fun versionDriftIsReported() {
        val html = validGettingStarted.replace("dalma-qr-core:0.5.5", "dalma-qr-core:0.0.1")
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
    fun missingBuilderSkipLinkIsReported() = withSite { site ->
        val page = site.resolve("playground.html")
        val html = Files.readString(page)
        Files.writeString(page, html.replace("""class="skip-link"""", """class="removed""""))

        val failure = assertFailsWith<IllegalArgumentException> {
            checkDocsSite(site)
        }
        assertTrue(failure.message.orEmpty().contains("playground.html: missing skip link"))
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