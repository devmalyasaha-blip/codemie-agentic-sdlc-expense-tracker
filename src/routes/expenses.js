"use strict";

const express = require("express");
const { validateNewExpense } = require("../validation");
const { sortNewestFirst } = require("../filter");
const { MESSAGES } = require("../config");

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
      const all = await store.list();
      return res.json({ expenses: sortNewestFirst(all) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { expensesRouter };
