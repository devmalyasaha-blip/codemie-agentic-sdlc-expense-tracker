"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { filterExpenses, sortNewestFirst, sumCents } = require("../src/filter");
const { validateFilters } = require("../src/validation");
const { MESSAGES } = require("../src/config");

const E = (id, date, category, description = "") => ({ id, amountCents: 100 * id, date, category, description });
const list = [
  E(1, "2025-03-01", "Food", "Lunch with team"),
  E(2, "2025-03-10", "Travel", "Train ticket"),
  E(3, "2025-03-10", "food", "Dinner"),
  E(4, "2025-03-20", "Rent", "March FOOD allowance"),
  E(5, "2025-04-01", "Fuel", ""),
];
const ids = (xs) => xs.map((e) => e.id);

test("no filters returns everything", () => {
  assert.deepEqual(ids(filterExpenses(list, {})), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(filterExpenses(list)), [1, 2, 3, 4, 5]);
});

test("date range is inclusive on both bounds", () => {
  assert.deepEqual(ids(filterExpenses(list, { startDate: "2025-03-10", endDate: "2025-03-20" })), [2, 3, 4]);
  // one day outside each bound is excluded
  assert.deepEqual(ids(filterExpenses(list, { startDate: "2025-03-11", endDate: "2025-03-19" })), []);
  assert.deepEqual(ids(filterExpenses(list, { startDate: "2025-03-09", endDate: "2025-03-21" })), [2, 3, 4]);
});

test("only startDate, only endDate", () => {
  assert.deepEqual(ids(filterExpenses(list, { startDate: "2025-03-20" })), [4, 5]);
  assert.deepEqual(ids(filterExpenses(list, { endDate: "2025-03-01" })), [1]);
});

test("category is a case-insensitive exact match, not a substring", () => {
  assert.deepEqual(ids(filterExpenses(list, { category: "food" })), [1, 3]);
  assert.deepEqual(ids(filterExpenses(list, { category: "FOOD" })), [1, 3]);
  assert.deepEqual(ids(filterExpenses(list, { category: "foo" })), []);
  assert.deepEqual(ids(filterExpenses(list, { category: "  Food  " })), [1, 3]);
});

test("q is a case-insensitive substring of category or description", () => {
  assert.deepEqual(ids(filterExpenses(list, { q: "food" })), [1, 3, 4]); // category and description
  assert.deepEqual(ids(filterExpenses(list, { q: "TRAIN" })), [2]); // description only
  assert.deepEqual(ids(filterExpenses(list, { q: "fuel" })), [5]); // category only
  assert.deepEqual(ids(filterExpenses(list, { q: "zzz" })), []); // neither
});

test("all four filters combine with AND", () => {
  const out = filterExpenses(list, { startDate: "2025-03-01", endDate: "2025-03-10", category: "food", q: "lunch" });
  assert.deepEqual(ids(out), [1]);
});

test("empty and whitespace-only filters are ignored", () => {
  assert.deepEqual(ids(filterExpenses(list, { startDate: "", endDate: "", category: "", q: "" })), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids(filterExpenses(list, { category: "   ", q: "  " })), [1, 2, 3, 4, 5]);
});

test("no matches returns an empty array and the input is not mutated", () => {
  const copy = JSON.parse(JSON.stringify(list));
  assert.deepEqual(filterExpenses(list, { category: "nothing" }), []);
  assert.deepEqual(list, copy);
});

test("ordering after filtering is newest date first with id-desc tie-break", () => {
  const out = sortNewestFirst(filterExpenses(list, { startDate: "2025-03-10", endDate: "2025-03-10" }));
  assert.deepEqual(ids(out), [3, 2]);
});

test("sumCents: empty is 0, single, and exact integer sums", () => {
  assert.equal(sumCents([]), 0);
  assert.equal(sumCents([{ amountCents: 1234 }]), 1234);
  // The classic float trap: ten expenses of 10 paise (0.10) must total exactly 100 (1.00).
  assert.equal(sumCents(Array.from({ length: 10 }, () => ({ amountCents: 10 }))), 100);
  // Large sums stay exact integers.
  const big = Array.from({ length: 1000 }, () => ({ amountCents: 100000000 }));
  assert.equal(sumCents(big), 100000000000);
  assert.ok(Number.isInteger(sumCents(big)));
});

test("sumCents does not mutate its input", () => {
  const input = [{ amountCents: 5 }, { amountCents: 7 }];
  const copy = JSON.parse(JSON.stringify(input));
  sumCents(input);
  assert.deepEqual(input, copy);
});

test("validateFilters accepts empty and valid values and trims", () => {
  assert.deepEqual(validateFilters({}), { ok: true, filters: { startDate: "", endDate: "", category: "", q: "" } });
  const r = validateFilters({ startDate: " 2025-03-01 ", endDate: "2025-03-01", category: " Food ", q: " lunch " });
  assert.deepEqual(r, { ok: true, filters: { startDate: "2025-03-01", endDate: "2025-03-01", category: "Food", q: "lunch" } });
});

test("validateFilters rejects invalid dates on the right key", () => {
  assert.deepEqual(validateFilters({ startDate: "2025-02-30" }).fieldErrors, { startDate: MESSAGES.filterDateInvalid });
  assert.deepEqual(validateFilters({ endDate: "nope" }).fieldErrors, { endDate: MESSAGES.filterDateInvalid });
  const both = validateFilters({ startDate: "x", endDate: "y" }).fieldErrors;
  assert.deepEqual(Object.keys(both).sort(), ["endDate", "startDate"]);
});

test("validateFilters: start after end puts the error on endDate; equal is valid", () => {
  assert.deepEqual(validateFilters({ startDate: "2025-03-10", endDate: "2025-03-01" }).fieldErrors, {
    endDate: "End date must not be before start date.",
  });
  assert.equal(validateFilters({ startDate: "2025-03-10", endDate: "2025-03-10" }).ok, true);
});
