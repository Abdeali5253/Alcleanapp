import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageFile = resolve(frontend, "ios/App/CapApp-SPM/Package.swift");
const source = readFileSync(packageFile, "utf8");
// Windows Capacitor sync emits backslashes in Swift string literals.
const normalized = source.replace(/path: "([^"\n]+)"/g,
  (_match, path) => `path: "${path.replaceAll("\\", "/")}"`);
if (normalized !== source) writeFileSync(packageFile, normalized);

console.log("iOS Swift package paths are relative and portable.");
