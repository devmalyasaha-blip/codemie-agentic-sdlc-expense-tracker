"use strict";

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createStore, StoreCorruptError } = require("../src/store");
const { makeTempDataFile } = require("../test-support/tmp");

let tmp;
beforeEach(() => {
  tmp = makeTempDataFile();
});
afterEach(() => tmp.cleanup());

const sample = (n = 1) => ({ amountCents: 1234 * n, date: "2025-03-14", category: "Food", description: "Lunch" });
const tmpFiles = () => fs.readdirSync(tmp.dir).filter((f) => f.endsWith(".tmp"));

test("round trip: add then list", async () => {
  const store = createStore({ filePath: tmp.dataFile });
  const saved = await store.add(sample());
  assert.equal(saved.id, 1);
  assert.deepEqual(await store.list(), [{ id: 1, ...sample() }]);
  const onDisk = JSON.parse(fs.readFileSync(tmp.dataFile, "utf8"));
  assert.equal(onDisk.version, 1);
  assert.equal(onDisk.nextId, 2);
});

test("missing file lists as empty and is created on first write", async () => {
  const store = createStore({ filePath: tmp.dataFile });
  assert.deepEqual(await store.list(), []);
  assert.equal(fs.existsSync(tmp.dataFile), false);
  await store.add(sample());
  assert.equal(fs.existsSync(tmp.dataFile), true);
});

test("data persists across a new store instance", async () => {
  await createStore({ filePath: tmp.dataFile }).add(sample());
  const again = createStore({ filePath: tmp.dataFile });
  assert.equal((await again.list()).length, 1);
  assert.equal((await again.add(sample(2))).id, 2);
});

for (const [name, content] of [
  ["invalid JSON", "{not json"],
  ["wrong version", JSON.stringify({ version: 2, nextId: 1, expenses: [] })],
  ["bad nextId", JSON.stringify({ version: 1, nextId: 0, expenses: [] })],
  ["id not below nextId", JSON.stringify({ version: 1, nextId: 1, expenses: [{ id: 1, amountCents: 5, date: "2025-01-01", category: "A", description: "" }] })],
  ["expenses not an array", JSON.stringify({ version: 1, nextId: 1, expenses: {} })],
]) {
  test(`corrupt file (${name}) throws and is left byte-identical`, async () => {
    fs.writeFileSync(tmp.dataFile, content);
    const store = createStore({ filePath: tmp.dataFile });
    await assert.rejects(store.list(), StoreCorruptError);
    await assert.rejects(store.add(sample()), StoreCorruptError);
    assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), content);
    assert.deepEqual(tmpFiles(), []);
  });
}

test("a file corrupted after the first load is never overwritten", async () => {
  const store = createStore({ filePath: tmp.dataFile });
  await store.add(sample());
  fs.writeFileSync(tmp.dataFile, "{broken");
  await assert.rejects(store.add(sample(2)), StoreCorruptError);
  assert.equal(fs.readFileSync(tmp.dataFile, "utf8"), "{broken");
  assert.deepEqual(tmpFiles(), []);
});

test("recovers after the file is fixed, without restart", async () => {
  fs.writeFileSync(tmp.dataFile, "{broken");
  const store = createStore({ filePath: tmp.dataFile });
  await assert.rejects(store.list(), StoreCorruptError);
  fs.writeFileSync(tmp.dataFile, JSON.stringify({ version: 1, nextId: 1, expenses: [] }));
  assert.deepEqual(await store.list(), []);
});

test("concurrent adds get unique sequential ids and leave no temp files", async () => {
  const store = createStore({ filePath: tmp.dataFile });
  const results = await Promise.all([1, 2, 3, 4, 5].map((n) => store.add(sample(n))));
  assert.deepEqual(results.map((r) => r.id).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
  assert.equal((await store.list()).length, 5);
  assert.deepEqual(tmpFiles(), []);
});

test("a failed write leaves state and file unchanged and does not break the queue", async () => {
  let fail = true;
  const fsOps = {
    ...fs.promises,
    rename: async (a, b) => {
      if (fail) {
        const err = new Error("boom");
        err.code = "EIO";
        throw err;
      }
      return fs.promises.rename(a, b);
    },
    readFile: fs.promises.readFile,
    open: fs.promises.open,
    mkdir: fs.promises.mkdir,
    rm: fs.promises.rm,
  };
  const store = createStore({ filePath: tmp.dataFile, fsOps });
  await assert.rejects(store.add(sample()), /boom/);
  assert.deepEqual(await store.list(), []);
  assert.equal(fs.existsSync(tmp.dataFile), false);
  assert.deepEqual(tmpFiles(), []);
  fail = false;
  assert.equal((await store.add(sample())).id, 1);
});

test("rename is retried on EPERM and then succeeds", async () => {
  let calls = 0;
  const fsOps = {
    ...fs.promises,
    readFile: fs.promises.readFile,
    open: fs.promises.open,
    mkdir: fs.promises.mkdir,
    rm: fs.promises.rm,
    rename: async (a, b) => {
      calls += 1;
      if (calls < 3) {
        const err = new Error("locked");
        err.code = "EPERM";
        throw err;
      }
      return fs.promises.rename(a, b);
    },
  };
  const store = createStore({ filePath: tmp.dataFile, fsOps });
  assert.equal((await store.add(sample())).id, 1);
  assert.equal(calls, 3);
});
