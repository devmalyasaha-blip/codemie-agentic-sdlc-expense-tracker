"use strict";

// Single-currency config. Integer and string math only: no Intl.NumberFormat, no float division.
const CURRENCY = {
  symbol: "₹",
  minorPerMajor: 100,
  decimals: 2,
  groupFirst: 3,
  groupRest: 2,
  groupSep: ",",
  decimalSep: ".",
};

function groupMajor(majorDigits) {
  if (majorDigits.length <= CURRENCY.groupFirst) return majorDigits;
  const head = majorDigits.slice(0, majorDigits.length - CURRENCY.groupFirst);
  const tail = majorDigits.slice(majorDigits.length - CURRENCY.groupFirst);
  const parts = [];
  for (let end = head.length; end > 0; end -= CURRENCY.groupRest) {
    parts.unshift(head.slice(Math.max(0, end - CURRENCY.groupRest), end));
  }
  return parts.join(CURRENCY.groupSep) + CURRENCY.groupSep + tail;
}

// formatMoney(123456789) -> "₹12,34,567.89"
function formatMoney(amountCents) {
  const negative = amountCents < 0;
  let digits = String(Math.abs(amountCents));
  while (digits.length < CURRENCY.decimals + 1) digits = "0" + digits;
  const minor = digits.slice(digits.length - CURRENCY.decimals);
  const major = digits.slice(0, digits.length - CURRENCY.decimals);
  return (negative ? "-" : "") + CURRENCY.symbol + groupMajor(major) + CURRENCY.decimalSep + minor;
}

if (typeof module !== "undefined") module.exports = { formatMoney, CURRENCY };
