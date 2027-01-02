"""Run the documented npm examples in an isolated project with Node and TypeScript."""

import os
import re
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]


def block(section, language):
    code, = re.findall(r"^```" + language + r"\n(.*?)^```$", section, re.M | re.S)
    return code


def verify(project):
    docs = (ROOT / "docs/web.md").read_text(encoding="utf-8")
    section = docs.split("## Web / npm\n", 1)[1].split("\n## ", 1)[0]
    package, = re.findall(r"^npm install (dalma-qr@\d+\.\d+\.\d+)$", section, re.M)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    web = readme.split("### Web\n", 1)[1].split("\n### ", 1)[0]
    if block(web, "bash").strip() != "npm install " + package:
        raise ValueError("README and Web package versions differ")
    if 'id="qr"' not in block(section, "html"):
        raise ValueError("Missing #qr in the HTML example")

    def run(*args):
        subprocess.run(args, cwd=project, check=True)

    (project / "package.json").write_text('{"private":true,"type":"module"}', encoding="utf-8")
    (project / "qr.mjs").write_text(block(section, "javascript"), encoding="utf-8")
    (project / "browser.mts").write_text(block(section, "typescript"), encoding="utf-8")
    run("npm.cmd" if os.name == "nt" else "npm", "install", "--ignore-scripts",
        "--no-audit", "--no-fund", package, "typescript@5.9.3")
    run("node", "qr.mjs")
    svg = ElementTree.parse(project / "qr.svg").getroot()
    if svg.tag != "{http://www.w3.org/2000/svg}svg" or not len(svg):
        raise ValueError("Expected a nonempty SVG")
    run("node", "node_modules/typescript/bin/tsc", "--strict", "--module", "NodeNext",
        "--target", "ES2022", "--noEmitOnError", "browser.mts")
    # Supply only the image lookup. No browser layout or image decoding is simulated.
    run("node", "--input-type=module", "-e", """
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const image = {};
globalThis.document = { querySelector: selector => selector === '#qr' ? image : null };
await import('./browser.mjs');
const prefix = 'data:image/svg+xml;charset=utf-8,';
assert.ok(image.src.startsWith(prefix));
assert.equal(decodeURIComponent(image.src.slice(prefix.length)), readFileSync('qr.svg', 'utf8'));
""")
    checks = ROOT / "scripts/check-web-errors.mjs"
    (project / checks.name).write_bytes(checks.read_bytes())
    run("node", checks.name)
    print(f"Web quick starts ({package}): Node.js SVG, strict TypeScript and SVG parity PASS")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="dalma-web-") as directory:
        verify(Path(directory))
