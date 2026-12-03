plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun envOrProp(envKey: String, propKey: String, defaultVal: String): String {
    return System.getenv(envKey)?.takeIf { it.isNotBlank() }
        ?: (project.findProperty(propKey) as String?)?.takeIf { it.isNotBlank() }
        ?: defaultVal
}

val dynamicAppId = envOrProp("APP_ID", "appId", "com.korx.web2apk")
val dynamicAppName = envOrProp("APP_NAME", "appName", "HTML to APK")
val dynamicVersionCode = envOrProp("APP_VERSION_CODE", "appVersionCode", "1").toIntOrNull() ?: 1
val dynamicVersionName = envOrProp("APP_VERSION_NAME", "appVersionName", "1.0.0")
val dynamicDefaultUrl = envOrProp("APP_URL", "appUrl", "")

android {
    namespace = "com.korx.web2apk"
    compileSdk = 35

    defaultConfig {
        applicationId = dynamicAppId
        minSdk = 24
        targetSdk = 35
        versionCode = dynamicVersionCode
        versionName = dynamicVersionName

        resValue("string", "app_name", dynamicAppName)
        buildConfigField("String", "DEFAULT_APP_NAME", "\"${dynamicAppName.replace("\"", "\\\"")}\"")
        buildConfigField("String", "DEFAULT_URL", "\"${dynamicDefaultUrl.replace("\"", "\\\"")}\"")
    }

    signingConfigs {
        val keystorePath = System.getenv("KEYSTORE_PATH")
            ?: System.getenv("SIGNING_KEYSTORE_PATH")
        val keystorePass = System.getenv("KEYSTORE_PASSWORD")
            ?: System.getenv("SIGNING_STORE_PASSWORD")
        val keyAliasVal = System.getenv("KEY_ALIAS")
            ?: System.getenv("SIGNING_KEY_ALIAS")
        val keyPass = System.getenv("KEY_PASSWORD")
            ?: System.getenv("SIGNING_KEY_PASSWORD")

        if (!keystorePath.isNullOrBlank() &&
            !keystorePass.isNullOrBlank() &&
            !keyAliasVal.isNullOrBlank() &&
            !keyPass.isNullOrBlank()
        ) {
            val ksFile = file(keystorePath)
            if (ksFile.exists()) {
                create("release") {
                    storeFile = ksFile
                    storePassword = keystorePass
                    keyAlias = keyAliasVal
                    keyPassword = keyPass
                    enableV1Signing = true
                    enableV2Signing = true
                }
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.findByName("release")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}
