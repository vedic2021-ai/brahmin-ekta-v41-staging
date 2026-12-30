package in.brahminekta.app

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.util.Base64
import android.webkit.*
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import java.io.File
import java.io.FileOutputStream

/**
 * BRAHMIN EKTA — Phase 4 Android WebView Wrapper
 * Shares the EXACT same web app, PWA code, and Firebase Spark backend.
 * Implements the same 5 clean native bridge methods:
 * exitApp, openExternal, saveFile, share, shareFile
 */
class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private val APP_URL = "https://brahminekta.web.app" // Replace with your live Spark URL

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            setSupportMultipleWindows(true)
            mediaPlaybackRequiresUserGesture = false
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("https://wa.me/") || url.startsWith("tel:") || url.startsWith("mailto:")) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    return true
                }
                return false
            }
        }
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(BEBridge(), "BEAndroid")
        webView.loadUrl(APP_URL)
    }

    inner class BEBridge {
        @JavascriptInterface
        fun exitApp() = runOnUiThread { finish() }

        @JavascriptInterface
        fun openExternal(url: String) = runOnUiThread {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }

        @JavascriptInterface
        fun saveFile(base64Data: String, fileName: String, mimeType: String) = runOnUiThread {
            try {
                val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                val out = File(dir, fileName)
                FileOutputStream(out).use { it.write(bytes) }
                Toast.makeText(this@MainActivity, "सेव हो गया: $fileName", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(this@MainActivity, "फाइल सेव नहीं हो सकी: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }

        @JavascriptInterface
        fun share(title: String, text: String) = runOnUiThread {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, text)
            }
            startActivity(Intent.createChooser(intent, "शेयर करें"))
        }

        @JavascriptInterface
        fun shareFile(base64Data: String, fileName: String, mimeType: String) = runOnUiThread {
            // Configure FileProvider in res/xml/file_paths.xml during Phase 4 Android SDK build
            saveFile(base64Data, fileName, mimeType)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
