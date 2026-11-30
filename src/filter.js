"use strict";

// P3-T3: newest date first; ties broken by id descending. Returns a new array.
function sortNewestFirst(expenses) {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
}

// P3-T1: pure filter. Every active filter must match (AND). Inputs are never mutated.
// filters: { startDate, endDate, category, q }; empty or missing values are ignored.
// Dates are compared as strings (YYYY-MM-DD), both bounds inclusive.
function filterExpenses(list, filters = {}) {
  const startDate = filters.startDate || "";
  const endDate = filters.endDate || "";
  const category = (filters.category || "").trim().toLowerCase();
  const q = (filters.q || "").trim().toLowerCase();

  return list.filter((e) => {
    if (startDate && e.date < startDate) return false;
    if (endDate && e.date > endDate) return false;
    if (category && e.category.toLowerCase() !== category) return false;
    if (q) {
      const inCategory = e.category.toLowerCase().includes(q);
      const inDescription = e.description.toLowerCase().includes(q);
      if (!inCategory && !inDescription) return false;
    }
    return true;
  });
}

// P4-T1: integer sum of amountCents. Integers only, so the result is exact; 0 for an empty list.
// The store rejects any record whose amountCents is not a positive integer when it loads the file,
// so every expense reaching this function has a valid integer amount.
function sumCents(list) {
  let total = 0;
  for (const e of list) total += e.amountCents;
  return total;
}

module.exports = { sortNewestFirst, filterExpenses, sumCents };
