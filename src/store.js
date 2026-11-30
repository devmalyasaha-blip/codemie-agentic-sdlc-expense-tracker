"use strict";

const fs = require("node:fs");
const path = require("node:path");

class StoreCorruptError extends Error {}

const RETRY_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);
const MAX_RENAME_TRIES = 5;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let tmpCounter = 0;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidState(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return false;
  if (s.version !== 1) return false;
  if (!Number.isInteger(s.nextId) || s.nextId < 1) return false;
  if (!Array.isArray(s.expenses)) return false;
  const seen = new Set();
  for (const e of s.expenses) {
    if (!e || typeof e !== "object") return false;
    if (!Number.isInteger(e.id) || e.id < 1 || e.id >= s.nextId || seen.has(e.id)) return false;
    seen.add(e.id);
    if (!Number.isInteger(e.amountCents) || e.amountCents < 1) return false;
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) return false;
    if (typeof e.category !== "string" || typeof e.description !== "string") return false;
  }
  return true;
}

// fsOps is injectable so tests can simulate rename failures.
function createStore({ filePath, fsOps = fs.promises }) {
  let state = null;
  let queue = Promise.resolve();

  async function load() {
    if (state) return state;
    let text;
    try {
      text = await fsOps.readFile(filePath, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return { version: 1, nextId: 1, expenses: [] };
      throw err;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new StoreCorruptError("Data file is not valid JSON");
    }
    if (!isValidState(parsed)) throw new StoreCorruptError("Data file has an unexpected shape");
    state = parsed;
    return state;
  }

  async function renameWithRetry(from, to) {
    for (let attempt = 1; ; attempt++) {
      try {
        await fsOps.rename(from, to);
        return;
      } catch (err) {
        if (!RETRY_CODES.has(err.code) || attempt >= MAX_RENAME_TRIES) throw err;
        await sleep(20 * attempt);
      }
    }
  }

  async function writeAtomic(next) {
    const dir = path.dirname(filePath);
    await fsOps.mkdir(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${++tmpCounter}.tmp`;
    try {
      const handle = await fsOps.open(tmp, "w");
      try {
        await handle.writeFile(JSON.stringify(next, null, 2));
        await handle.sync();
      } finally {
        await handle.close();
      }
      await renameWithRetry(tmp, filePath);
    } catch (err) {
      await fsOps.rm(tmp, { force: true }).catch(() => {});
      throw err;
    }
  }

  // Design note (LLD "Cache"): list() serves the in-memory state loaded from a valid file. If the
  // file is damaged by something outside this app after that, reads stay stale until the next
  // add() or restart, but a corrupt file is never overwritten because add() re-validates first.
  async function list() {
    const s = await load();
    return s.expenses.map((e) => ({ ...e }));
  }

  function add(input) {
    const task = queue.then(async () => {
      // Intentional: add() clears the cache and re-reads and validates the file before every write,
      // so a file corrupted after the first load is never overwritten (B-3). The id still comes from
      // nextId inside this serialised task. Reads (list) keep using the cache.
      state = null;
      const current = await load();
      const expense = {
        id: current.nextId,
        amountCents: input.amountCents,
        date: input.date,
        category: input.category,
        description: input.description,
      };
      const next = {
        version: 1,
        nextId: current.nextId + 1,
        expenses: [...current.expenses, expense],
      };
      await writeAtomic(next);
      state = next; // only after the rename succeeded
      return { ...expense };
    });
    queue = task.catch(() => {}); // a failed task must not break the queue
    return task;
  }

  return { list, add };
}

module.exports = { createStore, StoreCorruptError };
