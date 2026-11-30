"use strict";

// Builds the deployable artefact in dist/app: runtime files only, production dependencies only.
// Usage: npm run build            (runs npm test first; aborts if it fails)
//        node scripts/build/build.js --skip-tests
// Node built-ins only. Never touches data/.

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const distDir = path.join(root, "dist");
const appDir = path.join(distDir, "app");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(cmd, args, cwd) {
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) throw new Error(`Command failed (exit ${res.status}): ${cmd} ${args.join(" ")}`);
}

function gitCommit() {
  const res = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" });
  return res.status === 0 ? res.stdout.trim() : null;
}

function main() {
  if (!process.argv.includes("--skip-tests")) {
    console.log("==> npm test");
    run(npm, ["test"], root);
  }

  console.log("==> cleaning dist/");
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(appDir, { recursive: true });

  console.log("==> copying runtime files");
  for (const dir of ["src", "public"]) fs.cpSync(path.join(root, dir), path.join(appDir, dir), { recursive: true });
  for (const file of ["package.json", "package-lock.json"]) fs.copyFileSync(path.join(root, file), path.join(appDir, file));

  console.log("==> npm ci --omit=dev (in dist/app)");
  run(npm, ["ci", "--omit=dev"], appDir);

  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const info = {
    name: pkg.name,
    version: pkg.version,
    builtAt: new Date().toISOString(),
    gitCommit: gitCommit(),
    node: process.version,
    platform: `${os.platform()} ${os.release()}`,
  };
  fs.writeFileSync(path.join(appDir, "BUILD-INFO.json"), JSON.stringify(info, null, 2) + "\n");
  console.log(`==> build complete: ${appDir}`);
}

try {
  main();
} catch (err) {
  console.error(err.message);
  fs.rmSync(distDir, { recursive: true, force: true }); // never leave a half-built artefact
  process.exit(1);
}
