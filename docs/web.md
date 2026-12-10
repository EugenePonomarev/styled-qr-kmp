# Web and TypeScript

> Part of the [Styled QR KMP documentation](../README.md). Related: [Installation](installation.md) · [Parity](parity.md).

## Web / npm

Install the published ES module:

```bash
npm install styled-qr-kmp-web
```

Use the options-based API in a browser application:

```html
<img id="qr" alt="QR code" width="240" height="240">
```

```typescript
import {
  StyledQrOptions,
  renderStyledQrSvg,
} from "styled-qr-kmp-web";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.errorCorrection = "H";

const result = renderStyledQrSvg("https://eugeneponomarev.github.io/styled-qr-kmp/", options);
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
} from "styled-qr-kmp-web";

const options = new StyledQrOptions();
options.themeId = "fintech";
options.foregroundGradient = new StyledQrGradientOptions(
  "#075985",
  "#6D28D9",
);
options.finderOuterShape = "circle";
options.finderCenterColorHex = "#0F4C5C";

const scalable = renderStyledQrSvg("https://eugeneponomarev.github.io/styled-qr-kmp/", options);
const sized = renderStyledQrSvgForExport(
  "https://eugeneponomarev.github.io/styled-qr-kmp/",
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
} from "styled-qr-kmp-web";

const encoding = new StyledQrEncodingOptions();
encoding.errorCorrection = "H";
encoding.minVersion = 1;
encoding.maxVersion = 40;

const textMatrix = encodeStyledQrText("РџСЂРёРІРµС‚", encoding);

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
