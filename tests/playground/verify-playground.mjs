import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseSettings, portable, readHash, styleHash, withSettings } from "../../build/docs-site/playground/config-file.mjs";
import { homeConfig, presetState, setGradient } from "../../build/docs-site/playground/home-design.mjs";
import { createHistory } from "../../build/docs-site/playground/history.mjs";
import { generateExample } from "../../build/docs-site/playground/codegen/index.mjs";
import { tokenizeExample } from "../../build/docs-site/playground/highlight.mjs";
import { createConfig, withOutput, PNG_SIZES } from "../../build/docs-site/playground/config.mjs";
import { createOptionsAdapter } from "../../build/docs-site/playground/options.mjs";
import { renderPreview } from "../../build/docs-site/playground/renderer.mjs";
import { createChecks } from "../../build/docs-site/playground/scanability.mjs";
import { createExporter } from "../../build/docs-site/playground/exporter.mjs";
import { initPlayground } from "../../build/docs-site/playground/main.mjs";

import {
  getStyledQrThemeIds as webThemeIds,
  StyledQrOptions,
  StyledQrLogoOptions,
  StyledQrGradientOptions,
  StyledQrExportOptions,
  StyledQrScanabilityOptions,
  analyzeStyledQrScanability,
  renderStyledQrSvg,
} from "../../build/docs-site/web/dalma-qr-dalma-qr-web.mjs";

// One gesture is one undo step, including a drag back to its initial value.
{
  const asset = { dataUri: "local image" };
  const start = { scale: null, asset };
  const history = createHistory(start);
  assert.equal(history.undo(), null);
  history.record({ ...start });
  assert.equal(history.canUndo, false);
  history.record({ scale: 70, asset }, "slider");
  history.record(start, "slider");
  assert.equal(history.canUndo, false);
  history.record({ scale: 75, asset }, "slider");
  history.record({ scale: 80, asset }, "slider");
  history.finish();
  history.record({ scale: 95, asset }, "slider");
  assert.equal(history.undo().scale, 80);
  assert.equal(history.undo(), start);
  assert.equal(history.redo().asset, asset);
  history.record({ scale: 80, asset });
  assert.equal(history.canRedo, true);
  history.record({ scale: 80, asset: null });
  assert.equal(history.canRedo, false);
  assert.equal(history.undo().asset, asset);
  for (let i = 1; i <= 51; i++) history.record({ i });
  for (let i = 50; i >= 1; i--) assert.equal(history.undo().i, i);
  assert.equal(history.canUndo, false);
  assert.equal(history.redo().i, 2);
}
console.log("Playground history, grouping and branching: PASS");

const savedStyle = {
  version: 1,
  style: {
    values: {"min-version": "1", "max-version": "40", "theme": "fintech", "finder-outer-color": "#0b3a82", "finder-center-color": "#532ba8"},
    checked: {"finder-outer-custom": false, "finder-center-custom": false, "linear-mode": false, "solid-mode": true},
    selected: {"shape": "", "patterns": "", "zone": "", "finder-outer": "", "finder-center": "", "ecc": "H", "surface": "lavender", "output": ""},
    modules: {"scale": null, "radius": null, "custom": 4},
    colors: {"fg": null, "bg": null, "opacity": null},
    gradient: {"coords": [0, 0, 100, 100], "colors": ["#15329d", "#a01476"]},
    logo: {"shape": "rounded-square", "backgroundHex": null, "size": "16", "padding": "2", "radius": "18", "opacity": "100"},
  },
};
const privateState = withSettings({
  values: { content: "private QR" },
  logo: { asset: { dataUri: "data:image/png;base64,AAAA" } },
}, savedStyle);
const json = JSON.stringify(portable(privateState));
assert.deepEqual(parseSettings(json), savedStyle);
const legacy = JSON.parse(json);
delete legacy.style.values["min-version"];
delete legacy.style.values["max-version"];
assert.deepEqual(parseSettings(JSON.stringify(legacy)), savedStyle);
const invalidBounds = JSON.parse(json);
invalidBounds.style.values["min-version"] = "30";
invalidBounds.style.values["max-version"] = "20";
assert.throws(() => parseSettings(JSON.stringify(invalidBounds)));
assert.deepEqual(readHash(styleHash(privateState)), savedStyle);
assert.equal(withSettings(privateState, savedStyle).logo.asset, privateState.logo.asset);
assert.equal(withSettings(privateState, savedStyle).values.content, "private QR");
const dalmaState = { ...privateState, logo: { ...privateState.logo, asset: { demo: true, dataUri: "private" } } };
const shared = readHash(styleHash(dalmaState));
assert.equal(shared.builtinLogo, "dalma");
assert.ok(!JSON.stringify(shared).includes("private"));
assert.equal(parseSettings(JSON.stringify(portable(dalmaState))).builtinLogo, "dalma");
assert.throws(() => parseSettings(JSON.stringify({ ...shared, builtinLogo: "other" })));
assert.equal(readHash(styleHash(privateState)).builtinLogo, undefined);
const file = portable(privateState, true, true);
assert.equal(parseSettings(JSON.stringify(file), true).image, privateState.logo.asset.dataUri);
assert.throws(() => parseSettings(JSON.stringify(file)));
assert.throws(() => parseSettings(JSON.stringify({ ...file, image: "https://example.invalid" }), true));
assert.throws(() => parseSettings('{"version":2}'));
for (const [group, key, value] of [
  ["modules", "scale", 54], ["gradient", "coords", [0, 1, 2, 101]],
  ["checked", "linear-mode", true], ["selected", "shape", "unknown"],
  ["colors", "fg", "red"], ["logo", "size", "99"], ["values", "content", "private QR"],
]) {
  const bad = JSON.parse(json);
  bad.style[group][key] = value;
  assert.throws(() => parseSettings(JSON.stringify(bad), true));
}
console.log("Settings v1, private fields and invalid imports: PASS");

const adapter = createOptionsAdapter({ StyledQrLogoOptions, StyledQrOptions, StyledQrGradientOptions, StyledQrExportOptions, StyledQrScanabilityOptions });
const kotlinPlatforms = ["android", "android-view", "compose"];
const swiftPlatforms = ["ios", "swiftui"];
const webPlatforms = ["web", "typescript"];
const platforms = [...kotlinPlatforms, ...swiftPlatforms, ...webPlatforms];
const base = { content: "  Привет 🌍\n", themeId: "fintech", errorCorrection: "H" };
const inherited = createConfig(base);
assert.equal(inherited.content, base.content);
assert.equal(adapter.style(inherited).moduleShape, null);
assert.equal(adapter.style(inherited).foregroundHex, null);
assert.equal(adapter.scanability(inherited).output, null);
assert.throws(() => adapter.raster(inherited.output), TypeError);

const gradient = {
  startColor: "#15329d", endColor: "#a01476", startX: 0, startY: 0.5, endX: 1, endY: 0.5,
};
const painted = createConfig({ ...base, gradient, colors: { foreground: "#112244", foregroundAlpha: 0 } });
assert.ok(Object.isFrozen(painted.gradient));
assert.equal(adapter.style(painted).foregroundAlpha, null);
assert.equal(adapter.style(painted).foregroundHex, null);
assert.equal(withOutput(painted, 512).gradient, painted.gradient);
assert.equal(adapter.scanability(painted).style.foregroundGradient.startY, 0.5);
for (const startX of [-1, 1.1, NaN, null, "0"]) {
  assert.throws(() => createConfig({ ...base, gradient: { ...gradient, startX } }), RangeError);
}
for (const platform of platforms) {
  const code = generateExample(platform, painted).code;
  assert.match(code, /foregroundGradient/);
  assert.match(code, /startY = 0.5/);
  assert.doesNotMatch(code, /foregroundAlpha|foregroundHex/);
  assert.doesNotMatch(generateExample(platform, inherited).code, /foregroundGradient/);
}
const logoBytes = await readFile("build/docs-site/playground/logo.png");
const dataUri = "data:image/png;base64," + logoBytes.toString("base64");
const logo = { dataUri, sizeFraction: 0.16, paddingFraction: 0.02, backgroundShape: "rounded-square" };
const stamped = createConfig({ ...base, gradient, logo, content: "https://eugeneponomarev.github.io/dalma-qr/" });


for (const sample of [inherited, stamped, { ...stamped, minVersion: 10, maxVersion: 10 }]) {
  for (const platform of platforms) {
    const svg = generateExample(platform, withOutput(sample, null));
    assert.doesNotMatch(svg.note, /controls PNG export/);
    for (const size of PNG_SIZES) {
      const png = generateExample(platform, withOutput(sample, size));
      if (webPlatforms.includes(platform)) {
        assert.ok(png.code.includes(`new StyledQrExportOptions(${size}, "integer-modules")`));
        assert.match(png.code, /await renderStyledQrPng/);
        assert.doesNotMatch(png.note, /controls PNG export/);
      } else {
        assert.equal(png.code, svg.code);
        assert.ok(png.note.includes(`${size} px setting controls PNG export`));
        const unit = platform === "android" ? "SVG" : swiftPlatforms.includes(platform) ? "240 points" : "240 dp";
        assert.ok(png.note.includes(unit));
        if (sample.logo) assert.equal(png.note.split(". ").at(-1), svg.note.split(". ").at(-1));
      }
    }
  }
}
console.log("PNG export and native example dimensions: PASS");

for (const platform of ["ios", "swiftui"]) {
  for (const config of [inherited, stamped]) {
    const original = generateExample(platform, config);
    assert.match(original.code, /renderWithOptions\(/);
    assert.match(original.code, /sizePoints: 240.0,/);
    for (const [minVersion, maxVersion] of [[5, 40], [1, 12], [10, 10], [5, 15]]) {
      const { code, note } = generateExample(platform, { ...config, minVersion, maxVersion });
      assert.match(code, /renderWithRasterOptions\(/);
      assert.ok(code.includes("sizeMode: .integermodules"));
      assert.ok(code.includes(`logo: ${config.logo ? "logo" : "nil"},`));
      assert.ok(code.includes(`minVersion: ${minVersion},`));
      assert.ok(code.includes(`maxVersion: ${maxVersion}\n`));
      assert.doesNotMatch(note, /automatic QR versions/);
    }
  }
}
for (const platform of ["android-view", "compose"]) {
  for (const config of [inherited, stamped]) {
    const original = generateExample(platform, config).code;
    assert.match(original, platform === "compose" ? /StyledQrCode\(/ : /StyledQrView/);
    for (const [minVersion, maxVersion] of [[5, 40], [1, 12], [10, 10], [5, 15]]) {
      const { code, note } = generateExample(platform, { ...config, minVersion, maxVersion });
      assert.match(code, /StyledQrBitmapRenderer\(\).renderWithOptions/);
      assert.ok(code.includes(`minVersion = ${minVersion},`));
      assert.ok(code.includes(`maxVersion = ${maxVersion},`));
      assert.equal(code.includes("logo = logo,"), Boolean(config.logo));
      assert.equal(code.includes("configuration.foregroundGradient"), Boolean(config.gradient));
      assert.match(code, /setImageBitmap/);
      assert.doesNotMatch(note, /automatic QR versions/);
    }
  }
}
console.log("Android View and Compose QR version bounds: PASS");
console.log("UIKit and SwiftUI QR version bounds: PASS");

assert.equal(adapter.scanability(stamped).logoIsRendered, true);
assert.equal(adapter.scanability(inherited).logoIsRendered, false);
assert.equal(withOutput(stamped, 512).logo, stamped.logo);
assert.ok(renderPreview(stamped, adapter, renderStyledQrSvg).svg.includes(dataUri));
assert.ok(generateExample("web", stamped).code.includes("options.logo.sizeFraction = 0.16"));
assert.ok(!generateExample("web", stamped).code.includes(dataUri));
assert.match(generateExample("ios", stamped).note, /UIImage/);
for (const invalid of [{ sizeFraction: 0.26 }, { paddingFraction: -1 }, { backgroundShape: "diamond" }]) {
  assert.throws(() => createConfig({ ...base, logo: { ...logo, ...invalid } }), RangeError);
}
const tintedLogo = { ...logo, backgroundHex: "#efdeff", backgroundAlpha: 128, cornerRadiusFraction: 0.35 };
const tinted = createConfig({ ...base, content: stamped.content, gradient, logo: tintedLogo });
for (const platform of platforms) {
  const { code, note } = generateExample(platform, tinted);
  assert.ok(!code.includes(dataUri) && !note.includes(dataUri));
  for (const field of ["sizeFraction = 0.16", "paddingFraction = 0.02", "backgroundAlpha = 128",
    "cornerRadiusFraction = 0.35", 'backgroundHex = "#efdeff"', "foregroundGradient ="]) {
    assert.ok(code.includes(field), platform + " missing " + field);
  }
  const plain = generateExample(platform, inherited).code;
  assert.ok(!plain.includes("createLogoOptions()"));
  assert.ok(!plain.includes("renderWithLogo("));
}
for (const [shape, name] of [["square", "Square"], ["rounded-square", "RoundedSquare"], ["circle", "Circle"]]) {
  const sample = createConfig({ ...base, logo: { ...logo, backgroundShape: shape, backgroundAlpha: 0 } });
  assert.ok(generateExample("ios", sample).code.includes("backgroundShape = ." + name.toLowerCase()));
  for (const platform of ["android", "android-view", "compose"]) {
    const code = generateExample(platform, sample).code;
    assert.ok(code.includes("QrLogoBackgroundShape." + name));
    assert.ok(code.includes("backgroundAlpha = 0"));
    assert.ok(!code.includes("backgroundHex ="));
    assert.ok(code.includes(platform === "android" ? "logoDataUri = logoDataUri" : "logo = logo"));
  }
}
console.log("Native logo examples and theme inheritance: PASS");

const asymmetricGradient = {
  startColor: "#163859",
  endColor: "#702461",
  startX: 0.13,
  startY: 0.27,
  endX: 0.84,
  endY: 0.91,
};

const gradientLogoConfig = createConfig({
  ...base,
  content: stamped.content,
  gradient: asymmetricGradient,
  logo: tintedLogo,
  colors: { foreground: "#112244", foregroundAlpha: 0 },
});

const gradientLogoOptions = adapter.style(gradientLogoConfig);

assert.equal(gradientLogoOptions.foregroundHex, null);
assert.equal(gradientLogoOptions.foregroundAlpha, null);

for (const key of ["startX", "startY", "endX", "endY"]) {
  assert.equal(
    gradientLogoOptions.foregroundGradient[key],
    asymmetricGradient[key],
    key,
  );
}

for (const platform of platforms) {
  for (const config of [
    gradientLogoConfig,
    withOutput(gradientLogoConfig, 1024),
  ]) {
    const { code, note } = generateExample(platform, config);

    for (const key of ["startX", "startY", "endX", "endY"]) {
      assert.ok(
        code.includes(`${key} = ${asymmetricGradient[key]}`),
        `${platform}: incorrect gradient ${key}`,
      );
    }

    if (webPlatforms.includes(platform)) {
      assert.ok(
        code.includes('StyledQrGradientOptions("#163859", "#702461")'),
        `${platform}: incorrect gradient stops`,
      );
    } else {
      assert.ok(code.includes('startColorHex = "#163859"'), platform);
      assert.ok(code.includes('endColorHex = "#702461"'), platform);
    }

    assert.doesNotMatch(code, /foregroundAlpha|foregroundHex/);
    assert.ok(code.includes("sizeFraction = 0.16"), platform);
    assert.ok(code.includes("paddingFraction = 0.02"), platform);
    assert.ok(code.includes("backgroundAlpha = 128"), platform);
    assert.ok(code.includes("cornerRadiusFraction = 0.35"), platform);
    assert.ok(!code.includes(dataUri), platform);
    assert.ok(!note.includes(dataUri), platform);
  }
}

console.log("Gradient and logo parity across seven platforms: PASS");

const themeParityCases = [
  ["aurora", "Aurora"],
  ["fintech", "Fintech"],
  ["minimal", "Minimal"],
  ["neon", "Neon"],
  ["wedding", "Wedding"],
  ["coffee", "Coffee"],
  ["cyber", "Cyber"],
];

assert.deepEqual(
  [...webThemeIds()],
  themeParityCases.map(([id]) => id),
  "Shared theme order changed; review Swift theme indexes",
);

for (const [index, [themeId, name]] of themeParityCases.entries()) {
  const automatic = createConfig({ ...base, themeId });
  const customized = createConfig({
    ...base,
    themeId,
    moduleScale: 0.73,
    quietZoneModules: 6,
    colors: { foreground: "#123456" },
  });

  assert.equal(adapter.style(automatic).themeId, themeId);

  for (const platform of platforms) {
    const label = `${platform}/${themeId}`;
    const original = generateExample(platform, automatic).code;
    const modified = generateExample(platform, customized).code;

    const themeReference = kotlinPlatforms.includes(platform)
      ? `QrThemes.${name}.createStyle(`
      : swiftPlatforms.includes(platform)
        ? `QrThemes.shared.all[${index}]`
        : `options.themeId = "${themeId}"`;

    for (const code of [original, modified]) {
      assert.ok(code.includes(themeReference), label);
      assert.doesNotMatch(code, /QrThemes\.undefined|all\[undefined\]/, label);
    }

    assert.doesNotMatch(
      original,
      /\.(?:moduleShape|moduleScale|quietZoneModules|roundedModuleRadiusFraction|foregroundHex|foregroundAlpha|backgroundHex|foregroundGradient|functionPatternStyle)\s*=/,
      label + ": automatic settings must inherit the theme",
    );

    assert.ok(modified.includes("moduleScale = 0.73"), label);
    assert.ok(modified.includes("quietZoneModules = 6"), label);
    assert.ok(modified.includes('foregroundHex = "#123456"'), label);

    assert.doesNotMatch(
      modified,
      /\.(?:moduleShape|backgroundHex|roundedModuleRadiusFraction|functionPatternStyle)\s*=/,
      label + ": unrelated settings must remain inherited",
    );

    assert.equal(generateExample(platform, automatic).code, original, label);
  }
}

console.log("Theme selection and inheritance across seven platforms: PASS");
assert.equal(adapter.style(tinted).logo.backgroundAlpha, 128);
assert.equal(adapter.style(tinted).logo.backgroundHex, "#efdeff");
assert.match(generateExample("web", tinted).code, /options.logo.cornerRadiusFraction = 0.35/);
for (const backgroundAlpha of [0, 255]) {
  const circle = createConfig({ ...base, logo: { ...tintedLogo, backgroundShape: "circle", backgroundAlpha } });
  assert.equal(adapter.style(circle).logo.backgroundAlpha, backgroundAlpha);
  assert.equal(adapter.style(circle).logo.cornerRadiusFraction, null);
}
for (const invalid of [{ cornerRadiusFraction: 0.51 }, { backgroundAlpha: 256 }, { backgroundHex: "#xyz" }]) {
  assert.throws(() => createConfig({ ...base, logo: { ...logo, ...invalid } }));
}
function checkLogo(content, layout) {
  const config = createConfig({ ...base, content, logo: layout });
  return createChecks(config, adapter, analyzeStyledQrScanability)(config.output, false).logoBudget;
}
const budget = checkLogo("a".repeat(52), logo);
assert.ok(budget.used < budget.limit && !budget.error);
const oversized = checkLogo("a".repeat(52), { ...logo, sizeFraction: 0.25, paddingFraction: 0.12 });
assert.ok(oversized.used > oversized.limit && oversized.error);
assert.match(oversized.advice, /over the limit/);
const overlap = checkLogo("a", logo);
assert.equal(overlap.limit, undefined);
assert.match(overlap.advice, /function pattern/);
assert.equal(checkLogo("a", null), null);
console.log("Logo impact and placement guidance: PASS");
console.log("Logo layout and Web export options: PASS");

// A dense byte-mode payload must recover when the correction level is lowered.
{
  const content = "a".repeat(1368);
  for (const [errorCorrection, size] of [["L", 133], ["M", 145], ["Q", 173], ["H", null], ["M", 145]]) {
    const config = createConfig({ content, themeId: "minimal", errorCorrection });
    const preview = renderPreview(config, adapter, renderStyledQrSvg);
    if (size === null) {
      assert.equal(preview.svg, null);
      assert.match(preview.message, /PayloadTooLong/);
    } else {
      assert.ok(preview.svg?.includes(`viewBox="0 0 ${size} ${size}"`), errorCorrection);
    }
  }
  console.log("Minimal dense payload and correction recovery: PASS");
}

// Keep static gallery artwork, generated examples and Customize links in sync.
{
  const { manifestToConfig, recipeState } = await import("../../build/docs-site/playground/gallery.mjs");
  const { cases } = JSON.parse(await readFile("build/docs-site/gallery/manifest.json", "utf8"));
  for (const id of ["theme-neon", "theme-fintech", "linear-gradient", "branded-finders",
    "logo-monogram", "logo-lighthouse", "logo-backed", "story-circle-logo",
    "story-gradient-logo", "story-square", "story-circle"]) {
    const entry = cases.find(item => item.id === id);
    assert.equal(entry.style.functionPatternStyle, "MatchDataModules", id);
    assert.equal(manifestToConfig(entry).modules.functionPatternStyle, "match-data-modules", id);
    assert.equal(recipeState(entry).selected.patterns, "match-data-modules", id);
  }
  console.log("Gallery module patterns and Builder links: PASS");
}

// Use the actual homepage presets, including independent frame and center shapes.
{
  const home = await readFile("build/docs-site/index.html", "utf8");
  const content = home.match(/data-content="([^"]+)"/)[1];
  const buttons = [...home.matchAll(/<button[^>]+data-file="playground\/home-[^>]+>/g)];
  assert.equal(buttons.length, 4);
  const presets = buttons.map(([tag]) => {
    const data = Object.fromEntries([...tag.matchAll(/data-([a-z]+)="([^"]+)"/g)].map(([, k, v]) => [k, v]));
    return presetState(data, tag.match(/--c:(#[0-9a-f]{6})/i)[1]);
  });
  function checkLink(state, config) {
    const shared = readHash(styleHash(state));
    assert.ok(!("content" in shared) && !("image" in shared));
    const asset = shared.builtinLogo === "dalma" ? { demo: true } : null;
    assert.deepEqual(homeConfig(withSettings(state, shared, asset), content, dataUri), config);
  }
  for (const state of presets) {
    const design = homeConfig(state, content, dataUri);
    assert.equal(design.modules.functionPatternStyle, "match-data-modules");
    checkLink(state, design);
    const normal = renderPreview(design, adapter, renderStyledQrSvg);
    assert.ok(normal.svg?.includes(dataUri));
    setGradient(state, true);
    state.logo.asset = null;
    const edited = homeConfig(state, content, dataUri);
    const editedSvg = renderPreview(edited, adapter, renderStyledQrSvg).svg;
    assert.ok(editedSvg && !editedSvg.includes(dataUri));
    for (const platform of platforms) {
      const code = generateExample(platform, edited).code;
      assert.match(code, /foregroundGradient/);
      assert.notEqual(code, generateExample(platform, design).code);
    }
    checkLink(state, edited);
  }
  const sample = presets[0];
  setGradient(sample, false);
  sample.logo.asset = { demo: true };
  const assess = () => {
    const config = homeConfig(sample, content, dataUri);
    return createChecks(config, adapter, analyzeStyledQrScanability)(config.output, false);
  };
  sample.logo.size = "25";
  const normal = assess();
  assert.ok(normal.logoBudget.used <= normal.logoBudget.limit);
  sample.logo.padding = "12";
  const large = assess();
  assert.ok(large.logoBudget.error && large.logoBudget.used > large.logoBudget.limit);
  sample.logo.padding = "2";
  assert.equal(assess().state, normal.state);
  console.log("Home presets, platform code, Builder links and logo budget: PASS");
}

const unsafeGradient = createConfig({ ...base, gradient: { ...gradient, endColor: "#ffffff" } });
assert.equal(renderPreview(unsafeGradient, adapter, renderStyledQrSvg).failed, true);

const finderOverrides = {
  finderOuterShape: "rounded-square", finderCenterShape: "circle",
  finderOuterColorHex: "#112457", finderCenterColorHex: "#603cdf",
};
for (const platform of [...kotlinPlatforms, ...swiftPlatforms]) {
  const example = overrides => generateExample(platform, createConfig({ ...base, ...overrides })).code;
  assert.doesNotMatch(example({}), /finder(Outer|Center)|QrFinderPatternLayerShape/);
  const colorOnly = example({ finderCenterColorHex: "#603cdf" });
  assert.ok(colorOnly.includes('finderCenterColorHex = "#603cdf"'));
  assert.doesNotMatch(colorOnly, /finderOuter|finderCenterShape|QrFinderPatternLayerShape/);
  for (const [shape, name] of Object.entries({
    square: "Square", "rounded-square": "RoundedSquare", circle: "Circle", diamond: "Diamond",
  })) {
    const code = example({ finderOuterShape: shape, finderCenterColorHex: "#112457" });
    const value = swiftPlatforms.includes(platform) ? "." + name.toLowerCase() : "QrFinderPatternLayerShape." + name;
    assert.ok(code.includes("finderOuterShape = " + value), platform);
    assert.ok(code.includes('finderCenterColorHex = "#112457"'));
    assert.doesNotMatch(code, /finderOuterColorHex|finderCenterShape/);
    if (!swiftPlatforms.includes(platform)) assert.ok(code.includes("render.QrFinderPatternLayerShape"));
  }
  const both = example(finderOverrides);
  assert.ok(both.includes('finderOuterColorHex = "#112457"'));
  assert.ok(both.includes("finderCenterShape = " + (swiftPlatforms.includes(platform) ? ".circle" : "QrFinderPatternLayerShape.Circle")));
}
console.log("Native finder examples and independent inheritance: PASS");

const branded = createConfig({ ...base, ...finderOverrides });
assert.ok(Object.isFrozen(branded.finders));
assert.throws(() => { branded.finders.outer.shape = "circle"; }, TypeError);
assert.throws(() => { branded.finders.center.colorHex = "#000000"; }, TypeError);
assert.equal(withOutput(branded, 512).finders, branded.finders);
assert.doesNotMatch(generateExample("web", inherited).code, /options\.finder/);
for (const [key, value] of Object.entries(finderOverrides)) {
  const png = withOutput(branded, 512);
  assert.equal(adapter.style(inherited)[key], null);
  assert.equal(adapter.style(branded)[key], value);
  assert.equal(adapter.scanability(png).style[key], value);
  for (const config of [branded, png]) {
    assert.ok(generateExample("web", config).code.includes(`options.${key} = "${value}";`));
  }
  const reset = adapter.style(createConfig({ ...base, ...finderOverrides, [key]: null }));
  for (const [other, expected] of Object.entries(finderOverrides)) {
    assert.equal(reset[other], other === key ? null : expected);
  }
  const invalid = key.endsWith("Shape") ? "triangle" : "#zzzzzz";
  assert.throws(() => createConfig({ ...base, [key]: invalid }), key.endsWith("Shape") ? RangeError : TypeError);
}
const finderShapes = [null, "square", "rounded-square", "circle", "diamond"];
for (const finderOuterShape of finderShapes) {
  for (const finderCenterShape of finderShapes) {
    const config = createConfig({ ...base, ...finderOverrides, finderOuterShape, finderCenterShape });
    const expected = Object.assign(new StyledQrOptions(), {
      themeId: base.themeId, errorCorrection: base.errorCorrection,
      ...finderOverrides, finderOuterShape, finderCenterShape,
    });
    const preview = renderPreview(config, adapter, renderStyledQrSvg);
    assert.ok(preview.svg, preview.message);
    assert.equal(preview.svg, renderStyledQrSvg(base.content, expected).svg);
  }
}
for (const key of ["finderOuterColorHex", "finderCenterColorHex"]) {
  const unsafe = createConfig({ ...base, [key]: "#ffffff" });
  const preview = renderPreview(unsafe, adapter, renderStyledQrSvg);
  assert.ok(preview.failed && !preview.svg);
}
console.log("Finder layers, inheritance and Web rendering: PASS");

// This URL produces a matrix with an alignment pattern. Small payloads may
// have no alignment marker, making two of the explicit modes look identical.
const patternInput = {
  ...base, content: "https://eugeneponomarev.github.io/dalma-qr/",
  shape: "circle", moduleScale: 0.55,
};
const patternModes = ["match-data-modules", "preserve-finders-and-alignment", "preserve-all"];
for (const invalid of ["auto", "unknown", "", false, 0]) {
  assert.throws(() => createConfig({ ...patternInput, functionPatternStyle: invalid }), RangeError);
}
for (const [themeId, themeDefault] of [["fintech", "preserve-all"], ["aurora", "match-data-modules"]]) {
  const rendered = new Map();
  for (const functionPatternStyle of [null, ...patternModes]) {
    const config = createConfig({ ...patternInput, themeId, functionPatternStyle });
    const png = withOutput(config, 512);
    assert.equal(adapter.style(config).functionPatternStyle, functionPatternStyle);
    assert.equal(adapter.scanability(png).style.functionPatternStyle, functionPatternStyle);
    const preview = renderPreview(config, adapter, renderStyledQrSvg);
    assert.ok(preview.svg, preview.message);
    rendered.set(functionPatternStyle, preview.svg);
    for (const output of [config, png]) {
      const code = generateExample("web", output).code;
      if (functionPatternStyle === null) assert.doesNotMatch(code, /options\.functionPatternStyle/);
      else assert.ok(code.includes(`options.functionPatternStyle = "${functionPatternStyle}";`));
    }
  }
  assert.equal(rendered.get(null), rendered.get(themeDefault), themeId);
  assert.equal(new Set(rendered.values()).size, 3, themeId);
}
console.log("Function pattern modes, theme inheritance and Web examples: PASS");

// Auto must leave the theme intact. Every explicit choice must reach the platform example.
const patternNames = {
  "match-data-modules": "MatchDataModules",
  "preserve-finders-and-alignment": "PreserveFindersAndAlignment",
  "preserve-all": "PreserveAll",
};
for (const mode of [null, ...patternModes]) {
  const config = createConfig({ ...patternInput, moduleScale: 0.63, functionPatternStyle: mode });
  for (const platform of platforms) {
    const { code } = generateExample(platform, config);
    if (mode === null) {
      assert.doesNotMatch(code, /functionPatternStyle|QrFunctionPatternStyle/);
      continue;
    }
    const name = patternNames[mode];
    if (webPlatforms.includes(platform)) {
      assert.ok(code.includes(`options.functionPatternStyle = "${mode}";`));
    } else if (swiftPlatforms.includes(platform)) {
      assert.ok(code.includes(`options.functionPatternStyle = .${name.toLowerCase()}\n`));
    } else {
      assert.ok(code.includes(`configuration.functionPatternStyle = QrFunctionPatternStyle.${name}\n`));
      if (platform !== "android-view") {
        assert.ok(code.includes("import io.github.eugeneponomarev.dalmaqr.render.QrFunctionPatternStyle"));
      }
    }
  }
}
console.log("Function pattern examples for all platforms: PASS");

// Exercise inherited and explicit settings through the real Web API.
const overrides = { moduleScale: 0.8, roundedModuleRadiusFraction: 0.35, quietZoneModules: 6 };
const modulesConfig = createConfig({ ...base, ...overrides, shape: "rounded-square" });
const modulesPng = withOutput(modulesConfig, 512);
const modulesAnalysis = adapter.scanability(modulesPng);
const modulesReport = analyzeStyledQrScanability(base.content, modulesAnalysis).report;
assert.equal(modulesReport.measurements.quietZoneModules, 6);
assert.equal(modulesPng.modules, modulesConfig.modules);
assert.ok(Object.isFrozen(modulesConfig.modules));
for (const [key, value] of Object.entries(overrides)) {
  assert.equal(adapter.style(inherited)[key], null);
  assert.ok(!generateExample("web", inherited).code.includes(`options.${key} =`));
  assert.equal(adapter.style(modulesConfig)[key], value);
  assert.equal(modulesAnalysis.style[key], value);
  assert.ok(generateExample("web", modulesPng).code.includes(`options.${key} = ${value};`));
  const reset = createConfig({ ...base, ...overrides, [key]: null });
  assert.deepEqual(reset.modules, { shape: null, functionPatternStyle: null, ...overrides, [key]: null });
  assert.equal(adapter.style(reset)[key], null);
  for (const invalid of [NaN, Infinity, -Infinity, "0", false, -1]) {
    assert.throws(() => createConfig({ ...base, [key]: invalid }), RangeError);
  }
}
for (const invalid of [
  { moduleScale: 0.549 }, { moduleScale: 1.001 }, { roundedModuleRadiusFraction: 0.501 },
  { quietZoneModules: 1.5 }, { quietZoneModules: 2_147_483_648 },
]) {
  assert.throws(() => createConfig({ ...base, ...invalid }), RangeError);
}
for (const themeId of ["fintech", "coffee"]) {
  const config = createConfig({ ...base, themeId });
  const original = renderPreview(config, adapter, renderStyledQrSvg).svg;
  assert.ok(original);
  for (const [key, values] of Object.entries({
    moduleScale: [0.55, 1], roundedModuleRadiusFraction: [0, 0.5], quietZoneModules: [0, 8],
  })) {
    for (const value of values) {
      const changed = createConfig({ ...base, themeId, [key]: value });
      assert.equal(adapter.style(changed)[key], value);
      const result = renderPreview(changed, adapter, renderStyledQrSvg);
      assert.ok(result.svg, result.message);
      assert.notEqual(result.svg, original, key);
    }
  }
}
console.log("Module overrides, theme inheritance and Web rendering: PASS");

for (const key of ["foreground", "background"]) {
  const other = key === "foreground" ? "background" : "foreground";
  const single = createConfig({ ...base, colors: { [key]: "#445566" } });
  assert.equal(adapter.style(single)[key + "Hex"], "#445566");
  assert.equal(adapter.style(single)[other + "Hex"], null);
  for (const platform of platforms) {
    const code = generateExample(platform, single).code;
    assert.ok(code.includes(key + 'Hex = "#445566"'), platform);
    assert.ok(!code.includes(other + "Hex"), platform);
  }
}

for (const foregroundAlpha of [-1, 256, 0.5, NaN, "127"]) {
  assert.throws(() => createConfig({ ...base, colors: { foregroundAlpha } }), RangeError);
}
for (const foregroundAlpha of [0, 1, 128, 255]) {
  const config = createConfig({ ...base, colors: { foregroundAlpha } });
  assert.equal(adapter.style(config).foregroundAlpha, foregroundAlpha);
  assert.equal(adapter.scanability(withOutput(config, 512)).style.foregroundAlpha, foregroundAlpha);
  for (const platform of platforms) {
    const code = generateExample(platform, config).code;
    assert.ok(code.includes("foregroundAlpha = " + foregroundAlpha), platform);
    assert.doesNotMatch(code, /foregroundHex|backgroundHex/);
    assert.doesNotMatch(generateExample(platform, inherited).code, /foregroundAlpha/);
  }
}

const colors = { foreground: "#103456", background: "#ffffff" };
const styled = createConfig({ ...base, colors, shape: "circle" });

// Each platform should emit only the overrides used by the preview.
const wedding = createConfig({
  ...base, themeId: "wedding", shape: "circle", moduleScale: 0.77, quietZoneModules: 2,
  colors: { foreground: "#3eab36", background: "#ffffff" },
});
const boundary = createConfig({
  ...base, shape: "rounded-square", moduleScale: 1, roundedModuleRadiusFraction: 0, quietZoneModules: 0,
});
for (const platform of platforms) {
  const kotlin = kotlinPlatforms.includes(platform);
  const prefix = kotlin ? "configuration." : "options.";
  const assignments = config => generateExample(platform, config).code.split("\n")
    .map(line => line.trim().replace(/;$/, ""))
    .filter(line => /\.(moduleScale|roundedModuleRadiusFraction|quietZoneModules) = /.test(line));
  assert.deepEqual(assignments(inherited), [], platform);
  assert.deepEqual(assignments(wedding), [
    prefix + "moduleScale = 0.77",
    prefix + "quietZoneModules = 2",
  ], platform);
  assert.deepEqual(assignments(boundary), [
    prefix + "moduleScale = " + (kotlin ? "1.0" : "1"),
    prefix + "roundedModuleRadiusFraction = " + (kotlin ? "0.0" : "0"),
    prefix + "quietZoneModules = 0",
  ], platform);
  assert.deepEqual(assignments(modulesPng), [
    prefix + "moduleScale = 0.8",
    prefix + "roundedModuleRadiusFraction = 0.35",
    prefix + "quietZoneModules = 6",
  ], platform);
}
console.log("Module overrides in seven platform examples: PASS");

// Platform examples must work without a document or a renderer.
const pngExample = withOutput(styled, 512);
for (const platform of [...kotlinPlatforms, ...swiftPlatforms]) {
  const example = generateExample(platform, styled);
  assert.ok(example.language && example.note && example.code.includes("#103456"));
  const png = generateExample(platform, pngExample);
  assert.deepEqual({ ...png, note: example.note }, example);
  assert.ok(png.note.startsWith(example.note), platform);
  assert.match(png.note, /512 px/, platform);
  assert.doesNotMatch(generateExample(platform, inherited).code, /foregroundHex =|moduleShape =/);
}
assert.match(generateExample("web", pngExample).code, /StyledQrExportOptions\(512,/);
assert.ok(generateExample("web", inherited).code.includes(JSON.stringify(base.content)));
assert.equal(generateExample("unknown", styled).code, "");
console.log("Standalone platform examples: PASS");

colors.foreground = "#000000";
assert.equal(adapter.style(styled).foregroundHex, "#103456");
assert.throws(() => { styled.modules.shape = "square"; }, TypeError);
assert.throws(() => { styled.colors.background = "#000000"; }, TypeError);
assert.deepEqual(PNG_SIZES, [256, 512, 1024, 2048]);
for (const size of PNG_SIZES) {
  const png = withOutput(styled, size);
  assert.equal(png.modules, styled.modules);
  assert.equal(png.colors, styled.colors);
  assert.equal(adapter.scanability(png).style.moduleShape, "circle");
  assert.equal(adapter.scanability(png).output.sizePx, size);
  assert.equal(adapter.raster(png.output).sizeMode, "integer-modules");
  assert.equal(withOutput(png, null).output.format, "svg");
}
assert.equal(styled.output.format, "svg");
for (const invalid of [{ shape: "triangle" }, { themeId: "unknown" }, { errorCorrection: "X" },
  { sizePx: 0 }, { sizePx: 513 }, { colors: { ...colors, foreground: "#xyz" } }]) {
  assert.throws(() => createConfig({ ...base, ...invalid }));
}
console.log("Playground configuration and Web options: PASS");

// Exercise the real renderer and analysis API independently of the UI.
const previewResult = renderPreview(styled, adapter, renderStyledQrSvg);
assert.equal(previewResult.svg, renderStyledQrSvg(styled.content, adapter.style(styled)).svg);
assert.equal(renderPreview(createConfig({ ...base, content: "" }), adapter, renderStyledQrSvg).svg, null);
assert.equal(renderPreview(styled, adapter, () => { throw new Error("failed"); }).failed, true);

let calls = 0;
const describe = createChecks(styled, adapter, (...args) => {
  calls++;
  return analyzeStyledQrScanability(...args);
});
const compact = describe(styled.output, false);
assert.equal(compact.state, "Passed");
assert.equal(compact.density, "");
assert.equal(calls, 1);
const expanded = describe(styled.output, true);
assert.equal(expanded.metrics, compact.metrics);
assert.deepEqual(compact.sizes, []);
assert.deepEqual(expanded.sizes.map(entry => entry.size), PNG_SIZES);
assert.ok(expanded.sizes.every(entry => entry.pixels > 0));
assert.ok(expanded.measurements.contrastMargin > 0);
for (const size of PNG_SIZES) {
  assert.equal(describe(withOutput(styled, size).output, true).density, expanded.density);
}
assert.equal(calls, 1 + PNG_SIZES.length);

{
  const config = createConfig({ ...base, minVersion: 20, maxVersion: 20, quietZoneModules: 4, shape: "diamond" });
  for (const mode of ["integer-modules", "fit"]) {
    for (const size of [104, 105, 314, 315]) {
      const options = adapter.scanability(config);
      options.output = new StyledQrExportOptions(size, mode);
      const report = analyzeStyledQrScanability(config.content, options).report;
      const pitch = mode === "fit" ? size / 105 : Math.floor(size / 105);
      assert.equal(report.isRenderable, size >= 105);
      assert.equal(report.measurements.pixelsPerModule, size < 105 ? null : pitch);
      assert.equal(report.warnings.length, 0);
    }
  }
}
console.log("Web raster pitch and renderability boundaries: PASS");
function inspectStyle(input) {
  const config = createConfig({ ...base, ...input });
  return createChecks(config, adapter, analyzeStyledQrScanability)(config.output, true);
}
for (const input of [
  { themeId: "neon" },
  { themeId: "cyber", content: "a".repeat(300), sizePx: 1024 },
  { shape: "diamond", content: "a".repeat(600), sizePx: 512 },
]) {
  const checks = inspectStyle(input);
  assert.equal(checks.state, "Warning");
  assert.match(checks.issues, /Diamond modules/);
  assert.match(checks.details, /do not decode/);
}
assert.doesNotMatch(inspectStyle({ themeId: "neon", shape: "square" }).issues, /Diamond modules/);
for (const [content, state] of [["", "Unavailable"], ["a".repeat(3000), "Error"]]) {
  const checks = inspectStyle({ themeId: "neon", content });
  assert.equal(checks.state, state);
  assert.doesNotMatch(checks.issues, /Diamond modules/);
}
console.log("Diamond scanability guidance: PASS");

{
  const variants = [
    [{ finderOuterShape: "diamond" }, "frame"],
    [{ finderCenterShape: "diamond" }, "center"],
    [{ finderOuterShape: "diamond", finderCenterShape: "diamond" }, "frame and center"],
  ];
  for (const themeId of webThemeIds()) {
    const input = { themeId, shape: "square" };
    for (const [overrides, layer] of variants) {
      const checks = inspectStyle({ ...input, ...overrides });
      assert.equal(checks.state, "Warning", themeId);
      assert.ok(checks.issues.includes("Diamond finder " + layer + ":"), themeId);
      assert.doesNotMatch(checks.issues, /Diamond modules/);
    }
    assert.doesNotMatch(inspectStyle(input).issues, /Diamond finder/);
  }
  const both = inspectStyle({ shape: "diamond", finderOuterShape: "diamond" });
  assert.match(both.issues, /Diamond modules/);
  assert.match(both.issues, /Diamond finder frame:/);
  for (const content of ["", "a".repeat(3000)]) {
    assert.doesNotMatch(inspectStyle({ content, finderCenterShape: "diamond" }).issues, /Diamond finder/);
  }
}
console.log("Diamond finder overrides and reset: PASS");

{
  for (const themeId of ["neon", "cyber"]) {
    for (const sizePx of [null, 256, 1024]) {
      const input = { themeId, sizePx, content: "a".repeat(600) };
      const original = inspectStyle(input);
      assert.match(original.issues, /Try square modules/);
      assert.equal(original.issues.includes("px per module"), sizePx === 256);
      assert.equal(original.details.includes("A larger PNG"), sizePx !== null);
      const square = inspectStyle({ ...input, shape: "square" });
      assert.doesNotMatch(square.issues, /Try square modules/);
      assert.equal(square.state, sizePx === 256 ? "Warning" : "Passed");
    }
  }
  const custom = inspectStyle({ shape: "diamond", moduleScale: 1, finderOuterShape: "diamond" });
  assert.match(custom.issues, /Try square modules/);
  assert.match(custom.issues, /Diamond finder frame:/);
}
console.log("Diamond shape advice independent of PNG resolution: PASS");

{
  const input = { shape: "square", quietZoneModules: 4, sizePx: 256 };
  for (const [minVersion, pixels] of [[40, 1], [20, 2], [15, 3]]) {
    const config = createConfig({ ...base, ...input, minVersion });
    const checks = createChecks(config, adapter, analyzeStyledQrScanability);
    for (const expanded of [false, true]) {
      const small = checks(config.output, expanded);
      assert.equal(small.measurements.pixelsPerModule, pixels);
      assert.equal(small.state, pixels < 3 ? "Warning" : "Passed");
      assert.equal(small.issues.includes("px per module"), pixels < 3);
      assert.equal(small.details.includes("PNG resolution"), pixels < 3);
    }
    for (const size of [1024, null]) {
      assert.equal(checks(withOutput(config, size).output, true).state, "Passed");
    }
  }
  const combined = inspectStyle({ ...input, shape: "diamond", minVersion: 20 });
  assert.match(combined.issues, /Diamond modules/);
  assert.match(combined.issues, /2 px per module/);
  const invalid = inspectStyle({ ...input, quietZoneModules: 150 });
  assert.equal(invalid.state, "Error");
  assert.doesNotMatch(invalid.issues, /px per module/);
}
console.log("PNG resolution guidance and SVG isolation: PASS");

{
  const input = { shape: "square", sizePx: 256, quietZoneModules: 4 };
  for (const [minVersion, size, pitch] of [[20, 512, 4], [40, 1024, 5]]) {
    const config = createConfig({ ...base, ...input, minVersion });
    let analyses = 0;
    const check = createChecks(config, adapter, (...args) => {
      analyses++;
      return analyzeStyledQrScanability(...args);
    });
    const compact = check(config.output, false);
    assert.equal(analyses, 1);
    assert.ok(compact.issues.includes(`Try ${size} px (${pitch} px per module)`));
    const expanded = check(config.output, true);
    assert.equal(expanded.issues, compact.issues);
    assert.equal(expanded.sizes.find(s => s.pixels >= 3).size, size);
    assert.equal(check(withOutput(config, size).output, false).state, "Passed");
  }
  for (const char of ["a", "я"]) {
    const report = inspectStyle({ ...input, content: char.repeat(600) });
    const target = report.sizes.find(s => s.pixels >= 3);
    assert.ok(report.issues.includes(`Try ${target.size} px (${target.pixels} px per module)`));
  }
  const wide = inspectStyle({ ...input, minVersion: 20, quietZoneModules: 40 });
  assert.match(wide.issues, /Try 1024 px/);
  const largest = inspectStyle({ ...input, sizePx: 2048, quietZoneModules: 400 });
  assert.match(largest.issues, /No PNG preset/);
  assert.doesNotMatch(largest.issues, /Try \d+ px/);
}
console.log("PNG size guidance from encoded matrix and quiet zone: PASS");

const low = inspectStyle({ colors: { foreground: "#3eab36" } });
assert.equal(low.state, "Warning");
assert.match(low.issues, /2\.96:1/);
assert.match(low.details, /LOW_CONTRAST/);
assert.doesNotMatch(low.details, /2\.964/);
const borderline = inspectStyle({ colors: { foreground: "#76767f" } });
assert.match(borderline.metrics, /< 4\.50:1/);
assert.match(borderline.issues, /< 4\.50:1/);
const transparent = inspectStyle({ colors: { foregroundAlpha: 128 } });
assert.equal(transparent.state, "Warning");
assert.match(transparent.metrics, /Contrast unavailable/);
assert.match(transparent.details, /CONTRAST_INDETERMINATE_TRANSPARENCY/);
assert.equal(inspectStyle({ quietZoneModules: 2 }).state, "Warning");
const invalidFinder = inspectStyle({ finderOuterColorHex: "#eeeaaa" });
assert.equal(invalidFinder.state, "Error");
assert.match(invalidFinder.details, /InvalidStyle/);
assert.doesNotMatch(invalidFinder.details, /\.\d{3,}:1/);
console.log("Scanability states and contrast formatting: PASS");

const partial = createChecks(styled, adapter, (content, options) => {
  if (options.output?.sizePx === 512) throw new Error("Unavailable size");
  return analyzeStyledQrScanability(content, options);
})(styled.output, true);
assert.equal(partial.metrics, compact.metrics);
assert.equal(partial.sizes.find(entry => entry.size === 512).pixels, undefined);
assert.match(partial.density, /512 px → —/);
assert.match(partial.density, /1024 px → [0-9]+/);

// Control promise completion order in this unit test. The browser covers Canvas output.
const pending = [];
const saved = [];
const exporter = createExporter(
  adapter,
  () => new Promise(resolve => pending.push(resolve)),
  (_, filename) => saved.push(filename),
);
const first = exporter.download(withOutput(styled, 256), previewResult.svg);
assert.equal(await exporter.download(withOutput(styled, 512), previewResult.svg), null);
exporter.invalidate();
const second = exporter.download(withOutput(styled, 1024), previewResult.svg);
pending[0]({ dataUri: "stale" });
assert.equal(await first, null);
assert.deepEqual(saved, []);
assert.equal(await exporter.download(withOutput(styled, 512), previewResult.svg), null);
pending[1]({ dataUri: "current" });
assert.equal((await second).failed, false);
assert.deepEqual(saved, ["styled-qr-1024.png"]);
const failedExport = exporter.download(withOutput(styled, 512), previewResult.svg);
pending[2]({ error: { message: "Canvas unavailable" } });
assert.equal((await failedExport).failed, true);
assert.equal((await exporter.download(styled, previewResult.svg)).failed, false);
assert.equal(saved.at(-1), "styled-qr.svg");
console.log("Playground renderer, exports and scanability: PASS");

const html = await readFile(
  new URL("../../build/docs-site/playground.html", import.meta.url),
  "utf8",
);

const expectedModules = [
  "kotlin_org_jetbrains_kotlin_kotlin_dom_api_compat.mjs",
  "kotlin-kotlin-stdlib.mjs",
  "dalma-qr-dalma-qr-core.mjs",
  "dalma-qr-dalma-qr-web.mjs",
];

for (const fileName of expectedModules) {
  const assembled = await readFile(
    new URL(
      `../../dalma-qr-web/build/packages/js/${fileName}`,
      import.meta.url,
    ),
  );

  const published = await readFile(
    new URL(
      `../../build/docs-site/web/${fileName}`,
      import.meta.url,
    ),
  );

  assert.deepEqual(
    published,
    assembled,
    `Site module differs from assembled package: ${fileName}`,
  );
}

assert.ok(html.includes('from "./playground/main.mjs"'));
assert.ok(html.includes("initPlayground(document)"));

function element(initial = {}) {
  const listeners = new Map();

  return {
    value: "",
    checked: false,
    disabled: false,
    hidden: false,
    textContent: "",
    src: "",

    classList: {
      add() {},
      remove() {},
      toggle() {},
    },

    style: { setProperty() {} },
    children: [],
    replaceChildren() { this.children = []; this.textContent = ""; },
    append(child) { this.children.push(child); },
    addEventListener(name, callback) {
      const previous = listeners.get(name);
      listeners.set(name, previous ? () => { previous(); callback(); } : callback);
    },

    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) {
      if (name === "src") {
        this.src = "";
      }
    },

    dispatch(name) {
      const callback = listeners.get(name);
      assert.ok(callback, `Missing ${name} listener`);
      callback();
    },

    ...initial,
  };
}

// Surfaces are presentation-only. The global reset restores the checked radio.
const surfaces = Array.from(html.matchAll(/<input type="radio" name="surface" value="([^"]+)"( checked)?>/g));
assert.deepEqual(surfaces.map(match => match[1]), ["lavender", "white", "dark", "checkerboard"]);
assert.deepEqual(surfaces.filter(match => match[2]).map(match => match[1]), ["lavender"]);

const initialContent = html.match(/<textarea id="content">([^<]*)<\/textarea>/)?.[1];
assert.equal(initialContent, "https://eugeneponomarev.github.io/dalma-qr/");

const elements = {
  content: element({ value: initialContent }),
  theme: element({ value: "fintech" }),
  shape: element({ value: "" }),
  reset: element(),
  "reset-modules": element(),
  "radius-group": element(),
  "diamond-tip": element(),
  "finder-outer": element(),
  "finder-center": element(),
  "finder-warning": element(),
  "reset-finders": element(),
  patterns: element(),
  "pattern-help": element(),
  zone: element(),
  "zone-value": element(),
  "zone-number": element(),
  "zone-custom": element(),
  "zone-error": element(),
  "zone-warning": element(),
  "min-version": element({ value: "1" }),
  "max-version": element({ value: "40" }),
  ecc: element({ value: "H" }),
  "code-platform": element({ value: "web" }),
  "reset-colors": element(),
  "foreground-reset": element(),
  "foreground-error": element(),
  "foreground-hex": element(),
  "background-reset": element(),
  "background-error": element(),
  "background-hex": element(),
  foreground: element({ value: "#0b3a82" }),
  background: element({ value: "#ffffff" }),
  preview: element({ hidden: true }),
  status: element(),
  "scanability-result": element(),
  "check-state": element(),
  issues: element(),
  metrics: element(),
  checks: element(),
  density: element(),
  measurements: element(),
  output: element(),
  download: element({ disabled: true }),
  "generated-code": element(),
  "code-language": element(),
  "platform-note": element(),
  "copy-code": element(),
  "copy-status": element(),
};

for (const id of ["module-scale", "corner-radius", "foreground-opacity"]) {
  for (const suffix of ["", "-number", "-reset", "-error"]) elements[id + suffix] = element();
}

for (const id of ["finder-outer", "finder-center"]) {
  for (const suffix of ["custom", "hex", "error", "color"]) {
    elements[id + "-" + suffix] = element({ defaultValue: "#112244", value: "#112244" });
  }
  const group = elements[id];
  const inputs = ["", "square", "rounded-square", "circle", "diamond"].map(value => {
    const image = element();
    return {
      value,
      set checked(on) { if (on) group.value = value; },
      nextElementSibling: { querySelector: () => image },
    };
  });
  group.querySelectorAll = () => inputs;
}
for (const id of ["finder-outer", "finder-center", "patterns", "zone", "shape", "ecc", "code-platform", "output"]) {
  elements[id].querySelector = selector => {
    assert.equal(selector, "input:checked");
    return elements[id];
  };
}
const actions = ["", "256", "512", "1024", "2048"].map(value => element({ value }));
elements.download.querySelectorAll = () => actions;

let forceAnalysisFailure = false;
for (const id of [
  "solid-mode", "linear-mode", "paint-mode", "solid-fields", "solid-opacity", "solid-foreground",
  "gradient-options", "directions", "direction-label", "gradient-presets", "reset-gradient",
  "reverse-gradient", "swap-stops", "coords-error",
]) elements[id] = element();
for (const key of ["start", "end"]) {
  for (const suffix of ["", "-hex", "-error", "X", "Y"]) elements["gradient-" + key + suffix] = element();
}
for (const key of "file drop size padding shapes demo choose remove reset thumb name dimensions message selected settings empty budget meter usage advice size-label padding-label radius opacity color hex radius-row radius-label opacity-label opacity-note color-error inherit".split(" ")) {
  elements["logo-" + key] = element();
}
const testDocument = {
  defaultView: { matchMedia: () => ({ matches: true }) },
  createElement: () => element(),
  getElementById(id) { return elements[id]; },
  querySelector(selector) {
    assert.ok(selector.startsWith("#"), `Unexpected selector: ${selector}`);
    const found = elements[selector.slice(1)];
    assert.ok(found, `Unknown element: ${selector}`);
    return found;
  },
};

initPlayground(testDocument, (...args) => {
  if (forceAnalysisFailure) throw new Error("Simulated analysis failure");
  return analyzeStyledQrScanability(...args);
});

function previewSvg() {
  const prefix = "data:image/svg+xml;charset=utf-8,";
  assert.ok(elements.preview.src.startsWith(prefix), "Missing SVG preview");

  return decodeURIComponent(elements.preview.src.slice(prefix.length));
}

function expectedSvg() {
  const options = new StyledQrOptions();

  options.themeId = elements.theme.value;
  options.errorCorrection = elements.ecc.value;

  if (elements.shape.value !== "") {
    options.moduleShape = elements.shape.value;
  }

  if (!elements["foreground-reset"].disabled) options.foregroundHex = elements.foreground.value;
  if (!elements["background-reset"].disabled) options.backgroundHex = elements.background.value;

  const result = renderStyledQrSvg(elements.content.value, options);

  assert.equal(result.error, null, result.error?.message);
  assert.ok(result.svg, "Expected a generated SVG");

  return result.svg;
}

// Initial render and Web example.
assert.equal(elements.preview.hidden, false);
assert.equal(elements.download.disabled, false);
assert.equal(previewSvg(), expectedSvg());
assert.match(elements["generated-code"].textContent, /renderStyledQrSvg/);
assert.match(elements["scanability-result"].textContent, /No errors found/);
assert.match(elements["scanability-result"].textContent, /Minimum contrast:/);
assert.match(elements["scanability-result"].textContent, /Pixels per module: unavailable/);

// Canvas encoding is tested in a browser. Check selection and real diagnostics here.
assert.match(html, /<fieldset id="download"/);
assert.ok(html.includes('aria-label="Download SVG"'));
assert.match(elements.metrics.textContent, /modules .*Contrast/);
assert.doesNotMatch(html, /<details[^>]*id="checks"[^>]*\bopen\b/);
assert.ok(!elements.checks.open);
elements.checks.open = true;
elements.checks.dispatch("toggle");
for (const size of [256, 512, 1024, 2048]) {
  assert.ok(html.includes(`aria-label="Download PNG ${size} by ${size} pixels"`));
  elements.output.value = String(size);
  elements.output.dispatch("change");
  assert.equal(previewSvg(), expectedSvg());
  assert.equal(elements.download.disabled, false);
  const code = elements["generated-code"].textContent;
  assert.ok(code.includes(`new StyledQrExportOptions(${size}, "integer-modules")`));
  assert.ok(code.includes("await renderStyledQrPng(content, output, options)"));
  const analysis = new StyledQrScanabilityOptions();
  analysis.style.themeId = elements.theme.value;
  analysis.style.errorCorrection = elements.ecc.value;
  analysis.output = new StyledQrExportOptions(size, "integer-modules");
  const pixels = analyzeStyledQrScanability(initialContent, analysis).report.measurements.pixelsPerModule;
  assert.ok(pixels > 0);
  assert.ok(elements.density.textContent.includes(`${size} px → ${pixels}`));
  assert.ok(elements["scanability-result"].textContent.split("\n").includes(`Pixels per module: ${pixels}`));
}
elements.output.value = "";
elements.output.dispatch("change");
const groups = elements.measurements.children;
assert.deepEqual(groups.map(group => group.children[0].textContent), ["QR structure", "Contrast", "PNG export"]);
assert.equal(groups[2].children[1].children.length, 4);
assert.ok(elements.checks.open);
elements.checks.open = false;
assert.match(elements["generated-code"].textContent, /renderStyledQrSvg/);
assert.match(elements["scanability-result"].textContent, /Pixels per module: unavailable/);

elements["linear-mode"].checked = true;
elements["paint-mode"].dispatch("change");
assert.equal(elements.directions.children.length, 8);
for (const direction of elements.directions.children) {
  direction.dispatch("click");
  assert.match(previewSvg(), /<linearGradient/);
  assert.match(elements["generated-code"].textContent, /StyledQrGradientOptions/);
}
elements["swap-stops"].dispatch("click");
assert.equal(elements["gradient-start"].value, "#a01476");
elements["reverse-gradient"].dispatch("click");
elements["reset-gradient"].dispatch("click");
assert.equal(elements["gradient-start"].value, "#15329d");
elements["linear-mode"].checked = false;
elements["paint-mode"].dispatch("change");
assert.doesNotMatch(previewSvg(), /<linearGradient/);
console.log("Gradient directions, stops and solid mode: PASS");

// A diagnostics failure must not break the real preview or download.
forceAnalysisFailure = true;
elements.content.dispatch("input");
assert.match(elements["scanability-result"].textContent, /analysis is unavailable/);
assert.equal(elements["check-state"].textContent, "Unavailable");
assert.equal(elements.preview.hidden, false);
assert.equal(elements.download.disabled, false);
forceAnalysisFailure = false;
elements.content.dispatch("input");
assert.match(elements["scanability-result"].textContent, /No errors found/);

// Verify displayed defaults against the bundled engine for every theme.
for (const themeId of webThemeIds()) {
  elements.theme.value = themeId;
  elements.theme.dispatch("change");
  const explicit = new StyledQrOptions();
  explicit.themeId = themeId;
  explicit.errorCorrection = elements.ecc.value;
  explicit.moduleScale = Number(elements["module-scale"].value) / 100;
  explicit.roundedModuleRadiusFraction = Number(elements["corner-radius"].value) / 100;
  const expected = renderStyledQrSvg(initialContent, explicit).svg;
  assert.ok(expected && expected === previewSvg(), themeId);
  explicit.foregroundHex = elements.foreground.value;
  explicit.backgroundHex = elements.background.value;
  assert.equal(renderStyledQrSvg(initialContent, explicit).svg, expected, themeId + " palette");
  explicit.moduleShape = "rounded-square";
  const rounded = renderStyledQrSvg(initialContent, explicit).svg === expected;
  assert.equal(elements["radius-group"].hidden, !rounded, themeId);
  assert.equal(elements["diamond-tip"].hidden, !["neon", "cyber"].includes(themeId));
  assert.doesNotMatch(elements["generated-code"].textContent, /options\.(moduleScale|roundedModuleRadiusFraction)/);
}
elements.theme.value = "fintech";
elements.theme.dispatch("change");
elements["module-scale"].value = "75";
elements["module-scale"].dispatch("input");
const roundedSample = elements["finder-center"].querySelectorAll("input")[2].nextElementSibling.querySelector("img");
const originalSample = roundedSample.src;
elements["corner-radius"].value = "0";
elements["corner-radius"].dispatch("input");
assert.notEqual(roundedSample.src, originalSample);
assert.match(elements["generated-code"].textContent, /options\.roundedModuleRadiusFraction = 0;/);
elements.shape.value = "circle";
elements.shape.dispatch("change");
assert.ok(elements["radius-group"].hidden);
assert.doesNotMatch(elements["generated-code"].textContent, /roundedModuleRadiusFraction/);
elements.shape.value = "";
elements.shape.dispatch("change");
assert.equal(elements["corner-radius"].value, "0");
elements["corner-radius-reset"].dispatch("click");
assert.equal(elements["module-scale"].value, "75");
assert.equal(elements["corner-radius"].value, "22");
elements["module-scale-reset"].dispatch("click");
assert.equal(elements["module-scale"].value, "90");
console.log("Module scale, corner radius and theme defaults: PASS");

// An explicit four-module margin is distinct from inheriting the theme.
for (const zone of ["0", "2", "4", "6", "8", ""]) {
  elements.zone.value = zone;
  elements.zone.dispatch("change");
  const count = zone === "" ? 4 : Number(zone);
  assert.ok(elements["scanability-result"].textContent.includes(`Quiet zone: ${count} modules per side`));
  assert.equal(elements["zone-warning"].hidden, count >= 4);
  const code = elements["generated-code"].textContent;
  if (zone === "") assert.doesNotMatch(code, /options\.quietZoneModules/);
  else assert.ok(code.includes(`options.quietZoneModules = ${count};`));
}
elements.zone.value = "custom";
elements.zone.dispatch("change");
assert.equal(elements["zone-custom"].hidden, false);
const margin = elements["zone-number"];
Object.assign(margin, { value: "3", valueAsNumber: 3, validity: { valid: true } });
margin.dispatch("input");
assert.equal(elements["zone-warning"].hidden, false);
assert.match(elements["generated-code"].textContent, /options\.quietZoneModules = 3;/);
const lastValid = previewSvg();
margin.value = "-1";
margin.validity.valid = false;
margin.dispatch("input");
assert.equal(elements["zone-error"].hidden, false);
assert.equal(previewSvg(), lastValid);
margin.dispatch("blur");
assert.equal(margin.value, "3");
elements.zone.value = "";
elements.zone.dispatch("change");
console.log("Quiet zone presets, custom input and inheritance: PASS");

// Change only the function style. The Web example and preview must agree.
for (const mode of [...patternModes, ""]) {
  elements.patterns.value = mode;
  elements.patterns.dispatch("change");
  const options = new StyledQrOptions();
  options.themeId = elements.theme.value;
  options.errorCorrection = elements.ecc.value;
  if (mode) options.functionPatternStyle = mode;
  assert.equal(previewSvg(), renderStyledQrSvg(initialContent, options).svg);
  const example = elements["generated-code"].textContent;
  if (mode) assert.ok(example.includes(`options.functionPatternStyle = "${mode}";`));
  else assert.doesNotMatch(example, /options\.functionPatternStyle/);
  assert.ok(elements["pattern-help"].textContent);
}
console.log("Function pattern controls and Auto: PASS");

const frame = elements["finder-outer"];
const center = elements["finder-center"];
for (const shape of ["square", "rounded-square", "circle", "diamond", ""]) {
  frame.value = shape;
  center.value = "circle";
  frame.dispatch("change");
  const options = new StyledQrOptions();
  options.themeId = elements.theme.value;
  options.errorCorrection = elements.ecc.value;
  if (shape) options.finderOuterShape = shape;
  options.finderCenterShape = "circle";
  assert.equal(previewSvg(), renderStyledQrSvg(initialContent, options).svg);
  assert.equal(elements["finder-warning"].hidden, shape !== "diamond");
  assert.match(elements["generated-code"].textContent, /finderCenterShape = "circle"/);
}
frame.value = "diamond";
center.value = "rounded-square";
center.dispatch("change");
assert.equal(elements["corner-radius"].value, "35");
assert.match(elements["generated-code"].textContent, /roundedModuleRadiusFraction = 0\.35/);
elements["corner-radius"].value = "0";
elements["corner-radius"].dispatch("input");
assert.match(elements["generated-code"].textContent, /roundedModuleRadiusFraction = 0;/);
elements["corner-radius-reset"].dispatch("click");
assert.equal(elements["corner-radius"].value, "35");
for (const layer of ["outer", "center"]) {
  const toggle = elements["finder-" + layer + "-custom"];
  toggle.checked = true;
  toggle.dispatch("change");
  const hex = elements["finder-" + layer + "-hex"];
  hex.value = layer === "outer" ? "#113366" : "660033";
  hex.dispatch("input");
}
const colored = elements["generated-code"].textContent;
assert.match(colored, /finderOuterColorHex = "#113366"/);
assert.match(colored, /finderCenterColorHex = "#660033"/);
elements["finder-center-hex"].value = "#XYZ";
elements["finder-center-hex"].dispatch("input");
assert.equal(elements["finder-center-error"].hidden, false);
assert.equal(elements["generated-code"].textContent, colored);
elements["finder-outer-custom"].checked = false;
elements["finder-outer-custom"].dispatch("change");
assert.doesNotMatch(elements["generated-code"].textContent, /finderOuterColorHex/);
assert.match(elements["generated-code"].textContent, /finderCenterColorHex/);
elements["reset-finders"].dispatch("click");
assert.equal(elements["corner-radius"].value, "22");
assert.doesNotMatch(elements["generated-code"].textContent, /options\.finder/);
console.log("Finder controls and reset: PASS");

// Auto follows the current theme without emitting an explicit shape.
for (const shape of ["square", "rounded-square", "circle", "diamond", ""]) {
  elements.shape.value = shape;
  elements.shape.dispatch("change");
  const options = new StyledQrOptions();
  options.themeId = elements.theme.value;
  options.errorCorrection = elements.ecc.value;
  assert.equal(elements["diamond-tip"].hidden, shape !== "diamond");
  if (shape) options.moduleShape = shape;
  const expected = renderStyledQrSvg(initialContent, options).svg;
  assert.ok(expected);
  assert.equal(decodeURIComponent(elements.preview.src.split(",")[1]), expected);
  const example = elements["generated-code"].textContent;
  if (shape) assert.ok(example.includes(`options.moduleShape = "${shape}";`));
  else assert.doesNotMatch(example, /options\.moduleShape/);
}
console.log("Module shape choices and Auto: PASS");

const opacity = elements["foreground-opacity"];
for (const [percent, alpha] of [[0, 0], [1, 3], [50, 128], [90, 230], [100, 255]]) {
  opacity.value = String(percent);
  opacity.dispatch("input");
  assert.equal(elements.download.disabled, percent === 0);
  if (percent === 0) assert.equal(elements["check-state"].textContent, "Error");
  const options = new StyledQrOptions();
  options.themeId = elements.theme.value;
  options.errorCorrection = elements.ecc.value;
  options.foregroundAlpha = alpha;
  assert.equal(previewSvg(), renderStyledQrSvg(initialContent, options).svg);
  assert.ok(elements["generated-code"].textContent.includes("foregroundAlpha = " + alpha + ";"));
}
elements["foreground-opacity-reset"].dispatch("click");
assert.doesNotMatch(elements["generated-code"].textContent, /foregroundAlpha/);
opacity.value = "50";
opacity.dispatch("input");
elements["reset-colors"].dispatch("click");
assert.equal(opacity.value, "100");
assert.doesNotMatch(elements["generated-code"].textContent, /foregroundAlpha/);
console.log("Foreground opacity and export guard: PASS");

// Theme, shape, ECC and custom colors must affect the real preview.
elements.theme.value = "aurora";
elements.theme.dispatch("change");

elements.shape.value = "circle";
elements.shape.dispatch("change");

elements.ecc.value = "Q";
elements.ecc.dispatch("change");

elements["foreground-hex"].value = "112244";
elements["foreground-hex"].dispatch("input");
assert.equal(elements.foreground.value, "#112244");
elements.theme.value = "coffee";
elements.theme.dispatch("change");
assert.equal(elements.foreground.value, "#112244");
assert.equal(elements.background.value, "#fff8ee");
assert.equal(previewSvg(), expectedSvg());
const validPreview = previewSvg();
elements["foreground-hex"].value = "12X";
elements["foreground-hex"].dispatch("input");
assert.equal(elements["foreground-error"].hidden, false);
assert.equal(previewSvg(), validPreview);
elements["foreground-hex"].dispatch("blur");
assert.equal(elements["foreground-hex"].value, "#112244");
elements.background.value = "#fffdee";
elements.background.dispatch("input");
elements["foreground-reset"].dispatch("click");
assert.equal(elements.foreground.value, "#4e2d20");
assert.equal(elements.background.value, "#fffdee");
elements["reset-colors"].dispatch("click");
assert.equal(elements.background.value, "#fff8ee");
assert.equal(elements.shape.value, "circle");
assert.doesNotMatch(elements["generated-code"].textContent, /foregroundHex|backgroundHex/);
elements.theme.value = "aurora";
elements.theme.dispatch("change");
console.log("Independent theme colors, validation and resets: PASS");

elements.foreground.value = "#123456";
elements.foreground.dispatch("input");

elements.background.value = "#ffffff";
elements.background.dispatch("input");

assert.equal(elements.foreground.disabled, false);
assert.equal(elements.background.disabled, false);
assert.equal(previewSvg(), expectedSvg());

const webCode = elements["generated-code"].textContent;
assert.ok(webCode.includes('options.themeId = "aurora"'));
assert.ok(webCode.includes('options.moduleShape = "circle"'));
assert.ok(webCode.includes('options.errorCorrection = "Q"'));
assert.ok(webCode.includes('options.foregroundHex = "#123456"'));

// Low contrast is a warning; it does not prevent SVG generation.
elements.theme.value = "minimal";
elements.theme.dispatch("change");
elements.foreground.value = "#eeeeee";
elements.foreground.dispatch("input");
assert.match(elements["scanability-result"].textContent, /LOW_CONTRAST/);
assert.equal(elements["check-state"].textContent, "Warning");
assert.equal(elements.preview.hidden, false);
assert.equal(elements.download.disabled, false);
elements.theme.value = "aurora";
elements.theme.dispatch("change");
elements.foreground.value = "#123456";
elements.foreground.dispatch("input");
assert.doesNotMatch(elements["scanability-result"].textContent, /LOW_CONTRAST/);

// Empty content must clear the preview and disable download.
elements.content.value = "";
elements.content.dispatch("input");

assert.equal(elements.preview.hidden, true);
assert.equal(elements.preview.src, "");
assert.equal(elements.download.disabled, true);
assert.match(elements["scanability-result"].textContent, /Enter content/);
assert.equal(elements["check-state"].textContent, "Unavailable");
assert.doesNotMatch(elements["scanability-result"].textContent, /Minimum contrast/);

function assertCodeUnavailable() {
  assert.equal(elements["generated-code"].textContent, "");
  assert.equal(elements["code-language"].textContent, "");
  assert.equal(elements["copy-code"].disabled, true);
  assert.equal(elements["copy-status"].textContent, "");
  assert.equal(elements.download.disabled, true);
  assert.equal(elements.preview.hidden, true);
}

function checkInvalidPlatforms() {
  const message = elements.status.textContent;
  assert.ok(message);
  for (const platform of platforms) {
    elements["code-platform"].value = platform;
    elements["code-platform"].dispatch("change");
    assertCodeUnavailable();
    assert.equal(elements.status.textContent, message);
  }
}

assertCodeUnavailable();
checkInvalidPlatforms();
elements.content.value = "   ";
elements.content.dispatch("input");
assertCodeUnavailable();

// Restore a valid payload before checking language-specific code and highlighting.
elements.content.value = "https://example.com";
elements.content.dispatch("input");
assert.equal(elements["copy-code"].disabled, false);
const platformCases = [
  ["android", "QrThemes.Aurora"],
  ["android-view", "StyledQrView"],
  ["compose", "StyledQrCode"],
  ["ios", "UIImageView"],
  ["swiftui", "Image(uiImage: image)"],
  ["web", "renderStyledQrSvg"],
  ["typescript", "const options: StyledQrOptions"],
];

function tokenText(token) {
  if (typeof token === "string") return token;
  if (Array.isArray(token)) return token.map(tokenText).join("");
  return tokenText(token.content);
}

for (const [platform, expected] of platformCases) {
  elements["code-platform"].value = platform;
  elements["code-platform"].dispatch("change");
  assert.equal(elements.output.hidden, !["web", "typescript"].includes(platform));
  assert.equal(elements["copy-code"].disabled, false);
  const source = elements["generated-code"].textContent;
  const tokens = tokenizeExample(source, platform);
  assert.equal(tokenText(tokens), source);
  assert.ok(tokens.some(token => token.type === "keyword"), platform);
  if (platform === "android-view") {
    assert.ok(tokens.some(token => token.type === "tag"));
  }

  assert.ok(
    elements["generated-code"].textContent.includes(expected),
    `Missing ${expected} in ${platform} example`,
  );
}

// Both languages must use the same settings without embedding local files.
for (const input of [inherited, painted, tinted]) {
  for (const size of [null, ...PNG_SIZES]) {
    const sample = withOutput(input, size);
    const js = generateExample("web", sample).code;
    const ts = generateExample("typescript", sample).code;
    assert.equal(ts, js
      .replace("const content =", "const content: string =")
      .replace("const options =", "const options: StyledQrOptions =")
      .replace("renderWithLogo(logoDataUri)", "renderWithLogo(logoDataUri: string)"));
    assert.ok(!ts.includes(dataUri));
  }
}
console.log("JavaScript and TypeScript output parity: PASS");

// Copied source must preserve the payload without changing the surrounding code.
const tricky = ' " \\ $QR \\(value) \n\r\t\0😀</script>\u2028\u2029\u202e ';
const escaped = createConfig({ ...base, content: tricky });
for (const platform of platforms) {
  const { code } = generateExample(platform, escaped);
  assert.doesNotMatch(code, /[\u2028\u2029\u202e\0]/u);
  assert.equal(tokenText(tokenizeExample(code, platform)), code);
  if (webPlatforms.includes(platform)) {
    assert.doesNotMatch(code, /<\/script>/i);
    const literal = code.match(/^const content(?:: string)? = (.+);$/m)[1];
    assert.equal(JSON.parse(literal), tricky);
  } else if (swiftPlatforms.includes(platform)) {
    assert.ok(code.includes("\\u{202e}") && code.includes("\\\\(value)"));
    assert.match(generateExample(platform, createConfig({ ...base, content: "\ud800" })).code,
      /invalid Unicode surrogate/);
  } else {
    assert.ok(code.includes("\\u202e") && code.includes("\\$QR"));
  }
}

// Check representative special characters in generated Kotlin.
elements.content.value = 'Цена $5, "QR", \\f\n😀';
elements["code-platform"].value = "compose";
elements.content.dispatch("input");

const kotlinCode = elements["generated-code"].textContent;

assert.ok(kotlinCode.includes("\\$5"), "Kotlin dollar escape is missing");
assert.ok(kotlinCode.includes('\\"QR\\"'), "Kotlin quote escape is missing");
assert.ok(kotlinCode.includes("\\\\f"), "Literal backslash was changed");
assert.ok(kotlinCode.includes("\\n"), "Kotlin newline escape is missing");
assert.ok(
  kotlinCode.includes("\\ud83d\\ude00"),
  "Kotlin supplementary character escapes are missing",
);

assert.equal(elements["copy-code"].disabled, false);
const previousEcc = elements.ecc.value;
elements.ecc.value = "H";
elements.ecc.dispatch("change");
elements.content.value = "a".repeat(3000);
elements.content.dispatch("input");
assert.match(elements.status.textContent, /PayloadTooLong/);
assertCodeUnavailable();
checkInvalidPlatforms();
elements["copy-code"].dispatch("click");
await new Promise(resolve => setTimeout(resolve, 0));
assertCodeUnavailable();
for (const theme of ["minimal", "aurora"]) {
  elements.theme.value = theme;
  elements.theme.dispatch("change");
  assertCodeUnavailable();
}
for (const size of ["512", ""]) {
  elements.output.value = size;
  elements.output.dispatch("change");
  assertCodeUnavailable();
}

// The same content must recover when only the version limit changes.
elements.content.value = "https://example.com/version-limit";
elements.content.dispatch("input");
assert.equal(elements["copy-code"].disabled, false);
elements["max-version"].value = "1";
elements["max-version"].dispatch("change");
assert.match(elements.status.textContent, /PayloadTooLong/);
assertCodeUnavailable();
elements["max-version"].value = "40";
elements["max-version"].dispatch("change");
assert.equal(elements["copy-code"].disabled, false);
assert.equal(elements.download.disabled, false);
assert.match(elements["generated-code"].textContent, /version-limit/);
elements.ecc.value = previousEcc;
elements.ecc.dispatch("change");
elements["code-platform"].value = "compose";
elements["code-platform"].dispatch("change");

// Oversized input should produce an error and remove the previous QR.
elements.content.value = "x".repeat(4000);
elements.content.dispatch("input");

assert.equal(elements.preview.hidden, true);
assert.equal(elements.preview.src, "");
assert.equal(elements.download.disabled, true);
assert.ok(elements.status.textContent.includes("PayloadTooLong"));
assert.match(elements["scanability-result"].textContent, /PayloadTooLong/);
assert.equal(elements["check-state"].textContent, "Error");
assert.doesNotMatch(elements["scanability-result"].textContent, /Minimum contrast/);

assertCodeUnavailable();

// A valid value should recover after the error.
elements.content.value = "https://example.com";
elements.content.dispatch("input");

assert.equal(elements.preview.hidden, false);
assert.equal(elements.download.disabled, false);
assert.equal(previewSvg(), expectedSvg());
assert.match(elements["scanability-result"].textContent, /No errors found/);

assert.equal(elements["copy-code"].disabled, false);
assert.match(elements["generated-code"].textContent, /example\.com/);
console.log("Playground preview and platform checks: PASS");

// Execute the generated ES module against the same local build as the preview.
const parityModuleUrl = new URL("../../build/docs-site/web/dalma-qr-dalma-qr-web.mjs", import.meta.url);
let webParityCount = 0;
for (const [themeId] of themeParityCases) {
  const custom = { gradient: asymmetricGradient, moduleScale: 0.73, quietZoneModules: 6 };
  for (const [variant, overrides] of [
    ["default", {}], ["custom", custom], ["logo", { ...custom, logo: tintedLogo }],
  ]) {
    const label = themeId + "/" + variant;
    const config = createConfig({ content: stamped.content, themeId, errorCorrection: "H", ...overrides });
    const preview = renderPreview(config, adapter, renderStyledQrSvg);
    assert.ok(preview.svg?.includes("<svg"), label + ": " + preview.message);
    const { code } = generateExample("web", config);
    assert.ok(code.includes('from "dalma-qr"'), label);
    // Keep console output local to each example, including asynchronous logo calls.
    const source = [
      "export const output = [];",
      "const console = { log: value => output.push(value), error: (...args) => { throw Error(args.join(' ')); } };",
      code.replace('from "dalma-qr"', () => "from " + JSON.stringify(parityModuleUrl.href)),
    ].join("\n");
    const example = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
    if (config.logo) {
      const result = await example.renderWithLogo(config.logo.dataUri);
      assert.equal(result.svg, preview.svg, label + " return value");
    }
    assert.deepEqual(example.output, [preview.svg], label + " console output");
    webParityCount++;
  }
}
assert.equal(webParityCount, 21);
console.log("Builder and generated JavaScript SVG parity: PASS (" + webParityCount + ")");

if (process.argv.includes("--emit-kotlin")) {
  // Generate a real example with non-default settings and characters
  // that require escaping in Kotlin.
  elements.content.value = 'Привет, $QR "example" \\path\n😀';
  elements.theme.value = "aurora";
  elements.shape.value = "rounded-square";
  opacity.value = "90";
  opacity.dispatch("input");
  frame.value = finderOverrides.finderOuterShape;
  center.value = finderOverrides.finderCenterShape;
  elements["finder-outer-custom"].checked = true;
  elements["finder-center-custom"].checked = true;
  elements["finder-outer-color"].value = finderOverrides.finderOuterColorHex;
  elements["finder-center-color"].value = finderOverrides.finderCenterColorHex;
  elements.patterns.value = "preserve-finders-and-alignment";
  elements["module-scale"].value = "77";
  elements["module-scale"].dispatch("input");
  elements["corner-radius"].value = "35";
  elements["corner-radius"].dispatch("input");
  elements.zone.value = "6";
  elements.zone.dispatch("change");
  elements.ecc.value = "Q";

  elements.foreground.value = "#123456";
  elements.foreground.dispatch("input");
  elements.background.value = "#ffffff";
  elements.background.dispatch("input");

  elements["code-platform"].value = "android";
  elements.content.dispatch("input");

  const generatedKotlin = elements["generated-code"].textContent;

  assert.ok(generatedKotlin.includes("QrThemes.Aurora"));
  assert.ok(generatedKotlin.includes("QrModuleShape.RoundedSquare"));
  assert.ok(generatedKotlin.includes("QrErrorCorrectionLevel.Q"));

  const fixtureDirectory = new URL(
    "../../tools/gallery-generator/build/generated/playground-tests/",
    import.meta.url,
  );

  await mkdir(fixtureDirectory, { recursive: true });

  assert.match(generatedKotlin, /^fun renderQr\(\): String\? \{/m);

  // Compare the exact UTF-8 SVG from Builder with the unmodified Kotlin example.
  const { createHash } = await import("node:crypto");
  let parityCount = 0;
  for (const [themeId, name] of themeParityCases) {
    for (const [variant, overrides] of [
      ["Default", {}],
      ["Custom", { gradient: asymmetricGradient, moduleScale: 0.73, quietZoneModules: 6 }],
    ]) {
      const config = createConfig({
        content: "https://eugeneponomarev.github.io/dalma-qr/",
        themeId, errorCorrection: "H", ...overrides,
      });
      const preview = renderPreview(config, adapter, renderStyledQrSvg);
      const id = name + variant;
      assert.ok(preview.svg?.includes("<svg"), id + ": " + preview.message);
      const expected = createHash("sha256").update(preview.svg, "utf8").digest("hex");
      const source = [
        "package playground.generated.parity." + id.toLowerCase(),
        "",
        generateExample("android", config).code,
        "",
        "class SvgParity" + id + "Test {",
        "    @kotlin.test.Test",
        "    fun matchesBuilderSvg() {",
        "        val svg = kotlin.test.assertNotNull(renderQr())",
        '        val digest = java.security.MessageDigest.getInstance("SHA-256")',
        "        val actual = java.util.HexFormat.of().formatHex(digest.digest(svg.encodeToByteArray()))",
        '        kotlin.test.assertEquals("' + expected + '", actual, "Builder vs JVM: ' + id + '")',
        "    }",
        "}",
        "",
      ].join("\n");
      await writeFile(new URL("SvgParity" + id + "Test.kt", fixtureDirectory), source);
      parityCount++;
    }
  }
  assert.equal(parityCount, 14);
  console.log("Generated Builder/JVM SVG parity tests:", parityCount);

  const fixture = [
    "package playground.generated",
    "",
    generatedKotlin,
    "",
    generateExample("android", tinted).code.split("\n\n").slice(1).join("\n\n"),
    "",
    "class GeneratedPlaygroundKotlinTest {",
    "    @kotlin.test.Test",
    "    fun generatedLogoIsEmbedded() {",
    '        val uri = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="',
    "        val image = kotlin.test.assertNotNull(renderWithLogo(uri))",
    "        kotlin.test.assertTrue(image.contains(uri))",
    "    }",
    "",
    "    @kotlin.test.Test",
    "    fun generatedExampleProducesSvg() {",
    "        val style = makeQrStyle()",
    "        val svg = renderQr()",
    "",
    "        kotlin.test.assertEquals(QrFunctionPatternStyle.PreserveFindersAndAlignment, style.functionPatternStyle)",
    "        kotlin.test.assertEquals(230, style.foreground.alpha)",
    "        val finders = style.finderPatternAppearance",
    "        kotlin.test.assertEquals(QrFinderPatternLayerShape.RoundedSquare, finders.outerShape)",
    "        kotlin.test.assertEquals(QrFinderPatternLayerShape.Circle, finders.centerShape)",
    "        kotlin.test.assertEquals(0.77, style.moduleScale)",
    "        kotlin.test.assertEquals(0.35, style.roundedModuleRadiusFraction)",
    "        kotlin.test.assertEquals(6, style.quietZoneModules)",
    "        val actualSvg = kotlin.test.assertNotNull(svg)",
    '        kotlin.test.assertTrue(actualSvg.startsWith("<svg"))',
    "    }",
    "}",
    "",
  ].join("\n");

  await writeFile(
    new URL("GeneratedPlaygroundKotlinTest.kt", fixtureDirectory),
    fixture,
    "utf8",
  );
  elements["code-platform"].value = "compose";
  elements["code-platform"].dispatch("change");

  const generatedCompose = elements["generated-code"].textContent;

  assert.ok(
    generatedCompose.includes("fun QrExample()"),
    "Generated Compose function is missing",
  );
  assert.ok(
    generatedCompose.includes("QrThemes.Aurora"),
    "Generated Compose theme is missing",
  );
  assert.ok(
    generatedCompose.includes("QrModuleShape.RoundedSquare"),
    "Generated Compose shape is missing",
  );

  const composeFixtureDirectory = new URL(
    "../../dalma-qr-compose/build/generated/playground-tests/",
    import.meta.url,
  );

  await mkdir(composeFixtureDirectory, { recursive: true });

  await writeFile(
    new URL("GeneratedPlaygroundCompose.kt", composeFixtureDirectory),
    [
      "package playground.generated",
      "",
      generatedCompose,
      generateExample("compose", tinted).code.split("\n\n").slice(1).join("\n\n"),
      "",
    ].join("\n"),
    "utf8",
  );
  elements["code-platform"].value = "android-view";
  elements["code-platform"].dispatch("change");

  const generatedView = elements["generated-code"].textContent;
  const activityMarker = "// In your Activity, after setContentView(...):";
  const activityStart = generatedView.indexOf(activityMarker);

  assert.ok(activityStart > 0, "Generated Activity section is missing");

  const xml = generatedView.slice(0, activityStart).trim();
  const activityBody = generatedView.slice(activityStart).trim();

  assert.ok(
    xml.includes("io.github.eugeneponomarev.dalmaqr.android.StyledQrView"),
    "Generated XML view is missing",
  );
  assert.ok(
    activityBody.includes("qrView.setQrCode("),
    "Generated View configuration is missing",
  );

  const indentedActivityBody = activityBody
    .split("\n")
    .map((line) => line === "" ? "" : `        ${line}`)
    .join("\n");

  const xmlBase64 = Buffer.from(xml, "utf8").toString("base64");

  const viewFixtureDirectory = new URL(
    "../../dalma-qr-android-view/build/generated/playground-tests/",
    import.meta.url,
  );

  await mkdir(viewFixtureDirectory, { recursive: true });

  const boundedConfig = { ...tinted, minVersion: 10, maxVersion: 10 };
  await writeFile(
    new URL("GeneratedBoundedCompose.kt", composeFixtureDirectory),
    "package playground.bounded\n\n" + generateExample("compose", boundedConfig).code + "\n",
    "utf8",
  );

  const viewFixture = [
    "package playground.generated",
    "",
    "import android.app.Activity",
    "import io.github.eugeneponomarev.dalmaqr.android.StyledQrView",
    "import io.github.eugeneponomarev.dalmaqr.core.QrErrorCorrectionLevel",
    "import io.github.eugeneponomarev.dalmaqr.render.QrFinderPatternLayerShape",
    "import io.github.eugeneponomarev.dalmaqr.render.QrFunctionPatternStyle",
    "import io.github.eugeneponomarev.dalmaqr.render.QrModuleShape",
    "import io.github.eugeneponomarev.dalmaqr.render.QrStyleConfiguration",
    "import io.github.eugeneponomarev.dalmaqr.theme.QrThemes",
    "import javax.xml.parsers.DocumentBuilderFactory",
    "import org.xml.sax.InputSource",
    "import java.io.StringReader",
    "",
    "// A test-only ID: the generated XML is checked separately below.",
    "private object R {",
    "    object id {",
    "        const val qrView: Int = 1",
    "    }",
    "}",
    "",
    "class BoundedViewActivityFixture : Activity() {",
    generateExample("android-view", boundedConfig).code.split(activityMarker)[1]
      .split("\n").map(line => line ? "    " + line : "").join("\n"),
    "}",
    "class GeneratedViewActivityFixture : Activity() {",
    "    fun configureGeneratedView() {",
    indentedActivityBody,
    "    }",
    generateExample("android-view", tinted).code.split(activityMarker)[1]
      .split("\n").map(line => line ? "    " + line : "").join("\n"),
    "}",
    "",
    "class GeneratedViewXmlTest {",
    "    @kotlin.test.Test",
    "    fun generatedXmlIsWellFormed() {",
    `        val bytes = java.util.Base64.getDecoder().decode("${xmlBase64}")`,
    "        val xml = bytes.toString(Charsets.UTF_8)",
    "        val factory = DocumentBuilderFactory.newInstance().apply {",
    "            isNamespaceAware = true",
    '            setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)',
    "        }",
    "        val document = factory.newDocumentBuilder().parse(",
    "            InputSource(StringReader(xml)),",
    "        )",
    "        kotlin.test.assertEquals(",
    '            "io.github.eugeneponomarev.dalmaqr.android.StyledQrView",',
    "            document.documentElement.tagName,",
    "        )",
    "        kotlin.test.assertEquals(",
    '            "@+id/qrView",',
    "            document.documentElement.getAttributeNS(",
    '                "http://schemas.android.com/apk/res/android",',
    '                "id",',
    "            ),",
    "        )",
    "    }",
    "}",
    "",
  ].join("\n");

  await writeFile(
    new URL("GeneratedPlaygroundViewTest.kt", viewFixtureDirectory),
    viewFixture,
    "utf8",
  );

  console.log("Generated Android View fixture: PASS");
  console.log("Generated Compose fixture: PASS");
elements["code-platform"].value = "ios";
elements["code-platform"].dispatch("change");

const generatedSwift = elements["generated-code"].textContent;

assert.ok(
  generatedSwift.includes("func makeQrImage()"),
  "Generated Swift function is missing",
);
assert.ok(
  generatedSwift.includes("QrStyleConfiguration.companion.fromStyle"),
  "Generated Swift theme configuration is missing",
);

for (const sample of [inherited, painted, tinted, boundedConfig, { ...inherited, minVersion: 5 }]) {
  const ui = generateExample("ios", sample).code;
  const swiftUI = generateExample("swiftui", sample).code;
  assert.equal(swiftUI.split("struct QrCodeView")[0], "import SwiftUI\n" + ui.split("func showQr")[0]);
  assert.ok(!swiftUI.includes(dataUri));
  assert.ok(!ui.includes("import SwiftUI"));
}

// Type-check all exported enum cases in the existing Swift CI fixture.
const swiftUIView = generateExample("swiftui", tinted).code;
function swiftRenderer(config) {
  const code = generateExample("ios", config).code;
  return code.slice(code.indexOf("@MainActor"), code.lastIndexOf("@MainActor")).trimEnd();
}
const extraSwift = ["match-data-modules", "preserve-all"].map(mode => {
  const config = createConfig({ ...patternInput, functionPatternStyle: mode });
  return swiftRenderer(config).replace("func makeQrImage()", `func makeQrImage${patternNames[mode]}()`);
});

const swiftFixtureDirectory = new URL(
  "../../tools/gallery-generator/build/generated/playground-swift/",
  import.meta.url,
);

await mkdir(swiftFixtureDirectory, { recursive: true });

await writeFile(
  new URL("GeneratedPlayground.swift", swiftFixtureDirectory),
  ["import SwiftUI", generatedSwift,
    swiftUIView.slice(swiftUIView.lastIndexOf("@MainActor")),
    ...extraSwift,
    swiftRenderer(tinted),
    swiftRenderer(boundedConfig).replace("func makeQrImage(", "func makeBoundedLogoQrImage("),
    swiftRenderer({ ...inherited, minVersion: 5 }).replace("func makeQrImage(", "func makeBoundedQrImage("),
    swiftRenderer(painted).replace("func makeQrImage()", "func makeGradientQrImage()"),
  ].join("\n\n") + "\n",
  "utf8",
);

console.log("Generated Swift fixture: PASS");
  console.log("Generated Kotlin fixture: PASS");
}

{
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "..", "..");
  const highlightPath = path.join(root, "docs", "site", "playground", "highlight.mjs");
  const docsPath = path.join(root, "docs", "site", "playground", "docs.mjs");
  const mod = await import(pathToFileURL(highlightPath).href);

  // highlightExample mutates a DOM element: (codeElement, platform) => void
  if (typeof mod.highlightExample !== "function" || mod.highlightExample.length !== 2) {
    throw new Error("contract: highlight.mjs must export highlightExample(codeElement, platform)");
  }
  if (typeof mod.tokenizeExample !== "function") {
    throw new Error("contract: highlight.mjs must export tokenizeExample(source, platform)");
  }
  const samples = { android: 'val name = "qr"', ios: 'let name = "qr"', web: 'const name = "qr";' };
  for (const platform of ["android", "ios", "web"]) {
    const tokens = mod.tokenizeExample(samples[platform], platform);
    if (tokens == null || (Array.isArray(tokens) && tokens.length === 0)) {
      throw new Error("contract: tokenizeExample must produce tokens for " + platform);
    }
  }
  const docsSrc = fs.readFileSync(docsPath, "utf8");
  if (!docsSrc.includes("highlightExample(code, platform)")) {
    throw new Error("contract: docs.mjs must call highlightExample(code, platform) with the element");
  }
  for (const platform of ["android", "ios", "web"]) {
    if (!docsSrc.includes(platform)) throw new Error("contract: docs.mjs must map to platform " + platform);
  }
  console.log("docs.mjs <-> highlightExample contract: OK");
}

// --- open-in-builder presets contract (PR D) ---
{
  const { PRESETS } = await import("../../build/docs-site/playground/presets.mjs");
  for (const p of Object.values(PRESETS)) assert.equal(parseSettings(JSON.stringify(p)).version, 1);
  assert.equal(parseSettings(JSON.stringify(PRESETS["preserve-all"])).style.selected.patterns, "preserve-all");
  assert.equal(parseSettings(JSON.stringify(PRESETS["quiet-zone-0"])).style.selected.zone, "0");
  assert.equal(parseSettings(JSON.stringify(PRESETS["low-contrast"])).style.colors.fg, "#9a9aa3");
  assert.equal(parseSettings(JSON.stringify(PRESETS["logo-safe"])).builtinLogo, "dalma");
  const safety = await readFile(new URL("../../build/docs-site/safety.html", import.meta.url), "utf8");
  const names = [...safety.matchAll(/#preset=([a-z0-9-]+)/g)].map(m => m[1]);
  assert.ok(names.length > 0 && names.every(n => PRESETS[n]));
  const settingsSrc = await readFile(new URL("../../docs/site/playground/settings.mjs", import.meta.url), "utf8");
  assert.ok(settingsSrc.includes("#preset=") && settingsSrc.includes("PRESETS"));
  assert.ok(settingsSrc.includes("#theme=") && settingsSrc.includes("#style=") && settingsSrc.includes("#story"));
  console.log("open-in-builder presets contract: OK");
}

// --- interactive contrast demo contract (PR E) ---
{
  const fs = await import("node:fs");
  const demoSrc = fs.readFileSync(new URL("../../docs/site/playground/safety-demo.mjs", import.meta.url), "utf8");
  for (const needle of ["../web/dalma-qr-dalma-qr-web.mjs", "renderStyledQrSvg", "analyzeStyledQrScanability", "LOW_CONTRAST", "contrast-demo"]) {
    assert.ok(demoSrc.includes(needle), "safety-demo.mjs missing " + needle);
  }
  const url = "https://eugeneponomarev.github.io/dalma-qr/";
  const a = new StyledQrScanabilityOptions();
  a.style.themeId = "minimal"; a.style.backgroundHex = "#ffffff";
  a.output = new StyledQrExportOptions(220, "integer-modules");
  a.style.foregroundHex = "#9a9aa3";
  const low = analyzeStyledQrScanability(url, a);
  assert.ok(low.report && low.report.warnings.some(w => w.code === "LOW_CONTRAST"), "expected LOW_CONTRAST for light fg");
  a.style.foregroundHex = "#15151b";
  const ok = analyzeStyledQrScanability(url, a);
  assert.ok(ok.report && !ok.report.warnings.some(w => w.code === "LOW_CONTRAST"), "expected no LOW_CONTRAST for dark fg");
  const safety = fs.readFileSync(new URL("../../build/docs-site/safety.html", import.meta.url), "utf8");
  assert.ok(safety.includes('id="contrast-demo"') && safety.includes("playground/safety-demo.mjs"));
  console.log("interactive contrast demo contract: OK");
}
