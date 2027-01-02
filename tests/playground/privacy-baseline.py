"""Check Builder privacy defaults in an isolated Chromium context with synthetic data."""
import base64
import json
import threading
import xml.etree.ElementTree as ET
import zlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "build/docs-site"
OUT = ROOT / "build/privacy-baseline/report.json"
TEXT = "DalmaPrivacySample7284"
NAME = "PrivateImage7284.png"


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def log_message(self, *args):
        pass


def check(ok, message):
    if not ok:
        raise AssertionError(message)


def download(page, selector):
    # Use a real user gesture for each successive download in Chromium.
    if selector == "#export-settings":
        panel = page.locator("#settings-panel")
        if not panel.evaluate("element => element.open"):
            panel.locator("summary").first.click(timeout=5000)
    button = page.locator(selector)
    button.wait_for(state="visible", timeout=5000)
    check(button.is_enabled(), f"Disabled download control: {selector}")
    with page.expect_download(timeout=15000) as event:
        button.press("Enter", timeout=5000)
    return event.value


def exercise(page, url, report):
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async value => { window.lastCopy = value; }}
    });""")
    page.goto(url)
    ready = "!document.querySelector('#copy-code').disabled && document.querySelector('#preview').naturalWidth"
    page.wait_for_function(ready)
    key = "dalmaqr:/playground.html:"
    click = lambda name: page.evaluate("id => document.getElementById(id).click()", name)
    storage = lambda: page.evaluate("() => ({local:{...localStorage}, session:{...sessionStorage}})")
    for name in ("remember-style", "include-logo", "include-content"):
        check(not page.locator("#" + name).is_checked(), "Unexpected default " + name)
    uri = page.evaluate("""() => {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#356782';
        ctx.fillRect(1, 2, 18, 16);
        return c.toDataURL();
    }""")
    raw = base64.b64decode(uri.split(",")[1])

    def private_free(data):
        serialized = json.dumps(data)
        for marker in (TEXT, NAME, uri.split(",")[1]):
            check(marker not in serialized, "Unexpected private data")

    page.locator("#content").fill(TEXT)
    page.locator("#logo-file").set_input_files(dict(name=NAME, mimeType="image/png", buffer=raw))
    page.wait_for_function("!document.querySelector('#logo-settings').hidden")
    check(page.locator("#logo-thumb").get_attribute("src") == uri, "Fixture upload failed")
    first = storage()
    private_free(first)
    check(key + "last" not in first["local"], "Style persisted without opt-in")
    click("remember-style")
    page.evaluate("document.querySelector('#theme-name').value = 'Privacy fixture'")
    click("save-theme")
    saved = storage()
    private_free(saved)
    last = json.loads(saved["local"][key + "last"])
    check(last["style"] == json.loads(saved["local"][key + "themes"])[0]["data"]["style"],
          "Saved theme differs")
    check(set(last) == {"version", "style"}, "Unexpected persisted fields")
    report["storage"] = True
    for content, logo in ((False, False), (True, False), (False, True), (True, True)):
        for name, wanted in (("include-content", content), ("include-logo", logo)):
            if page.locator("#" + name).is_checked() != wanted:
                click(name)
        file = download(page, "#export-settings")
        data = json.loads(file.path().read_bytes())
        file.delete()
        expected = dict(last)
        if content:
            expected["content"] = TEXT
        if logo:
            expected["image"] = uri
        check(data == expected, "Unexpected exported JSON fields")
        report["jsonCases"] += 1
    # Both file opt-ins are still selected. They must not affect the shared link.
    click("share-style")
    page.wait_for_function("!!window.lastCopy")
    link = page.evaluate("window.lastCopy")
    base, encoded = link.split("#style=", 1)
    check(base == url, "Unexpected style link destination")
    shared = json.loads(base64.urlsafe_b64decode(encoded))
    private_free(shared)
    check(shared == last, "Unexpected style link fields")
    report["link"] = True
    exercise_imports(page, last, report)
    exercise_links(page, url, report)
    exercise_dimensions(page, last, report)
    private_free(storage())
    page.reload()
    page.wait_for_function(ready)
    check(page.locator("#remember-style").is_checked(), "Style opt-in lost")
    check(page.locator("#theme").input_value() == last["style"]["values"]["theme"],
          "Reload did not restore remembered theme")
    check(TEXT not in page.locator("#content").input_value(), "Content restored")
    check(not page.locator("#logo-thumb").get_attribute("src"), "Image restored")
    click("remember-style")
    final = storage()
    private_free(final)
    check(key + "last" not in final["local"], "Opt-out did not clear last style")
    check(key + "themes" in final["local"], "Opt-out removed named themes")
    report["reloadAndClear"] = True


def exercise_links(page, url, report):
    """Open a real copied link with a different remembered style in the same context."""
    def state(tab):
        return tab.evaluate("""() => {
            const get = id => document.getElementById(id);
            return {
                theme: get('theme').value, text: get('content').value,
                logo: get('logo-thumb').getAttribute('src'), preview: get('preview').src,
                code: get('generated-code').textContent, disabled: get('download').disabled,
                local: {...localStorage}, session: {...sessionStorage}
            };
        }""")

    def wait_status(tab, prefix):
        tab.wait_for_function("s => document.getElementById('settings-status').textContent.startsWith(s)",
                              arg=prefix, timeout=5000)

    def navigate(fragment, success):
        page.evaluate("""hash => {
            document.getElementById('settings-status').textContent = '';
            location.hash = hash;
        }""", fragment)
        wait_status(page, "Shared style applied" if success else "Could not open this style")

    initial = state(page)
    other = "minimal" if initial["theme"] != "minimal" else "aurora"
    page.locator("#theme").select_option(other, force=True)
    expected = state(page)
    check(expected["logo"] == initial["logo"] and expected["text"] == TEXT,
          "Fixture lost private fields")
    page.evaluate("() => { window.lastCopy = ''; document.getElementById('share-style').click(); }")
    page.wait_for_function("!!window.lastCopy")
    link = page.evaluate("window.lastCopy")
    check(link.startswith(url + "#style="), "Unexpected link destination")
    fragment = urlsplit(link).fragment
    page.locator("#theme").select_option(initial["theme"], force=True)
    before = state(page)
    check(before["local"] == initial["local"], "Remembered style was not restored")

    tab = page.context.new_page()
    errors = []
    tab.on("pageerror", lambda _: errors.append(True))
    try:
        tab.goto(link)
        wait_status(tab, "Shared style applied")
        fresh = state(tab)
        check(fresh["theme"] == other and not fresh["disabled"], "Linked style not applied")
        check(TEXT not in fresh["text"] and not fresh["logo"], "Private fields crossed tabs")
        check(fresh["local"] == before["local"] and not errors, "New tab changed saved data or failed")
    finally:
        tab.close()
    report["linkNewTab"] = True

    data = json.loads(base64.urlsafe_b64decode(fragment.split("=", 1)[1]))
    invalid = {"version": dict(data, version=2), "missingStyle": {"version": 1},
               "privateField": dict(data, content="Synthetic fixture")}
    report["rejectedLinks"] = []
    for name, value in invalid.items():
        navigate("style=" + base64.urlsafe_b64encode(json.dumps(value).encode()).decode(), False)
        check(state(page) == before, "Rejected link changed editor: " + name)
        report["rejectedLinks"].append(name)

    navigate(fragment, True)
    current = state(page)
    for key in ("theme", "text", "logo", "preview", "code", "disabled"):
        check(current[key] == expected[key], "Shared style mismatch: " + key)
    check(current["local"] == before["local"] and current["session"] == before["session"],
          "Shared style changed browser storage")
    page.evaluate("history.replaceState(null, '', location.pathname)")
    report["linkRecovery"] = True


def exercise_dimensions(page, settings, report):
    """Check both axes on each upload and JSON import path using real canvas files."""
    page.evaluate("""() => {
        const decode = HTMLImageElement.prototype.decode;
        window.logoDecodeCalls = 0;
        window.originalDecode = decode;
        HTMLImageElement.prototype.decode = function () {
            if (this.src.startsWith('data:image/') && !this.src.startsWith('data:image/svg'))
                window.logoDecodeCalls++;
            return decode.call(this);
        };
    }""")
    report["dimensionCases"] = 0
    for fmt in ("png", "jpeg", "webp"):
        for width, height in ((2048, 24), (2049, 24), (24, 2049)):
            uri = page.evaluate("""([fmt, w, h]) => {
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                c.getContext('2d').fillRect(0, 0, w, h);
                return c.toDataURL('image/' + fmt);
            }""", [fmt, width, height])
            check(uri.startswith("data:image/" + fmt + ";"), "Unexpected fixture type")
            accepted = max(width, height) == 2048
            for imported in (False, True):
                before = page.evaluate("""() => [window.logoDecodeCalls, document.querySelector('#logo-thumb').src,
                    document.querySelector('#preview').src, JSON.stringify(localStorage)]""")
                if imported:
                    page.evaluate("document.querySelector('#settings-status').textContent = ''")
                    page.locator("#settings-file").set_input_files(dict(
                        name="logo.json", mimeType="application/json",
                        buffer=json.dumps(dict(settings, image=uri)).encode()))
                    page.wait_for_function("document.querySelector('#settings-status').textContent.length > 0")
                    message = page.locator("#settings-status").text_content()
                    check(message.startswith("Settings imported") if accepted else "2048" in message,
                          "Unexpected import result")
                else:
                    page.evaluate("document.querySelector('#logo-message').textContent = ''")
                    page.locator("#logo-file").set_input_files(dict(
                        name="logo." + fmt, mimeType="image/" + fmt,
                        buffer=base64.b64decode(uri.split(",")[1])))
                    page.wait_for_function("""uri => document.querySelector('#logo-thumb').src === uri ||
                        document.querySelector('#logo-message').textContent.includes('2048')""", arg=uri)
                after = page.evaluate("""() => [window.logoDecodeCalls, document.querySelector('#logo-thumb').src,
                    document.querySelector('#preview').src, JSON.stringify(localStorage)]""")
                if accepted:
                    check(after[1] == uri and after[0] > before[0], "Boundary logo not decoded")
                else:
                    check(before == after, "Oversized logo decoded or changed state")
                report["dimensionCases"] += 1
    page.evaluate("() => { HTMLImageElement.prototype.decode = window.originalDecode; }")


def exercise_imports(page, settings, report):
    """Use a real exported style while the editor holds private text and a logo."""
    def state():
        return page.evaluate("""() => {
            const get = id => document.getElementById(id);
            return {
                text: get('content').value, logo: get('logo-thumb').src,
                theme: get('theme').value, preview: get('preview').src,
                code: get('generated-code').textContent, disabled: get('download').disabled,
                undo: get('undo').disabled, redo: get('redo').disabled,
                local: {...localStorage}, session: {...sessionStorage}
            };
        }""")

    def load(data, accepted):
        page.evaluate("document.getElementById('settings-status').textContent = ''")
        raw = data if isinstance(data, bytes) else json.dumps(data).encode()
        page.locator("#settings-file").set_input_files(
            dict(name="settings.json", mimeType="application/json", buffer=raw))
        page.wait_for_function("""() => /^(Settings imported|Import failed)/.test(
            document.getElementById('settings-status').textContent)""", timeout=5000)
        message = page.locator("#settings-status").text_content()
        check(message.startswith("Settings imported") == accepted, "Unexpected import result")

    before = state()
    check(before["text"] == TEXT and before["logo"].startswith("data:"), "Missing private fixture")
    style = settings["style"]
    values = style["values"]
    other = "minimal" if values["theme"] != "minimal" else "aurora"
    changed = dict(settings, style=dict(style, values=dict(values, theme=other)))
    reversed_versions = dict(values, **{"min-version": "10", "max-version": "5"})
    invalid = {
        "truncated": b'{"version":1,',
        "version": dict(changed, version=2),
        "missingStyle": {"version": 1},
        "unknownField": dict(changed, extra=True),
        "versionRange": dict(settings, style=dict(style, values=reversed_versions)),
        "contentType": dict(changed, content=42),
        "unknownTheme": dict(settings, style=dict(style, values=dict(values, theme="unknown"))),
        "unreadableImage": dict(changed, image="data:image/png;base64,AA=="),
    }
    report["rejectedImports"] = []
    for name, data in invalid.items():
        load(data, False)
        check(state() == before, "Rejected import changed editor state: " + name)
        report["rejectedImports"].append(name)

    # JSON whitespace changes the file size without changing the settings.
    boundary = json.dumps(changed).encode().ljust(8_000_000, b" ")
    load(boundary + b" ", False)
    check(state() == before, "Oversized JSON changed the editor")
    load(boundary, True)
    report["jsonByteLimit"] = True
    after = state()
    check(after["theme"] == other and after["preview"] != before["preview"]
          and not after["disabled"], "Valid style did not render")
    check(after["text"] == TEXT and after["logo"] == before["logo"], "Style lost private fields")
    for button, expected in (("undo", before), ("redo", after), ("undo", before)):
        page.evaluate("id => document.getElementById(id).click()", button)
        current = state()
        for key in ("text", "logo", "theme", "preview", "code", "disabled", "local", "session"):
            check(current[key] == expected[key], f"Import {button} changed {key}")
    report["importRecovery"] = True


def check_svg(page, report, expected_image=None, filename=None):
    """Compare a downloaded SVG with the preview and inspect its XML structure."""
    preview = page.evaluate("""async () => {
        const img = document.querySelector('#preview');
        if (img.hidden || img.hasAttribute('aria-busy')) throw Error('Preview not ready');
        await img.decode();
        return decodeURIComponent(img.src.slice(img.src.indexOf(',') + 1));
    }""")
    file = download(page, '#download button[value=""]')
    try:
        data = file.path().read_bytes()
    finally:
        file.delete()
    check(data == preview.encode("utf-8"), "SVG download differs from preview")
    root = ET.fromstring(data)
    ns = "{http://www.w3.org/2000/svg}"
    check(root.tag == ns + "svg" and root.get("viewBox"), "Unexpected SVG root")
    check(root.get("aria-label") == "QR code", "Unexpected SVG accessible label")
    images = list(root.iter(ns + "image"))
    refs = [value for node in root.iter() for key, value in node.attrib.items()
            if key.rsplit("}", 1)[-1] == "href"]
    expected = [] if expected_image is None else [expected_image]
    check(refs == expected and len(images) == len(expected), "Unexpected SVG image references")
    if expected_image:
        check(images[0].get("href") == expected_image, "Unexpected embedded image")
    for node in root.iter():
        for value in [node.text, node.tail, *node.attrib.values()]:
            if value:
                check(TEXT not in value and (not filename or filename not in value),
                      "Plain-text fixture or filename in SVG")
    report["svgCases"] += 1
    return data


def exercise_svg(page, report):
    outputs = set()
    for suffix in (" A & B < C > D", """ "Café" 'чай' """, "東京 🌍"):
        page.locator("#content").fill(TEXT + suffix)
        outputs.add(check_svg(page, report))
    check(len(outputs) == 3, "Distinct payloads produced identical SVGs")


def exercise_logos(page, report):
    """Use local canvas fixtures and compare the current preview and JSON after each edit."""
    page.locator("#content").fill(TEXT)
    page.wait_for_function("!document.querySelector('#logo-thumb').hasAttribute('src')")
    page.evaluate("""() => {
        for (const id of ['include-logo', 'remember-style']) {
            const box = document.getElementById(id);
            if (!box.checked) box.click();
        }
    }""")

    def exported():
        file = download(page, "#export-settings")
        data = json.loads(file.path().read_bytes())
        file.delete()
        check("content" not in data and TEXT not in json.dumps(data), "Unexpected text export")
        return data.get("image")

    def preview():
        return page.evaluate("""async () => {
            const image = document.querySelector('#preview');
            if (image.hidden) throw Error('Missing QR preview');
            await image.decode();
            return decodeURIComponent(image.src.split(',')[1]);
        }""")

    original = preview()
    previous = None
    for fmt in ("png", "jpeg", "webp"):
        mime = "image/" + fmt
        uri = page.evaluate("""mime => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 32;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#265577';
            ctx.fillRect(0, 0, 32, 32);
            return canvas.toDataURL(mime);
        }""", mime)
        check(uri.startswith("data:" + mime + ";base64,"), "Unsupported fixture format")
        name = "PrivateLogo7284." + fmt
        page.locator("#logo-file").set_input_files(dict(
            name=name, mimeType=mime, buffer=base64.b64decode(uri.split(",")[1])))
        page.wait_for_function("src => document.querySelector('#logo-thumb').src === src", arg=uri)
        svg = preview()
        check_svg(page, report, uri, name)
        check(uri in svg and (not previous or previous not in svg), "Wrong logo in SVG")
        check(exported() == uri, "Wrong logo in explicit JSON export")
        stored = page.evaluate("JSON.stringify([localStorage, sessionStorage])")
        check(name not in stored and uri.split(",")[1] not in stored and TEXT not in stored,
              "Private data persisted")
        previous = uri
        report["logoFormats"].append(fmt)

    # A failed replacement must keep the last valid selection.
    for mime, raw in (("text/plain", b"plain text"), ("image/png", b"")):
        page.evaluate("document.querySelector('#logo-message').textContent = ''")
        page.locator("#logo-file").set_input_files(dict(name="fixture", mimeType=mime, buffer=raw))
        page.wait_for_function("document.querySelector('#logo-message').textContent.includes('5 MB')")
        check(preview() == svg and exported() == previous, "Failed replacement lost valid logo")
        report["rejectedLogos"] += 1

    page.evaluate("document.querySelector('#logo-remove').click()")
    check(preview() == original and exported() is None, "Removed logo still exported")
    check(page.locator("#logo-thumb").get_attribute("src") is None, "Thumbnail still present")
    page.evaluate("document.querySelector('#remember-style').click()")
    check_svg(page, report)
    report["logoRemoval"] = True


def exercise_logo_limits(page, report):
    """Keep pixel count fixed while changing PNG file size by exactly one byte."""
    uri = page.evaluate("""() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1024;
        return canvas.toDataURL('image/png');
    }""")
    png = base64.b64decode(uri.split(",")[1])
    report["pixelExample"] = dict(width=1024, height=1024, pngBytes=len(png),
                                  estimatedRgbaBytes=1024 * 1024 * 4)

    def fixture(size):
        # A standard PNG text chunk before IEND keeps both files decodable.
        padding = size - len(png) - 12
        chunk = b"tEXt" + b"Comment\0".ljust(padding, b"x")
        raw = (png[:-12] + padding.to_bytes(4, "big") + chunk
               + zlib.crc32(chunk).to_bytes(4, "big") + png[-12:])
        check(len(raw) == size, "Unexpected PNG fixture length")
        return raw

    for size in (5_000_000, 5_000_001):
        page.locator("#logo-file").set_input_files(dict(
            name=f"size-{size}.png", mimeType="image/png", buffer=fixture(size)))
        if size == 5_000_000:
            page.wait_for_function("""() => document.querySelector('#logo-name').textContent
                === 'size-5000000.png'""", timeout=15000)
            page.evaluate("document.querySelector('#preview').decode()")
            page.evaluate("""() => {
                window.limitPreview = document.querySelector('#preview').src;
                window.limitLogo = document.querySelector('#logo-thumb').src;
            }""")
            check(page.evaluate("""() => !document.querySelector('#preview').hidden &&
                document.querySelector('#logo-thumb').naturalWidth === 1024 &&
                window.limitLogo.length > 6600000"""), "Boundary PNG not rendered")
        else:
            page.wait_for_function("document.querySelector('#logo-message').textContent.includes('5 MB')")
            check(page.evaluate("""() => document.querySelector('#preview').src === window.limitPreview
                && document.querySelector('#logo-thumb').src === window.limitLogo"""),
                  "Oversized upload replaced the accepted logo")
    report["logoByteLimit"] = True


def main():
    check((SITE / "playground.html").is_file(), "Run buildDocsSite first")
    report = dict(jsonCases=0, svgCases=0, logoFormats=[], rejectedLogos=0, blocked=0, requests=0, passed=False)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SITE))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}"

        assets = {"/" + p.relative_to(SITE).as_posix() for p in SITE.rglob("*") if p.is_file()}

        def guard(route):
            req = route.request
            target = urlsplit(req.url)
            path = unquote(target.path)
            report["requests"] += 1
            if (req.url.startswith(origin + "/") and req.method == "GET" and not target.query
                    and TEXT not in path and NAME not in path and path in assets):
                route.continue_()
            else:
                report["blocked"] += 1
                route.abort()

        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch()
                report["chromium"] = browser.version
                context = browser.new_context(service_workers="block")
                context.route("**/*", guard)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda _: errors.append(True))
                exercise(page, origin + "/playground.html", report)
                exercise_svg(page, report)
                exercise_logos(page, report)
                exercise_logo_limits(page, report)
                context.close()
                browser.close()
                check(not errors and not report["blocked"], "Page errors or unexpected HTTP requests")
                report["passed"] = True
        finally:
            server.shutdown()
            OUT.write_text(json.dumps(report, indent=2), encoding="utf-8")
            print("Report:", OUT)
    print("Builder privacy defaults: PASS", report)


if __name__ == "__main__":
    main()
