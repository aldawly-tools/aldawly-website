package com.aldawly.cashier

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.JsResult
import android.webkit.JsPromptResult
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.Toast
import android.webkit.JavascriptInterface
import android.print.PrintManager
import androidx.core.content.FileProvider
import java.io.File

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var rootContainer: FrameLayout
    private val popupWindows = mutableListOf<WebView>()
    private var fileChooserCallback: android.webkit.ValueCallback<Array<Uri>>? = null
    private var cameraPhotoFile: File? = null
    private var pendingWebPermission: PermissionRequest? = null
    private val homeUrl = "https://aldawly.dpdns.org/panel/pos.html?v=posapp1&app=cashier"
    private val fileChooserRequest = 4101
    private val webPermissionRequest = 4102

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(23, 23, 23)
        window.navigationBarColor = Color.rgb(23, 23, 23)

        rootContainer = FrameLayout(this)
        webView = WebView(this)
        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
        progressBar.max = 100
        progressBar.progress = 0
        progressBar.setBackgroundColor(Color.TRANSPARENT)
        progressBar.progressTintList = android.content.res.ColorStateList.valueOf(Color.rgb(215, 25, 32))
        rootContainer.addView(webView, FrameLayout.LayoutParams(-1, -1))
        rootContainer.addView(progressBar, FrameLayout.LayoutParams(-1, dp(3)))
        webView.addJavascriptInterface(object {
            @JavascriptInterface
            fun printPage() {
                runOnUiThread {
                    val printManager = getSystemService(PRINT_SERVICE) as PrintManager
                    printManager.print("فاتورة الدولي", webView.createPrintDocumentAdapter("فاتورة الدولي"), null)
                }
            }
        }, "AndroidCashier")
        setContentView(rootContainer)

        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            loadsImagesAutomatically = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = true
            // Firebase Google sign-in opens an OAuth popup; host it in a child WebView.
            setSupportMultipleWindows(true)
            builtInZoomControls = false
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
            mediaPlaybackRequiresUserGesture = true
            userAgentString = userAgentString + " DawlyCashierApp/1.0"
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                val scheme = uri.scheme?.lowercase()
                if (scheme != "http" && scheme != "https") {
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) { true }
                }
                val host = uri.host?.lowercase() ?: return true
                if ((host == "aldawly.dpdns.org" || host == "aldawly-website.pages.dev") &&
                    uri.path == "/panel/pos.html") return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    true
                } catch (_: Exception) { true }
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: android.webkit.WebResourceError) {
                if (request.isForMainFrame) {
                    Toast.makeText(this@MainActivity, "تعذر الاتصال بالكاشير. تحقق من الإنترنت وحاول مرة أخرى.", Toast.LENGTH_LONG).show()
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(view: WebView, url: String, message: String, result: JsResult): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setCancelable(false)
                    .setPositiveButton("موافق") { _, _ -> result.confirm() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton("تأكيد") { _, _ -> result.confirm() }
                    .setNegativeButton("إلغاء") { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onJsPrompt(view: WebView, url: String, message: String, defaultValue: String, result: JsPromptResult): Boolean {
                val field = android.widget.EditText(this@MainActivity).apply { setText(defaultValue) }
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setView(field)
                    .setPositiveButton("موافق") { _, _ -> result.confirm(field.text.toString()) }
                    .setNegativeButton("إلغاء") { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress >= 100) android.view.View.GONE else android.view.View.VISIBLE
            }

            override fun onShowFileChooser(
                webView: WebView,
                callback: android.webkit.ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = callback
                val accept = params.acceptTypes.filter { it.isNotBlank() }
                val mime = accept.firstOrNull() ?: "image/*"
                val pickIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (accept.size > 1) "*/*" else mime
                    if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                val chooser = Intent.createChooser(pickIntent, "اختر ملفًا أو صورة")
                if (mime.startsWith("image/") || accept.any { it.startsWith("image/") }) {
                    try {
                        val photo = File.createTempFile("dawly_camera_", ".jpg", cacheDir)
                        cameraPhotoFile = photo
                        val photoUri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", photo)
                        val cameraIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                            putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                            clipData = android.content.ClipData.newUri(contentResolver, "camera photo", photoUri)
                        }
                        if (cameraIntent.resolveActivity(packageManager) != null) {
                            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(cameraIntent))
                        }
                    } catch (_: Exception) { }
                }
                return try {
                    startActivityForResult(chooser, fileChooserRequest)
                    true
                } catch (_: Exception) {
                    fileChooserCallback = null
                    false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                val wantsCamera = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                val wantsMic = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                val needed = mutableListOf<String>()
                if (wantsCamera && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) needed.add(Manifest.permission.CAMERA)
                if (wantsMic && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) needed.add(Manifest.permission.RECORD_AUDIO)
                if (needed.isEmpty()) {
                    request.grant(request.resources)
                } else {
                    pendingWebPermission?.deny()
                    pendingWebPermission = request
                    requestPermissions(needed.toTypedArray(), webPermissionRequest)
                }
            }

            override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: android.os.Message): Boolean {
                // Keep the OAuth popup in the same app WebView context so Firebase can
                // communicate with its opener and retain the shared cookie jar.
                val popup = WebView(this@MainActivity)
                popup.settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    databaseEnabled = true
                    javaScriptCanOpenWindowsAutomatically = true
                    setSupportMultipleWindows(true)
                    mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    userAgentString = webView.settings.userAgentString
                }
                CookieManager.getInstance().setAcceptThirdPartyCookies(popup, true)
                popup.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                        val uri = request.url
                        val scheme = uri.scheme?.lowercase()
                        if (scheme != "http" && scheme != "https") {
                            return try { startActivity(Intent(Intent.ACTION_VIEW, uri)); true } catch (_: Exception) { true }
                        }
                        val host = uri.host?.lowercase() ?: return true
                        // Keep Google/Firebase OAuth and report pages inside the popup.
                        if (host == "accounts.google.com" || host.endsWith(".google.com") ||
                            host == "aldawly.dpdns.org" || host == "aldawly-website.pages.dev" ||
                            host.endsWith(".firebaseapp.com") || host.endsWith(".web.app")) return false
                        return try { startActivity(Intent(Intent.ACTION_VIEW, uri)); true } catch (_: Exception) { true }
                    }
                }
                popup.webChromeClient = object : WebChromeClient() {
                    override fun onJsAlert(view: WebView, url: String, message: String, result: JsResult): Boolean {
                        AlertDialog.Builder(this@MainActivity).setMessage(message)
                            .setPositiveButton("موافق") { _, _ -> result.confirm() }
                            .setOnCancelListener { result.cancel() }.show()
                        return true
                    }

                    override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                        AlertDialog.Builder(this@MainActivity).setMessage(message)
                            .setPositiveButton("تأكيد") { _, _ -> result.confirm() }
                            .setNegativeButton("إلغاء") { _, _ -> result.cancel() }
                            .setOnCancelListener { result.cancel() }.show()
                        return true
                    }

                    override fun onCloseWindow(window: WebView) {
                        popupWindows.remove(window)
                        rootContainer.removeView(window)
                        window.stopLoading()
                        window.destroy()
                    }
                }
                popupWindows.add(popup)
                rootContainer.addView(popup, FrameLayout.LayoutParams(-1, -1))
                popup.bringToFront()
                val transport = resultMsg.obj as WebView.WebViewTransport
                transport.webView = popup
                resultMsg.sendToTarget()
                return true
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (pendingWebPermission == request) pendingWebPermission = null
            }
        }

        if (savedInstanceState == null) webView.loadUrl(homeUrl) else webView.restoreState(savedInstanceState)
    }

    @Deprecated("Deprecated by Android; retained for broad device compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserRequest) {
            val result = if (resultCode == RESULT_OK) {
                val cameraFile = cameraPhotoFile
                if (cameraFile != null && cameraFile.exists() && cameraFile.length() > 0) {
                    arrayOf(FileProvider.getUriForFile(this, "$packageName.fileprovider", cameraFile))
                } else {
                    val clip = data?.clipData
                    if (clip != null) Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                    else data?.data?.let { arrayOf(it) }
                }
            } else null
            fileChooserCallback?.onReceiveValue(result)
            fileChooserCallback = null
            cameraPhotoFile = null
        }
    }

    @Deprecated("Deprecated by Android; retained for broad device compatibility")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == webPermissionRequest) {
            val request = pendingWebPermission
            pendingWebPermission = null
            if (request != null) {
                val allGranted = grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }
                if (allGranted) request.grant(request.resources) else request.deny()
            }
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    @Deprecated("Deprecated by Android; retained for broad device compatibility")
    override fun onBackPressed() {
        val popup = popupWindows.lastOrNull()
        if (popup != null) {
            popupWindows.remove(popup)
            rootContainer.removeView(popup)
            popup.stopLoading()
            popup.destroy()
        } else if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        if (::webView.isInitialized) webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        fileChooserCallback?.onReceiveValue(null)
        pendingWebPermission?.deny()
        popupWindows.toList().forEach { popup ->
            rootContainer.removeView(popup)
            popup.stopLoading()
            popup.destroy()
        }
        popupWindows.clear()
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
