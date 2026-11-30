"use strict";

const path = require("node:path");
const express = require("express");
const { MESSAGES } = require("./config");

function createApp({ dataFile } = {}) {
  const app = express();
  app.locals.dataFile = dataFile;

  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.use((req, res) => {
    res.status(404).json({ error: MESSAGES.notFound });
  });

  // Express recognises error handlers by their 4 arguments; keep all four.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error("Unhandled error:", err && err.constructor ? err.constructor.name : "Error");
    res.status(500).json({ error: MESSAGES.unexpected });
  });

  return app;
}

module.exports = { createApp };
