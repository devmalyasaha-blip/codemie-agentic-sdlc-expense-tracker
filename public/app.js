"use strict";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

const form = document.getElementById("add-form");
const addBtn = document.getElementById("add-btn");
const banner = document.getElementById("error-banner");
const statusEl = document.getElementById("status");
const table = document.getElementById("expense-table");
const listEl = document.getElementById("expense-list");
const totalValue = document.getElementById("total-value");

// P3-T4: the applied filter state. Declared up here so every function below can rely on it.
const filterForm = document.getElementById("filter-form");
const clearFiltersLink = document.getElementById("clear-filters-link");
const FILTER_INPUTS = {
  startDate: "filter-start",
  endDate: "filter-end",
  category: "filter-category",
  q: "filter-q",
};
let appliedFilters = { startDate: "", endDate: "", category: "", q: "" };

function hasActiveFilters() {
  return Object.values(appliedFilters).some((v) => v.trim() !== "");
}

function showError(text) {
  banner.textContent = text;
  banner.hidden = false;
}

function clearError() {
  banner.textContent = "";
  banner.hidden = true;
}

// P4-T2: rows and the total both format money with formatMoney (public/money.js), so they always match.
function moneyText(amountCents) {
  return Number.isInteger(amountCents) ? formatMoney(amountCents) : "—";
}

// The total comes from the same server response as the list, so it always matches the visible rows.
function renderTotal(totalCents) {
  totalValue.textContent = Number.isInteger(totalCents) ? formatMoney(totalCents) : formatMoney(0);
}

function renderRows(expenses) {
  listEl.textContent = "";
  for (const e of expenses) {
    const tr = document.createElement("tr");
    const cells = [e.date, e.category, e.description, moneyText(e.amountCents)];
    cells.forEach((text, i) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (i === 3) td.className = "num";
      tr.appendChild(td);
    });
    listEl.appendChild(tr);
  }
  clearFiltersLink.hidden = true;
  if (expenses.length === 0) {
    table.hidden = true;
    if (hasActiveFilters()) {
      // State C: filters match nothing.
      statusEl.textContent = "No expenses match your filters.";
      clearFiltersLink.hidden = false;
    } else {
      // State B: the tracker is empty.
      statusEl.textContent = "No expenses yet. Add your first expense above.";
    }
  } else {
    table.hidden = false;
    statusEl.textContent = "";
  }
}

function readFilterInputs() {
  const out = {};
  for (const [key, id] of Object.entries(FILTER_INPUTS)) out[key] = document.getElementById(id).value.trim();
  return out;
}

function clearFilterErrors() {
  for (const id of ["filter-start", "filter-end"]) {
    const input = document.getElementById(id);
    const msg = document.getElementById(`${id}-error`);
    msg.textContent = "";
    msg.hidden = true;
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

// State E: show filter errors under From / To; the list stays as the last successful view.
function showFilterErrors(fieldErrors) {
  let first = null;
  for (const [key, id] of [["startDate", "filter-start"], ["endDate", "filter-end"]]) {
    if (typeof fieldErrors[key] !== "string") continue;
    const input = document.getElementById(id);
    const msg = document.getElementById(`${id}-error`);
    msg.textContent = fieldErrors[key];
    msg.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", `${id}-error`);
    if (!first) first = input;
  }
  if (first) first.focus();
}

// Empty and whitespace-only values are omitted from the request.
function listUrl(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim() !== "") params.set(key, value.trim());
  }
  const qs = params.toString();
  return qs ? `/expenses?${qs}` : "/expenses";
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

// Loads the list for a filter state. The state is adopted only when the request succeeds, so a rejected
// filter (state E) leaves the last successful view and the applied filters untouched.
async function loadList(filters = appliedFilters) {
  try {
    const res = await fetch(listUrl(filters));
    if (!res.ok) {
      const body = await readBody(res);
      if (res.status === 400 && body && body.fieldErrors) showFilterErrors(body.fieldErrors);
      else showError(errorText(body));
      return false;
    }
    const data = await res.json();
    clearError();
    clearFilterErrors();
    appliedFilters = { ...filters };
    renderRows(data.expenses);
    renderTotal(data.totalCents);
    return true;
  } catch {
    showError(FALLBACK_ERROR);
    return false;
  }
}

filterForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();
  clearFilterErrors();
  await loadList(readFilterInputs());
});

function clearFilters() {
  for (const id of Object.values(FILTER_INPUTS)) document.getElementById(id).value = "";
  clearError();
  clearFilterErrors();
  return loadList({ startDate: "", endDate: "", category: "", q: "" });
}

document.getElementById("filter-clear").addEventListener("click", clearFilters);
clearFiltersLink.addEventListener("click", clearFilters);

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
