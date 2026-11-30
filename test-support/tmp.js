"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp } = require("../src/app");

// Creates a temp directory and returns the data-file path inside it, plus a cleanup function.
function makeTempDataFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "expense-tracker-"));
  return {
    dir,
    dataFile: path.join(dir, "expenses.json"),
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

// Starts the app on a free port with the given data file. Returns { base, close }.
async function startApp(dataFile) {
  const app = createApp({ dataFile });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function postExpense(base, body) {
  return fetch(`${base}/expenses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

module.exports = { makeTempDataFile, startApp, postExpense };
