"use strict";

const LIMITS = {
  MAX_AMOUNT_CENTS: 100000000,
  MAX_CATEGORY: 50,
  MAX_DESCRIPTION: 200,
};

const MESSAGES = {
  amountMissing: "Amount is required.",
  amountBadFormat: "Enter a valid amount, like 12.34.",
  amountNotPositive: "Amount must be greater than 0.",
  amountTooManyDecimals: "Amount can have at most 2 decimal places.",
  amountTooLarge: "Amount is too large (maximum 10,00,000.00).",
  dateMissing: "Date is required.",
  dateInvalid: "Enter a valid date as YYYY-MM-DD.",
  categoryMissing: "Category is required.",
  categoryTooLong: "Category must be at most 50 characters.",
  descriptionNotText: "Description must be text.",
  descriptionTooLong: "Description must be at most 200 characters.",
  filterDateInvalid: "Enter a valid date as YYYY-MM-DD.",
  endBeforeStart: "End date must not be before start date.",
  badBody: "Invalid request body.",
  badQuery: "Invalid query parameters.",
  bodyTooLarge: "Request body too large.",
  notFound: "Not found.",
  corruptData: "Data file is unreadable. Fix or restore it, then try again.",
  unexpected: "Something went wrong. Please try again.",
};

module.exports = { LIMITS, MESSAGES };
