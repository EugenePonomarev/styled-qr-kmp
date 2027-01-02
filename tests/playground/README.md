# Documentation site browser regression tests

## Requirements

- Python 3.10+
- Playwright 1.62.0 (tested version)

## Setup

From the repository root:

    python -m venv .venv-responsive
    .\.venv-responsive\Scripts\python.exe -m pip install playwright==1.62.0
    .\.venv-responsive\Scripts\python.exe -m playwright install chromium firefox webkit

## Build and serve

    .\gradlew.bat buildDocsSite checkDocsSite
    .\.venv-responsive\Scripts\python.exe tests/playground/serve-docs.py

The local server serves JavaScript modules with the correct MIME type.

## Run tests

In a separate terminal:

    .\.venv-responsive\Scripts\python.exe tests/playground/responsive-baseline.py http://127.0.0.1:8080 chromium
    .\.venv-responsive\Scripts\python.exe tests/playground/responsive-baseline.py http://127.0.0.1:8080 firefox
    .\.venv-responsive\Scripts\python.exe tests/playground/responsive-baseline.py http://127.0.0.1:8080 webkit

Each browser checks five pages at eight viewport widths
with light and dark color scheme preferences.

The test fails on horizontal document overflow greater
than one CSS pixel or registered JavaScript page errors.

Reports and failure screenshots are written to
build/responsive-baseline/.

These tests cover initial page states, not every
interactive state or physical mobile device.
