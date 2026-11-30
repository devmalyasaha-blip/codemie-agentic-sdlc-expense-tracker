"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { formatMoney } = require("../public/money");

test("formats with lakh grouping", () => {
  assert.equal(formatMoney(1234567), "₹12,345.67");
  assert.equal(formatMoney(123456789), "₹12,34,567.89");
});

test("formats zero and small amounts", () => {
  assert.equal(formatMoney(0), "₹0.00");
  assert.equal(formatMoney(5), "₹0.05");
  assert.equal(formatMoney(100), "₹1.00");
  assert.equal(formatMoney(99999), "₹999.99");
  assert.equal(formatMoney(100000), "₹1,000.00");
});

test("formats negative values", () => {
  assert.equal(formatMoney(-123456789), "-₹12,34,567.89");
});

test("formats a crore-sized value", () => {
  assert.equal(formatMoney(1234567890), "₹1,23,45,678.90");
  assert.equal(formatMoney(100000000), "₹10,00,000.00");
});
