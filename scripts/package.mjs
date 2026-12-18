import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync, strToU8 } from "fflate";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const downloads = resolve(root, "public/downloads");
mkdirSync(downloads, { recursive: true });
const extension = {};
for (const file of readdirSync(resolve(root, "extension")))
  extension["startitup-extension/" + file] = new Uint8Array(
    readFileSync(resolve(root, "extension", file)),
  );
writeFileSync(
  resolve(downloads, "startitup-extension.zip"),
  zipSync(extension, { level: 6 }),
);
const excluded = new Set([
  ".git",
  "node_modules",
  "data",
  "dist",
  "work",
  "test-results",
  "playwright-report",
]);
const source = {};
function collect(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      excluded.has(entry.name) ||
      entry.name === "startitup-source.zip" ||
      entry.name === ".env" ||
      entry.isSymbolicLink()
    )
      continue;
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) collect(path);
    else
      source["startitUP/" + relative(root, path).split(sep).join("/")] =
        new Uint8Array(readFileSync(path));
  }
}
collect(root);
writeFileSync(
  resolve(downloads, "startitup-source.zip"),
  zipSync(source, { level: 6 }),
);
console.log(
  `Packaged ${Object.keys(source).length} source files and the capture extension.`,
);
