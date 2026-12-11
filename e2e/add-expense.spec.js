"use strict";

// P5-T2: validation (per-field errors) end to end (plus the B-3 corrupt-file banner).

const fs = require("node:fs");
const { test, expect } = require("@playwright/test");
const { startServer, fillAddForm } = require("./support");

test.describe("add expense", () => {
  let server;
  test.beforeAll(async () => {
    server = await startServer();
  });
  test.afterAll(async () => {
    await server.stop();
  });

  test("an empty tracker shows the empty state and a zero total", async ({ page }) => {
    await page.goto(server.base);
    await expect(page.locator("#status")).toHaveText("No expenses yet. Add your first expense above.");
    await expect(page.locator("#total-value")).toHaveText("₹0.00");
    await expect(page.locator("#add-btn")).toBeEnabled();
  });

  test("a valid add shows the row, resets the form and updates the total", async ({ page }) => {
    await page.goto(server.base);
    await fillAddForm(page, { amount: "12.34", date: "2025-03-14", category: "Food", description: "Lunch" });
    await page.locator("#add-btn").click();

    const row = page.locator("#expense-list tr").first();
    await expect(row).toContainText("2025-03-14");
    await expect(row).toContainText("Food");
    await expect(row).toContainText("Lunch");
    await expect(row.locator("td.num")).toHaveText("₹12.34");
    await expect(page.locator("#total-value")).toHaveText("₹12.34");

    // The form is reset and no error is shown.
    for (const id of ["#amount", "#date", "#category", "#description"]) {
      await expect(page.locator(id)).toHaveValue("");
    }
    await expect(page.locator("#error-banner")).toBeHidden();
  });

  test("lakh grouping is used in the list and the total", async ({ page }) => {
    await page.goto(server.base);
    await fillAddForm(page, { amount: "123456.78", date: "2025-03-15", category: "Rent" });
    await page.locator("#add-btn").click();
    await expect(page.locator("#expense-list tr").first().locator("td.num")).toHaveText("₹1,23,456.78");
    await expect(page.locator("#total-value")).toHaveText("₹1,23,469.12");
  });

  test("an invalid add shows an error next to every bad field, keeps the input and saves nothing", async ({ page }) => {
    await page.goto(server.base);
    const rowsBefore = await page.locator("#expense-list tr").count();
    const totalBefore = await page.locator("#total-value").textContent();

    // Note: <input type="date"> cannot hold an impossible date such as 2025-02-30 (the browser reports an
    // empty value), so the calendar rule is covered by the API tests; here the date is left empty.
    await fillAddForm(page, { amount: "1.234", category: "x".repeat(51), description: "y".repeat(201) });
    await page.locator("#add-btn").click();

    await expect(page.locator("#amount-error")).toHaveText("Amount can have at most 2 decimal places.");
    await expect(page.locator("#date-error")).toHaveText("Date is required.");
    await expect(page.locator("#category-error")).toHaveText("Category must be at most 50 characters.");
    await expect(page.locator("#description-error")).toHaveText("Description must be at most 200 characters.");

    // Accessibility wiring and focus on the first invalid field.
    for (const name of ["amount", "date", "category", "description"]) {
      await expect(page.locator(`#${name}`)).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator(`#${name}`)).toHaveAttribute("aria-describedby", `${name}-error`);
    }
    await expect(page.locator("#amount")).toBeFocused();

    // The user's input is kept, and nothing was saved.
    await expect(page.locator("#amount")).toHaveValue("1.234");
    await expect(page.locator("#category")).toHaveValue("x".repeat(51));
    await expect(page.locator("#expense-list tr")).toHaveCount(rowsBefore);
    await expect(page.locator("#total-value")).toHaveText(totalBefore);
    await expect(page.locator("#error-banner")).toBeHidden();
  });

  test("errors clear on the next submit and a corrected form is accepted", async ({ page }) => {
    await page.goto(server.base);
    await fillAddForm(page, { amount: "", date: "", category: "" });
    await page.locator("#add-btn").click();
    await expect(page.locator("#amount-error")).toHaveText("Amount is required.");
    await expect(page.locator("#date-error")).toHaveText("Date is required.");
    await expect(page.locator("#category-error")).toHaveText("Category is required.");
    // Only keys with errors are shown.
    await expect(page.locator("#description-error")).toBeHidden();

    await fillAddForm(page, { amount: "5", date: "2025-03-16", category: "Tea" });
    await page.locator("#add-btn").click();
    await expect(page.locator("#expense-list tr").filter({ hasText: "Tea" })).toHaveCount(1);
    for (const name of ["amount", "date", "category", "description"]) {
      await expect(page.locator(`#${name}-error`)).toBeHidden();
      await expect(page.locator(`#${name}`)).not.toHaveAttribute("aria-invalid", /.*/);
    }
  });

  test("a zero amount and a text amount are rejected", async ({ page }) => {
    await page.goto(server.base);
    await fillAddForm(page, { amount: "0", date: "2025-03-17", category: "Misc" });
    await page.locator("#add-btn").click();
    await expect(page.locator("#amount-error")).toHaveText("Amount must be greater than 0.");
    await fillAddForm(page, { amount: "abc" });
    await page.locator("#add-btn").click();
    await expect(page.locator("#amount-error")).toHaveText("Enter a valid amount, like 12.34.");
  });
});

test.describe("corrupt data file (B-3)", () => {
  let server;
  test.beforeAll(async () => {
    server = await startServer({ initialFile: "{this is not json" });
  });
  test.afterAll(async () => {
    await server.stop();
  });

  test("shows a clear banner, never overwrites the file, and recovers after a fix", async ({ page }) => {
    await page.goto(server.base);
    const banner = page.locator("#error-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toHaveText("Data file is unreadable. Fix or restore it, then try again.");
    await expect(banner).toHaveAttribute("role", "alert");

    // Adding while corrupt fails with the same message; the file is untouched.
    await fillAddForm(page, { amount: "5", date: "2025-03-14", category: "Food" });
    await page.locator("#add-btn").click();
    await expect(banner).toHaveText("Data file is unreadable. Fix or restore it, then try again.");
    expect(fs.readFileSync(server.dataFile, "utf8")).toBe("{this is not json");
    expect(fs.readdirSync(server.dir).filter((f) => f.endsWith(".tmp"))).toEqual([]);

    // Fix the file; the running app works again without a restart.
    fs.writeFileSync(server.dataFile, JSON.stringify({ version: 1, nextId: 1, expenses: [] }));
    await page.locator("#add-btn").click();
    await expect(page.locator("#expense-list tr")).toHaveCount(1);
    await expect(banner).toBeHidden();
    await expect(page.locator("#total-value")).toHaveText("₹5.00");
  });
});
