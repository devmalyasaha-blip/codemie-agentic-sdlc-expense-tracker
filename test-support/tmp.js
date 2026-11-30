"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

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

module.exports = { makeTempDataFile };
