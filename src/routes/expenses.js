"use strict";

const express = require("express");
const { validateNewExpense, validateFilters } = require("../validation");
const { sortNewestFirst, filterExpenses, sumCents } = require("../filter");
const { MESSAGES } = require("../config");

const FILTER_KEYS = ["startDate", "endDate", "category", "q"];

function expensesRouter(store) {
  const router = express.Router();

  router.post("/", async (req, res, next) => {
    try {
      const body = req.body;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ error: MESSAGES.badBody });
      }
      const result = validateNewExpense(body);
      if (!result.ok) return res.status(400).json({ fieldErrors: result.fieldErrors });
      const saved = await store.add(result.value);
      return res.status(201).json(saved);
    } catch (err) {
      return next(err);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      // P3-T2: build a new object from req.query; never write to req.query (read-only in Express 5).
      const raw = {};
      for (const key of FILTER_KEYS) {
        const value = req.query[key];
        if (value === undefined) continue;
        if (typeof value !== "string") {
          // A repeated parameter arrives as an array or object.
          return res.status(400).json({ error: MESSAGES.badQuery });
        }
        raw[key] = value;
      }
      const result = validateFilters(raw);
      if (!result.ok) return res.status(400).json({ fieldErrors: result.fieldErrors });

      const all = await store.list();
      // P4-T1: the total is summed from exactly the rows being returned (the filtered, sorted list).
      const rows = sortNewestFirst(filterExpenses(all, result.filters));
      return res.json({ expenses: rows, totalCents: sumCents(rows) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { expensesRouter };
