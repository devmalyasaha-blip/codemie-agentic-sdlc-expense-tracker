"use strict";

// P5-T4 (B-3): app-level behaviour when the data file is corrupt, from start-up to recovery.

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { makeTempDataFile, startApp, postExpense } = require("../test-support/tmp");

const FIXED_500 = { error: "Data file is unreadable. Fix or restore it, then try again." };
const VALID_EMPTY = JSON.stringify({ version: 1, nextId: 1, expenses: [] });

let tmp;
let app;
beforeEach(() => {
  tmp = makeTempDataFile();
});
afterEach(async () => {
  if (app) await app.close();
  app = null;
  tmp.cleanup();
});

const leftoverTmpFiles = () => fs.readdirSync(tmp.dir).filter((f) => f.endsWith(".tmp"));
const sample = { amount: "12.34", date: "2025-03-14", category: "Food", description: "Lunch" };

for (const [name, content] of [
  ["invalid JSON", "{this is not json"],
  ["empty file", ""],
  ["wrong version", JSON.stringify({ version: 2, nextId: 1, expenses: [] })],
  ["bad nextId", JSON.stringify({ version: 1, nextId: 0, expenses: [] })],
  ["an expense with a non-integer amount", JSON.stringify({ version: 1, nextId: 2, expenses: [{ id: 1, amountCents: 1.5, date: "2025-01-01", category: "A", description: "" }] })],
]) {
  test(`start-up on a corrupt file (${name}): GET and POST return the fixed 500, file untouched, recovers after a fix`, async () => {
    fs.writeFileSync(tmp.dataFile, content);
    app = await startApp(tmp.dataFile);

    // GET fails with the fixed message and leaks nothing.
    const get = await fetch(`${app.base}/expenses`);
    const getText = await get.text();
    assert.equal(get.status, 500);
    assert.deepEqual(JSON.parse(getText), FIXED_500);
    assert.ok(!/\bat \w+.*\(|node_modules|\.js:\d+/.test(getText), "no stack trace or path");

    // POST fails the same way and saves nothing.
    const post = await postExpense(app.base, sample);
    const postText = await post.text();
    assert.equal(post.status, 500);
    assert.deepEqual(JSON.parse(postText), FIXED_500);
    assert.ok(!/\bat \w+.*\(|node_modules|\.js:\d+/.test(postText), "no stack trace or path");

    // The file is byte-identical and no temp file was left behind.
    assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), content);
    assert.deepEqual(leftoverTmpFiles(), []);

    // Fix the file: the same running app works again, with no restart.
    fs.writeFileSync(tmp.dataFile, VALID_EMPTY);
    const fixed = await fetch(`${app.base}/expenses`);
    assert.equal(fixed.status, 200);
    assert.deepEqual(await fixed.json(), { expenses: [], totalCents: 0 });
    const created = await postExpense(app.base, sample);
    assert.equal(created.status, 201);
    const list = await (await fetch(`${app.base}/expenses`)).json();
    assert.equal(list.expenses.length, 1);
    assert.equal(list.totalCents, 1234);
  });
}

test("a missing data file is an empty tracker, not an error, and is created on the first add", async () => {
  app = await startApp(tmp.dataFile);
  assert.deepEqual(await (await fetch(`${app.base}/expenses`)).json(), { expenses: [], totalCents: 0 });
  assert.equal(fs.existsSync(tmp.dataFile), false);
  assert.equal((await postExpense(app.base, sample)).status, 201);
  assert.equal(fs.existsSync(tmp.dataFile), true);
  assert.deepEqual(leftoverTmpFiles(), []);
});

test("a file damaged while the app is running is never overwritten by an add", async () => {
  app = await startApp(tmp.dataFile);
  assert.equal((await postExpense(app.base, sample)).status, 201);
  fs.writeFileSync(tmp.dataFile, "{damaged");
  const post = await postExpense(app.base, sample);
  assert.equal(post.status, 500);
  assert.deepEqual(await post.json(), FIXED_500);
  assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), "{damaged");
  assert.deepEqual(leftoverTmpFiles(), []);
});
