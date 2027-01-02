"""Check the individual Gradle XML results produced by the parity suites."""

import sys
from pathlib import Path
from xml.etree import ElementTree


def check(directory, expected):
    passed = set()
    for report in Path(directory).glob("TEST-*.xml"):
        for case in ElementTree.parse(report).iter("testcase"):
            name = case.get("name", "").split("[")[0].removesuffix("()")
            key = (case.get("classname", "").split(".")[-1], name)
            if key not in expected:
                continue
            if any(child.tag in {"failure", "error", "skipped"} for child in case):
                raise SystemExit(f"{report}: {key} did not pass")
            passed.add(key)
    missing = expected - passed
    if missing:
        raise SystemExit(f"{directory}: missing parity results: {sorted(missing)}")
    print(f"{directory}: {len(passed)} parity tests passed")


if __name__ == "__main__":
    task = sys.argv[1]
    if task == "testDebugUnitTest":
        themes = ("Aurora", "Fintech", "Minimal", "Neon", "Wedding", "Coffee", "Cyber")
        check("tools/gallery-generator/build/test-results/test", {
            (f"SvgParity{theme}{variant}Test", "matchesBuilderSvg")
            for theme in themes for variant in ("Default", "Custom")
        })
        platform = "Android"
    elif task in ("iosSimulatorArm64Test", "iosX64Test"):
        platform = "Ios"
    else:
        raise SystemExit(f"Unknown test task: {task}")
    check(f"dalma-qr-core/build/test-results/{task}", {
        (f"{platform}RasterParityTest", "moduleCentersMatchMatrix"),
    })
