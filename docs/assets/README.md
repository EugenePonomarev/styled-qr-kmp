# Documentation assets

Committed PNG assets used by the README first screen and the GitHub social preview.

## Files

| File | Size | Purpose |
| --- | --- | --- |
| `hero.png` | 1280×460 | README first screen. Three gallery renders: `story-circle-logo`, `story-gradient-logo`, `theme-aurora`. |
| `social-preview.png` | 1280×640 | GitHub repository social preview (uploaded manually in Settings). |

Why PNG and not SVG: some IDE and GitHub SVG previews drop embedded logo images.
Rasterizing the gallery SVGs with a full SVG renderer preserves the logos.

These files live in `docs/assets/`, outside `docs/gallery/`: the gallery directory is
generator-owned and `checkGallery` rejects unexpected files there. The docs site generator
does not read `docs/assets/`, so `checkDocsSite` is unaffected.

## Regenerating

Requires Python 3 with `pip install resvg-py pillow matplotlib`. Run from the repository
root. The script rasterizes the committed gallery SVGs at 720 px and composes both assets:

```python
import io, os
import resvg_py
from PIL import Image, ImageDraw, ImageFont
import matplotlib

FONTS = matplotlib.get_data_path() + "/fonts/ttf/"

def font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype(FONTS + name, size)

def qr(name, size):
    svg = open(f"docs/gallery/{name}.svg", encoding="utf-8").read()
    data = bytes(resvg_py.svg_to_bytes(svg_string=svg, width=720, height=720))
    return Image.open(io.BytesIO(data)).convert("RGB").resize((size, size), Image.LANCZOS)

os.makedirs("docs/assets", exist_ok=True)

hero = Image.new("RGB", (1280, 460), "white")
d = ImageDraw.Draw(hero)
items = [("story-circle-logo", "Shaped modules + logo"),
         ("story-gradient-logo", "Validated gradient + logo"),
         ("theme-aurora", "Built-in themes")]
for i, (name, caption) in enumerate(items):
    x = 60 + i * 400
    hero.paste(qr(name, 360), (x, 24))
    f = font(25)
    d.text((x + 180 - d.textlength(caption, font=f) / 2, 402), caption, font=f, fill="#57606a")
hero.save("docs/assets/hero.png", optimize=True)

sp = Image.new("RGB", (1280, 640), "white")
d = ImageDraw.Draw(sp)
d.text((64, 78), "styled-qr-kmp", font=font(68, True), fill="#0f172a")
d.text((64, 182), "Styled QR codes with a", font=font(36), fill="#1f2937")
d.text((64, 230), "scanability contract.", font=font(36), fill="#1f2937")
for i, line in enumerate(["\u2713 Validated gradients",
                          "\u2713 Logo checked vs Reed\u2013Solomon budget",
                          "\u2713 Same output: Android \u00b7 iOS \u00b7 Web"]):
    d.text((64, 306 + i * 46), line, font=font(27), fill="#374151")
d.text((64, 500), "No ZXing \u00b7 No Google Play services", font=font(30, True), fill="#111827")
d.text((64, 552), "Kotlin Multiplatform \u00b7 MIT \u00b7 JitPack + npm", font=font(23), fill="#6b7280")
sp.paste(qr("story-circle-logo", 290), (640, 140))
sp.paste(qr("story-gradient-logo", 290), (950, 140))
caption = "one engine \u00b7 parity fixtures on 3 platforms"
f = font(22)
d.text((940 - d.textlength(caption, font=f) / 2, 452), caption, font=f, fill="#6b7280")
sp.save("docs/assets/social-preview.png", optimize=True)
print("written: docs/assets/hero.png, docs/assets/social-preview.png")
```

## Uploading the social preview

GitHub does not read the social preview from the repository; upload it once:

1. Open the repository → **Settings** → **General**.
2. Scroll to **Social preview** → **Edit** → **Upload an image…**.
3. Select `docs/assets/social-preview.png` (1280×640, under 1 MB — GitHub's recommended size).

## About text

Settings → General → Description (one line):

> Styled QR codes with a scanability contract: validated gradients, logo placement checked
> against the Reed–Solomon budget, equivalent output on Android, iOS and Web. No ZXing, no
> Google Play services.

Website field: `https://eugeneponomarev.github.io/styled-qr-kmp/`.