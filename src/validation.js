"use strict";

const { LIMITS, MESSAGES } = require("./config");

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;
const TOO_MANY_DECIMALS_RE = /^\d+\.\d{3,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// More than 9 digits of paise is above the maximum allowed amount; check before converting to a number.
const MAX_AMOUNT_DIGITS = 9;

// P2-T1: parses a decimal string such as "12.34" into integer paise using string logic only.
// Returns { ok:true, cents } or { ok:false, reason } with reason one of:
// required | format | nonpositive | decimals | toolarge
function parseAmountToCents(input) {
  if (typeof input !== "string") return { ok: false, reason: "required" };
  const s = input.trim();
  if (s === "") return { ok: false, reason: "required" };
  // Any leading minus is a non-positive amount, whatever follows it.
  if (s.startsWith("-")) return { ok: false, reason: "nonpositive" };
  if (TOO_MANY_DECIMALS_RE.test(s)) return { ok: false, reason: "decimals" };
  if (!AMOUNT_RE.test(s)) return { ok: false, reason: "format" };
  const [intPart, frac = ""] = s.split(".");
  const digits = (intPart + frac.padEnd(2, "0")).replace(/^0+/, "");
  if (digits === "") return { ok: false, reason: "nonpositive" };
  if (digits.length > MAX_AMOUNT_DIGITS) return { ok: false, reason: "toolarge" };
  const cents = parseInt(digits, 10);
  if (cents > LIMITS.MAX_AMOUNT_CENTS) return { ok: false, reason: "toolarge" };
  return { ok: true, cents };
}

// P2-T2: real calendar date check, Gregorian leap rule, no Date.parse.
function isValidCalendarDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const year = parseInt(value.slice(0, 4), 10);
  const month = parseInt(value.slice(5, 7), 10);
  const day = parseInt(value.slice(8, 10), 10);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

const AMOUNT_MESSAGES = {
  required: MESSAGES.amountMissing,
  format: MESSAGES.amountBadFormat,
  nonpositive: MESSAGES.amountNotPositive,
  decimals: MESSAGES.amountTooManyDecimals,
  toolarge: MESSAGES.amountTooLarge,
};

// P2-T4: validates a new expense, collecting every field error at once.
// Returns { ok:true, value } or { ok:false, fieldErrors } (only keys with errors).
function validateNewExpense(body) {
  const fieldErrors = {};

  const amount = parseAmountToCents(body.amount);
  if (!amount.ok) fieldErrors.amount = AMOUNT_MESSAGES[amount.reason];

  // P2-T2: date
  const rawDate = typeof body.date === "string" ? body.date.trim() : "";
  if (rawDate === "") fieldErrors.date = MESSAGES.dateMissing;
  else if (!isValidCalendarDate(rawDate)) fieldErrors.date = MESSAGES.dateInvalid;

  // P2-T3: category
  const category = typeof body.category === "string" ? body.category.trim() : "";
  if (category === "") fieldErrors.category = MESSAGES.categoryMissing;
  else if (category.length > LIMITS.MAX_CATEGORY) fieldErrors.category = MESSAGES.categoryTooLong;

  // P2-T3: description (optional)
  let description = "";
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== "string") {
      fieldErrors.description = MESSAGES.descriptionNotText;
    } else {
      description = body.description.trim();
      if (description.length > LIMITS.MAX_DESCRIPTION) {
        fieldErrors.description = MESSAGES.descriptionTooLong;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    value: { amountCents: amount.cents, date: rawDate, category, description },
  };
}

// P3-T2: validates and normalises the GET /expenses filters.
// raw: { startDate, endDate, category, q } as strings (or undefined). Returns
// { ok:true, filters } or { ok:false, fieldErrors } with keys startDate and/or endDate only.
function validateFilters(raw) {
  const fieldErrors = {};
  const startDate = typeof raw.startDate === "string" ? raw.startDate.trim() : "";
  const endDate = typeof raw.endDate === "string" ? raw.endDate.trim() : "";

  if (startDate !== "" && !isValidCalendarDate(startDate)) fieldErrors.startDate = MESSAGES.filterDateInvalid;
  if (endDate !== "" && !isValidCalendarDate(endDate)) fieldErrors.endDate = MESSAGES.filterDateInvalid;

  // Same-format dates compare correctly as strings; only check the order when both are valid.
  if (!fieldErrors.startDate && !fieldErrors.endDate && startDate !== "" && endDate !== "" && startDate > endDate) {
    fieldErrors.endDate = MESSAGES.endBeforeStart;
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    filters: {
      startDate,
      endDate,
      category: typeof raw.category === "string" ? raw.category.trim() : "",
      q: typeof raw.q === "string" ? raw.q.trim() : "",
    },
  };
}

module.exports = { parseAmountToCents, isValidCalendarDate, validateNewExpense, validateFilters };
