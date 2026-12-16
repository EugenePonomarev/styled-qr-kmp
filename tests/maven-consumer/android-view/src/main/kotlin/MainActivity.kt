package sample.qrview

import android.app.Activity
import android.os.Bundle
import io.github.eugeneponomarev.styledqr.android.StyledQrView
import io.github.eugeneponomarev.styledqr.theme.QrThemes

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = layoutInflater.inflate(R.layout.qr, null) as StyledQrView
        view.qrStyle = QrThemes.Fintech.createStyle()
        setContentView(view)
    }
}
