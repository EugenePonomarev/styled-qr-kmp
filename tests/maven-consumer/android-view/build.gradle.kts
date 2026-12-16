plugins {
    id("com.android.application")
    kotlin("android")
}

android {
    namespace = "sample.qrview"
    compileSdk = 36
    defaultConfig {
        minSdk = 26
        targetSdk = 36
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin { jvmToolchain(17) }

dependencies {
    implementation("io.github.eugeneponomarev:qrcode-android-view:" + providers.gradleProperty("qrVersion").get())
}
