"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseAmountToCents, validateNewExpense } = require("../src/validation");
const { sortNewestFirst } = require("../src/filter");

test("parseAmountToCents converts decimal strings to integer paise", () => {
  assert.deepEqual(parseAmountToCents("12.34"), { ok: true, cents: 1234 });
  assert.deepEqual(parseAmountToCents("12"), { ok: true, cents: 1200 });
  assert.deepEqual(parseAmountToCents("12.3"), { ok: true, cents: 1230 });
  assert.deepEqual(parseAmountToCents("0.05"), { ok: true, cents: 5 });
  assert.deepEqual(parseAmountToCents("  7.50 "), { ok: true, cents: 750 });
});

test("parseAmountToCents rejects bad input", () => {
  assert.deepEqual(parseAmountToCents("0"), { ok: false, reason: "nonpositive" });
  assert.deepEqual(parseAmountToCents("0.00"), { ok: false, reason: "nonpositive" });
  assert.deepEqual(parseAmountToCents("abc"), { ok: false, reason: "format" });
  assert.deepEqual(parseAmountToCents("-5"), { ok: false, reason: "format" });
  assert.deepEqual(parseAmountToCents("1e3"), { ok: false, reason: "format" });
  assert.deepEqual(parseAmountToCents(""), { ok: false, reason: "required" });
  assert.deepEqual(parseAmountToCents("   "), { ok: false, reason: "required" });
  assert.deepEqual(parseAmountToCents(12.34), { ok: false, reason: "required" });
  assert.deepEqual(parseAmountToCents(undefined), { ok: false, reason: "required" });
});

test("parseAmountToCents rejects a 20-digit string safely", () => {
  const r = parseAmountToCents("12345678901234567890");
  assert.equal(r.ok, false);
});

test("validateNewExpense collects all field errors at once", () => {
  const r = validateNewExpense({ amount: "", date: "", category: "" });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.fieldErrors).sort(), ["amount", "category", "date"]);
});

test("validateNewExpense rejects a bad date format", () => {
  const r = validateNewExpense({ amount: "1", date: "14/03/2025", category: "Food" });
  assert.equal(r.ok, false);
  assert.equal(r.fieldErrors.date, "Enter a valid date as YYYY-MM-DD.");
});

test("validateNewExpense returns trimmed values and an empty description by default", () => {
  const r = validateNewExpense({ amount: "12.34", date: "2025-03-14", category: "  Food " });
  assert.deepEqual(r, {
    ok: true,
    value: { amountCents: 1234, date: "2025-03-14", category: "Food", description: "" },
  });
});

test("sortNewestFirst orders by date desc then id desc without mutating", () => {
  const input = [
    { id: 1, date: "2025-03-01" },
    { id: 2, date: "2025-03-05" },
    { id: 3, date: "2025-03-05" },
  ];
  const out = sortNewestFirst(input);
  assert.deepEqual(out.map((e) => e.id), [3, 2, 1]);
  assert.deepEqual(input.map((e) => e.id), [1, 2, 3]);
});
