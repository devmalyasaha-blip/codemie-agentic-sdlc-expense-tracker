"use strict";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

const form = document.getElementById("add-form");
const addBtn = document.getElementById("add-btn");
const banner = document.getElementById("error-banner");
const statusEl = document.getElementById("status");
const table = document.getElementById("expense-table");
const listEl = document.getElementById("expense-list");

function showError(text) {
  banner.textContent = text;
  banner.hidden = false;
}

function clearError() {
  banner.textContent = "";
  banner.hidden = true;
}

function renderRows(expenses) {
  listEl.textContent = "";
  for (const e of expenses) {
    const tr = document.createElement("tr");
    const amountText = Number.isInteger(e.amountCents) ? formatMoney(e.amountCents) : "—";
    const cells = [e.date, e.category, e.description, amountText];
    cells.forEach((text, i) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (i === 3) td.className = "num";
      tr.appendChild(td);
    });
    listEl.appendChild(tr);
  }
  if (expenses.length === 0) {
    table.hidden = true;
    statusEl.textContent = "No expenses yet. Add your first expense above.";
  } else {
    table.hidden = false;
    statusEl.textContent = "";
  }
}

// P2-T5: per-field errors. Field order is also the focus order.
const FIELDS = ["amount", "date", "category", "description"];

function clearFieldErrors() {
  for (const name of FIELDS) {
    const input = document.getElementById(name);
    const msg = document.getElementById(`${name}-error`);
    if (!input || !msg) continue;
    msg.textContent = "";
    msg.hidden = true;
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

// Shows each error directly under its field and focuses the first invalid one.
function showFieldErrors(fieldErrors) {
  let first = null;
  for (const name of FIELDS) {
    const text = fieldErrors[name];
    if (typeof text !== "string") continue;
    const input = document.getElementById(name);
    const msg = document.getElementById(`${name}-error`);
    if (!input || !msg) continue;
    msg.textContent = text;
    msg.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", `${name}-error`);
    if (!first) first = input;
  }
  if (first) first.focus();
}

// Reads the JSON body once; returns null when it is not JSON.
async function readBody(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

// The server's fixed "error" text, or the fixed local fallback.
function errorText(body) {
  return body && typeof body.error === "string" ? body.error : FALLBACK_ERROR;
}

async function loadList() {
  try {
    const res = await fetch("/expenses");
    if (!res.ok) {
      showError(errorText(await readBody(res)));
      return false;
    }
    const data = await res.json();
    clearError();
    renderRows(data.expenses);
    return true;
  } catch {
    showError(FALLBACK_ERROR);
    return false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();
  clearFieldErrors();
  addBtn.disabled = true;
  addBtn.textContent = "Adding…";
  const payload = {
    amount: document.getElementById("amount").value,
    date: document.getElementById("date").value,
    category: document.getElementById("category").value,
    description: document.getElementById("description").value,
  };
  try {
    const res = await fetch("/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 201) {
      form.reset();
      await loadList();
    } else {
      const body = await readBody(res);
      if (res.status === 400 && body && body.fieldErrors) showFieldErrors(body.fieldErrors);
      else showError(errorText(body));
    }
  } catch {
    showError(FALLBACK_ERROR);
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "Add expense";
  }
});

(async function init() {
  await loadList();
  addBtn.disabled = false;
})();
