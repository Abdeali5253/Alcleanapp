import { spawnSync } from "node:child_process";
import path from "node:path";

const [brand, command, platform] = process.argv.slice(2);
if (brand !== "albizco" || !["add", "sync", "open"].includes(command) || !["android", "ios"].includes(platform)) {
  console.error("Usage: node scripts/capacitor-brand.mjs albizco <add|sync|open> <android|ios>");
  process.exit(2);
}

const executable = path.resolve("node_modules", ".bin", process.platform === "win32" ? "cap.cmd" : "cap");
const result = spawnSync(executable, [command, platform], {
  cwd: process.cwd(),
  env: { ...process.env, CAPACITOR_APP_BRAND: brand },
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
