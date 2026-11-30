"use strict";

// P5-T3: EXP-S1 (filter and search) and EXP-S2 (total for the current view) end to end.

const { test, expect } = require("@playwright/test");
const { startServer, seed, fillAddForm } = require("./support");

// Distinct amounts so a wrong total cannot pass by accident (in paise: 100 + 250 + 1005 + 12345 = 13700).
const DATA = [
  { amount: "1.00", date: "2025-03-01", category: "Food", description: "Lunch with team" },
  { amount: "2.50", date: "2025-03-10", category: "Travel", description: "Train ticket" },
  { amount: "10.05", date: "2025-03-10", category: "food", description: "Dinner" },
  { amount: "123.45", date: "2025-03-20", category: "Rent", description: "March FOOD allowance" },
];

const rows = (page) => page.locator("#expense-list tr");
const categories = async (page) => rows(page).evaluateAll((trs) => trs.map((tr) => tr.children[1].textContent));
const total = (page) => page.locator("#total-value");

async function apply(page, { from, to, category, q }) {
  await page.locator("#filter-start").fill(from ?? "");
  await page.locator("#filter-end").fill(to ?? "");
  await page.locator("#filter-category").fill(category ?? "");
  await page.locator("#filter-q").fill(q ?? "");
  await page.locator("#filter-apply").click();
}

test.describe("filters and total", () => {
  let server;
  test.beforeAll(async () => {
    server = await startServer();
    for (const e of DATA) await seed(server.base, e);
  });
  test.afterAll(async () => {
    await server.stop();
  });
  test.beforeEach(async ({ page }) => {
    await page.goto(server.base);
    await expect(rows(page)).toHaveCount(4);
  });

  test("the full list is newest date first and the total is the sum of every row", async ({ page }) => {
    // 2025-03-20, then the two on 2025-03-10 (higher id first), then 2025-03-01.
    expect(await categories(page)).toEqual(["Rent", "food", "Travel", "Food"]);
    await expect(total(page)).toHaveText("₹137.00");
  });

  test("a date range is inclusive and the total follows the visible rows", async ({ page }) => {
    await apply(page, { from: "2025-03-10", to: "2025-03-20" });
    await expect(rows(page)).toHaveCount(3);
    expect(await categories(page)).toEqual(["Rent", "food", "Travel"]);
    await expect(total(page)).toHaveText("₹136.00");

    // A single day on each bound is included.
    await apply(page, { from: "2025-03-10", to: "2025-03-10" });
    await expect(rows(page)).toHaveCount(2);
    await expect(total(page)).toHaveText("₹12.55");
  });

  test("the category filter is a case-insensitive exact match, not a substring", async ({ page }) => {
    await apply(page, { category: "FOOD" });
    await expect(rows(page)).toHaveCount(2);
    await expect(total(page)).toHaveText("₹11.05");

    await apply(page, { category: "foo" });
    await expect(page.locator("#status")).toHaveText("No expenses match your filters.");
  });

  test("search matches category or description, case-insensitively", async ({ page }) => {
    await apply(page, { q: "food" });
    await expect(rows(page)).toHaveCount(3); // two categories and one description
    await expect(total(page)).toHaveText("₹134.50"); // 1.00 + 10.05 + 123.45

    await apply(page, { q: "TRAIN" });
    await expect(rows(page)).toHaveCount(1);
    await expect(total(page)).toHaveText("₹2.50");
  });

  test("filters combine, and ordering stays newest first", async ({ page }) => {
    await apply(page, { from: "2025-03-01", to: "2025-03-31", category: "food", q: "dinner" });
    await expect(rows(page)).toHaveCount(1);
    await expect(total(page)).toHaveText("₹10.05");

    await apply(page, { from: "2025-03-01", q: "o" });
    const order = await rows(page).evaluateAll((trs) => trs.map((tr) => tr.children[0].textContent));
    expect(order).toEqual([...order].sort().reverse());
  });

  test("no match shows the empty-view message, a zero total and a working Clear filters button", async ({ page }) => {
    await apply(page, { category: "nothing" });
    await expect(page.locator("#status")).toHaveText("No expenses match your filters.");
    await expect(total(page)).toHaveText("₹0.00");
    await expect(rows(page)).toHaveCount(0);

    await page.locator("#clear-filters-link").click();
    await expect(rows(page)).toHaveCount(4);
    await expect(total(page)).toHaveText("₹137.00");
    await expect(page.locator("#clear-filters-link")).toBeHidden();
    await expect(page.locator("#filter-category")).toHaveValue("");
  });

  test("Clear restores the full list and total without a page reload", async ({ page }) => {
    let loads = 0;
    page.on("load", () => { loads += 1; });
    await apply(page, { category: "rent" });
    await expect(rows(page)).toHaveCount(1);
    await expect(total(page)).toHaveText("₹123.45");

    await page.locator("#filter-clear").click();
    await expect(rows(page)).toHaveCount(4);
    await expect(total(page)).toHaveText("₹137.00");
    expect(loads).toBe(0);
  });

  test("a reversed range shows an error under To, keeps the last list and total", async ({ page }) => {
    await apply(page, { category: "food" });
    await expect(rows(page)).toHaveCount(2);
    await expect(total(page)).toHaveText("₹11.05");

    await page.locator("#filter-start").fill("2025-03-10");
    await page.locator("#filter-end").fill("2025-03-01");
    await page.locator("#filter-apply").click();

    await expect(page.locator("#filter-end-error")).toHaveText("End date must not be before start date.");
    await expect(page.locator("#filter-end")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#filter-end")).toBeFocused();
    await expect(rows(page)).toHaveCount(2);
    await expect(total(page)).toHaveText("₹11.05");
  });

  test("an add while a filter is applied keeps the filter and updates the total only if it matches", async ({ page }) => {
    await apply(page, { category: "travel" });
    await expect(total(page)).toHaveText("₹2.50");

    await fillAddForm(page, { amount: "7.50", date: "2025-03-21", category: "Travel", description: "Taxi" });
    await page.locator("#add-btn").click();
    await expect(rows(page)).toHaveCount(2);
    await expect(total(page)).toHaveText("₹10.00");

    await fillAddForm(page, { amount: "1", date: "2025-03-22", category: "Other" });
    await page.locator("#add-btn").click();
    await expect(rows(page)).toHaveCount(2); // the new row is outside the filter
    await expect(total(page)).toHaveText("₹10.00");

    await page.locator("#filter-clear").click();
    await expect(rows(page)).toHaveCount(6);
    await expect(total(page)).toHaveText("₹145.50"); // 137.00 + 7.50 + 1.00
  });
});
