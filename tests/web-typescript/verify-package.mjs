import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createConfig, PNG_SIZES } from "../../docs/site/playground/config.mjs";
import { generateExample } from "../../docs/site/playground/codegen/index.mjs";

function writePlaygroundExamples(directory) {
  for (const sizePx of [null, ...PNG_SIZES]) {
    for (const withLogo of [false, true]) {
      const config = createConfig({
        content: 'Dalma QR "Привет" 🌍\n$5',
        themeId: "fintech",
        errorCorrection: "H",
        sizePx,
        gradient: withLogo ? {
          startColor: "#15329d", endColor: "#a01476", startX: 0, startY: 0, endX: 1, endY: 1,
        } : null,
        logo: withLogo ? {
          dataUri: "data:image/png;base64," + readFileSync(join(root, "docs/site/playground/logo.png")).toString("base64"),
          sizeFraction: 0.16, paddingFraction: 0.02, backgroundShape: "rounded-square",
          backgroundHex: "#ffffff", backgroundAlpha: 255, cornerRadiusFraction: 0.18,
        } : null,
      });
      const name = `playground-${sizePx ?? "svg"}${withLogo ? "-logo" : ""}.mts`;
      writeFileSync(join(directory, name), generateExample("typescript", config).code, "utf8");
    }
  }
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const source = fileURLToPath(new URL("./", import.meta.url));
const assembled = join(root, "dalma-qr-web/build/packages/js");

let workspace;

function archivesIn(directory, expectedName) {
  const result = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;

    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      result.push(...archivesIn(path, expectedName));
    } else if (entry.isFile() && entry.name === expectedName) {
      result.push(path);
    }
  }

  return result;
}

function runNode(args, cwd) {
  execFileSync(process.execPath, args, {
    cwd,
    stdio: "inherit",
  });
}

try {
  const npmCli = process.env.npm_execpath;

  if (!npmCli || !existsSync(npmCli)) {
    throw new Error(
      "Run this check with: npm --prefix tests/web-typescript test",
    );
  }

  const expected = JSON.parse(
    readFileSync(join(assembled, "package.json"), "utf8"),
  );

  if (expected.name !== "dalma-qr") {
    throw new Error("Unexpected npm package name: " + expected.name);
  }

  const expectedName = "dalma-qr-" + expected.version + ".tgz";

  const candidates = process.argv[2]
    ? [resolve(root, process.argv[2])]
    : archivesIn(join(root, "dalma-qr-web/build"), expectedName).sort(
        (a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs,
      );

  const archive = candidates[0];

  if (!archive || !existsSync(archive)) {
    throw new Error(
      "Run :dalma-qr-web:packJsPackage first; npm archive was not found",
    );
  }

  workspace = mkdtempSync(join(tmpdir(), "styled-qr-ts-"));

  console.log("Checking archive: " + archive);
  console.log("Consumer workspace: " + workspace);

  copyFileSync(
    join(source, "consumer.mts"),
    join(workspace, "consumer.mts"),
  );
  copyFileSync(
    join(source, "tsconfig.json"),
    join(workspace, "tsconfig.json"),
  );
  copyFileSync(
    join(root, "tests/fixtures/qr-parity.json"),
    join(workspace, "qr-parity.json"),
  );

  writeFileSync(
    join(workspace, "package.json"),
    JSON.stringify(
      {
        name: "styled-qr-packed-consumer",
        private: true,
        type: "module",
      },
      null,
      2,
    ),
  );

  runNode(
    [
      npmCli,
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--save-exact",
      "typescript@5.9.3",
      archive,
    ],
    workspace,
  );

  writePlaygroundExamples(workspace);

  const installed = join(
    workspace,
    "node_modules/dalma-qr",
  );

  const actual = JSON.parse(
    readFileSync(join(installed, "package.json"), "utf8"),
  );

  for (const field of ["name", "version", "main", "types"]) {
    if (actual[field] !== expected[field]) {
      throw new Error(
        "Installed package metadata differs: " + field,
      );
    }
  }

  const readme = readFileSync(join(installed, "README.md"), "utf8");
  const template = readFileSync(join(root, "docs/templates/npm-README.md.template"), "utf8");
  if (readme.replaceAll("\r\n", "\n") !== template.replaceAll("{{VERSION_NAME}}", actual.version).replaceAll("\r\n", "\n")) {
    throw new Error("Packed npm README differs from its versioned template");
  }
  if (!readme.includes("npm install dalma-qr@" + actual.version) || /jitpack/i.test(readme)) {
    throw new Error("Invalid npm README installation or badge");
  }
  for (const match of readme.matchAll(/\]\(([^)]+)\)/g)) {
    if (!match[1].startsWith("https://")) {
      throw new Error("Non-absolute README link: " + match[1]);
    }
  }
  const examples = [...readme.matchAll(/```(javascript|typescript)\r?\n([\s\S]*?)```/g)];
  if (examples.filter(m => m[1] === "javascript").length !== 1 ||
      examples.filter(m => m[1] === "typescript").length !== 2) {
    throw new Error("Unexpected npm README example count");
  }
  for (const [index, example] of examples.entries()) {
    const extension = example[1] === "javascript" ? "mjs" : "mts";
    const name = `readme-${index}.${extension}`;
    writeFileSync(join(workspace, name), example[2], "utf8");
    if (extension === "mjs") runNode([join(workspace, name)], workspace);
    else {
      runNode([join(workspace, "node_modules/typescript/bin/tsc"), "--strict", "--target", "ES2022", "--module", "NodeNext", "--outDir", "readme-dist", name], workspace);
      runNode([join(workspace, "readme-dist", `readme-${index}.mjs`)], workspace);
    }
  }
  console.log("Packed npm README and executable examples: PASS");

  for (const entry of readdirSync(assembled, { withFileTypes: true })) {
    if (!entry.isFile()) continue;

    const name = entry.name;

    if (
      !name.endsWith(".mjs") &&
      !name.endsWith(".d.mts") &&
      !name.endsWith(".map")
    ) {
      continue;
    }

    const expectedBytes = readFileSync(join(assembled, name));
    const actualBytes = readFileSync(join(installed, name));

    if (!expectedBytes.equals(actualBytes)) {
      throw new Error(
        "Archive differs from the assembled package: " + name,
      );
    }
  }

  runNode(
    [
      join(workspace, "node_modules/typescript/bin/tsc"),
      "-p",
      "tsconfig.json",
    ],
    workspace,
  );

  console.log("Generated Playground TypeScript examples: PASS");
  runNode([join(workspace, "dist/consumer.mjs")], workspace);

  rmSync(workspace, { recursive: true, force: true });

  console.log("Packed TypeScript consumer: PASS");
} catch (error) {
  console.error(
    error instanceof Error ? error.message : String(error),
  );

  if (workspace) {
    console.error("Failed consumer preserved at: " + workspace);
  }

  process.exitCode = 1;
}