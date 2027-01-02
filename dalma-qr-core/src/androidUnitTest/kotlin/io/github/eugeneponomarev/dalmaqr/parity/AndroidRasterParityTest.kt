package io.github.eugeneponomarev.dalmaqr.parity

import android.graphics.Color
import io.github.eugeneponomarev.dalmaqr.android.StyledQrBitmapRenderer
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34])
class AndroidRasterParityTest {
    @Test
    fun moduleCentersMatchMatrix() {
        for (version in listOf(5, 10)) {
            val sample = NativeRasterCase(version)
            val result = StyledQrBitmapRenderer().renderWithOptions(
                content = sample.content, options = sample.options, output = sample.output,
                minVersion = version, maxVersion = version,
            )
            val bitmap = assertNotNull(result.bitmap, result.error?.message)
            assertEquals(sample.pixels, bitmap.width)
            assertEquals(sample.pixels, bitmap.height)
            sample.verify { x, y -> Color.red(bitmap.getPixel(x, y)) }
        }
    }
}
