import org.gradle.api.JavaVersion
import org.gradle.api.tasks.testing.logging.TestExceptionFormat
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    kotlin("android")
    id("com.vanniktech.maven.publish")
}

android {
    namespace = "io.github.eugeneponomarev.styledqr.android"
    compileSdk = 36

    testOptions {
        unitTests.isIncludeAndroidResources = true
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

    coordinates(artifactId = "qrcode-android-view")

    pom {
        name.set("Styled QR KMP Android View")
        description.set("Styled QR code Android View for XML layouts and imperative code.")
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
    api(project(":qrcode-core"))

    testImplementation(kotlin("test-junit"))
    testImplementation("org.robolectric:robolectric:4.16.1")
}
