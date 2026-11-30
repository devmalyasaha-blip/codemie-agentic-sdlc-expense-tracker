"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");
const { makeTempDataFile, startApp } = require("../test-support/tmp");

let running;
let tmp;

before(async () => {
  tmp = makeTempDataFile();
  running = await startApp(tmp.dataFile);
});

after(async () => {
  await running.close();
  tmp.cleanup();
});

test("createApp returns an app that keeps the data file path", () => {
  const app = createApp({ dataFile: tmp.dataFile });
  assert.equal(app.locals.dataFile, tmp.dataFile);
});

test("createApp without a dataFile falls back to the default path", () => {
  const app = createApp();
  assert.match(app.locals.dataFile, /data[\\/]expenses\.json$/);
});

test("GET / returns 200 and HTML", async () => {
  const res = await fetch(`${running.base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  assert.match(await res.text(), /Expense Tracker/);
});

test("GET /does-not-exist returns 404 with the fixed error body", async () => {
  const res = await fetch(`${running.base}/does-not-exist`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Not found." });
});

test("unsupported method on /expenses returns 404", async () => {
  const res = await fetch(`${running.base}/expenses`, { method: "DELETE" });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Not found." });
});
