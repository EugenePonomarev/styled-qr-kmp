
import asyncio
import json
import sys
from pathlib import Path
from playwright.async_api import async_playwright

BASE_URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080"

PAGES = [
    "index.html",
    "gallery.html",
    "playground.html",
    "getting-started.html",
    "safety.html",
]

WIDTHS = [320, 360, 375, 390, 414, 768, 1024, 1440]
THEMES = ["light", "dark"]

ENGINE = sys.argv[2] if len(sys.argv) > 2 else "chromium"

if ENGINE not in ("chromium", "firefox", "webkit"):
    raise ValueError(f"Unsupported browser: {ENGINE}")

OUTPUT = Path(f"build/responsive-baseline/{ENGINE}")
OUTPUT.mkdir(parents=True, exist_ok=True)

MEASURE = """
() => {
    const root = document.documentElement;
    const width = root.clientWidth;

    function locallyContained(el, rect) {
        for (let p = el.parentElement; p && p !== root &&
             p !== document.body; p = p.parentElement) {
            const style = getComputedStyle(p);
            const bounds = p.getBoundingClientRect();

            if (["auto", "scroll", "hidden", "clip"]
                    .includes(style.overflowX)
                && bounds.left >= -1
                && bounds.right <= width + 1) {
                return true;
            }
        }
        return false;
    }

    const offenders = [];

    for (const el of document.querySelectorAll("body *")) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);

        if (!rect.width || !rect.height ||
            style.visibility === "hidden" ||
            style.display === "none") continue;

        if (rect.right <= width + 1 && rect.left >= -1) continue;
        if (locallyContained(el, rect)) continue;

        offenders.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || null,
            className: el.getAttribute("class"),
            left: Math.round(rect.left * 100) / 100,
            right: Math.round(rect.right * 100) / 100,
            width: Math.round(rect.width * 100) / 100,
            overflow: Math.max(
                0, rect.right - width, -rect.left
            ),
            minWidth: style.minWidth,
            whiteSpace: style.whiteSpace,
            overflowWrap: style.overflowWrap,
            overflowX: style.overflowX,
            display: style.display,
            text: (el.textContent || "").trim().slice(0, 160)
        });
    }

    offenders.sort((a, b) => b.overflow - a.overflow);

    return {
        viewport: width,
        scrollWidth: root.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        overflow: Math.max(0, root.scrollWidth - width),
        themeAttribute: root.getAttribute("data-theme"),
        bodyTheme: document.body.getAttribute("data-theme"),
        prefersDark: matchMedia("(prefers-color-scheme: dark)").matches,
        offenders: offenders.slice(0, 30),
        codeBlocks: [...document.querySelectorAll("pre")].map(el => ({
            width: el.clientWidth,
            scrollWidth: el.scrollWidth,
            overflowX: getComputedStyle(el).overflowX,
            tabIndex: el.tabIndex
        }))
    };
}
"""


async def main():
    results = []

    async with async_playwright() as p:
        browser = await getattr(p, ENGINE).launch(headless=True)

        print(f"{ENGINE}: {browser.version}")

        for theme in THEMES:
            for width in WIDTHS:
                context = await browser.new_context(
                    viewport={"width": width, "height": 900},
                    device_scale_factor=1,
                    color_scheme=theme,
                    reduced_motion="reduce",
                )

                page = await context.new_page()

                for filename in PAGES:
                    errors = []

                    def on_error(error):
                        errors.append(str(error))

                    page.on("pageerror", on_error)

                    try:
                        response = await page.goto(
                            f"{BASE_URL.rstrip('/')}/{filename}",
                            wait_until="load",
                            timeout=30000,
                        )

                        if response is None or not response.ok:
                            raise RuntimeError(
                                f"HTTP {response.status if response else 'unknown'}"
                            )

                        await page.evaluate("document.fonts.ready")
                        await page.wait_for_timeout(1200)

                        result = await page.evaluate(MEASURE)

                        result.update({
                            "page": filename,
                            "width": width,
                            "requestedTheme": theme,
                            "pageErrors": errors,
                        })

                        failure_reasons = []

                        if result["overflow"] > 1:
                            failure_reasons.append(
                                f"Horizontal overflow: {result['overflow']}px"
                            )

                        if result["pageErrors"]:
                            failure_reasons.append(
                                f"JavaScript errors: {len(result['pageErrors'])}"
                            )

                        result["failureReasons"] = failure_reasons
                        status = "FAIL" if failure_reasons else "PASS"

                        result["status"] = status

                        if failure_reasons:
                            for reason in failure_reasons:
                                print(f"  Reason: {reason}")

                        print(
                            f"{status:4} | {filename:22} | "
                            f"{width:4} | {theme:5} | "
                            f"overflow={result['overflow']}px"
                        )

                        if status == "FAIL":
                            name = filename.replace(".html", "")
                            await page.screenshot(
                                path=str(
                                    OUTPUT /
                                    f"{name}-{width}-{theme}.png"
                                ),
                                full_page=True,
                                animations="disabled",
                            )

                        results.append(result)

                    except Exception as error:
                        print(f"ERROR | {filename} | {width} | {theme}: {error}")
                        results.append({
                            "page": filename,
                            "width": width,
                            "requestedTheme": theme,
                            "status": "ERROR",
                            "error": str(error),
                        })

                    finally:
                        page.remove_listener("pageerror", on_error)

                await context.close()

        await browser.close()

    report = OUTPUT / "report.json"
    report.write_text(
        json.dumps(results, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    passed = sum(r["status"] == "PASS" for r in results)
    failed = sum(r["status"] == "FAIL" for r in results)
    errors = sum(r["status"] == "ERROR" for r in results)

    print("\n========== SUMMARY ==========")
    print(f"Total:  {len(results)}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
    print(f"Errors: {errors}")

    for r in results:
        if r["status"] != "FAIL":
            continue

        print(
            f"\n{r['page']} | {r['width']}px | "
            f"{r['requestedTheme']} | "
            f"overflow={r['overflow']}px"
        )

        for el in r["offenders"][:5]:
            print(
                f"  {el['tag']} "
                f"id={el['id']} "
                f"class={el['className']} "
                f"right={el['right']} "
                f"text={el['text'][:80]}"
            )

    print(f"\nReport: {report.resolve()}")

    return 1 if failed or errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
