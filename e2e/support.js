"use strict";

// Shared helpers for the Playwright specs. Each spec starts the real server (src/server.js) as a child
// process on a free port, with DATA_FILE pointing at a temp file. Nothing here touches data/expenses.json.

const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const root = path.join(__dirname, "..");

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function waitForServer(base, child, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`server exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(`${base}/`);
      if (res.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server did not start in time");
}

// Starts the app. initialFile is written to the temp data file first (omit it for "no file yet").
async function startServer({ initialFile } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "expense-tracker-e2e-"));
  const dataFile = path.join(dir, "expenses.json");
  if (initialFile !== undefined) fs.writeFileSync(dataFile, initialFile);
  const port = await freePort();
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), DATA_FILE: dataFile },
    stdio: "ignore",
    windowsHide: true,
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitForServer(base, child);
  } catch (err) {
    child.kill();
    throw err;
  }
  return {
    base,
    dataFile,
    dir,
    async stop() {
      child.kill();
      await new Promise((resolve) => (child.exitCode !== null ? resolve() : child.once("exit", resolve)));
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

// Adds an expense through the real API of the test server (used to seed data quickly).
async function seed(base, expense) {
  const res = await fetch(`${base}/expenses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(expense),
  });
  if (res.status !== 201) throw new Error(`seed failed: ${res.status} ${await res.text()}`);
  return res.json();
}

// Fills the Add form. Pass only the fields you want to set.
async function fillAddForm(page, { amount, date, category, description }) {
  if (amount !== undefined) await page.locator("#amount").fill(amount);
  if (date !== undefined) await page.locator("#date").fill(date);
  if (category !== undefined) await page.locator("#category").fill(category);
  if (description !== undefined) await page.locator("#description").fill(description);
}

module.exports = { startServer, seed, fillAddForm };
