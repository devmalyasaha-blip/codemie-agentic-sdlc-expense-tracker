"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");
const { makeTempDataFile } = require("../test-support/tmp");

let server;
let base;
let tmp;

before(async () => {
  tmp = makeTempDataFile();
  const app = createApp({ dataFile: tmp.dataFile });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  tmp.cleanup();
});

test("createApp returns an app that keeps the data file path", () => {
  const app = createApp({ dataFile: tmp.dataFile });
  assert.equal(app.locals.dataFile, tmp.dataFile);
});

test("GET / returns 200 and HTML", async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  assert.match(await res.text(), /Expense Tracker/);
});

test("GET /does-not-exist returns 404 with the fixed error body", async () => {
  const res = await fetch(`${base}/does-not-exist`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Not found." });
});

test("POST /expenses returns 404 in P0 (route not built yet)", async () => {
  const res = await fetch(`${base}/expenses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Not found." });
});
