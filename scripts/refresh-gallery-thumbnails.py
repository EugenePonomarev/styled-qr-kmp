"""Regenerate the affected 480 px Gallery tiles after :gallery-generator:writeGallery."""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "docs"
TILES = ("theme-neon", "story-circle", "story-circle-logo", "story-gradient-logo")


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        images = {}
        for name in TILES:
            svg = (ROOT / "gallery" / f"{name}.svg").read_bytes()
            data = page.evaluate("""async source => {
                const image = new Image(480, 480);
                image.src = "data:image/svg+xml;base64," + source;
                await image.decode();
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = 480;
                canvas.getContext("2d").drawImage(image, 0, 0, 480, 480);
                return canvas.toDataURL("image/png").split(",")[1];
            }""", base64.b64encode(svg).decode("ascii"))
            images[name] = base64.b64decode(data, validate=True)
        browser.close()
    for name, png in images.items():
        path = ROOT / "site" / "thumbnails" / f"{name}.png"
        path.write_bytes(png)
        print(path.name, len(png))


if __name__ == "__main__":
    main()
