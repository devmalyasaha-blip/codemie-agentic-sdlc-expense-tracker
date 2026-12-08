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

test("validation: all invalid fields return exact messages at once, only keys with errors, nothing written", async () => {
  const res = await postExpense(app.base, { amount: "1.234", date: "2025-02-30", category: "x".repeat(51), description: "y".repeat(201) });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), {
    fieldErrors: {
      amount: "Amount can have at most 2 decimal places.",
      date: "Enter a valid date as YYYY-MM-DD.",
      category: "Category must be at most 50 characters.",
      description: "Description must be at most 200 characters.",
    },
  });
  assert.equal(fs.existsSync(tmp.dataFile), false);
});

test("validation: a single invalid field returns only that key", async () => {
  const res = await postExpense(app.base, valid({ amount: "" }));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { fieldErrors: { amount: "Amount is required." } });
});

test("validation: too-large amount and a leap-day date", async () => {
  const big = await postExpense(app.base, valid({ amount: "1000000.01" }));
  assert.equal((await big.json()).fieldErrors.amount, "Amount is too large (maximum 10,00,000.00).");
  const max = await postExpense(app.base, valid({ amount: "1000000.00", date: "2024-02-29" }));
  assert.equal(max.status, 201);
  assert.equal((await max.json()).amountCents, 100000000);
});

test("validation: decimal 12.34 is stored as 1234; category trimmed; description defaults to empty", async () => {
  const res = await postExpense(app.base, { amount: "12.34", date: "2025-03-14", category: "  Food  " });
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: 1, amountCents: 1234, date: "2025-03-14", category: "Food", description: "" });
});

test("validation: error responses never echo input or leak a stack", async () => {
  const secret = "SECRET-INPUT-123";
  const res = await postExpense(app.base, { amount: secret, date: secret, category: "", description: 7 });
  const text = await res.text();
  assert.equal(res.status, 400);
  assert.ok(!text.includes(secret));
  assert.ok(!/\bat \w+.*\(/.test(text));
  assert.ok(!text.includes("node_modules"));
});

async function seed() {
  await postExpense(app.base, valid({ date: "2025-03-01", category: "Food", description: "Lunch" }));
  await postExpense(app.base, valid({ date: "2025-03-10", category: "Travel", description: "Train" }));
  await postExpense(app.base, valid({ date: "2025-03-10", category: "food", description: "Dinner" }));
  await postExpense(app.base, valid({ date: "2025-03-20", category: "Rent", description: "Food allowance" }));
}
const q = async (qs) => fetch(`${app.base}/expenses${qs}`);

test("filter: filters via query string, ordering stays newest first", async () => {
  await seed();
  assert.deepEqual((await (await q("?startDate=2025-03-10&endDate=2025-03-20")).json()).expenses.map((e) => e.id), [4, 3, 2]);
  assert.deepEqual((await (await q("?category=FOOD")).json()).expenses.map((e) => e.id), [3, 1]);
  assert.deepEqual((await (await q("?q=food")).json()).expenses.map((e) => e.id), [4, 3, 1]);
  assert.deepEqual((await (await q("?category=food&q=dinner&startDate=2025-03-01&endDate=2025-03-31")).json()).expenses.map((e) => e.id), [3]);
});

test("filter: filter values are URL-decoded and empty params behave as absent", async () => {
  await seed();
  assert.equal((await (await q("?q=train%20")).json()).expenses.length, 1);
  assert.equal((await (await q("?startDate=&endDate=&category=&q=")).json()).expenses.length, 4);
});

test("filter: no matches returns 200 with an empty list and a zero total", async () => {
  await seed();
  const res = await q("?category=nothing");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { expenses: [], totalCents: 0 });
});

// Distinct amounts so a wrong sum cannot pass by accident. Paise: 100 + 250 + 1005 + 12345 = 13700.
async function seedAmounts() {
  await postExpense(app.base, valid({ amount: "1.00", date: "2025-03-01", category: "Food", description: "Lunch" }));
  await postExpense(app.base, valid({ amount: "2.50", date: "2025-03-10", category: "Travel", description: "Train" }));
  await postExpense(app.base, valid({ amount: "10.05", date: "2025-03-10", category: "food", description: "Dinner" }));
  await postExpense(app.base, valid({ amount: "123.45", date: "2025-03-20", category: "Rent", description: "Food allowance" }));
}
const body = async (qs) => (await q(qs)).json();

test("totals: an empty tracker returns an empty list and a zero total", async () => {
  assert.deepEqual(await body(""), { expenses: [], totalCents: 0 });
});

test("totals: no filters -> totalCents equals the sum of every listed expense, as an integer", async () => {
  await seedAmounts();
  const data = await body("");
  assert.equal(data.expenses.length, 4);
  assert.equal(data.totalCents, 13700);
  assert.equal(data.totalCents, data.expenses.reduce((s, e) => s + e.amountCents, 0));
  assert.ok(Number.isInteger(data.totalCents));
});

test("totals: each filter changes the total to match the visible rows", async () => {
  await seedAmounts();
  const cases = [
    ["?startDate=2025-03-10&endDate=2025-03-20", 250 + 1005 + 12345],
    ["?startDate=2025-03-10", 250 + 1005 + 12345],
    ["?endDate=2025-03-01", 100],
    ["?category=FOOD", 100 + 1005],
    ["?q=food", 100 + 1005 + 12345],
    ["?category=food&q=dinner&startDate=2025-03-01&endDate=2025-03-31", 1005],
  ];
  for (const [qs, expected] of cases) {
    const data = await body(qs);
    assert.equal(data.totalCents, expected, qs);
    assert.equal(data.totalCents, data.expenses.reduce((s, e) => s + e.amountCents, 0), qs);
  }
});

test("totals: a no-match filter gives a zero total", async () => {
  await seedAmounts();
  assert.deepEqual(await body("?category=nothing"), { expenses: [], totalCents: 0 });
});

test("totals: the total after a POST matches the list", async () => {
  await seedAmounts();
  const before = (await body("")).totalCents;
  const created = await (await postExpense(app.base, valid({ amount: "0.05" }))).json();
  assert.equal(created.amountCents, 5);
  const after = await body("");
  assert.equal(after.totalCents, before + 5);
  assert.equal(after.totalCents, after.expenses.reduce((s, e) => s + e.amountCents, 0));
});

test("totals: the total is exact for ten expenses of 0.10", async () => {
  for (let i = 0; i < 10; i += 1) await postExpense(app.base, valid({ amount: "0.10" }));
  assert.equal((await body("")).totalCents, 100);
});

test("totals: an invalid filter response has no totalCents and the data is unchanged", async () => {
  await seedAmounts();
  const res = await q("?startDate=2025-03-10&endDate=2025-03-01");
  assert.equal(res.status, 400);
  const bad = await res.json();
  assert.equal("totalCents" in bad, false);
  assert.equal("expenses" in bad, false);
  assert.equal((await body("")).totalCents, 13700);
});

test("totals: a corrupt file returns the fixed 500 and no total", async () => {
  fs.writeFileSync(tmp.dataFile, "{broken");
  const res = await q("");
  assert.equal(res.status, 500);
  const data = await res.json();
  assert.deepEqual(data, { error: "Data file is unreadable. Fix or restore it, then try again." });
});

test("filter: invalid dates return 400 fieldErrors on the right key", async () => {
  const s = await q("?startDate=2025-02-30");
  assert.equal(s.status, 400);
  assert.deepEqual(await s.json(), { fieldErrors: { startDate: "Enter a valid date as YYYY-MM-DD." } });
  const e = await q("?endDate=abc");
  assert.deepEqual(await e.json(), { fieldErrors: { endDate: "Enter a valid date as YYYY-MM-DD." } });
});

test("filter: start after end is 400 on endDate; equal start and end is valid", async () => {
  const bad = await q("?startDate=2025-03-10&endDate=2025-03-01");
  assert.equal(bad.status, 400);
  assert.deepEqual(await bad.json(), { fieldErrors: { endDate: "End date must not be before start date." } });
  assert.equal((await q("?startDate=2025-03-10&endDate=2025-03-10")).status, 200);
});

test("filter: a repeated parameter is 400 Invalid query parameters.", async () => {
  const res = await q("?category=a&category=b");
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "Invalid query parameters." });
  assert.equal((await q("?q=a&q=b")).status, 400);
  assert.equal((await q("?startDate=2025-03-01&startDate=2025-03-02")).status, 400);
  // Express 5's default query parser keeps "q[x]" as a literal key, so it is not the q filter.
  assert.equal((await q("?q[x]=1")).status, 200);
});

test("filter: a corrupt data file returns the fixed 500 on a filtered request", async () => {
  fs.writeFileSync(tmp.dataFile, "{broken");
  const res = await q("?category=food");
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: "Data file is unreadable. Fix or restore it, then try again." });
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
