"""Audit the built documentation with Playwright and locally installed axe-core."""
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "build/docs-site"
AXE = ROOT / "build/a11y/node_modules/axe-core/axe.min.js"
REPORT = ROOT / "build/accessibility-baseline/report.json"
PAGES = ("index", "gallery", "playground", "getting-started", "safety")


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def log_message(self, *args):
        pass


def capture_contrast(page, row):
    selectors = {"index": ".end > h2", "gallery": ".live, #chips .n", "playground": "#content"}
    selector = selectors.get(row["page"])
    if not selector:
        return
    evidence = row["contrastReview"] = []
    targets = page.locator(selector)
    if not targets.count():
        row["errors"].append("Missing review target: " + selector)
    for index, target in enumerate(targets.all()):
        if not target.is_visible():
            continue
        target.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
        info = target.evaluate("""el => {
          const style = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const blockers = [];
          for (const x of [0.1, 0.5, 0.9]) for (const y of [0.2, 0.5, 0.8]) {
            const hit = document.elementFromPoint(r.left + x*r.width, r.top + y*r.height);
            if (!el.contains(hit)) blockers.push({x, y, tag:hit?.tagName, id:hit?.id, cls:hit?.className});
          }
          return {tag:el.tagName, id:el.id, color:style.color, background:style.backgroundColor,
                  opacity:style.opacity, blockers};
        }""")
        name = f"{row['page']}-{row['width']}-{row['theme']}-{index}.png"
        target.screenshot(path=str(REPORT.parent / name), timeout=4000)
        evidence.append(dict(info, screenshot=name))


def audit(page, url, row):
    errors = row["errors"]
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(12000)
    page.goto(url, wait_until="networkidle")
    page.wait_for_function("theme => document.documentElement.dataset.appearance === theme",
                           arg=row["theme"])
    if row["page"] == "playground":
        page.wait_for_function("() => document.querySelector('#preview')?.naturalWidth > 0")
    page.evaluate("document.fonts.ready.then(() => true)")
    page.add_script_tag(path=str(AXE))
    result = page.evaluate("""async () => {
      const { violations, incomplete, passes, testEngine } = await axe.run(document, {
        runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}
      });
      return { violations, incomplete, passedRules: passes.length, axe: testEngine.version };
    }""")
    row.update(result)
    before = page.url
    page.keyboard.press("Tab")
    if not page.locator(".skip-link:focus").count():
        errors.append("First Tab did not focus the skip link")
        return
    box = page.locator(".skip-link").bounding_box()
    if not box or box["y"] < 0 or box["y"] + box["height"] > page.viewport_size["height"]:
        errors.append("Focused skip link is outside the viewport")
    page.keyboard.press("Enter")
    if not page.locator("main#main-content:focus").count() or page.url != before:
        errors.append("Skip failed to focus main or changed URL")
    page.keyboard.press("Tab")
    if not page.evaluate("document.querySelector('main').contains(document.activeElement)"):
        errors.append("Tab after skip did not stay in main")


def main():
    if not AXE.is_file() or not all((SITE / f"{p}.html").is_file() for p in PAGES):
        raise SystemExit("Build docs-site and install axe-core in build/a11y first")
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SITE))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width in (390, 1440):
                for theme in ("light", "dark"):
                    for name in PAGES:
                        row = dict(page=name, width=width, theme=theme, errors=[], browser=browser.version)
                        rows.append(row)
                        page = browser.new_page(viewport={"width": width, "height": 900}, color_scheme=theme)
                        url = f"http://127.0.0.1:{server.server_port}/{name}.html"
                        try:
                            audit(page, url + ("#theme=fintech" if name == "playground" else ""), row)
                            capture_contrast(page, row)
                        except Exception as exc:
                            row["errors"].append(str(exc))
                        finally:
                            page.close()
                        rules = [item["id"] for item in row.get("violations", [])]
                        print(name, width, theme, "violations:", rules, "errors:", row["errors"], flush=True)
                        REPORT.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")
            browser.close()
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
