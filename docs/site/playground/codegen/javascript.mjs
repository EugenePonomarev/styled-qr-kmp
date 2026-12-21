import { styleFields } from "../options.mjs";

export function makeWebCode(config) {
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
  const lines = [
    'import {',
    '  StyledQrOptions,',
    ...(config.gradient ? ['  StyledQrGradientOptions,'] : []),
    ...(png
      ? ['  StyledQrExportOptions,', '  renderStyledQrPng,']
      : ['  renderStyledQrSvg,']),
    '} from "styled-qr-kmp-web";',
    '',
    `const content = ${JSON.stringify(config.content)};`,
    'const options = new StyledQrOptions();',
    ...Object.entries(styleFields(config)).map(([key, value]) =>
      `options.${key} = ${JSON.stringify(value)};`),
    ...gradient,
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

  return lines.join("\n");
}
