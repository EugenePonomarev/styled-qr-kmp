package sample.qrcompose

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.github.eugeneponomarev.styledqr.compose.StyledQrCode
import io.github.eugeneponomarev.styledqr.theme.QrThemes

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            StyledQrCode(
                content = "https://example.org/qr",
                modifier = Modifier.size(240.dp),
                style = QrThemes.Fintech.createStyle(),
            )
        }
    }
}
