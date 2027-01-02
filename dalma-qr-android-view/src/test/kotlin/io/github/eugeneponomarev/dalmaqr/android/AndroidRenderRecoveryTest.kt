package io.github.eugeneponomarev.dalmaqr.android

import android.graphics.Bitmap
import android.graphics.Canvas
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AndroidRenderRecoveryTest {
    @Test
    fun failedAndBlankDrawsClearPreviousPixelsAndAllowRetry() {
        val side = 256
        val view = StyledQrView(RuntimeEnvironment.getApplication())
        view.layout(0, 0, side, side)
        val bitmap = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Keep the same surface and size to exercise the view's bitmap cache.
        fun draw(text: String): IntArray {
            view.content = text
            view.draw(canvas)
            return IntArray(side * side).also {
                bitmap.getPixels(it, 0, side, 0, 0, side, side)
            }
        }

        val first = draw("first")
        assertNull(view.lastRenderError)
        assertTrue(first.any { it != first[0] })

        val invalid = "a".repeat(5000)
        repeat(2) {
            val failed = draw(invalid)
            assertNotNull(view.lastRenderError)
            assertTrue(failed.all { it == first[0] })
        }

        val recovered = draw("second")
        assertNull(view.lastRenderError)
        assertTrue(recovered.any { it != first[0] })
        assertFalse(first.contentEquals(recovered))

        assertTrue(draw("  ").all { it == first[0] })
        assertNull(view.lastRenderError)
        draw(invalid)
        assertNotNull(view.lastRenderError)
        assertTrue(draw("").all { it == first[0] })
        assertNull(view.lastRenderError)
        assertTrue(first.contentEquals(draw("first")))
        assertNull(view.lastRenderError)
    }
}
