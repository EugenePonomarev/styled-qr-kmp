import org.jetbrains.kotlin.gradle.dsl.JsModuleKind

plugins {
    kotlin("multiplatform")
    kotlin("npm-publish") version "3.7.0"
}

val npmPackageVersion =
    providers.gradleProperty("VERSION_NAME")

val npmReadmeTemplate = rootProject.layout.projectDirectory.file("docs/templates/npm-README.md.template")
val npmReadme = layout.buildDirectory.file("generated/npm-docs/README.md")
val generateNpmReadme = tasks.register("generateNpmReadme") {
    val template = npmReadmeTemplate.asFile
    val output = npmReadme
    val version = npmPackageVersion
    inputs.file(template)
    inputs.property("version", version)
    outputs.file(output)
    doLast {
        val text = template.readText()
        check("{{VERSION_NAME}}" in text) { "Missing npm README version placeholder" }
        val file = output.get().asFile
        file.parentFile.mkdirs()
        file.writeText(text.replace("{{VERSION_NAME}}", version.get()))
    }
}

kotlin {
    explicitApi()

    js {
        browser()
        binaries.library()
        generateTypeScriptDefinitions()

        compilerOptions {
            moduleKind.set(JsModuleKind.MODULE_ES)
            target.set("es2015")
        }
    }

    sourceSets {
        jsMain.dependencies {
            implementation(project(":dalma-qr-core"))
        }

        jsTest {
            kotlin.srcDir(rootProject.file("tests/fixtures/kotlin"))

            dependencies {
                implementation(kotlin("test"))
            }
        }
    }
}

npmPublish {
    version.set(npmPackageVersion)

    // Kotlin downloads Node with the Windows file layout, not bin/node and bin/npm.
    if (System.getProperty("os.name").startsWith("Windows")) {
        nodeBin.set(nodeHome.file("node.exe"))
        npmBin.set(nodeHome.file("node_modules/npm/bin/npm-cli.js"))
    }

    readme.set(npmReadme)

    packages {
        named("js") {
            packageName.set("dalma-qr")
            version.set(npmPackageVersion)
            main.set("dalma-qr-dalma-qr-web.mjs")
            types.set("dalma-qr-dalma-qr-web.d.mts")

            files {
                from(rootProject.file("LICENSE"))
            }

            packageJson {
                version.set(npmPackageVersion)

                description =
                    "Create distinctive, scannable QR codes with custom shapes, gradients, logos, SVG and PNG export. Zero dependencies."
                license = "MIT"
                homepage = "https://github.com/EugenePonomarev/dalma-qr"
                keywords = listOf(
                    "qr",
                    "qrcode",
                    "qr-code",
                    "qr-code-generator",
                    "styled-qr-code",
                    "custom-qr-code",
                    "svg",
                    "png",
                    "gradient",
                    "logo",
                    "typescript",
                    "javascript",
                    "kotlin-multiplatform",
                    "dalma-qr",
                )
                repository {
                    type = "git"
                    url = "git+https://github.com/EugenePonomarev/dalma-qr.git"
                }
            }
        }
    }
}

// Generate the npm-specific README before assembling the package.
tasks.configureEach {
    if (name == "assembleJsPackage") {
        dependsOn(generateNpmReadme)
    }
}

tasks.register("verifyJsNpmPackage") {
    group = "verification"
    description =
        "Checks that the assembled npm package contains the ESM entry point and TypeScript definitions."

    val jsPackageDirectory = layout.buildDirectory.dir("packages/js")

    val expectedVersion = npmPackageVersion

    dependsOn("assembleJsPackage")
    inputs.dir(jsPackageDirectory)
    inputs.property("version", expectedVersion)

    doLast {
        val packageDirectory = jsPackageDirectory.get().asFile
        val requiredFiles = listOf(
            "package.json",
            "README.md",
            "LICENSE",
            "dalma-qr-dalma-qr-web.mjs",
            "dalma-qr-dalma-qr-web.d.mts",
        )
        val missingFiles = requiredFiles.filterNot {
            packageDirectory.resolve(it).isFile
        }

        check(missingFiles.isEmpty()) {
            "npm package is missing: ${missingFiles.joinToString()}"
        }

        val packageJson =
            packageDirectory
                .resolve("package.json")
                .readText()

        val packageVersion =
            Regex("\"version\"\\s*:\\s*\"([^\"]+)\"")
                .find(packageJson)
                ?.groupValues
                ?.get(1)

        val expectedPackageVersion =
            expectedVersion.get()

        check(packageVersion == expectedPackageVersion) {
            "npm package version $packageVersion does not match " +
                    "VERSION_NAME $expectedPackageVersion"
        }

        val declarationsFile =
            packageDirectory.resolve(
                "dalma-qr-dalma-qr-web.d.mts",
            )

        val declarations = declarationsFile.readText()

        check(
            "generateStyledQrSvgWithLinearGradient" in declarations,
        ) {
            "npm TypeScript declarations do not export " +
                    "generateStyledQrSvgWithLinearGradient"
        }

        check(
            "StyledQrLinearGradientOptions" in declarations,
        ) {
            "npm TypeScript declarations do not export " +
                    "StyledQrLinearGradientOptions"
        }

        listOf(
            "finderOuterShape",
            "finderCenterShape",
            "finderOuterColor",
            "finderCenterColor",
            "logoSizeFraction",
            "logoPaddingFraction",
        ).forEach { field ->
            check(field in declarations) {
                "npm TypeScript declarations do not export $field"
            }
        }
    }
}

tasks.withType<dev.petuska.npm.publish.task.NpmPackTask>().configureEach {
    val packTemporaryDirectory = temporaryDir

    doFirst {
        // npm-publish 3.7.0 selects the first temporary file after packing.
        // Remove archives left by previous executions before creating a new one.
        packTemporaryDirectory.listFiles()
            ?.filter {
                it.isFile && it.extension.equals("tgz", ignoreCase = true)
            }
            ?.forEach { archive ->
                check(archive.delete()) {
                    "Could not remove stale temporary npm archive: ${archive.name}"
                }
            }
    }
}