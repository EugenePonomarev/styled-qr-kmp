import org.gradle.api.JavaVersion
import org.gradle.api.tasks.testing.logging.TestExceptionFormat
import org.jetbrains.kotlin.gradle.ExperimentalWasmDsl
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.plugin.mpp.apple.XCFramework

plugins {
    kotlin("multiplatform")
    id("com.android.library")
    id("com.vanniktech.maven.publish")
}

kotlin {
    explicitApi()
    androidTarget {
        publishLibraryVariants("release")

        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_17)
        }
    }

    // Lets the QR core and SVG renderer run in local unit tests without an Android device.
    jvm()

    js {
        browser()
    }

    @OptIn(ExperimentalWasmDsl::class)
    wasmJs {
        browser()
    }

    // JitPack builds on Linux, so Apple binaries are exported by the macOS release workflow.
    if (System.getenv("JITPACK") != "true") {
        val xcframework = XCFramework("StyledQrKmp")

        listOf(iosX64(), iosArm64(), iosSimulatorArm64()).forEach { target ->
            target.binaries.framework {
                baseName = "StyledQrKmp"
                isStatic = true
                binaryOption("bundleId", "io.github.eugeneponomarev.styledqr")
                xcframework.add(this)
            }
        }
    }

    sourceSets {
        commonTest {
            kotlin.srcDir(rootProject.file("tests/fixtures/kotlin"))

            dependencies {
                implementation(kotlin("test"))
            }
        }

        androidUnitTest.dependencies {
            implementation("org.robolectric:robolectric:4.16.1")
        }
    }
}

android {
    namespace = "io.github.eugeneponomarev.styledqr"
    compileSdk = 36

    testOptions {
        unitTests.all {
            // Robolectric resolves Android runtime jars inside the test JVM, outside Gradle.
            val repoUrl = System.getenv("ROBOLECTRIC_REPO_URL")
            if (!repoUrl.isNullOrBlank()) {
                it.systemProperty("robolectric.dependency.repo.url", repoUrl)
                it.testLogging.exceptionFormat = TestExceptionFormat.FULL
            }
            it.jvmArgs(
                "--add-opens=java.base/java.lang=ALL-UNNAMED",
                "--add-opens=java.base/java.util=ALL-UNNAMED",
                "--add-opens=java.base/java.io=ALL-UNNAMED",
                "--add-opens=java.base/java.net=ALL-UNNAMED",
                "--add-opens=java.base/java.security=ALL-UNNAMED",
                "--add-opens=java.base/java.text=ALL-UNNAMED",
                "--add-opens=java.base/jdk.internal.access=ALL-UNNAMED",
                "--add-opens=java.desktop/java.awt.font=ALL-UNNAMED",
                "--add-opens=jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED",
            )
        }
    }

    defaultConfig {
        minSdk = 26
    }

    // Android defaults to Java 8 otherwise, which conflicts with Kotlin JVM 17.
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

val isJitPack = System.getenv("JITPACK") == "true"

mavenPublishing {
    publishToMavenCentral()

    // JitPack и машины без ключа не подписывают — иначе их сборки сломаются
    if (!isJitPack && providers.gradleProperty("signingInMemoryKey").isPresent) {
        signAllPublications()
    }

    coordinates(artifactId = "qrcode-core")

    pom {
        name.set("Styled QR KMP Core")
        description.set("Kotlin Multiplatform QR encoder/decoder with styled SVG, Android Bitmap and iOS UIImage renderers and scanability safety validation.")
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
