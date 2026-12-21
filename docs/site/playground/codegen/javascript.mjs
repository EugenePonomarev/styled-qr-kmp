import { webString } from "./escaping.mjs";
import { styleFields } from "../options.mjs";

export function makeWebCode(config, { typed = false } = {}) {
  const png = config.output.format === "png";
  const gradient = [];
  if (config.gradient) {
    const { startColor, endColor, ...points } = config.gradient;
    gradient.push(
      `const gradient = new StyledQrGradientOptions("${startColor}", "${endColor}");`,
      ...Object.entries(points).map(([key, value]) => `gradient.${key} = ${value};`),
      "options.foregroundGradient = gradient;",
    );
  }
  const logo = [];
  if (config.logo) {
    const { dataUri, ...layout } = config.logo;
    logo.push(
      "// Supply a base64 PNG, JPEG or WebP data URI from your app.",
      "options.logoDataUri = logoDataUri;",
      "options.logo = new StyledQrLogoOptions();",
      ...Object.entries(layout).map(([key, value]) => `options.logo.${key} = ${JSON.stringify(value)};`),
    );
  }
  const lines = [
    'import {',
    '  StyledQrOptions,',
    ...(config.logo ? ['  StyledQrLogoOptions,'] : []),
    ...(config.gradient ? ['  StyledQrGradientOptions,'] : []),
    ...(png
      ? ['  StyledQrExportOptions,', '  renderStyledQrPng,']
      : ['  renderStyledQrSvg,']),
    '} from "styled-qr-kmp-web";',
    '',
    `const content${typed ? ": string" : ""} = ${webString(config.content)};`,
    `const options${typed ? ": StyledQrOptions" : ""} = new StyledQrOptions();`,
    ...Object.entries(styleFields(config)).map(([key, value]) =>
      `options.${key} = ${JSON.stringify(value)};`),
    ...gradient,
    ...logo,
  ];

  lines.push(
    '',
    ...(png ? [
      `const output = new StyledQrExportOptions(${config.output.sizePx}, ${JSON.stringify(config.output.sizeMode)});`,
      'const result = await renderStyledQrPng(content, output, options);',
    ] : ['const result = renderStyledQrSvg(content, options);']),
    '',
    'if (result.error != null) {',
    '  console.error(result.error.code, result.error.message);',
    png ? '} else if (result.dataUri != null) {' : '} else if (result.svg != null) {',
    png ? '  console.log(result.dataUri);' : '  console.log(result.svg);',
    '} else {',
    '  console.log("No QR content");',
    '}',
  );

  if (config.logo) {
    const body = lines.splice(lines.indexOf("") + 1);
    lines.push(
      `export async function renderWithLogo(logoDataUri${typed ? ": string" : ""}) {`,
      ...body.map(line => line ? "  " + line : ""),
      "  return result;",
      "}",
    );
  }
  return lines.join("\n");
}
