plugins {
    kotlin("jvm")
    application
}

kotlin { jvmToolchain(17) }
application { mainClass.set("sample.MainKt") }

dependencies {
    implementation("io.github.eugeneponomarev:qrcode-core:" + providers.gradleProperty("qrVersion").get())
}
