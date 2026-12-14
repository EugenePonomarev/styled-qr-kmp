import org.gradle.api.JavaVersion
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    kotlin("android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.vanniktech.maven.publish")
}

android {
    namespace = "io.github.eugeneponomarev.styledqr.compose"
    compileSdk = 36

    defaultConfig {
        minSdk = 26
    }

    buildFeatures {
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets.named("test") {
        java.srcDir(layout.buildDirectory.dir("generated/playground-tests"))
    }
}

kotlin {
    explicitApi()

    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

val isJitPack = System.getenv("JITPACK") == "true"

mavenPublishing {
    publishToMavenCentral()

    // JitPack и машины без ключа не подписывают — иначе их сборки сломаются
    if (!isJitPack && providers.gradleProperty("signingInMemoryKey").isPresent) {
        signAllPublications()
    }

    coordinates(artifactId = "qrcode-compose")

    pom {
        name.set("Styled QR KMP Compose")
        description.set("Jetpack Compose component for styled QR codes.")
        inceptionYear.set("2026")
        url.set("https://github.com/EugenePonomarev/styled-qr-kmp")
        licenses {
            license {
                name.set("MIT License")
                url.set("https://opensource.org/license/mit/")
                distribution.set("repo")
            }
        }
        developers {
            developer {
                id.set("EugenePonomarev")
                name.set("Eugene Ponomarev")
                email.set("eugeneponomarevdev@gmail.com")
                url.set("https://github.com/EugenePonomarev")
            }
        }
        scm {
            url.set("https://github.com/EugenePonomarev/styled-qr-kmp")
            connection.set("scm:git:git://github.com/EugenePonomarev/styled-qr-kmp.git")
            developerConnection.set("scm:git:ssh://git@github.com/EugenePonomarev/styled-qr-kmp.git")
        }
    }
}

dependencies {
    api(project(":qrcode-android-view"))
    api(platform("androidx.compose:compose-bom:2026.08.00"))
    api("androidx.compose.ui:ui")
    api("androidx.compose.foundation:foundation-layout")
}
