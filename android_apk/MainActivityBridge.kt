package com.lanremote.tvcontrol

import android.content.Context
import android.net.wifi.WifiManager
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.Executors

/**
 * Native Android WebView host + AndroidRemoteBridge JavascriptInterface.
 * Enables static Angular APK builds (`npm run build:apk`) to inspect phone Wi-Fi info,
 * discover all LAN devices + Smart TVs, and control ADB :5555 / Tizen / WebOS / Roku offline.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private val bridge = AndroidRemoteBridge(this)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowUniversalAccessFromFileURLs = true
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            databaseEnabled = true
        }
        webView.webViewClient = WebViewClient()
        webView.addJavascriptInterface(bridge, "AndroidRemoteBridge")
        webView.loadUrl("file:///android_asset/www/index.html")
    }

    override fun onDestroy() {
        bridge.disconnectTv()
        super.onDestroy()
    }
}

class AndroidRemoteBridge(private val context: Context) {
    private var activeTcpSocket: Socket? = null
    private var activeProtocol: String = "androidTvAdb"
    private var activeIp: String = ""
    private var adbSeq = 1
    private val pool = Executors.newFixedThreadPool(24)

    @JavascriptInterface
    fun getWifiInfoJson(): String {
        val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        val info = wifi.connectionInfo
        val dhcp = wifi.dhcpInfo
        val ipInt = info.ipAddress
        val deviceIp = intToIp(ipInt)
        val gatewayIp = intToIp(dhcp.gateway)
        val prefix = deviceIp?.substringBeforeLast('.')?.plus(".")
        val ssid = info.ssid?.trim('"')?.takeIf { it != "<unknown ssid>" } ?: "Connected Wi-Fi"

        return JSONObject().apply {
            put("environmentMode", "nativeApk")
            put("ssid", ssid)
            put("deviceIp", deviceIp ?: JSONObject.NULL)
            put("gatewayIp", gatewayIp ?: JSONObject.NULL)
            put("subnetPrefix", prefix ?: JSONObject.NULL)
            put("networkType", "wifi")
            put("canScanLocally", true)
        }.toString()
    }

    @JavascriptInterface
    fun scanLanJson(customPrefix: String): String {
        val info = JSONObject(getWifiInfoJson())
        val prefix = customPrefix.takeIf { it.isNotBlank() } ?: info.optString("subnetPrefix", "192.168.1.")
        val devices = mutableListOf<JSONObject>()

        val futures = (1..254).map { host ->
            val ip = "$prefix$host"
            pool.submit<JSONObject?> {
                val tvPorts = listOf(8001 to "samsungTizen", 3000 to "lgWebOs", 6466 to "androidTvRemoteV2", 5555 to "androidTvAdb", 8060 to "rokuEcp")
                for ((port, proto) in tvPorts) {
                    if (isPortOpen(ip, port, 160)) {
                        return@submit JSONObject().apply {
                            put("id", "$ip:$port")
                            put("name", "$proto ($ip)")
                            put("ip", ip)
                            put("port", port)
                            put("protocol", proto)
                            put("serviceType", "ssdp")
                            put("manufacturer", "Smart TV")
                            put("paired", false)
                            put("isRemoteControllable", true)
                            put("deviceCategory", "tv")
                        }
                    }
                }
                if (isPortOpen(ip, 80, 120) || isPortOpen(ip, 443, 120) || isPortOpen(ip, 62078, 120)) {
                    return@submit JSONObject().apply {
                        put("id", "$ip:lan")
                        put("name", if (ip.endsWith(".1")) "Wi-Fi Router ($ip)" else "Wi-Fi Device ($ip)")
                        put("ip", ip)
                        put("port", 80)
                        put("protocol", "androidTvAdb")
                        put("serviceType", "arp")
                        put("manufacturer", "Same Wi-Fi Device")
                        put("paired", false)
                        put("isRemoteControllable", false)
                        put("deviceCategory", if (ip.endsWith(".1")) "router" else "other")
                    }
                }
                null
            }
        }

        for (f in futures) {
            try {
                f.get()?.let { devices.add(it) }
            } catch (_: Exception) {}
        }

        return JSONArray(devices).toString()
    }

    @JavascriptInterface
    fun connectTvJson(deviceJson: String): String {
        disconnectTv()
        val dev = JSONObject(deviceJson)
        val ip = dev.getString("ip")
        val port = dev.optInt("port", 5555)
        val proto = dev.optString("protocol", "androidTvAdb")
        activeIp = ip
        activeProtocol = proto

        return try {
            if (proto == "androidTvAdb") {
                val sock = Socket()
                sock.connect(InetSocketAddress(ip, port), 3000)
                sock.tcpNoDelay = true
                val banner = "host::features=shell_v2,cmd\u0000".toByteArray()
                sock.getOutputStream().write(buildAdbFrame(0x4E584E43, 0x01000000, 262144, banner))
                activeTcpSocket = sock
            }
            JSONObject().apply {
                put("status", "connectedOffline")
                put("message", "Connected to $ip:$port")
            }.toString()
        } catch (e: Exception) {
            JSONObject().apply {
                put("status", "error")
                put("message", "Failed connecting to $ip:$port (${e.message})")
            }.toString()
        }
    }

    @JavascriptInterface
    fun sendActionJson(actionJson: String): String {
        val action = JSONObject(actionJson)
        return try {
            if (activeProtocol == "androidTvAdb" && activeTcpSocket != null) {
                val cmdText = when (action.optString("kind")) {
                    "command" -> "input keyevent ${androidKeyCode(action.optString("command"))}"
                    "text" -> "input text \"${action.optString("text").replace(" ", "%s")}\""
                    "channel" -> "input text \"${action.optInt("channel")}\" && input keyevent 23"
                    else -> "input keyevent 23"
                }
                val payload = "shell:$cmdText\u0000".toByteArray()
                activeTcpSocket!!.getOutputStream().write(buildAdbFrame(0x4E45504F, adbSeq++, 0, payload))
            }
            JSONObject().apply {
                put("ok", true)
                put("message", "Sent to $activeIp")
            }.toString()
        } catch (e: Exception) {
            JSONObject().apply {
                put("ok", false)
                put("message", e.message ?: "Command failed")
            }.toString()
        }
    }

    @JavascriptInterface
    fun disconnectTv() {
        try {
            activeTcpSocket?.close()
        } catch (_: Exception) {}
        activeTcpSocket = null
    }

    private fun isPortOpen(ip: String, port: Int, timeoutMs: Int): Boolean {
        return try {
            Socket().use { s ->
                s.connect(InetSocketAddress(ip, port), timeoutMs)
                true
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun intToIp(addr: Int): String? {
        if (addr == 0) return null
        return "${addr and 0xff}.${addr shr 8 and 0xff}.${addr shr 16 and 0xff}.${addr shr 24 and 0xff}"
    }

    private fun buildAdbFrame(cmd: Int, arg0: Int, arg1: Int, payload: ByteArray): ByteArray {
        var checksum = 0
        for (b in payload) checksum += (b.toInt() and 0xff)
        val buf = ByteBuffer.allocate(24 + payload.size).order(ByteOrder.LITTLE_ENDIAN)
        buf.putInt(cmd)
        buf.putInt(arg0)
        buf.putInt(arg1)
        buf.putInt(payload.size)
        buf.putInt(checksum)
        buf.putInt(cmd.inv())
        buf.put(payload)
        return buf.array()
    }

    private fun androidKeyCode(cmd: String): Int = when (cmd) {
        "power" -> 26; "inputSource" -> 178; "settings" -> 176
        "dpadUp" -> 19; "dpadDown" -> 20; "dpadLeft" -> 21; "dpadRight" -> 22; "dpadSelect" -> 23
        "back" -> 4; "home" -> 3; "menu" -> 82; "recents" -> 187
        "volumeUp" -> 24; "volumeDown" -> 25; "mute" -> 164
        "channelUp" -> 166; "channelDown" -> 167
        "mediaPlay" -> 126; "mediaPause" -> 127; "mediaRewind" -> 89; "mediaFastForward" -> 90
        "mediaNext" -> 87; "mediaPrevious" -> 88
        else -> 23
    }
}
