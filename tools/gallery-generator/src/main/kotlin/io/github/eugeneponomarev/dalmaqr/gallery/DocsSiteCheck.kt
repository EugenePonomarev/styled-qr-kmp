package io.github.eugeneponomarev.dalmaqr.gallery

import java.net.URI
import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.nio.file.LinkOption
import java.nio.file.Path

private val SITE_PAGES = listOf(
    "index.html",
    "gallery.html",
    "playground.html",
    "getting-started.html",
    "safety.html",
)

// HTML attributes follow whitespace. A JavaScript example can contain image.src = "...".
private val LINK_ATTRIBUTE = Regex(
    "(?<=\\s)(?:href|src)\\s*=\\s*\"([^\"]*)\"",
    RegexOption.IGNORE_CASE,
)

private val ID_ATTRIBUTE = Regex(
    "\\bid\\s*=\\s*\"([^\"]+)\"",
    RegexOption.IGNORE_CASE,
)

private val UNRESOLVED_PLACEHOLDER = Regex("\\{\\{[^{}]+}}")

internal fun siteMapXml(): String = buildString {
    appendLine("""<?xml version="1.0" encoding="UTF-8"?>""")
    appendLine("""<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">""")
    SITE_PAGES.forEach { page -> appendLine("  <url><loc>${canonicalUrl(page)}</loc></url>") }
    appendLine("</urlset>")
}

internal fun expectedDocsSiteFiles(): Set<String> = buildSet {
    addAll(SITE_PAGES)
    add("sitemap.xml")
    add("style.css")
    add(PLAYGROUND_ENTRY)
    addAll(playgroundAssets)
    addAll(safetyAssets)
    docsWebModules.forEach { add("web/$it") }
    add("gallery/manifest.json")
    GalleryCatalog.recipes.forEach { add("gallery/${it.fileName}") }
}

internal fun checkDocsSite(siteDirectory: Path) {
    val root = siteDirectory.toAbsolutePath().normalize()

    require(Files.isDirectory(root, LinkOption.NOFOLLOW_LINKS)) {
        "Site directory does not exist: $root"
    }

    val expectedFiles = expectedDocsSiteFiles()

    val actualFiles = Files.walk(root).use { paths ->
        paths
            .filter { it != root }
            .map { path ->
                require(!Files.isSymbolicLink(path)) {
                    "Symbolic links are not allowed in the site: $path"
                }

                if (Files.isDirectory(path, LinkOption.NOFOLLOW_LINKS)) {
                    null
                } else {
                    require(Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
                        "Unexpected site entry: $path"
                    }

                    root.relativize(path)
                        .toString()
                        .replace('\\', '/')
                }
            }
            .filter { it != null }
            .map { requireNotNull(it) }
            .toList()
            .toSet()
    }

    val missingFiles = (expectedFiles - actualFiles).sorted()
    val extraFiles = (actualFiles - expectedFiles).sorted()

    require(missingFiles.isEmpty() && extraFiles.isEmpty()) {
        "Unexpected site file set. Missing: $missingFiles; extra: $extraFiles"
    }

    val htmlByPage = SITE_PAGES.associateWith { page ->
        Files.readString(root.resolve(page), StandardCharsets.UTF_8)
    }

    require(htmlByPage.getValue("playground.html").contains("from \"./$PLAYGROUND_ENTRY\"")) {
        "Missing playground entry import"
    }
    require(Files.readString(root.resolve(PLAYGROUND_ENTRY)).contains("from \"$SITE_PLAYGROUND_IMPORT\"")) {
        "Missing site Web module import"
    }

    require(htmlByPage.getValue("gallery.html").contains("""from "./playground/gallery.mjs"""")) {
        "Missing gallery entry import"
    }

    require(Files.readString(root.resolve("sitemap.xml")) == siteMapXml()) { "Invalid sitemap.xml" }
    htmlByPage.forEach { (page, html) ->
        val skip = html.indexOf("""<a class="skip-link" href="#main-content">""")
        val header = html.indexOf("""<header class="site-bar">""")
        val main = html.indexOf("""<main id="main-content" tabindex="-1">""")
        require(skip >= 0 && skip < header && header < main) {
            "$page: missing skip link before navigation or focusable main target"
        }
        val url = canonicalUrl(page)
        require("""<link rel="canonical" href="$url">""" in html &&
                """<meta property="og:url" content="$url">""" in html &&
                """<meta name="description" content="""" in html) {
            "Missing or incorrect metadata for $page"
        }
    }

    val idsByPage = htmlByPage.mapValues { (_, html) ->
        ID_ATTRIBUTE.findAll(html)
            .map { it.groupValues[1] }
            .toSet()
    }

    htmlByPage.forEach { (page, html) ->
        require(!UNRESOLVED_PLACEHOLDER.containsMatchIn(html)) {
            "Unresolved placeholder in $page"
        }

        LINK_ATTRIBUTE.findAll(html).forEach { match ->
            val link = match.groupValues[1]

            require(link.isNotBlank()) {
                "Empty link in $page"
            }

            val uri = try {
                URI(link)
            } catch (cause: Exception) {
                throw IllegalArgumentException(
                    "Invalid link in $page: $link",
                    cause,
                )
            }

            // External HTTPS links are outside this local file check.
            if (uri.isAbsolute) {
                require(uri.scheme.equals("https", ignoreCase = true)) {
                    "Unsupported external link in $page: $link"
                }
                return@forEach
            }

            require(uri.rawAuthority == null) {
                "Protocol-relative links are not supported in $page: $link"
            }
            require(uri.rawQuery == null) {
                "Local links with query parameters are not supported in $page: $link"
            }

            val relativePath = uri.path.orEmpty()

            require(!relativePath.startsWith("/")) {
                "Local links must be relative in $page: $link"
            }

            val sourcePage = root.resolve(page)
            val target = if (relativePath.isEmpty()) {
                sourcePage
            } else {
                sourcePage.parent.resolve(relativePath).normalize()
            }

            require(target.startsWith(root)) {
                "Local link escapes the site in $page: $link"
            }
            require(Files.isRegularFile(target, LinkOption.NOFOLLOW_LINKS)) {
                "Missing local link target in $page: $link"
            }

            val fragment = uri.fragment
            val isBuilderDeepLink = fragment != null &&
                (fragment == "story" || Regex("^(preset|theme|style)=").containsMatchIn(fragment))
            if (!fragment.isNullOrEmpty() && !isBuilderDeepLink) {
                val targetName = root.relativize(target)
                    .toString()
                    .replace('\\', '/')

                require(fragment in idsByPage[targetName].orEmpty()) {
                    "Missing anchor in $page: $link"
                }
            }
        }
    }

    println(
        "Documentation site check passed: " +
                "${SITE_PAGES.size} pages, " +
                "${GalleryCatalog.recipes.size} gallery cases.",
    )

    // Docs UX layer wiring (PR #54)
    for (uxPage in listOf("getting-started.html", "safety.html")) {
        val uxHtml = Files.readString(siteDirectory.resolve(uxPage))
        val uxProblems = docsUxViolations(uxPage, uxHtml)
        if (uxProblems.isNotEmpty()) { throw IllegalArgumentException(uxProblems.joinToString("; ")) }
    }
    val uxGettingStarted = Files.readString(siteDirectory.resolve("getting-started.html"))
    val uxContentProblems = gettingStartedContentViolations(uxGettingStarted)
    if (uxContentProblems.isNotEmpty()) { throw IllegalArgumentException(uxContentProblems.joinToString("; ")) }
    val uxSafety = Files.readString(siteDirectory.resolve("safety.html"))
    val uxDocButton = Regex("""<a\b[^>]*button-secondary[^>]*getting-started\.html[^>]*>Documentation""").containsMatchIn(uxSafety) ||
        Regex("""<a\b[^>]*getting-started\.html[^>]*button-secondary[^>]*>Documentation""").containsMatchIn(uxSafety)
    if (!uxDocButton) { throw IllegalArgumentException("safety.html: missing button-secondary Documentation link") }
    val uxSafetyContent = safetyContentViolations(uxSafety)
    if (uxSafetyContent.isNotEmpty()) { throw IllegalArgumentException(uxSafetyContent.joinToString("; ")) }
}

fun main(args: Array<String>) {
    require(args.size == 1) {
        "Usage: docs-site-check <site-directory>"
    }

    checkDocsSite(Path.of(args[0]))
}

// === Docs UX layer checks (PR #54) ===
private val docsUxPreTag = Regex("""<pre\b[^>]*>""")
private val docsUxLangAttr = Regex("""\bdata-language="([^"]*)"""")
private val docsUxHeadingTag = Regex("""<h([23])\b[^>]*>""")
private val docsUxIdAttr = Regex("""\bid="([^"]+)"""")
private val docsUxScript = Regex("""<script\b[^>]*\btype="module"[^>]*\bsrc="playground/docs\.mjs"[^>]*>""")
private val docsUxAnchored = Regex("""<(h[23])\s+[^>]*\bid="([^"]+)"[^>]*>(.*?)</\1>""", RegexOption.DOT_MATCHES_ALL)
private val docsUxVersionNote = Regex("""<p class="version-note">.*?</p>""", RegexOption.DOT_MATCHES_ALL)
private val docsUxEyebrow = Regex("""<p class="eyebrow">[^<]*</p>""")

private fun docsContentRegion(html: String): String? {
    val open = Regex("""<(\w+)\b[^>]*\bclass="[^"]*\bdocs-content\b[^"]*"[^>]*>""").find(html) ?: return null
    val tagName = open.groupValues[1]
    val start = open.range.last + 1
    var depth = 1
    val tagRx = Regex("""<(/?)$tagName\b[^>]*>""")
    for (m in tagRx.findAll(html, start)) {
        if (m.groupValues[1] == "/") {
            depth--
            if (depth == 0) return html.substring(start, m.range.first)
        } else {
            depth++
        }
    }
    return null
}

internal fun docsUxViolations(page: String, html: String): List<String> = buildList {
    val allowed = setOf("kotlin", "kts", "swift", "js", "bash", "ruby", "xml")
    docsUxPreTag.findAll(html).forEachIndexed { i, m ->
        val lang = docsUxLangAttr.find(m.value)?.groupValues?.get(1)
        when {
            lang == null -> add("$page: <pre> #${i + 1} is missing data-language")
            lang !in allowed -> add("$page: <pre> #${i + 1} has unsupported data-language '$lang'")
        }
    }
    val content = docsContentRegion(html) ?: html
    val ids = mutableSetOf<String>()
    docsUxHeadingTag.findAll(content).forEach { m ->
        val id = docsUxIdAttr.find(m.value)?.groupValues?.get(1)
        if (id == null) add("$page: <h${m.groupValues[1]}> is missing id")
        else if (!ids.add(id)) add("$page: duplicate heading id '$id'")
    }
    docsUxAnchored.findAll(content).forEach { m ->
        if ("heading-anchor" !in m.groupValues[3]) add("$page: heading '#${m.groupValues[2]}' is missing an anchor link")
    }
    if (!docsUxScript.containsMatchIn(html)) add("$page: playground/docs.mjs is not attached")
    docsUxVersionNote.find(html)?.let {
        if ("/releases/tag/" !in it.value) add("$page: version-note does not link to a release tag")
    }
    if (html.contains("class=\"eyebrow\"") && !docsUxEyebrow.containsMatchIn(html)) {
        add("$page: eyebrow is glued/malformed")
    }
}

internal fun gettingStartedContentViolations(html: String): List<String> = buildList {
    listOf("Android API 26", "Java 17", "iOS 13.0", "ES2015 target").forEach { requirement ->
        if (!html.contains(requirement)) add("getting-started.html: missing platform requirement $requirement")
    }
    val artifacts = Regex("""io\.github\.eugeneponomarev:dalma-qr-(core|android-view|compose):""")
        .findAll(html).map { it.groupValues[1] }.toSet()
    if (artifacts != setOf("core", "android-view", "compose")) {
        add("getting-started.html: missing Android module choice")
    }
    if (!html.contains("<details") || !html.contains("DalmaQR.podspec")) {
        add("getting-started.html: missing CocoaPods alternative")
    }
    val tag = Regex("""releases/tag/([^"]+)""").find(html)?.groupValues?.get(1)
    if (tag != null) {
        val versions = Regex(""":dalma-qr-(?:core|android-view|compose):([^"]+)""").findAll(html).map { it.groupValues[1] } +
            Regex("""/dalma-qr/([^/]+)/DalmaQR\.podspec""").findAll(html).map { it.groupValues[1] }
        if (versions.any { it != tag }) add("getting-started.html: version drift")
    }
    if (!html.contains("playground.html#theme=fintech") && !html.contains("playground.html#preset=")) {
        add("getting-started.html: missing open-in-builder link")
    }
}

internal fun safetyContentViolations(html: String): List<String> = buildList {
    safetyAssets.forEach { asset ->
        if (!html.contains("src=\"$asset\"")) add("safety.html: missing example $asset")
    }
    if (!html.contains("id=\"scanability\"")) add("safety.html: missing scanability section")
    if (!html.contains("#scanability-report")) add("safety.html: missing Scanability report link")
    if (!html.contains("playground.html#preset=")) add("safety.html: missing open-in-builder preset link")
    if (!html.contains("id=\"contrast-demo\"")) add("safety.html: missing contrast demo")
    if (!html.contains("playground/safety-demo.mjs")) add("safety.html: missing safety-demo.mjs script")
}
