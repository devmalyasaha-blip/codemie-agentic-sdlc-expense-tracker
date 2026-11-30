"use strict";

const path = require("node:path");
const express = require("express");
const { MESSAGES } = require("./config");
const { createStore, StoreCorruptError } = require("./store");
const { expensesRouter } = require("./routes/expenses");

// P1-T5/T6 (B-3): default data file so createApp() works without arguments.
const DEFAULT_DATA_FILE = path.join(__dirname, "..", "data", "expenses.json");

function createApp({ dataFile = DEFAULT_DATA_FILE } = {}) {
  const app = express();
  app.locals.dataFile = dataFile;
  const store = createStore({ filePath: dataFile });

  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.use("/expenses", expensesRouter(store));

  app.use((req, res) => {
    res.status(404).json({ error: MESSAGES.notFound });
  });

  // Express recognises error handlers by their 4 arguments; keep all four.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === "entity.too.large") {
      return res.status(413).json({ error: MESSAGES.bodyTooLarge });
    }
    if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError)) {
      return res.status(400).json({ error: MESSAGES.badBody });
    }
    if (err instanceof StoreCorruptError) {
      console.error("Store error:", err.constructor.name);
      return res.status(500).json({ error: MESSAGES.corruptData });
    }
    console.error("Unhandled error:", err && err.constructor ? err.constructor.name : "Error");
    return res.status(500).json({ error: MESSAGES.unexpected });
  });

  return app;
}

module.exports = { createApp };
