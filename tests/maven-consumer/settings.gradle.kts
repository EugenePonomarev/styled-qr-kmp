pluginManagement {
    repositories {
        google()
        if (System.getenv("GITHUB_ACTIONS") == "true") {
            maven("https://maven-central.storage-download.googleapis.com/maven2/")
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

val qrRepo = file(providers.gradleProperty("qrRepo").get())
require(qrRepo.isDirectory) { "Missing Maven directory: $qrRepo" }

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        exclusiveContent {
            forRepository {
                maven {
                    name = "StyledQrUnderTest"
                    url = qrRepo.toURI()
                }
            }
            filter { includeGroup("io.github.eugeneponomarev") }
        }
        google()
        if (System.getenv("GITHUB_ACTIONS") == "true") {
            maven("https://maven-central.storage-download.googleapis.com/maven2/")
        }
        mavenCentral()
    }
}

rootProject.name = "styled-qr-consumer"
include(":android-compose", ":android-view", ":jvm-core")
