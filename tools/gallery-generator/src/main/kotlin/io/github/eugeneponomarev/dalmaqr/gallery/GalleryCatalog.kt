package io.github.eugeneponomarev.dalmaqr.gallery

import io.github.eugeneponomarev.dalmaqr.core.QrErrorCorrectionLevel
import io.github.eugeneponomarev.dalmaqr.render.QrColor
import io.github.eugeneponomarev.dalmaqr.render.QrFinderPatternAppearance
import io.github.eugeneponomarev.dalmaqr.render.QrFinderPatternLayerShape
import io.github.eugeneponomarev.dalmaqr.render.QrFunctionPatternStyle
import io.github.eugeneponomarev.dalmaqr.render.QrLinearGradient
import io.github.eugeneponomarev.dalmaqr.render.QrLogoOptions
import io.github.eugeneponomarev.dalmaqr.render.QrLogoBackgroundShape
import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape
import io.github.eugeneponomarev.dalmaqr.render.QrRasterRenderOptions
import io.github.eugeneponomarev.dalmaqr.render.QrRasterSizeMode
import io.github.eugeneponomarev.dalmaqr.render.QrStyle
import io.github.eugeneponomarev.dalmaqr.theme.QrTheme
import io.github.eugeneponomarev.dalmaqr.theme.QrThemes

internal data class GalleryRecipe(
    val id: String,
    val caption: String,
    val theme: QrTheme? = null,
    val styleFactory: (() -> QrStyle)? = null,
    val logoOptions: QrLogoOptions? = null,
    val logoSource: String? = null,
    val rasterOptions: QrRasterRenderOptions? = null,
    val payload: String = GalleryPayloads.projectUrl,
    val requestedErrorCorrection: QrErrorCorrectionLevel = QrErrorCorrectionLevel.H,
    val minVersion: Int = 1,
    val maxVersion: Int = 40,
    val matchThemeModules: Boolean = false,
) {
    init {
        require(GALLERY_ID.matches(id)) {
            "Invalid gallery case ID: $id"
        }
        require((theme != null) != (styleFactory != null)) {
            "Gallery case '$id' must specify exactly one theme or style factory"
        }
        require((logoOptions != null) == (logoSource != null)) {
            "Gallery case '$id' must specify logo options and source together"
        }
        logoSource?.let(::requireGallerySvgFileName)
    }

    val fileName: String
        get() = "$id.svg"

    fun createStyle(): QrStyle {
        theme?.let {
            val style = it.createStyle(logo = logoOptions)
            return if (matchThemeModules) style.copy(
                preserveFunctionPatterns = false,
                functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
            ) else style
        }

        return requireNotNull(styleFactory).invoke().also {
            require(it.logo == logoOptions) {
                "Custom style logo must match recipe logoOptions"
            }
        }
    }
}

internal object GalleryCatalog {
    val recipes: List<GalleryRecipe> = listOf(
        themeCase("theme-aurora", "Aurora theme", QrThemes.Aurora),
        GalleryRecipe("theme-fintech", "Fintech theme", theme = QrThemes.Fintech, matchThemeModules = true),
        themeCase("theme-minimal", "Minimal theme", QrThemes.Minimal),
        GalleryRecipe(
            id = "theme-neon",
            caption = "Neon with square finders",
            styleFactory = {
                QrThemes.Neon.createStyle().copy(
                    moduleScale = 0.94,
                    functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
                    finderPatternAppearance = QrFinderPatternAppearance(
                        outerShape = QrFinderPatternLayerShape.Square,
                        centerShape = QrFinderPatternLayerShape.Square,
                    ),
                )
            },
            minVersion = 10,
        ),
        themeCase("theme-wedding", "Wedding theme", QrThemes.Wedding),
        themeCase("theme-coffee", "Coffee theme", QrThemes.Coffee),
        themeCase("theme-cyber", "Cyber theme", QrThemes.Cyber),
        GalleryRecipe(
            id = "linear-gradient",
            caption = "Safe linear gradient",
            styleFactory = {
                QrStyle(
                    foreground = QrColor.fromHex("#075985"),
                    background = QrColor.White,
                    moduleShape = QrModuleShape.RoundedSquare,
                    moduleScale = 0.90,
                    functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
                    foregroundGradient = QrLinearGradient(
                        startColor = QrColor.fromHex("#075985"),
                        endColor = QrColor.fromHex("#6D28D9"),
                    ),
                )
            },
        ),
        GalleryRecipe(
            id = "branded-finders",
            caption = "Rounded outer finders with circular centres",
            styleFactory = {
                QrStyle(
                    foreground = QrColor.fromHex("#143A5A"),
                    background = QrColor.White,
                    moduleShape = QrModuleShape.RoundedSquare,
                    moduleScale = 0.94,
                    functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
                    finderPatternAppearance = QrFinderPatternAppearance(
                        outerShape = QrFinderPatternLayerShape.RoundedSquare,
                        centerShape = QrFinderPatternLayerShape.Circle,
                        outerColor = QrColor.fromHex("#075985"),
                        centerColor = QrColor.fromHex("#6D28D9"),
                    ),
                )
            },
        ),
        GalleryRecipe(
            id = "logo-backed",
            caption = "Fintech with a backed centre logo",
            theme = QrThemes.Fintech,
            matchThemeModules = true,
            logoOptions = QrLogoOptions(
                sizeFraction = 0.12,
                paddingFraction = 0.02,
                background = QrColor.White,
            ),
            logoSource = "logo-mark.svg",
        ),
        GalleryRecipe(
            id = "raster-integer-modules",
            caption = "Minimal at 512 pixels with integer modules",
            theme = QrThemes.Minimal,
            rasterOptions = QrRasterRenderOptions(
                sizePx = 512,
                sizeMode = QrRasterSizeMode.IntegerModules,
            ),
        ),
        GalleryRecipe(
            id = "raster-fit",
            caption = "Minimal at 512 pixels with fit sizing",
            theme = QrThemes.Minimal,
            rasterOptions = QrRasterRenderOptions(
                sizePx = 512,
                sizeMode = QrRasterSizeMode.Fit,
            ),
        ),
        GalleryRecipe(
            id = "story-square",
            caption = "Version 20 with square modules",
            theme = QrThemes.Minimal,
            matchThemeModules = true,
            minVersion = 20,
            rasterOptions = denseOutput(),
        ),
        GalleryRecipe(
            id = "story-circle",
            caption = "Version 20 with circular modules",
            styleFactory = {
                denseCircleStyle()
            },
            minVersion = 20,
            rasterOptions = denseOutput(),
        ),
        GalleryRecipe(
            id = "logo-monogram",
            caption = "Fintech with a circular monogram",
            theme = QrThemes.Fintech,
            matchThemeModules = true,
            logoOptions = showcaseLogoOptions(),
            logoSource = "logo-monogram-mark.svg",
        ),

        GalleryRecipe(
            id = "logo-lighthouse",
            caption = "Aurora with a lighthouse illustration",
            styleFactory = {
                QrThemes.Aurora.createStyle(logo = showcaseLogoOptions()).copy(
                    moduleScale = 0.94,
                    functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
                    finderPatternAppearance = QrFinderPatternAppearance(
                        outerShape = QrFinderPatternLayerShape.Square,
                        centerShape = QrFinderPatternLayerShape.Square,
                    ),
                )
            },
            logoOptions = showcaseLogoOptions(),
            logoSource = "logo-lighthouse-mark.svg",
        ),
        GalleryRecipe(
            id = "story-circle-logo",
            caption = "Version 20 with circular modules and a lighthouse",
            styleFactory = {
                denseCircleStyle(logo = denseLogoOptions())
            },
            logoOptions = denseLogoOptions(),
            logoSource = "logo-lighthouse-mark.svg",
            minVersion = 20,
            rasterOptions = denseOutput(),
        ),
        GalleryRecipe(
            id = "story-gradient-logo",
            caption = "Version 20 with a gradient and monogram",
            styleFactory = {
                QrThemes.Fintech.createGradientStyle(
                    gradient = QrLinearGradient(
                        startColor = QrColor.fromHex("#075985"),
                        endColor = QrColor.fromHex("#6D28D9"),
                    ),
                    logo = denseLogoOptions(),
                ).copy(
                    preserveFunctionPatterns = false,
                    functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
                )
            },
            logoOptions = denseLogoOptions(),
            logoSource = "logo-monogram-mark.svg",
            minVersion = 20,
            rasterOptions = denseOutput(),
        ),
    )

    private fun themeCase(
        id: String,
        caption: String,
        theme: QrTheme,
    ): GalleryRecipe = GalleryRecipe(
        id = id,
        caption = caption,
        theme = theme,
    )

    private fun showcaseLogoOptions(): QrLogoOptions = QrLogoOptions(
        sizeFraction = 0.20,
        paddingFraction = 0.02,
        background = QrColor.White,
        backgroundShape = QrLogoBackgroundShape.Circle,
    )

    private fun denseLogoOptions(): QrLogoOptions = QrLogoOptions(
        sizeFraction = 0.16,
        paddingFraction = 0.02,
        background = QrColor.White,
        backgroundShape = QrLogoBackgroundShape.Circle,
    )

    private fun denseOutput(): QrRasterRenderOptions = QrRasterRenderOptions(
        sizePx = 1260,
        sizeMode = QrRasterSizeMode.IntegerModules,
    )

    private fun denseCircleStyle(
        logo: QrLogoOptions? = null,
    ): QrStyle = QrStyle(
        foreground = QrColor.fromHex("#0B3A82"),
        background = QrColor.White,
        moduleShape = QrModuleShape.Circle,
        moduleScale = 0.94,
        functionPatternStyle = QrFunctionPatternStyle.MatchDataModules,
        finderPatternAppearance = QrFinderPatternAppearance(
            outerShape = QrFinderPatternLayerShape.RoundedSquare,
            centerShape = QrFinderPatternLayerShape.Circle,
            outerColor = QrColor.fromHex("#0B3A82"),
            centerColor = QrColor.fromHex("#6D28D9"),
        ),
        logo = logo,
    )
}

internal fun requireGalleryFileName(fileName: String) {
    if (fileName != "manifest.json") {
        requireGallerySvgFileName(fileName)
    }
}

internal fun requireGallerySvgFileName(fileName: String) {
    require(
        fileName.endsWith(".svg") &&
                GALLERY_ID.matches(fileName.removeSuffix(".svg")),
    ) {
        "Invalid gallery SVG filename: $fileName"
    }
}

private val GALLERY_ID = Regex("[a-z0-9]+(?:-[a-z0-9]+)*")