@file:OptIn(kotlinx.cinterop.ExperimentalForeignApi::class)

package io.github.eugeneponomarev.dalmaqr.parity

import io.github.eugeneponomarev.dalmaqr.ios.StyledQrImageRenderer
import kotlinx.cinterop.addressOf
import kotlinx.cinterop.usePinned
import platform.CoreGraphics.CGBitmapContextCreate
import platform.CoreGraphics.CGColorSpaceCreateDeviceGray
import platform.CoreGraphics.CGColorSpaceRelease
import platform.CoreGraphics.CGContextDrawImage
import platform.CoreGraphics.CGContextRelease
import platform.CoreGraphics.CGImageGetHeight
import platform.CoreGraphics.CGImageGetWidth
import platform.CoreGraphics.CGRectMake
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

class IosRasterParityTest {
    @Test
    fun moduleCentersMatchMatrix() {
        for (version in listOf(5, 10)) {
            val sample = NativeRasterCase(version)
            val result = StyledQrImageRenderer().renderWithRasterOptions(
                content = sample.content, options = sample.options, output = sample.output,
                minVersion = version, maxVersion = version, scale = 2.0,
            )
            val image = assertNotNull(result.image, result.error?.message)
            assertEquals(2.0, image.scale)
            val cg = assertNotNull(image.CGImage)
            val n = sample.pixels
            val size = n.toULong()
            assertEquals(size, CGImageGetWidth(cg))
            assertEquals(size, CGImageGetHeight(cg))
            val gray = ByteArray(n * n)
            gray.usePinned { buffer ->
                val space = assertNotNull(CGColorSpaceCreateDeviceGray())
                try {
                    val context = assertNotNull(
                        CGBitmapContextCreate(buffer.addressOf(0), size, size, 8uL, size, space, 0u),
                    )
                    try {
                        CGContextDrawImage(context, CGRectMake(0.0, 0.0, n.toDouble(), n.toDouble()), cg)
                    } finally {
                        CGContextRelease(context)
                    }
                } finally {
                    CGColorSpaceRelease(space)
                }
            }
            sample.verify { x, y -> gray[y * n + x].toInt() and 255 }
        }
    }
}
