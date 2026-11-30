"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseAmountToCents, isValidCalendarDate, validateNewExpense } = require("../src/validation");
const { sortNewestFirst } = require("../src/filter");
const { MESSAGES } = require("../src/config");

const ok = (cents) => ({ ok: true, cents });
const bad = (reason) => ({ ok: false, reason });

test("parseAmountToCents: valid decimal strings become integer paise", () => {
  const table = [
    ["12.34", 1234],
    ["12", 1200],
    ["12.3", 1230],
    ["0.05", 5],
    ["  7.50 ", 750],
    [" 12.34 ", 1234],
    ["1000000.00", 100000000],
    ["0001.5", 150],
  ];
  for (const [input, cents] of table) assert.deepEqual(parseAmountToCents(input), ok(cents), input);
});

test("parseAmountToCents: rejects by reason", () => {
  const table = [
    // required
    ["", "required"],
    ["   ", "required"],
    [undefined, "required"],
    [null, "required"],
    [12.34, "required"],
    [{}, "required"],
    // nonpositive
    ["0", "nonpositive"],
    ["0.00", "nonpositive"],
    ["-1", "nonpositive"],
    ["-0.5", "nonpositive"],
    ["-0.", "nonpositive"],
    ["-01.20", "nonpositive"],
    ["-abc", "nonpositive"],
    ["-12.345", "nonpositive"],
    // format
    ["abc", "format"],
    ["1e3", "format"],
    [".5", "format"],
    ["12.", "format"],
    ["1,234", "format"],
    ["0.1+0.2", "format"],
    ["₹5", "format"],
    // decimals
    ["12.345", "decimals"],
    ["0.001", "decimals"],
    // toolarge
    ["1000000.01", "toolarge"],
    ["99999999999", "toolarge"],
    ["1".repeat(25), "toolarge"],
  ];
  for (const [input, reason] of table) assert.deepEqual(parseAmountToCents(input), bad(reason), String(input));
});

test("isValidCalendarDate: table", () => {
  const valid = ["2024-02-29", "2000-02-29", "2025-03-14", "2025-12-31", "2025-01-01"];
  const invalid = [
    "2023-02-29", "2025-02-30", "2025-13-01", "2025-00-10", "2025-04-31", "2025-3-5",
    "", "2025-03-14T00:00", "1900-02-29", "2025-01-00", "abcd-ef-gh", null, undefined, 20250314,
  ];
  for (const v of valid) assert.equal(isValidCalendarDate(v), true, String(v));
  for (const v of invalid) assert.equal(isValidCalendarDate(v), false, String(v));
});

const base = (over = {}) => ({ amount: "12.34", date: "2025-03-14", category: "Food", ...over });

test("category rules: required, trimmed, 50 vs 51 characters", () => {
  assert.equal(validateNewExpense(base({ category: "" })).fieldErrors.category, MESSAGES.categoryMissing);
  assert.equal(validateNewExpense(base({ category: "   " })).fieldErrors.category, MESSAGES.categoryMissing);
  assert.equal(validateNewExpense(base({ category: undefined })).fieldErrors.category, MESSAGES.categoryMissing);
  assert.equal(validateNewExpense(base({ category: 5 })).fieldErrors.category, MESSAGES.categoryMissing);
  assert.equal(validateNewExpense(base({ category: "x".repeat(50) })).ok, true);
  assert.equal(validateNewExpense(base({ category: "x".repeat(51) })).fieldErrors.category, MESSAGES.categoryTooLong);
  assert.equal(validateNewExpense(base({ category: `  ${"x".repeat(50)}  ` })).ok, true);
  assert.equal(validateNewExpense(base({ category: "  Food " })).value.category, "Food");
});

test("description rules: optional, null becomes empty, 200 vs 201, must be text", () => {
  assert.equal(validateNewExpense(base()).value.description, "");
  assert.equal(validateNewExpense(base({ description: null })).value.description, "");
  assert.equal(validateNewExpense(base({ description: "   " })).value.description, "");
  assert.equal(validateNewExpense(base({ description: "  Lunch " })).value.description, "Lunch");
  assert.equal(validateNewExpense(base({ description: "x".repeat(200) })).ok, true);
  assert.equal(validateNewExpense(base({ description: "x".repeat(201) })).fieldErrors.description, MESSAGES.descriptionTooLong);
  assert.equal(validateNewExpense(base({ description: 42 })).fieldErrors.description, MESSAGES.descriptionNotText);
  assert.equal(validateNewExpense(base({ description: {} })).fieldErrors.description, MESSAGES.descriptionNotText);
});

test("validateNewExpense: exact messages per field", () => {
  const cases = [
    [{ amount: "" }, "amount", MESSAGES.amountMissing],
    [{ amount: "abc" }, "amount", MESSAGES.amountBadFormat],
    [{ amount: "0" }, "amount", MESSAGES.amountNotPositive],
    [{ amount: "-3" }, "amount", MESSAGES.amountNotPositive],
    [{ amount: "1.234" }, "amount", MESSAGES.amountTooManyDecimals],
    [{ amount: "1000000.01" }, "amount", MESSAGES.amountTooLarge],
    [{ date: "" }, "date", MESSAGES.dateMissing],
    [{ date: "2025-02-30" }, "date", MESSAGES.dateInvalid],
    [{ date: "14/03/2025" }, "date", MESSAGES.dateInvalid],
  ];
  for (const [over, key, message] of cases) {
    const r = validateNewExpense(base(over));
    assert.equal(r.ok, false);
    assert.equal(r.fieldErrors[key], message);
    assert.deepEqual(Object.keys(r.fieldErrors), [key], "only the invalid key is present");
  }
});

test("validateNewExpense collects every error at once", () => {
  const r = validateNewExpense({ amount: "", date: "", category: "", description: 5 });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.fieldErrors).sort(), ["amount", "category", "date", "description"]);
});

test("validateNewExpense returns trimmed values and ignores unknown fields", () => {
  const r = validateNewExpense({ ...base({ category: "  Food " }), id: 9, createdAt: "x" });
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
