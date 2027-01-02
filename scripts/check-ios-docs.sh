#!/usr/bin/env bash
# Run on macOS with Xcode. Check the published archive independently of local builds.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
repo=EugenePonomarev/dalma-qr
tag=0.6.0
for file in DalmaQR.xcframework.zip DalmaQR.xcframework.sha256; do
    curl -fsSL --retry 2 "https://github.com/$repo/releases/download/$tag/$file" -o "$file"
done
shasum -a 256 -c DalmaQR.xcframework.sha256
ditto -x -k DalmaQR.xcframework.zip .
curl -fsSL --retry 2 "https://raw.githubusercontent.com/$repo/$tag/examples/ios/StyledQrCodeView.swift" -o StyledQrCodeView.swift

python3 - "$root/docs/ios.md" <<'PY'
import re
import sys
from pathlib import Path

docs = Path(sys.argv[1]).read_text(encoding="utf-8")
for title in ("UIKit", "SwiftUI"):
    section = docs.split("### " + title + "\n", 1)[1].split("\n### ", 1)[0]
    code, = re.findall(r"^```swift\n(.*?)^```$", section, re.M | re.S)
    if "import DalmaQR" not in code or "WebsiteQr" not in code:
        raise ValueError("Missing example for " + title)
    Path(title + "Example.swift").write_text(code, encoding="utf-8")
PY

frameworks=(DalmaQR.xcframework/*-simulator/DalmaQR.framework)
test "${#frameworks[@]}" -eq 1
test -d "${frameworks[0]}"
flags=(-sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)"
       -target "$(uname -m)-apple-ios13.0-simulator" -F "$(dirname "${frameworks[0]}")")
xcrun swiftc -typecheck "${flags[@]}" UIKitExample.swift
xcrun swiftc -typecheck "${flags[@]}" StyledQrCodeView.swift SwiftUIExample.swift
echo "UIKit and SwiftUI quick starts (DalmaQR $tag): type check passed"
