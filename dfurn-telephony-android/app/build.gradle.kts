import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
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
    namespace = "com.dfurn.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.dfurn.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 21
        versionName = "4.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // Zero-Secret APK: All database, storage, and AI operations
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
            versionNameSuffix = "-staging"
            val stagingUrl = (System.getenv("ERP_STAGING_URL") ?: configuredErpBaseUrl).trim().trimEnd('/').replace("\"", "\\\"")
            buildConfigField("String", "ERP_BASE_URL", "\"$stagingUrl\"")
        }
        create("dev") {
            dimension = "env"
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
    implementation(libs.androidx.swiperefreshlayout)
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging)
    implementation(libs.kotlinx.coroutines)
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)
    implementation(libs.firebase.crashlytics)
    implementation(libs.androidx.security.crypto)
    testImplementation(libs.junit)
    testImplementation(libs.okhttp.mockwebserver)
    testImplementation(libs.org.json)
}
