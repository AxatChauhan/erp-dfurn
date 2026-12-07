import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

val rootEnvFile = rootProject.file("../.env")
val envProps = Properties()
if (rootEnvFile.exists()) {
    rootEnvFile.readLines().forEach { line ->
        val trimmed = line.trim()
        if (trimmed.isNotEmpty() && !trimmed.startsWith("#") && trimmed.contains("=")) {
            val idx = trimmed.indexOf('=')
            val k = trimmed.substring(0, idx).trim()
            val v = trimmed.substring(idx + 1).trim().removeSurrounding("\"")
            envProps[k] = v
        }
    }
}

fun envOrEmpty(key: String): String = (envProps[key] as? String ?: "").replace("\"", "\\\"")

android {
    namespace = "com.dfurn.telephony"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.dfurn.fieldcrm"
        minSdk = 26
        targetSdk = 34
        versionCode = 12
        versionName = "2.4.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField("String", "GEMINI_API_KEY", "\"${envOrEmpty("GEMINI_API_KEY")}\"")
        buildConfigField("String", "SUPABASE_URL", "\"${envOrEmpty("NEXT_PUBLIC_SUPABASE_URL")}\"")
        buildConfigField("String", "SUPABASE_KEY", "\"${envOrEmpty("SUPABASE_SERVICE_ROLE_KEY")}\"")
    }

    signingConfigs {
        create("release") {
            storeFile = file("dfurn-release.keystore")
            storePassword = "DfurnErp2026!"
            keyAlias = "dfurn_release"
            keyPassword = "DfurnErp2026!"
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    kotlinOptions {
        jvmTarget = "1.8"
    }
    buildFeatures {
        viewBinding = true
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.lifecycle.service)
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging)
    implementation(libs.kotlinx.coroutines)
    implementation(libs.coil)
    implementation(libs.androidx.work.runtime.ktx)
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    testImplementation("junit:junit:4.13.2")
}
