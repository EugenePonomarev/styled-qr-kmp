pluginManagement {
    repositories {
        google()
        // Prefer Google's Central mirror on hosted CI. Keep Central for missing artifacts.
        if (System.getenv("GITHUB_ACTIONS") == "true") {
            maven {
                name = "GoogleCentralMirror"
                url = uri("https://maven-central.storage-download.googleapis.com/maven2/")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        // Prefer Google's Central mirror on hosted CI. Keep Central for missing artifacts.
        if (System.getenv("GITHUB_ACTIONS") == "true") {
            maven {
                name = "GoogleCentralMirror"
                url = uri("https://maven-central.storage-download.googleapis.com/maven2/")
            }
        }
        mavenCentral()
    }
}

rootProject.name = "styled-qr-kmp"
include(":qrcode-core")
include(":qrcode-android-view")
include(":qrcode-compose")
include(":qrcode-web")
include(":gallery-generator")
project(":gallery-generator").projectDir = file("tools/gallery-generator")