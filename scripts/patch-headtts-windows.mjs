import fs from "node:fs";
import path from "node:path";

const packagePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve("package.json");

if (!fs.existsSync(packagePath)) {
  console.error(`[HeadTTS] package.json not found: ${packagePath}`);
  process.exit(1);
}

let pkg;
try {
  pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
} catch (error) {
  console.error(`[HeadTTS] Could not parse package.json: ${error.message}`);
  process.exit(1);
}

pkg.scripts ??= {};
const current = String(pkg.scripts.postinstall ?? "");
const unixMkdir = /mkdir\s+-p(?:\s+-m\s+\d+)?/i.test(current);

if (unixMkdir) {
  // The upstream postinstall uses POSIX mkdir flags (-p and -m), which fail
  // when npm executes lifecycle scripts through cmd.exe on Windows.
  pkg.scripts.postinstall =
    `node -e "require('fs').mkdirSync('./node_modules/@huggingface/transformers/.cache', { recursive: true })"`;
  fs.writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
  console.log("[HeadTTS] Replaced POSIX mkdir postinstall with cross-platform Node.js fs.mkdirSync.");
} else if (current.includes("node_modules/@huggingface/transformers/.cache")) {
  console.log("[HeadTTS] Postinstall already uses a compatible cache-directory command; no change needed.");
} else if (!current) {
  console.log("[HeadTTS] No postinstall script found; no Windows patch needed.");
} else {
  console.warn(`[HeadTTS] Existing postinstall script was not recognized; leaving it unchanged: ${current}`);
}
