"use strict";

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { makeTempDataFile, startApp, postExpense } = require("../test-support/tmp");

let tmp;
let app;
beforeEach(async () => {
  tmp = makeTempDataFile();
  app = await startApp(tmp.dataFile);
});
afterEach(async () => {
  await app.close();
  tmp.cleanup();
});

const valid = (over = {}) => ({ amount: "12.34", date: "2025-03-14", category: "Food", description: "Lunch", ...over });
const getList = async (base = app.base) => (await fetch(`${base}/expenses`)).json();

test("POST then GET returns the stored expense", async () => {
  const res = await postExpense(app.base, valid());
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: 1, amountCents: 1234, date: "2025-03-14", category: "Food", description: "Lunch" });
  assert.deepEqual((await getList()).expenses.map((e) => e.id), [1]);
});

test("GET orders newest date first with id descending tie-break", async () => {
  await postExpense(app.base, valid({ date: "2025-03-01" }));
  await postExpense(app.base, valid({ date: "2025-03-05" }));
  await postExpense(app.base, valid({ date: "2025-03-05" }));
  const { expenses } = await getList();
  assert.deepEqual(expenses.map((e) => e.id), [3, 2, 1]);
});

test("data persists across an app restart with the same file", async () => {
  await postExpense(app.base, valid());
  await app.close();
  app = await startApp(tmp.dataFile);
  assert.equal((await getList()).expenses.length, 1);
});

test("invalid input returns 400 fieldErrors and saves nothing", async () => {
  const res = await postExpense(app.base, { amount: "abc", date: "", category: "" });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.deepEqual(Object.keys(body.fieldErrors).sort(), ["amount", "category", "date"]);
  assert.deepEqual((await getList()).expenses, []);
  assert.equal(fs.existsSync(tmp.dataFile), false);
});

test("zero amount is rejected", async () => {
  const res = await postExpense(app.base, valid({ amount: "0" }));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).fieldErrors.amount, "Amount must be greater than 0.");
});

test("a JSON number amount is rejected", async () => {
  const res = await postExpense(app.base, valid({ amount: 12.34 }));
  assert.equal(res.status, 400);
  assert.ok((await res.json()).fieldErrors.amount);
});

test("malformed JSON returns 400 Invalid request body.", async () => {
  const res = await postExpense(app.base, "{not json");
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "Invalid request body." });
});

test("a non-object JSON body returns 400 Invalid request body.", async () => {
  const res = await postExpense(app.base, "[1,2]");
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "Invalid request body." });
});

test("body over 10 KB returns 413", async () => {
  const res = await postExpense(app.base, valid({ description: "x".repeat(11 * 1024) }));
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { error: "Request body too large." });
});

test("corrupt data file returns 500 with the fixed message and no stack", async () => {
  fs.writeFileSync(tmp.dataFile, "{broken");
  const res = await fetch(`${app.base}/expenses`);
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { error: "Data file is unreadable. Fix or restore it, then try again." });
  assert.ok(!text.includes("at "));
  assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), "{broken");
  const post = await postExpense(app.base, valid());
  assert.equal(post.status, 500);
  assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), "{broken");
});

test("client-sent id and unknown fields are ignored", async () => {
  const res = await postExpense(app.base, valid({ id: 99, createdAt: "x", extra: true }));
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: 1, amountCents: 1234, date: "2025-03-14", category: "Food", description: "Lunch" });
});

test("unknown route returns 404", async () => {
  const res = await fetch(`${app.base}/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Not found." });
});
