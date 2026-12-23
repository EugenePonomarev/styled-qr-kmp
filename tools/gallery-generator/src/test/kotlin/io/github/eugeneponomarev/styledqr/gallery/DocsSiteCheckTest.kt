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
}