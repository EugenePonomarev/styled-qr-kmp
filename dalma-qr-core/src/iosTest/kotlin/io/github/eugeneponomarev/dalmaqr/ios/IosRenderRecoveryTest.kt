package io.github.eugeneponomarev.dalmaqr.ios

import io.github.eugeneponomarev.dalmaqr.render.QrRenderErrorCode
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

class IosRenderRecoveryTest {
    @Test
    fun reusedRendererClearsErrorsOnSuccessAndEmptyInput() {
        val renderer = StyledQrImageRenderer()
        fun renderText(text: String) = renderer.run {
            content = text
            render(sizePoints = 240.0, scale = 1.0)
        }

        fun assertClear() {
            assertNull(renderer.lastRenderErrorCode)
            assertNull(renderer.lastRenderError)
        }

        fun assertTooLong() {
            assertNull(renderText("a".repeat(5000)))
            assertEquals(QrRenderErrorCode.PayloadTooLong, renderer.lastRenderErrorCode)
            assertNotNull(renderer.lastRenderError)
        }

        assertNotNull(renderText("first"))
        assertClear()
        assertTooLong()
        assertTooLong()
        assertNotNull(renderText("second"))
        assertClear()
        assertNull(renderText("  "))
        assertClear()
        assertTooLong()
        assertNull(renderText(""))
        assertClear()
        assertNotNull(renderText("first"))
        assertClear()
    }
}
