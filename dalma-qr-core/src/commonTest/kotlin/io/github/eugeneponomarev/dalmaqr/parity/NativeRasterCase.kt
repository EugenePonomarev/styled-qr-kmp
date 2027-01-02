package io.github.eugeneponomarev.dalmaqr.parity

import io.github.eugeneponomarev.dalmaqr.core.QrCodeGenerator
import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape
import io.github.eugeneponomarev.dalmaqr.render.QrRasterRenderOptions
import io.github.eugeneponomarev.dalmaqr.render.QrRasterSizeMode
import io.github.eugeneponomarev.dalmaqr.render.QrStyleConfiguration
import kotlin.test.assertEquals

internal class NativeRasterCase(val version: Int) {
    val content = "https://eugeneponomarev.github.io/dalma-qr/"
    private val matrix = QrCodeGenerator.encodeText(content, minVersion = version, maxVersion = version)
    private val quiet = if (version == 5) 4 else 6
    private val modules = matrix.size + 2 * quiet
    // Odd pitch places the sampled pixel exactly at the circular module center.
    private val pitch = if (version == 10) 15 else 8
    val pixels = modules * pitch
    val output = QrRasterRenderOptions(sizePx = pixels, sizeMode = QrRasterSizeMode.IntegerModules)
    val options = QrStyleConfiguration().apply {
        quietZoneModules = quiet
        if (version == 10) {
            moduleShape = QrModuleShape.Circle
            moduleScale = 0.73
        }
    }

    private fun expectedDark(r: Int, c: Int): Boolean {
        val size = matrix.size
        if (r !in 0 until size || c !in 0 until size) return false
        if (version == 10) {
            // Three composed circular finders, with diameters 7, 5 and 3 modules.
            val dr = when {
                r < 7 -> r - 3
                r >= size - 7 && c < 7 -> r - (size - 4)
                else -> return matrix[r, c]
            }
            val dc = when {
                c < 7 -> c - 3
                c >= size - 7 -> c - (size - 4)
                else -> return matrix[r, c]
            }
            val distanceSquared = dr * dr + dc * dc
            return distanceSquared < 1.5 * 1.5 ||
                (distanceSquared > 2.5 * 2.5 && distanceSquared < 3.5 * 3.5)
        }
        return matrix[r, c]
    }

    // Sample away from anti-aliased edges, including all four quiet-zone margins.
    fun verify(gray: (x: Int, y: Int) -> Int) {
        for (row in 0 until modules) for (column in 0 until modules) {
            val r = row - quiet
            val c = column - quiet
            val dark = expectedDark(r, c)
            val value = gray(column * pitch + pitch / 2, row * pitch + pitch / 2)
            assertEquals(dark, value < 128, "version=$version row=$row column=$column gray=$value")
        }
    }
}
