"use strict";

// P5-T1: end-to-end config. Each spec starts its own copy of the real server on a free port with a
// temp data file (see e2e/support.js), so the real data/expenses.json is never touched and specs
// cannot affect each other. Works on Windows (no shell syntax).

const path = require("node:path");
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.js$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: path.join(__dirname, "..", "test-results"),
  use: { trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
