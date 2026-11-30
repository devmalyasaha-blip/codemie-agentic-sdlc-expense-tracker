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

async function readError(res) {
  try {
    const body = await res.json();
    if (body && typeof body.error === "string") return body.error;
    if (body && body.fieldErrors) {
      const order = ["amount", "date", "category", "description"];
      return order
        .filter((k) => typeof body.fieldErrors[k] === "string")
        .map((k) => body.fieldErrors[k])
        .join(" ");
    }
  } catch {
    // fall through to the fixed local text
  }
  return FALLBACK_ERROR;
}

async function loadList() {
  try {
    const res = await fetch("/expenses");
    if (!res.ok) {
      showError(await readError(res));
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
      // TEMPORARY (P1): field errors joined in the banner; P2 shows them next to each field.
      showError(await readError(res));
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
