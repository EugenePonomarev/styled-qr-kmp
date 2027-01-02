"""Local Chromium measurements. Run after buildDocsSite. No network throttling."""
import argparse
import gzip
import json
import platform
import re
import statistics
import subprocess
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "build/docs-site"
OUT = ROOT / "build/performance-baseline/report.json"
PAGES = ("index", "gallery", "getting-started", "safety", "playground")


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def log_message(self, *args):
        pass


def inventory():
    files = []
    for path in SITE.rglob("*"):
        if path.is_file():
            data = path.read_bytes()
            files.append(dict(path=path.relative_to(SITE).as_posix(), bytes=len(data),
                              gzipEstimate=len(gzip.compress(data, compresslevel=6, mtime=0))))
    return sorted(files, key=lambda f: -f["bytes"])


INIT = """
performance.setResourceTimingBufferSize(3000);
window.bench = {longTasks: []};
new PerformanceObserver(list => {
    for (const entry of list.getEntries()) bench.longTasks.push(entry.duration);
}).observe({type: 'longtask', buffered: true});
if (location.pathname.endsWith('/playground.html')) {
    function ready() {
        const img = document.querySelector('#preview');
        if (img?.complete && img.naturalWidth && document.querySelector('#copy-code:enabled')
            && document.querySelector('#generated-code')?.textContent) {
            bench.ready = performance.now();
        } else requestAnimationFrame(ready);
    }
    requestAnimationFrame(ready);
}
"""

EDIT = """async value => {
    const field = document.querySelector('#content');
    const image = document.querySelector('#preview');
    const old = image.src;
    const start = performance.now();
    field.value = value;
    field.dispatchEvent(new Event('input', {bubbles: true}));
    if (image.hidden || old === image.src) throw Error('Missing preview update');
    await image.decode();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return performance.now() - start;
}"""


# Synthetic input at target intervals. Keep events in separate tasks and include
# main-thread scheduling delays in wall time. No module interception in this mode.
BURST = """async ({id, values, interval}) => {
    const field = document.getElementById(id);
    const image = document.querySelector('#preview');
    const code = document.querySelector('#generated-code');
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const send = value => {
        field.value = value;
        field.dispatchEvent(id === 'content'
            ? new InputEvent('input', {bubbles: true, inputType: 'insertText'})
            : new Event('input', {bubbles: true}));
    };
    const settle = async previous => {
        const deadline = performance.now() + 5000;
        while (true) {
            if (performance.now() > deadline) throw Error('Preview did not settle: ' + id);
            const src = image.src;
            if (src !== previous && !image.hidden && !image.hasAttribute("aria-busy")) {
                try { await image.decode(); }
                catch (error) { if (src !== image.src) continue; throw error; }
                await frames();
                if (src === image.src && image.naturalWidth) return;
            }
            await pause(10);
        }
    };
    const before = image.src;
    let writes = 0, busy = 0, worst = 0, late = 0, last = 0;
    const observer = new MutationObserver(records => writes += records.length);
    observer.observe(image, {attributes: true, attributeFilter: ['src']});
    const start = performance.now();
    for (const [i, value] of values.entries()) {
        const due = start + i * interval;
        if (i) await pause(Math.max(0, due - performance.now()));
        last = performance.now();
        late = Math.max(late, last - due);
        send(value);
        const elapsed = performance.now() - last;
        busy += elapsed;
        worst = Math.max(worst, elapsed);
    }
    await settle(before);
    const end = performance.now();
    observer.disconnect();
    const finalSrc = image.src, finalCode = code.textContent;
    if (!finalCode.trim() || field.value !== values.at(-1)) throw Error('Invalid final state: ' + id);
    // Replay the final value alone from a different state, outside the timing window.
    send(values[0]);
    await settle(finalSrc);
    const intermediate = image.src;
    send(values.at(-1));
    await settle(intermediate);
    if (image.src !== finalSrc || code.textContent !== finalCode)
        throw Error('Burst and single input disagree: ' + id);
    if (id !== "content") {
        field.dispatchEvent(new Event("change", {bubbles: true}));
        send(values[0]);
        const label = document.getElementById(id + "-label");
        const percent = id.startsWith("logo-") ? label.textContent : field.getAttribute("aria-valuetext");
        if (percent !== values[0] + "%")
            throw Error("Slider value lagged behind input: " + id);
        field.dispatchEvent(new Event("change", {bubbles: true}));
        if (image.src !== intermediate || image.hasAttribute("aria-busy"))
            throw Error("Slider change did not flush the pending preview");
        document.querySelector("#undo").click();
        if (image.src !== finalSrc || code.textContent !== finalCode) throw Error("Slider undo failed");
        document.querySelector("#redo").click();
        if (image.src !== intermediate) throw Error("Slider redo failed");
    }
    return {events: values.length, srcWrites: writes, handlerSumMs: busy, maxHandlerMs: worst,
            maxDelayMs: late, lastToPreviewMs: end - last, totalMs: end - start};
}"""


def builder_actions(page, metrics):
    """Trigger actions in the input task so a debounce timer cannot mask stale state."""
    page.evaluate("""() => {
        const field = document.querySelector('#content');
        const image = document.querySelector('#preview');
        const code = document.querySelector('#generated-code');
        const old = 'x'.repeat(160);
        const target = old + 'Я';
        const send = (value, inputType) => {
            field.value = value;
            field.dispatchEvent(new InputEvent('input', {bubbles: true, inputType}));
        };
        const replace = value => {
            send(value, 'insertFromPaste');
            field.dispatchEvent(new Event('change', {bubbles: true}));
        };
        const pending = () => {
            replace(old);
            send(target, 'insertText');
            if (!image.hasAttribute('aria-busy')) throw Error('No pending edit');
        };
        const check = (value, src) => {
            if (field.value !== value || image.hidden || image.src !== src || image.hasAttribute('aria-busy'))
                throw Error('Unexpected preview or content');
        };
        replace(target);
        const expected = image.src;
        const example = code.textContent;
        replace(old);
        const previous = image.src;
        if (expected === previous || !example || example === code.textContent)
            throw Error('Indistinguishable fixtures');
        pending();
        document.querySelector('#undo').click();
        check(old, previous);
        document.querySelector('#redo').click();
        check(target, expected);
        // Capture only the text passed by this page, leaving the OS clipboard untouched.
        let copied;
        Object.defineProperty(navigator, 'clipboard', {value: {
            writeText: async text => { copied = text; }
        }});
        pending();
        document.querySelector('#copy-code').click();
        check(target, expected);
        if (copied !== example) throw Error('Stale generated example');
        pending();
        document.querySelector('#expand-qr').click();
        const dialog = document.querySelector('#large-qr');
        if (!dialog.open || dialog.querySelector('img').src !== expected)
            throw Error('Stale expanded preview');
        dialog.close();
        window.bench.action = ({size, delayed}) => {
            if (delayed) pending();
            else replace(target);
            document.querySelector('#download button[value="' + size + '"]').click();
            check(target, expected);
        };
    }""")
    metrics.update(historyPass=1, copyPass=1, inspectorPass=1)
    for size in ("", "512", "2048"):
        outputs = []
        for delayed in (False, True):
            with page.expect_download(timeout=10000) as pending:
                page.evaluate("args => bench.action(args)", dict(size=size, delayed=delayed))
            download = pending.value
            data = download.path().read_bytes()
            download.delete()
            if size:
                if data[:8] != b"\x89PNG\r\n\x1a\n" or data[16:24] != int(size).to_bytes(4, "big") * 2:
                    raise AssertionError(f"Invalid PNG {size}")
            elif data.decode("utf-8") != page.evaluate(
                "decodeURIComponent(document.querySelector('#preview').src.split(',')[1])"
            ):
                raise AssertionError("Download differs from SVG preview")
            outputs.append(data)
            page.wait_for_function("!document.querySelector('#download').disabled")
        if outputs[0] != outputs[1]:
            raise AssertionError(f"Stale export: {size or 'SVG'}")
        metrics[f"png{size}Match" if size else "svgMatch"] = 1


def builder_bursts(page, metrics):
    page.evaluate(EDIT, "x" * 590)
    for name, control, values, interval in (
        ("typing", "content", ["x" * n for n in range(591, 601)], 80),
        ("slider", "module-scale", [str(n) for n in range(65, 77)], 16),
    ):
        result = page.evaluate(BURST, dict(id=control, values=values, interval=interval))
        metrics.update({f"{name}_{key}": value for key, value in result.items()})


    page.evaluate("""async () => {
        const field = document.querySelector('#content');
        const image = document.querySelector('#preview');
        const download = document.querySelector('#download');
        const code = document.querySelector('#generated-code');
        const send = (value, inputType, isComposing = false) => {
            field.value = value;
            field.dispatchEvent(new InputEvent('input', {bubbles: true, inputType, isComposing}));
        };
        const text = 'Привет 🌍 '.repeat(17);
        send(text, 'insertFromPaste');
        const expected = image.src, example = code.textContent;
        if (image.hidden || download.disabled || !example) throw Error('Unicode paste failed');
        send(text + 'a', 'insertText');
        if (!image.hasAttribute('aria-busy')) throw Error('Expected a pending edit');
        send('', 'deleteContentBackward');
        if (!image.hidden || !download.disabled || image.hasAttribute('aria-busy'))
            throw Error('Clear did not cancel pending input');
        send('x'.repeat(5000), 'insertFromPaste');
        if (!image.hidden || !download.disabled) throw Error('Oversized paste accepted');
        send(text, 'insertText');
        if (image.src !== expected || download.disabled) throw Error('Recovery failed');
        send(text + '字', 'insertCompositionText', true);
        if (image.src === expected || image.hidden) throw Error('Composition did not update');
        send(text, 'deleteContentBackward');
        field.dispatchEvent(new Event('change', {bubbles: true}));
        if (image.src !== expected || code.textContent !== example || image.hasAttribute('aria-busy'))
            throw Error('Final Unicode edit did not flush');
        await image.decode();
    }""")

    # Keep the original long-payload benchmarks independent of the extra controls.
    page.evaluate(EDIT, "https://example.org")
    page.evaluate("""() => {
        document.querySelector('input[name="shape"][value="rounded-square"]').click();
        const opacity = document.querySelector('#foreground-opacity');
        for (const value of ['0', '100']) {
            opacity.value = value;
            opacity.dispatchEvent(new Event('input', {bubbles: true}));
            if (document.querySelector('#download').disabled !== (value === '0'))
                throw Error('Opacity export guard did not update synchronously');
        }
    }""")
    for control, first in (("corner-radius", 25), ("foreground-opacity", 80),
                           ("logo-size", 10), ("logo-padding", 0),
                           ("logo-radius", 20), ("logo-opacity", 80)):
        if control == "logo-size":
            page.evaluate("document.querySelector('#logo-demo').click()")
            page.wait_for_function("!document.querySelector('#logo-settings').hidden")
        page.evaluate("document.querySelector('#preview').decode()")
        values = [str(n) for n in range(first, first + 12)]
        result = page.evaluate(BURST, dict(id=control, values=values, interval=16))
        metrics.update({f"{control}_{key}": value for key, value in result.items()})


def profile_web_module():
    """Time nested encoder calls without relying on Kotlin/JS mangled method names."""
    source = (SITE / "web/dalma-qr-dalma-qr-web.mjs").read_text(encoding="utf-8")
    pattern = re.compile(r"QrCodeGenerator_instance\.([$\w]+)\((content,\s*request\.[$\w]+,"
                         r"\s*request\.[$\w]+,\s*request\.[$\w]+)\)")
    for function, stage in (("renderPreparedStyledQrSvg", "render"),
                            ("analyzeStyledQrScanability", "scan")):
        start = source.index(f"function {function}(")
        end = source.index("\n}", start)
        body = source[start:end]
        matches = list(pattern.finditer(body))
        if len(matches) != 1:
            raise ValueError(f"Expected one encoder hook in {function}, found {len(matches)}")
        match = matches[0]
        call = f'benchMatrix("{stage}", "{match[1]}", [{match[2]}])'
        source = source[:start] + body.replace(match[0], call) + source[end:]
    return source + """
function benchMatrix(stage, method, args) {
    const edit = window.bench?.edit;
    if (!edit) return QrCodeGenerator_instance[method](...args);
    const start = performance.now();
    const result = QrCodeGenerator_instance[method](...args);
    const elapsed = performance.now() - start;
    const trace = window.bench.matrix;
    if (!trace.first) trace.first = [method, ...args];
    trace.same &&= [method, ...args].every((v, i) => Object.is(v, trace.first[i]));
    trace[stage + "Calls"]++;
    trace[stage + "Ms"] += elapsed;
    return result;
}
"""


def profile_module():
    """Instrument only the in-memory response for the profiling browser context."""
    source = (SITE / "playground/main.mjs").read_text(encoding="utf-8")
    start = source.index("  function updatePreview() {")
    end = source.index("\n  }", start)
    body = source[start:end]
    boundaries = [
        ("config", "currentConfig = config;"),
        ("history", "record?.();"),
        ("finders", "finders.sync(config, modules.manualRadius());"),
        ("render", "const result = renderPreview(config, adapter, web.renderStyledQrSvg);"),
        ("code", "updateCodeExample(config);"),
        ("previewDom", "describeChecks = createChecks(config, adapter, analyze);"),
        ("scanability", "updateScanability(config);"),
    ]
    body = body.replace("function updatePreview() {", """function updatePreview() {
    const sample = window.bench.edit;
    let last = performance.now();
    function mark(key) {
      const now = performance.now();
      if (sample) sample[key] = now - last;
      last = now;
    }""")
    for name, statement in boundaries:
        if body.count(statement) != 1:
            raise ValueError(f"Profiling hook missing or ambiguous: {statement}")
        marker = f'mark("{name}");'
        if name == "previewDom":
            body = body.replace(statement, marker + "\n    " + statement)
        else:
            body = body.replace(statement, statement + "\n    " + marker)
    return source[:start] + body + source[end:]


PROFILE_EDIT = """async value => {
    const input = document.querySelector('#content');
    const image = document.querySelector('#preview');
    const before = image.src;
    const parts = {};
    input.value = value;
    const trace = window.bench.matrix = {
        same: true, renderCalls: 0, scanCalls: 0, renderMs: 0, scanMs: 0
    };
    window.bench.edit = parts;
    const start = performance.now();
    try {
        input.dispatchEvent(new Event('input', {bubbles: true}));
    } finally {
        window.bench.edit = null;
        window.bench.matrix = null;
    }
    const dispatched = performance.now();
    if (parts.scanability === undefined || image.hidden || before === image.src)
        throw Error("Missing instrumented preview update");
    const measured = Object.values(parts).reduce((a, b) => a + b, 0);
    await image.decode();
    const decoded = performance.now();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const end = performance.now();
    if (!trace.renderCalls || !trace.scanCalls) throw Error("Missing encoder measurements");
    return {...parts, renderMatrix: trace.renderMs, scanMatrix: trace.scanMs,
            renderExcludingMatrix: parts.render - trace.renderMs,
            renderCalls: trace.renderCalls, scanCalls: trace.scanCalls,
            sameMatrixInputs: Number(trace.same), otherSync: dispatched - start - measured, sync: dispatched - start,
            decodeWait: decoded - dispatched, frameWait: end - decoded, total: end - start};
}"""


def profile_edits(page, metrics):
    for length in (64, 300, 600):
        parts = page.evaluate(PROFILE_EDIT, "x" * length)
        for name, duration in parts.items():
            unit = "" if name.endswith("Calls") or name == "sameMatrixInputs" else "Ms"
            metrics[f"edit{length}_{name}{unit}"] = duration


def builder(page, metrics):
    cdp = page.context.new_cdp_session(page)
    metrics["heapBeforeBytes"] = cdp.send("Runtime.getHeapUsage")["usedSize"]
    for length in (64, 300, 600):
        metrics[f"edit{length}Ms"] = page.evaluate(EDIT, "x" * length)
    page.evaluate(EDIT, "https://example.org/benchmark")
    for size in ("", "512", "2048"):
        button = page.locator(f'#download button[value="{size}"]')
        button.focus()
        start = time.perf_counter()
        with page.expect_download() as pending:
            page.keyboard.press("Enter")
        download = pending.value
        data = download.path().read_bytes()
        key = "png" + size if size else "svg"
        metrics[key + "ExportMs"] = (time.perf_counter() - start) * 1000
        if size:
            if not data.startswith(b"\x89PNG\r\n\x1a\n") or data[16:24] != int(size).to_bytes(4, "big") * 2:
                raise ValueError(f"Invalid {key}")
        elif b"<svg" not in data or b"</svg>" not in data:
            raise ValueError("Invalid SVG")
        metrics[key + "Bytes"] = len(data)
        download.delete()
    metrics["heapAfterBytes"] = cdp.send("Runtime.getHeapUsage")["usedSize"]


def resource_breakdown(entries, files):
    groups = {}
    for entry in entries:
        path = entry["path"]
        ext = Path(path).suffix.lower()
        kind = {
            ".js": "js", ".mjs": "js", ".html": "html", ".css": "css",
            ".woff": "font", ".woff2": "font", ".ttf": "font",
            ".png": "image", ".svg": "image", ".webp": "image",
            ".jpg": "image", ".jpeg": "image", ".avif": "image",
        }.get(ext, "other")
        group = groups.setdefault(kind, dict(requests=0, transferBytes=0, decodedBytes=0))
        group["requests"] += 1
        for key in ("transferBytes", "decodedBytes"):
            group[key] += entry[key]
        if path in files:
            entry["fileGzipEstimate"] = files[path]["gzipEstimate"]
    return dict(groups=groups, entries=sorted(entries, key=lambda e: -e["transferBytes"]))


def measure(page, url, row, files, profile=False, bursts=False, actions=False):
    errors = row["errors"]
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url[:150]}"))
    page.add_init_script(INIT)
    page.goto(url, wait_until="load")
    if row["page"] == "playground":
        page.wait_for_function("() => bench.ready > 0")
    page.evaluate("document.fonts.ready.then(() => true)")
    page.wait_for_function("() => performance.getEntriesByName('first-contentful-paint').length")
    page.wait_for_timeout(500)
    metrics = row["metrics"]
    snapshot = page.evaluate("""details => {
        const nav = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        const entries = details ? [nav, ...resources].map(r => {
            const url = new URL(r.name);
            return {
                path: url.origin === location.origin ? decodeURIComponent(url.pathname.slice(1))
                    : url.protocol + "//" + url.host,
                initiator: r.initiatorType, transferBytes: r.transferSize,
                decodedBytes: r.decodedBodySize, startMs: Math.round(r.startTime),
                endMs: Math.round(r.responseEnd), durationMs: Math.round(r.duration)
            };
        }) : [];
        return {entries, loadMs: nav.loadEventEnd, domMs: nav.domContentLoadedEventEnd,
            fcpMs: performance.getEntriesByName('first-contentful-paint')[0].startTime,
            requests: resources.length + 1,
            transferBytes: resources.reduce((s, r) => s + r.transferSize, nav.transferSize),
            longTasks: bench.longTasks.length, maxLongTaskMs: Math.max(0, ...bench.longTasks),
            ...(bench.ready ? {builderReadyMs: bench.ready} : {})};
    }""", files is not None)
    entries = snapshot.pop("entries")
    metrics.update(snapshot)
    if files is not None:
        row["resources"] = resource_breakdown(entries, files)
    if row["page"] == "playground":
        if actions:
            builder_actions(page, metrics)
        elif bursts:
            builder_bursts(page, metrics)
        elif profile:
            profile_edits(page, metrics)
        else:
            builder(page, metrics)


GALLERY_INIT = """
const galleryTiming = window.galleryTiming = {tasks: [], insertions: []};
const record = entries => {
    for (const e of entries) galleryTiming.tasks.push({start: e.startTime, duration: e.duration});
};
const tasks = new PerformanceObserver(list => record(list.getEntries()));
tasks.observe({type: "longtask", buffered: true});
galleryTiming.flush = () => record(tasks.takeRecords());
document.addEventListener("DOMContentLoaded", () => {
    const stage = document.querySelector("#compare-stage");
    if (!stage) return;
    galleryTiming.domTop = stage.getBoundingClientRect().top;
});
new MutationObserver(records => {
    for (const r of records) {
        if (r.target.id !== "cmp-a" && r.target.id !== "cmp-b") continue;
        if (!r.target.querySelector("img")) continue;
        galleryTiming.insertions.push({
            id: r.target.id, time: performance.now()
        });
    }
}).observe(document, {childList: true, subtree: true});
"""


def compare_gallery(page, row):
    page.evaluate("""() => {
        const g = window.galleryTiming;
        const stage = document.querySelector('#compare-stage');
        g.beforeTop = stage.getBoundingClientRect().top;
        g.alreadyRendered = ["a", "b"].every(id => {
            const image = document.querySelector("#cmp-" + id + " img");
            return image?.complete && image.naturalWidth > 0;
        });
        g.scrollStart = performance.now();
        stage.scrollIntoView({block: 'center', behavior: 'instant'});
    }""")
    page.wait_for_function("""() => ["a", "b"].every(id => {
        const image = document.querySelector("#cmp-" + id + " img");
        return image?.complete && image.naturalWidth > 0;
    })""", timeout=10000)
    page.evaluate("""() => Promise.all(["a", "b"].map(id =>
        document.querySelector("#cmp-" + id + " img").decode()))""")
    page.evaluate("""() => new Promise(resolve => requestAnimationFrame(() =>
        requestAnimationFrame(() => { window.galleryTiming.end = performance.now(); resolve(); })))""")
    page.wait_for_timeout(100)
    timing = page.evaluate("""() => {
        const g = window.galleryTiming;
        g.flush();
        const {flush, ...data} = g;
        return data;
    }""")
    row["comparison"] = timing
    tasks = [e["duration"] for e in timing["tasks"] if timing["scrollStart"] <= e["start"] < timing["end"]]
    row["metrics"].update(renderedBeforeScroll=int(timing["alreadyRendered"]),
                          scrollToFramesMs=timing["end"] - timing["scrollStart"],
                          scrollMaxLongTaskMs=max(tasks, default=0))
    slider = page.locator("#cmp-range")
    slider.press("ArrowRight")
    if page.locator("#cmp-pct").inner_text().strip() != slider.input_value() + "%" or slider.input_value() == "50":
        raise AssertionError("Comparison slider did not update")
    for layer, shape in (("a", "square"), ("b", "circle")):
        source = page.locator("#cmp-" + layer + " img").get_attribute("src")
        if source != f"gallery/story-{shape}.svg":
            raise AssertionError(f"Unexpected comparison source: {source}")
        with page.expect_download(timeout=10000) as pending:
            page.locator("#cmp-save-" + layer).click()
        download = pending.value
        data = download.path().read_bytes()
        download.delete()
        if b"<svg" not in data or b"</svg>" not in data:
            raise AssertionError(f"Invalid comparison SVG {layer}")
        if data != (SITE / source).read_bytes() or download.suggested_filename != f"cozy-{shape}.svg":
            raise AssertionError(f"Unexpected comparison download for {shape}")
        row["metrics"][f"layer{layer.upper()}Bytes"] = len(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs", type=int, default=3, choices=range(1, 21))
    parser.add_argument("--pages", nargs="+", choices=PAGES, default=PAGES)
    parser.add_argument("--resources", action="store_true",
                        help="Capture navigation and resource timing before Builder interactions")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--builder-actions", action="store_true",
                       help="Verify history, copy, inspector and downloads during pending input")
    modes.add_argument("--builder-bursts", action="store_true",
                       help="Measure rapid text and scale updates and verify final SVG and code")
    modes.add_argument("--builder-profile", action="store_true",
                       help="Break down synchronous updates, decode and frame waits on Builder only")
    modes.add_argument("--gallery-comparison", action="store_true",
                        help="Measure Gallery startup and scroll, then verify slider and SVG downloads")
    args = parser.parse_args()
    output = OUT.with_name("resources.json") if args.resources else OUT
    if args.gallery_comparison:
        args.pages = ["gallery"]
        output = OUT.with_name("gallery-comparison.json")
    if args.builder_actions:
        args.pages = ["playground"]
        output = OUT.with_name("builder-actions.json")
    if args.builder_bursts:
        args.pages = ["playground"]
        output = OUT.with_name("builder-bursts.json")
    if args.builder_profile:
        args.pages = ["playground"]
        output = OUT.with_name("builder-profile.json")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    for name in args.pages:
        if not (SITE / f"{name}.html").is_file():
            raise SystemExit(f"Missing {name}.html. Run buildDocsSite first.")
    web_module = profile_web_module() if args.builder_profile else None
    module = profile_module() if args.builder_profile else None
    rows = []
    report = dict(commit=subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT,
                                                text=True).strip(),
                  os=platform.platform(), runs=args.runs, files=inventory(), samples=rows, medians={})
    files = {f["path"]: f for f in report["files"]} if args.resources else None
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SITE))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch()
                report["chromium"] = browser.version
                for width in (390, 1440):
                    for name in args.pages:
                        samples = []
                        for run in range(args.runs):
                            row = dict(page=name, width=width, run=run + 1, metrics={}, errors=[])
                            rows.append(row)
                            page = browser.new_page(viewport=dict(width=width, height=900),
                                                    color_scheme="light", service_workers="block")
                            try:
                                if args.gallery_comparison:
                                    page.add_init_script(GALLERY_INIT)
                                if module is not None:
                                    page.route("**/web/dalma-qr-dalma-qr-web.mjs", lambda route: route.fulfill(
                                        status=200, content_type="text/javascript", body=web_module))
                                    page.route("**/playground/main.mjs", lambda route: route.fulfill(
                                        status=200, content_type="text/javascript", body=module))
                                measure(page, f"http://127.0.0.1:{server.server_port}/{name}.html", row, files,
                                        args.builder_profile, args.builder_bursts, args.builder_actions)
                                if args.gallery_comparison:
                                    compare_gallery(page, row)
                            except Exception as exc:
                                row["errors"].append(f"{type(exc).__name__}: {exc}")
                            finally:
                                page.close()
                            if row["errors"]:
                                print(name, width, row["errors"], flush=True)
                            else:
                                samples.append(row["metrics"])
                            output.write_text(json.dumps(report, indent=2), encoding="utf-8")
                        if len(samples) == args.runs:
                            summary = {k: round(statistics.median(s[k] for s in samples), 2)
                                       for k in samples[0]}
                            report["medians"][f"{name}-{width}"] = summary
                            print(name, width, summary, flush=True)
                browser.close()
        finally:
            server.shutdown()
    report["failed"] = sum(bool(r["errors"]) for r in rows)
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Samples:", len(rows), "failed:", report["failed"], "report:", output)
    if report["failed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
