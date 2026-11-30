"use strict";

const path = require("node:path");
const { createApp } = require("./app");

const port = Number(process.env.PORT) || 3000;
const dataFile = process.env.DATA_FILE || path.join(__dirname, "..", "data", "expenses.json");

const app = createApp({ dataFile });
app.listen(port, () => {
  console.log(`Expense Tracker running at http://localhost:${port}`);
});
