package sample

import io.github.eugeneponomarev.styledqr.core.QrCodeDecoder
import io.github.eugeneponomarev.styledqr.core.QrCodeGenerator
import io.github.eugeneponomarev.styledqr.render.SvgQrRenderer
import io.github.eugeneponomarev.styledqr.theme.QrThemes
import javax.xml.parsers.DocumentBuilderFactory

fun main() {
    for (text in listOf("https://example.org/qr", "Привет, QR! 🚀")) {
        val code = QrCodeGenerator.encodeText(text)
        val decoded = QrCodeDecoder.decode(code.copyModules())
        check(decoded.utf8TextOrNull() == text)
        check(decoded.correctedErrorCount == 0)
        val svg = SvgQrRenderer.render(code, QrThemes.Fintech.createStyle())
        val factory = DocumentBuilderFactory.newInstance().apply {
            isNamespaceAware = true
            setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)
        }
        val root = factory.newDocumentBuilder().parse(svg.byteInputStream()).documentElement
        check(root.localName == "svg" && root.namespaceURI == "http://www.w3.org/2000/svg")
        check(root.getElementsByTagName("*").length > 0)
    }
    println("QR round trips and SVG parsing passed")
}
