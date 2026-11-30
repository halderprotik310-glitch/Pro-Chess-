import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystorePropertiesFile = rootProject.file("app/keystore.properties")
val keystoreProperties = Properties()
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }
}

android {
    namespace = "com.protik.prochess"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.protik.prochess"
        minSdk = 24
        targetSdk = 35
        versionCode = 2
        versionName = "2.0.0"

        // Preserved Production Banner Unit ID (Test mode uses official Google Test Banner ID)
        buildConfigField("String", "PROD_BANNER_UNIT_ID", "\"ca-app-pub-5166694059080293/4122955018\"")
        buildConfigField("String", "TEST_BANNER_UNIT_ID", "\"ca-app-pub-3940256099942544/6300978111\"")
    }

    signingConfigs {
        create("release") {
            val envStore = System.getenv("PROCHESS_KEYSTORE_PATH")
            val propStore = keystoreProperties.getProperty("storeFile")
            val resolvedStore = envStore ?: propStore
            if (!resolvedStore.isNullOrBlank()) {
                storeFile = file(resolvedStore)
                storePassword = System.getenv("PROCHESS_KEYSTORE_PASSWORD")
                    ?: keystoreProperties.getProperty("storePassword", "")
                keyAlias = System.getenv("PROCHESS_KEY_ALIAS")
                    ?: keystoreProperties.getProperty("keyAlias", "")
                keyPassword = System.getenv("PROCHESS_KEY_PASSWORD")
                    ?: keystoreProperties.getProperty("keyPassword", "")
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            buildConfigField(
                "String",
                "APP_BASE_URL",
                "\"https://ais-dev-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app\""
            )
            buildConfigField("boolean", "USE_TEST_ADS", "true")
            manifestPlaceholders["admobAppId"] = "ca-app-pub-3940256099942544~3347511713"
        }

        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val releaseSigning = signingConfigs.getByName("release")
            if (releaseSigning.storeFile != null && releaseSigning.storeFile!!.exists()) {
                signingConfig = releaseSigning
            }
            buildConfigField(
                "String",
                "APP_BASE_URL",
                "\"https://ais-pre-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app\""
            )
            buildConfigField("boolean", "USE_TEST_ADS", "false")
            // Protik's preserved Production Google AdMob App ID
            manifestPlaceholders["admobAppId"] = "ca-app-pub-5166694059080293~4669749929"
        }
    }

    bundle {
        language {
            enableSplit = false
        }
        density {
            enableSplit = true
        }
        abi {
            enableSplit = true
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.gms:play-services-ads:23.6.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
