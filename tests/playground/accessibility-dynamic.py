"""Independent interactive Builder accessibility scenarios."""
import base64
import json
import threading
from functools import partial
from urllib.parse import urlsplit
from http.server import ThreadingHTTPServer

from playwright.sync_api import sync_playwright, expect
import importlib.util
from pathlib import Path

_baseline_path = Path(__file__).resolve().with_name(
    "accessibility-baseline.py"
)
_spec = importlib.util.spec_from_file_location(
    "accessibility_baseline", _baseline_path
)
_baseline = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_baseline)

AXE = _baseline.AXE
SITE = _baseline.SITE
ROOT = _baseline.ROOT
Handler = _baseline.Handler

REPORT = ROOT / "build/accessibility-dynamic/report.json"


def preview(page):
    expect(page.locator("#preview")).to_be_visible()
    page.wait_for_function("""() => {
      const img = document.querySelector('#preview');
      return img.complete && img.naturalWidth > 0;
    }""")
    expect(page.locator("#copy-code")).to_be_enabled()
    expect(page.locator("#generated-code")).not_to_have_text("")


def activate(page, selector, key="Enter"):
    control = page.locator(selector)
    control.focus()
    expect(control).to_be_focused()
    page.keyboard.press(key)
    expect(control).to_be_focused()
    return control


def changed(page, before):
    page.wait_for_function(
        "before => document.querySelector('#preview').getAttribute('src') !== before",
        arg=before)
    preview(page)


def check_clipboard(expected, actual):
    # Windows clipboard text may use CRLF even when the DOM uses LF.
    left = expected.replace("\r\n", "\n")
    right = actual.replace("\r\n", "\n")
    if not left or left != right:
        offset = next((i for i, (a, b) in enumerate(zip(left, right)) if a != b),
                      min(len(left), len(right)))
        raise AssertionError(
            f"Clipboard mismatch at offset {offset} after CRLF normalization "
            f"(expected {len(left)} chars, got {len(right)}, "
            f"CRLF counts {expected.count(chr(13) + chr(10))}/{actual.count(chr(13) + chr(10))})"
        )
    return "exact" if expected == actual else "crlf"


def contrast(page, foreground, background, minimum, prop="color"):
    colors = page.evaluate("""([fg, bg, prop]) => [
        getComputedStyle(document.querySelector(fg))[prop],
        getComputedStyle(document.querySelector(bg)).backgroundColor
    ]""", [foreground, background, prop])

    def luminance(rgb):
        if not rgb.startswith("rgb("):
            raise ValueError(f"Expected opaque sRGB for {foreground}: {rgb}")
        channels = [int(value) / 255 for value in rgb[4:-1].split(",")]
        linear = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in channels]
        return sum(a * b for a, b in zip(linear, (0.2126, 0.7152, 0.0722)))

    low, high = sorted(map(luminance, colors))
    ratio = (high + 0.05) / (low + 0.05)
    if ratio < minimum:
        raise AssertionError(f"{foreground} {prop} contrast {ratio:.2f}:1 below {minimum}:1")
    return round(ratio, 2)


def check_focus(page, selector):
    target = page.locator(selector)
    expect(target).to_be_focused()
    expect(target).to_be_in_viewport(ratio=1)
    target.evaluate("""el => {
        const box = el.getBoundingClientRect();
        const bar = document.querySelector(".jump-links").getBoundingClientRect();
        const style = getComputedStyle(el);
        const edge = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        if (!el.matches(":focus-visible") || style.outlineStyle === "none" ||
            box.top - edge < bar.bottom || box.bottom + edge > innerHeight ||
            box.left - edge < 0 || box.right + edge > innerWidth)
            throw new Error(el.id + " focus ring missing or clipped");
    }""")


def scenario(page, name, row):
    before = page.locator("#preview").get_attribute("src")
    if name == "A01":
        expect(page.locator('#presets button[value="fintech"]')).to_have_attribute("aria-pressed", "true")
    elif name == "A02":
        activate(page, "#settings-panel > summary")
        expect(page.locator("#settings-panel")).to_have_attribute("open", "")
        expect(page.locator("#theme-name")).to_be_visible()
    elif name == "A03":
        activate(page, '#presets button[value="minimal"]')
        expect(page.locator('#presets button[value="minimal"]')).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#theme")).to_have_value("minimal")
        changed(page, before)
    elif name == "A04":
        radio = activate(page, '#shape input[value="diamond"]', "Space")
        expect(radio).to_be_checked()
        expect(page.locator("#diamond-tip")).to_be_visible()
        changed(page, before)
    elif name == "A05":
        expect(activate(page, "#linear-mode", "Space")).to_be_checked()
        expect(page.locator("#gradient-options")).to_be_visible()
        activate(page, '#gradient-presets button[aria-label="Lagoon"]')
        expect(page.locator('#gradient-presets button[aria-label="Lagoon"]')).to_have_attribute("aria-pressed", "true")
        activate(page, '#directions button[aria-label="Left to right"]')
        expect(page.locator("#direction-label")).to_have_text("Left to right")
        expect(page.locator("#gradient-start-hex")).to_have_value("#142080")
        changed(page, before)
    elif name in ("A06", "A07"):
        with page.expect_file_chooser() as chooser:
            activate(page, "#logo-choose")
        image = page.evaluate("""() => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 32;
            canvas.getContext("2d").fillRect(4, 4, 24, 24);
            return canvas.toDataURL().split(",")[1];
        }""")
        chooser.value.set_files(dict(name="logo.png", mimeType="image/png",
                                     buffer=base64.b64decode(image)))
        expect(page.locator("#logo-name")).to_have_text("logo.png")
        expect(page.locator("#logo-settings")).to_be_visible()
        expect(page.locator("#logo-choose")).to_have_accessible_name("Replace image")
        expect(page.locator("#logo-remove")).to_be_visible()
        expect(page.locator("#logo-budget")).to_be_visible()
        changed(page, before)
        if name == "A07":
            uploaded = page.locator("#preview").get_attribute("src")
            expect(activate(page, "#logo-size", "ArrowLeft")).to_have_value("15")
            expect(page.locator("#logo-size-label")).to_have_text("15%")
            expect(activate(page, "#logo-padding", "ArrowLeft")).to_have_value("1")
            expect(page.locator("#logo-padding-label")).to_have_text("1%")
            circle = activate(page, '#logo-shapes button[value="circle"]')
            expect(circle).to_have_attribute("aria-pressed", "true")
            expect(page.locator("#logo-radius-row")).to_be_hidden()
            changed(page, uploaded)
    elif name in ("A08", "A09", "A10"):
        content = page.locator("#content")
        status = page.locator("#status")
        content.fill("" if name == "A08" else "x" * 4096)
        expect(content).to_be_focused()
        expect(status).to_have_attribute("role", "status")
        expect(status).to_have_attribute("aria-live", "polite")
        expect(status).to_be_visible()
        if name == "A08":
            expect(status).to_have_text("Enter content to generate a QR code.")
        else:
            expect(status).to_contain_text("Payload is too long")
            expect(page.locator("#status.error")).to_be_visible()
        expect(page.locator("#preview")).to_be_hidden()
        expect(page.locator("#preview[src]")).to_have_count(0)
        expect(page.locator("#generated-code")).to_have_text("")
        expect(page.locator("#download button:enabled")).to_have_count(0)
        for selector in ("#download button:first-of-type", "#expand-qr", "#copy-code"):
            expect(page.locator(selector)).to_be_disabled()
        if name != "A10":
            return
        recovered = "https://example.org/recovered"
        content.fill(recovered)
        changed(page, before)
        expect(content).to_be_focused()
        expect(status).to_have_text("")
        expect(page.locator("#status.error")).to_have_count(0)
        expect(page.locator("#generated-code")).to_contain_text(recovered)
        expect(page.locator("#download button:enabled")).to_have_count(5)
        expect(page.locator("#expand-qr")).to_be_enabled()
    elif name == "A11":
        warning = page.locator("#zone-warning")
        expect(warning).to_be_hidden()
        expect(activate(page, '#zone input[value="0"]', "Space")).to_be_checked()
        expect(warning).to_be_visible()
        expect(warning).to_have_attribute("role", "status")
        expect(warning).to_contain_text("4 modules")
        changed(page, before)
        activate(page, "#checks > summary")
        expect(page.locator("#measurements")).to_be_visible()
    elif name in ("A12", "A13"):
        trigger = page.locator("#expand-qr")
        trigger.focus()
        page.keyboard.press("Enter")
        dialog = page.get_by_role("dialog", name="Enlarged QR code")
        expect(dialog).to_be_visible()
        close = dialog.get_by_role("button", name="Close")
        expect(close).to_be_focused()
        page.keyboard.press("Tab")
        zoom = dialog.get_by_role("slider", name="Zoom")
        expect(zoom).to_be_focused()
        page.keyboard.press("ArrowRight")
        expect(zoom).to_have_value("125")
        expect(dialog.locator("img")).to_be_visible()
        if name == "A13":
            page.keyboard.press("Escape")
            expect(dialog).to_be_hidden()
            expect(trigger).to_be_focused()
            page.keyboard.press("Enter")
            expect(close).to_be_focused()
            expect(zoom).to_have_value("100")
            page.keyboard.press("Enter")
            expect(dialog).to_be_hidden()
            expect(trigger).to_be_focused()
    elif name in ("A14", "A15"):
        png = name == "A15"
        size = "512" if png else ""
        button = page.locator(f'#download button[value="{size}"]')
        button.focus()
        with page.expect_download() as pending:
            page.keyboard.press("Enter")
        download = pending.value
        assert download.suggested_filename.endswith(".png" if png else ".svg")
        data = download.path().read_bytes()
        if png:
            assert data.startswith(b"\x89PNG\r\n\x1a\n")
            assert data[16:24] == (512).to_bytes(4, "big") * 2
            expect(page.locator("#status")).to_contain_text("PNG ready")
        else:
            assert b"<svg" in data and b"</svg>" in data
        expect(page.locator("#download[aria-busy]")).to_have_count(0)
        expect(button).to_be_enabled()
        expect(button).to_be_focused()
    elif name == "A16":
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        jump = page.locator('[data-jump="code-platform"]')
        button = page.locator("#copy-code")
        if jump.is_visible():
            jump.focus()
            page.keyboard.press("Enter")
            expect(page.locator("#code-platform input:checked")).to_be_focused()
            page.keyboard.press("Tab")
            expect(page.locator("#output input:checked")).to_be_focused()
            page.keyboard.press("Tab")
        else:
            button.focus()
        expect(button).to_be_focused()
        page.keyboard.press("Enter")
        expect(button).to_be_focused()
        status = page.locator("#copy-status")
        expect(status).to_have_attribute("role", "status")
        expect(status).to_have_text("Code copied.")
        expect(button).to_have_text("Copied")
        match = check_clipboard(page.locator("#generated-code").text_content(),
                                page.evaluate("navigator.clipboard.readText()"))
    elif name == "A17":
        page.locator("#content").fill("Focus and contrast")
        expect(page.locator("#undo")).to_be_enabled()
        row["contrast"] = {
            "content": contrast(page, "#content", "#content", 4.5),
            "undoIcon": contrast(page, "#undo span", "#undo", 3),
        }
        page.keyboard.press("Tab")
        page.keyboard.press("Shift+Tab")
        check_focus(page, "#content")
    elif name == "A18":
        page.keyboard.press("Tab")
        download = '#download button[value="512"]'
        page.locator(download).focus()
        page.locator(download).evaluate("el => el.scrollIntoView({block:'start'})")
        check_focus(page, download)
        page.locator("#copy-code").focus()
        check_focus(page, "#copy-code")
        row["contrast"] = {
            "copyOutline": contrast(page, "#copy-code", ".toolbar", 3, "outlineColor"),
        }
    else:
        raise ValueError(name)
    preview(page)
    if name == "A16":
        return match


def audit(page, url, row):
    errors = row["errors"]
    failures = row["loadFailures"] = []

    def record_failure(request):
        if request.url.startswith(("http://", "https://")):
            failures.append(dict(path=urlsplit(request.url).path, type=request.resource_type,
                                 reason=request.failure))

    page.on("requestfailed", record_failure)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(url, wait_until="networkidle")
    page.wait_for_function("theme => document.documentElement.dataset.appearance === theme",
                           arg=row["theme"])
    preview(page)
    page.evaluate("document.fonts.ready.then(() => true)")
    match = scenario(page, row["case"], row)
    if match:
        row["clipboardMatch"] = match
    row["focus"] = page.evaluate("() => ({tag:document.activeElement.tagName, id:document.activeElement.id})")
    page.add_script_tag(path=str(AXE))
    row.update(page.evaluate("""async () => {
      const { violations, incomplete, passes, testEngine } = await axe.run(document, {
        runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}
      });
      return { violations, incomplete, passedRules: passes.length, axe: testEngine.version };
    }"""))


def main():
    if not AXE.is_file() or not (SITE / "playground.html").is_file():
        raise SystemExit("Build docs-site and install axe-core in build/a11y first")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SITE))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch()
                for width in (390, 1440):
                    for theme in ("light", "dark"):
                        for number in range(1, 19):
                            name = f"A{number:02d}"
                            row = dict(case=name, width=width, theme=theme, errors=[], browser=browser.version)
                            rows.append(row)
                            page = browser.new_page(viewport={"width": width, "height": 900}, color_scheme=theme)
                            url = f"http://127.0.0.1:{server.server_port}/playground.html#theme=fintech"
                            try:
                                audit(page, url, row)
                            except Exception as exc:
                                row["errors"].append(f"{type(exc).__name__}: {exc}")
                            finally:
                                try:
                                    name = f"{row['case']}-{width}-{theme}.png"
                                    page.screenshot(path=str(REPORT.parent / name), timeout=5000)
                                    row["screenshot"] = name
                                except Exception as exc:
                                    row["errors"].append(f"Screenshot: {exc}")
                                page.close()
                            print(row["case"], width, theme, "violations:",
                                  [v["id"] for v in row.get("violations", [])],
                                  "errors:", row["errors"], "loadFailures:", row.get("loadFailures", []), flush=True)
                            REPORT.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")
                browser.close()
        finally:
            server.shutdown()
    print("Cases:", len(rows), "with violations:", sum(bool(r.get("violations")) for r in rows),
          "with errors:", sum(bool(r["errors"]) for r in rows))
    print("Report:", REPORT)
    if any(r["errors"] for r in rows):
        raise SystemExit(2)
    if any(r["violations"] for r in rows):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
