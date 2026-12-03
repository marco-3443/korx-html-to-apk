package com.korx.web2apk

import android.content.Context
import org.json.JSONObject

data class AppConfig(
    val appName: String = BuildConfig.DEFAULT_APP_NAME,
    val sourceMode: String = if (BuildConfig.DEFAULT_URL.isNotBlank()) "url" else "local",
    val url: String = BuildConfig.DEFAULT_URL,
    val localEntry: String = "www/index.html",
    val enableSwipeRefresh: Boolean = true,
    val fullscreen: Boolean = false,
    val statusBarColor: String = "#0F172A",
    val statusBarLightIcons: Boolean = false,
    val userAgent: String = "",
    val enableCache: Boolean = true,
    val enableCamera: Boolean = true,
    val enableMicrophone: Boolean = true,
    val enableGeolocation: Boolean = true,
    val enableDownloads: Boolean = true,
    val enableFileUpload: Boolean = true,
    val allowExternalSchemes: Boolean = true,
    val preventScreenshots: Boolean = false,
    val splashEnabled: Boolean = true,
    val splashBgColor: String = "#090B10",
    val splashText: String = "جاري التحميل..."
) {
    fun entryTarget(): String {
        val cleanLocal = localEntry.trimStart('/')
        return if (sourceMode.equals("url", ignoreCase = true) && url.isNotBlank()) {
            url.trim()
        } else {
            "file:///android_asset/$cleanLocal"
        }
    }

    companion object {
        fun load(context: Context): AppConfig {
            val defaults = AppConfig()
            return try {
                val raw = try {
                    context.assets.open("app-config.json").bufferedReader().use { it.readText() }
                } catch (_: Exception) {
                    context.assets.open("app_config.json").bufferedReader().use { it.readText() }
                }
                val json = JSONObject(raw)
                val envUrl = BuildConfig.DEFAULT_URL.trim()
                val jsonUrl = json.optString("url", defaults.url).trim()
                val finalUrl = if (envUrl.isNotBlank()) envUrl else jsonUrl
                val finalMode = if (envUrl.isNotBlank()) {
                    "url"
                } else {
                    json.optString("sourceMode", defaults.sourceMode)
                }

                AppConfig(
                    appName = json.optString("appName", defaults.appName),
                    sourceMode = finalMode,
                    url = finalUrl,
                    localEntry = json.optString("localEntry", defaults.localEntry),
                    enableSwipeRefresh = json.optBoolean("enableSwipeRefresh", defaults.enableSwipeRefresh),
                    fullscreen = json.optBoolean("fullscreen", defaults.fullscreen),
                    statusBarColor = json.optString("statusBarColor", defaults.statusBarColor),
                    statusBarLightIcons = json.optBoolean("statusBarLightIcons", defaults.statusBarLightIcons),
                    userAgent = json.optString("userAgent", defaults.userAgent),
                    enableCache = json.optBoolean("enableCache", defaults.enableCache),
                    enableCamera = json.optBoolean("enableCamera", defaults.enableCamera),
                    enableMicrophone = json.optBoolean("enableMicrophone", defaults.enableMicrophone),
                    enableGeolocation = json.optBoolean("enableGeolocation", defaults.enableGeolocation),
                    enableDownloads = json.optBoolean("enableDownloads", defaults.enableDownloads),
                    enableFileUpload = json.optBoolean("enableFileUpload", defaults.enableFileUpload),
                    allowExternalSchemes = json.optBoolean("allowExternalSchemes", defaults.allowExternalSchemes),
                    preventScreenshots = json.optBoolean("preventScreenshots", defaults.preventScreenshots),
                    splashEnabled = json.optBoolean("splashEnabled", defaults.splashEnabled),
                    splashBgColor = json.optString("splashBgColor", defaults.splashBgColor),
                    splashText = json.optString("splashText", defaults.splashText)
                )
            } catch (_: Exception) {
                defaults
            }
        }
    }
}
