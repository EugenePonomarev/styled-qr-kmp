"""Run the README quick start against its published Maven Central dependency."""

import os
import re
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]


def extract(readme):
    heading = "### Generate an SVG in Kotlin\n"
    if readme.count(heading) != 1:
        raise ValueError("Expected one Kotlin SVG quick start")
    section = readme.split(heading)[1].split("\n### ", 1)[0]
    blocks = re.findall(r"^```kotlin\n(.*?)^```$", section, re.M | re.S)
    if len(blocks) != 2:
        raise ValueError("Expected a Gradle dependency block and Main.kt")
    return blocks


def verify(project, output):
    files = list(project.glob("*.svg"))
    if len(files) != 1 or str(files[0].resolve()) not in output.splitlines():
        raise ValueError("Expected one SVG and its absolute path on stdout")
    svg = ElementTree.parse(files[0]).getroot()
    ns = "{http://www.w3.org/2000/svg}"
    if svg.tag != ns + "svg" or not any(
        node.tag in {ns + tag for tag in ("path", "rect", "circle", "polygon")}
        for node in svg.iter()
    ):
        raise ValueError("Expected SVG drawing elements")


def main():
    dependencies, source = extract((ROOT / "README.md").read_text(encoding="utf-8"))
    wrapper = ROOT / ("gradlew.bat" if os.name == "nt" else "gradlew")
    with tempfile.TemporaryDirectory(prefix="dalma-readme-") as directory:
        project = Path(directory)
        (project / "settings.gradle.kts").write_text(
            'rootProject.name = "readme-jvm"\n', encoding="utf-8"
        )
        (project / "build.gradle.kts").write_text(
            """plugins {
    kotlin("jvm") version "2.2.20"
    application
}
repositories { mavenCentral() }
kotlin { jvmToolchain(17) }
application { mainClass.set("MainKt") }
""" + dependencies, encoding="utf-8"
        )
        main_file = project / "src/main/kotlin/Main.kt"
        main_file.parent.mkdir(parents=True)
        main_file.write_text(source, encoding="utf-8")
        result = subprocess.run(
            [str(wrapper), "--no-daemon", "--console=plain", "-q", "run", "--stacktrace"],
            cwd=project, stdout=subprocess.PIPE, text=True, check=True,
        )
        verify(project, result.stdout)
        print("README Kotlin/JVM quick start (Maven Central): PASS")


if __name__ == "__main__":
    main()
