"""Compile the Android quick starts with the published dependencies from docs/android.md."""

import os
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def blocks(section, language):
    return re.findall(r"^```" + language + r"\n(.*?)^```$", section, re.M | re.S)


def prepare(project, docs):
    version, = re.findall(r"for example `(\d+\.\d+\.\d+)`", docs.split("## Requirements")[0])
    write(project / "settings.gradle.kts", """pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositories { google(); mavenCentral() }
}
rootProject.name = "android-docs"
include(":android-view", ":android-compose")
""")
    write(project / "build.gradle.kts", """plugins {
    id("com.android.application") version "8.12.3" apply false
    kotlin("android") version "2.2.20" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.20" apply false
}
""")
    write(project / "gradle.properties", "android.useAndroidX=true\norg.gradle.jvmargs=-Xmx2g\n")
    local = ROOT / "local.properties"
    if local.exists():
        sdk = [line for line in local.read_bytes().splitlines() if line.startswith(b"sdk.dir=")]
        if sdk:
            (project / "local.properties").write_bytes(sdk[-1] + b"\n")

    for module, heading, call in (
        ("android-view", "Android View and XML", "showQrCode()"),
        ("android-compose", "Jetpack Compose", "WebsiteQr()"),
    ):
        section = docs.split("## " + heading + "\n", 1)[1].split("\n## ", 1)[0]
        dependency, source = blocks(section, "kotlin")
        artifact = "dalma-qr-android-view" if module == "android-view" else "dalma-qr-compose"
        if "io.github.eugeneponomarev:" + artifact + ":<version>" not in dependency:
            raise ValueError("Unexpected dependency for " + heading)
        if call not in source:
            raise ValueError("Missing quick start function in " + heading)

        # Reuse the consumer Android configuration, but only the documented dependencies.
        fixture = ROOT / "tests/maven-consumer" / module / "build.gradle.kts"
        config, _ = fixture.read_text(encoding="utf-8").split("\ndependencies {", 1)
        app = project / module
        write(app / "build.gradle.kts", config + "\n" + dependency.replace("<version>", version))
        main = app / "src/main"
        write(main / "AndroidManifest.xml", "<manifest><application /></manifest>\n")
        write(main / "java/Example.kt", "package sample.docs\n\n" + source)
        if module == "android-view":
            layout, gradient = blocks(section, "xml")
            write(main / "res/layout/activity_qr.xml", layout)
            write(main / "res/layout/gradient_qr.xml", gradient)
    return version


def main():
    docs = (ROOT / "docs/android.md").read_text(encoding="utf-8")
    wrapper = ROOT / ("gradlew.bat" if os.name == "nt" else "gradlew")
    with tempfile.TemporaryDirectory(prefix="qr-docs-") as directory:
        version = prepare(Path(directory), docs)
        subprocess.run(
            [str(wrapper), "--no-daemon", ":android-view:assembleDebug",
             ":android-compose:assembleDebug", "--stacktrace"],
            cwd=directory, check=True,
        )
        print(f"Android View, XML and Compose quick starts (Maven Central {version}): PASS")


if __name__ == "__main__":
    main()
