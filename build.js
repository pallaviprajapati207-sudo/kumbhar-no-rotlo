import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const sourceDir = path.join(projectDir, "website");
const outputDir = path.join(projectDir, "dist");

if (!fs.existsSync(path.join(sourceDir, "index.html"))) {
  throw new Error("The website source directory must contain index.html.");
}

fs.rmSync(outputDir, { recursive: true, force: true });
fs.cpSync(sourceDir, outputDir, {
  recursive: true,
  filter: (source) => path.resolve(source) !== path.join(sourceDir, "server.js"),
});

const references = [];
const html = fs.readFileSync(path.join(outputDir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(outputDir, "styles.css"), "utf8");
const app = fs.readFileSync(path.join(outputDir, "app.js"), "utf8");
const menuData = fs.readFileSync(path.join(outputDir, "menu-data.js"), "utf8");

for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
  references.push({ file: "index.html", value: match[1] });
}

for (const match of css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) {
  references.push({ file: "styles.css", value: match[2] });
}

for (const match of app.matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
  references.push({ file: "app.js", value: match[1] });
}

for (const source of [html, app, menuData]) {
  for (const match of source.matchAll(/["'](\/?assets\/[^"']+)["']/g)) {
    references.push({ file: "restaurant assets", value: match[1] });
  }
}

const missingReferences = new Set();
for (const { file, value } of references) {
  if (!value || value.startsWith("#") || /^(?:[a-z]+:|\/\/)/i.test(value)) {
    continue;
  }

  const pathname = decodeURIComponent(value.split(/[?#]/, 1)[0]);
  const target = path.resolve(outputDir, pathname.replace(/^[/\\]+/, ""));
  const relativeTarget = path.relative(outputDir, target);

  if (
    relativeTarget.startsWith("..") ||
    path.isAbsolute(relativeTarget) ||
    !fs.existsSync(target)
  ) {
    missingReferences.add(`${file}: ${value}`);
  }
}

if (missingReferences.size > 0) {
  throw new Error(
    `Missing local files in production output:\n${[...missingReferences]
      .map((reference) => `- ${reference}`)
      .join("\n")}`
  );
}

const copiedFiles = [];
function countFiles(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      countFiles(entryPath);
    } else {
      copiedFiles.push(path.relative(outputDir, entryPath));
    }
  }
}

countFiles(outputDir);
console.log(
  `Production site built in dist/ (${copiedFiles.length} files; all local references resolved).`
);
