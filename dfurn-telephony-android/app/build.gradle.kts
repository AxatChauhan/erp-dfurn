import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.kapt)
    alias(libs.plugins.google.services)
    alias(libs.plugins.firebase.crashlytics)
}

val keystoreFile = rootProject.file("keystore.properties")
val keystoreProps = Properties()
if (keystoreFile.exists()) {
    keystoreFile.inputStream().use { keystoreProps.load(it) }
}

val configuredErpBaseUrl = (
    System.getenv("ERP_BASE_URL") ?: "https://optimistic-carson-one.vercel.app"
).trim().trimEnd('/').replace("\"", "\\\"")

android {
    namespace = "com.dfurn.telephony"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.dfurn.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 20
        versionName = "3.0.2"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // Zero-Secret APK: All database, storage, and Gemini transcription operations
        // execute server-side behind authenticated ERP session tokens.
        buildConfigField("String", "ERP_BASE_URL", "\"$configuredErpBaseUrl\"")
    }

    flavorDimensions += "env"
    productFlavors {
        create("prod") {
            dimension = "env"
            buildConfigField("String", "ERP_BASE_URL", "\"$configuredErpBaseUrl\"")
        }
        create("staging") {
            dimension = "env"
            applicationIdSuffix = ".staging"
            versionNameSuffix = "-staging"
            val stagingUrl = (System.getenv("ERP_STAGING_URL") ?: configuredErpBaseUrl).trim().trimEnd('/').replace("\"", "\\\"")
            buildConfigField("String", "ERP_BASE_URL", "\"$stagingUrl\"")
        }
        create("dev") {
            dimension = "env"
            applicationIdSuffix = ".dev"
            versionNameSuffix = "-dev"
            val devUrl = (System.getenv("ERP_DEV_URL") ?: "http://10.0.2.2:3000").trim().trimEnd('/').replace("\"", "\\\"")
            buildConfigField("String", "ERP_BASE_URL", "\"$devUrl\"")
        }
    }

    signingConfigs {
        create("release") {
            val storePath = keystoreProps.getProperty("storeFile", "dfurn-release.keystore")
            storeFile = file(storePath)
            storePassword = keystoreProps.getProperty("storePassword", System.getenv("KEYSTORE_PASSWORD") ?: "")
            keyAlias = keystoreProps.getProperty("keyAlias", "dfurn_release")
            keyPassword = keystoreProps.getProperty("keyPassword", System.getenv("KEY_PASSWORD") ?: "")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = true
            isShrinkResources = true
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
    implementation(libs.androidx.lifecycle.viewmodel.ktx)
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging)
    implementation(libs.kotlinx.coroutines)
    implementation(libs.coil)
    implementation(libs.androidx.work.runtime.ktx)
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)
    implementation(libs.firebase.crashlytics)
    implementation(libs.play.services.location)
    implementation(libs.androidx.security.crypto)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    kapt(libs.androidx.room.compiler)
    implementation(libs.androidx.paging.runtime)
    testImplementation("junit:junit:4.13.2")
    testImplementation(libs.okhttp.mockwebserver)
    testImplementation("org.json:json:20240303")
}
