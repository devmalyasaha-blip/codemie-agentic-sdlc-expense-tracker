"use strict";

// Newest date first; ties broken by id descending. Returns a new array.
function sortNewestFirst(expenses) {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
}

module.exports = { sortNewestFirst };
