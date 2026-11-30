"use strict";

const { MESSAGES } = require("./config");

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// More than 9 digits of paise is far beyond any allowed amount; reject before converting to a number.
const MAX_SAFE_DIGITS = 9;

// Parses a decimal string such as "12.34" into integer paise using string logic only.
function parseAmountToCents(input) {
  if (typeof input !== "string") return { ok: false, reason: "required" };
  const s = input.trim();
  if (s === "") return { ok: false, reason: "required" };
  if (!AMOUNT_RE.test(s)) return { ok: false, reason: "format" };
  const [intPart, frac = ""] = s.split(".");
  const digits = (intPart + frac.padEnd(2, "0")).replace(/^0+/, "");
  if (digits === "") return { ok: false, reason: "nonpositive" };
  if (digits.length > MAX_SAFE_DIGITS) return { ok: false, reason: "format" };
  return { ok: true, cents: parseInt(digits, 10) };
}

// P1 (basic) validation. Returns { ok:true, value } or { ok:false, fieldErrors }.
function validateNewExpense(body) {
  const fieldErrors = {};

  const amount = parseAmountToCents(body.amount);
  if (!amount.ok) {
    fieldErrors.amount =
      amount.reason === "required"
        ? MESSAGES.amountMissing
        : amount.reason === "nonpositive"
          ? MESSAGES.amountNotPositive
          : MESSAGES.amountBadFormat;
  }

  const date = typeof body.date === "string" ? body.date.trim() : "";
  if (date === "") fieldErrors.date = MESSAGES.dateMissing;
  else if (!DATE_RE.test(date)) fieldErrors.date = MESSAGES.dateInvalid;

  const category = typeof body.category === "string" ? body.category.trim() : "";
  if (category === "") fieldErrors.category = MESSAGES.categoryMissing;

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const description = typeof body.description === "string" ? body.description.trim() : "";
  return {
    ok: true,
    value: { amountCents: amount.cents, date, category, description },
  };
}

module.exports = { parseAmountToCents, validateNewExpense };
