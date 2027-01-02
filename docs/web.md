# Web and TypeScript

> Part of the [Dalma QR documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

## Requirements

The npm package uses ES modules with an ES2015 compilation target and includes TypeScript `.d.mts` declarations. Browser examples and PNG export require browser DOM and Canvas APIs. Encoding, matrix decoding and SVG generation can also run in Node.js. Minimum browser, Node.js and TypeScript versions have not been established by a compatibility matrix.

## Web / npm

For 0.6.0, replace `styled-qr-kmp-web` with `dalma-qr` in dependencies and imports. The JavaScript and TypeScript export names stay the same. Install the ES module from [npm](https://www.npmjs.com/package/dalma-qr).

```bash
npm install dalma-qr@0.6.0
```

### JavaScript in Node.js

Save this example as `qr.mjs` in the project where you installed the package. Run `node qr.mjs` from that directory. The script writes `qr.svg` and refuses to overwrite an existing file. Open the SVG in a browser and scan it to visit the Dalma QR website.

```javascript
import { writeFileSync } from "node:fs";
import { StyledQrOptions, renderStyledQrSvg } from "dalma-qr";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.errorCorrection = "H";

const result = renderStyledQrSvg("https://eugeneponomarev.github.io/dalma-qr/", options);
if (result.error != null) throw new Error(result.error.message);
if (result.svg == null) throw new Error("No QR content");
writeFileSync("qr.svg", result.svg, { flag: "wx" });
```

### TypeScript in a browser

Use a project with a bundler that resolves npm imports. Add this image to the page and run the TypeScript module below after the image element is available. The QR code should appear in the image. For plain browser JavaScript, see the [README example](../README.md#web).

```html
<img id="qr" alt="QR code" width="240" height="240">
```

```typescript
import {
  StyledQrOptions,
  renderStyledQrSvg,
} from "dalma-qr";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.errorCorrection = "H";

const result = renderStyledQrSvg("https://eugeneponomarev.github.io/dalma-qr/", options);
const image = document.querySelector<HTMLImageElement>("#qr");

if (image == null) {
  throw new Error("Missing #qr image element");
}

if (result.error != null) {
  throw new Error(`${result.error.code}: ${result.error.message}`);
} else if (result.svg != null) {
  image.src =
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
} else {
  image.removeAttribute("src");
}
```

`StyledQrOptions` supports theme selection and explicit visual overrides.
`errorCorrection` accepts `L`, `M`, `Q` or `H`.

For custom styling, `moduleShape` accepts `square`, `rounded-square`,
`circle` or `diamond`. `functionPatternStyle` accepts
`match-data-modules`, `preserve-all` or `preserve-finders-and-alignment`.

The safe API distinguishes successful output, empty input and structured errors.
Historical positional helpers remain available for compatibility.

See [Consistent output across platforms](parity.md)
for gradients, finder overrides, logo options, explicit export dimensions
and PNG output.

## Web theme composition and SVG output

Select a shared theme, then override individual settings:

```typescript
import {
  StyledQrOptions,
  StyledQrGradientOptions,
  StyledQrExportOptions,
  renderStyledQrSvg,
  renderStyledQrSvgForExport,
} from "dalma-qr";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.foregroundGradient = new StyledQrGradientOptions(
  "#075985",
  "#6D28D9",
);
options.finderOuterShape = "circle";
options.finderCenterColorHex = "#0F4C5C";

const scalable = renderStyledQrSvg("https://eugeneponomarev.github.io/dalma-qr/", options);
const sized = renderStyledQrSvgForExport(
  "https://eugeneponomarev.github.io/dalma-qr/",
  new StyledQrExportOptions(300, "integer-modules"),
  options,
);
```

Themes are resolved through the shared `QrThemes`; their definitions are not
duplicated in JavaScript.

## Web binary encoding, matrices and decoding

Low-level encoding accepts empty payloads. Text encoding adds UTF-8 ECI 26;
binary encoding adds no implicit character-set declaration.

```typescript
import {
  StyledQrEncodingOptions,
  StyledQrExportOptions,
  encodeStyledQrText,
  encodeStyledQrBytes,
  decodeStyledQrMatrix,
} from "dalma-qr";

const encoding = new StyledQrEncodingOptions();
encoding.errorCorrection = "H";
encoding.minVersion = 1;
encoding.maxVersion = 40;

const textMatrix = encodeStyledQrText("Привет", encoding);

const binaryMatrix = encodeStyledQrBytes(
  Array.from(new Uint8Array([0, 127, 128, 255])),
  encoding,
);

const svg = binaryMatrix.toSvg(
  new StyledQrExportOptions(300),
);

const decoded = decodeStyledQrMatrix(textMatrix.copyModules());

console.log(decoded.utf8TextOrNull());
console.log(decoded.copyBytes());
console.log(decoded.version, decoded.errorCorrection, decoded.mask);
console.log(decoded.eciAssignment, decoded.correctedErrorCount);
```

`binaryMatrix.toSvg(output, options)` renders the existing matrix.
Only visual settings from `options` apply; `errorCorrection`, `minVersion`
and `maxVersion` do not re-encode it. Set generation parameters through
`StyledQrEncodingOptions` when creating the matrix.

Matrices expose `version`, the actual selected `errorCorrection`, `size`,
`get(row, column)`, `isFunctionModule`, `isLocatorModule` and `copyModules`.
The encoder may upgrade the requested correction level when capacity allows.

Module arrays are defensive `boolean[][]` copies without a quiet zone.
Byte arrays use JavaScript `number[]` with integer values in `0..255`;
convert typed arrays with `Array.from`.

The decoder accepts prepared square matrices of 21, 25, ..., 177 modules.
It supports the shared Byte/ECI modes and correctable codeword errors.
Camera detection, photograph processing and perspective correction remain
outside this API.

`utf8TextOrNull()` returns text only when ECI 26 declares UTF-8.
Use `copyBytes()` for binary data or other ECI semantics.

Low-level encoding, decoding and matrix rendering methods throw on invalid
input, following the shared core API. The safe render methods above return
categorized results.
