const categories = [
  { name: "Food & dining", icon: "☕", color: "#f27d70", tint: "#ffebe8" },
  { name: "Transport", icon: "◉", color: "#5798d8", tint: "#eaf4fd" },
  { name: "Shopping", icon: "♧", color: "#edb64e", tint: "#fff5df" },
  { name: "Bills & utilities", icon: "⌁", color: "#6d5ce8", tint: "#eeeaff" },
  { name: "Entertainment", icon: "◒", color: "#58bfa5", tint: "#e4f6ef" },
  { name: "Health", icon: "✚", color: "#dd6da0", tint: "#ffebf3" },
  { name: "Other", icon: "◌", color: "#9290a5", tint: "#f0eff4" },
];

const storageKey = "pennywise-expense-tracker-v1";
const defaultBudgets = { "Food & dining": 12000, Transport: 5000, Shopping: 8000, "Bills & utilities": 15000, Entertainment: 4000, Health: 3000, Other: 3000 };
const today = new Date();
const isoDate = (date) => date.toISOString().slice(0, 10);
const monthValue = isoDate(today).slice(0, 7);
const dayInCurrentMonth = (day) => `${monthValue}-${String(Math.min(day, today.getDate() || 1)).padStart(2, "0")}`;

const seedTransactions = () => [
  { id: "seed-1", type: "expense", amount: 540, category: "Food & dining", date: dayInCurrentMonth(2), payment: "UPI", note: "Lunch at Green Spoon" },
  { id: "seed-2", type: "expense", amount: 1250, category: "Transport", date: dayInCurrentMonth(4), payment: "UPI", note: "Metro and cabs" },
  { id: "seed-3", type: "expense", amount: 2199, category: "Shopping", date: dayInCurrentMonth(6), payment: "Card", note: "Everyday essentials" },
  { id: "seed-4", type: "expense", amount: 1499, category: "Entertainment", date: dayInCurrentMonth(8), payment: "Card", note: "Weekend movie night" },
  { id: "seed-5", type: "expense", amount: 3100, category: "Bills & utilities", date: dayInCurrentMonth(1), payment: "Bank transfer", note: "Internet and electricity" },
  { id: "seed-6", type: "income", amount: 65000, category: "Other", date: dayInCurrentMonth(1), payment: "Bank transfer", note: "Monthly salary" },
];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.transactions)) return { transactions: saved.transactions, budgets: { ...defaultBudgets, ...saved.budgets } };
  } catch (_) { /* Start fresh if a saved value is corrupted. */ }
  return { transactions: seedTransactions(), budgets: { ...defaultBudgets } };
}

let state = loadState();
let selectedMonth = monthValue;
let selectedType = "expense";
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const formatMoney = (amount) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount || 0);
const categoryInfo = (name) => categories.find((category) => category.name === name) || categories.at(-1);
const escapeHTML = (value) => String(value).replace(/[&<>'\"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
const monthTransactions = () => state.transactions.filter((transaction) => transaction.date.startsWith(selectedMonth));
const expenses = () => monthTransactions().filter((transaction) => transaction.type === "expense");
const sum = (items) => items.reduce((total, item) => total + Number(item.amount), 0);
const saveState = () => localStorage.setItem(storageKey, JSON.stringify(state));

function populateCategoryControls() {
  $("#category").innerHTML = categories.map((category) => `<option value="${category.name}">${category.name}</option>`).join("");
  $("#categoryFilter").innerHTML = `<option value="all">All categories</option>${categories.map((category) => `<option value="${category.name}">${category.name}</option>`).join("")}`;
}

function renderSummary() {
  const monthItems = monthTransactions();
  const income = sum(monthItems.filter((item) => item.type === "income"));
  const spent = sum(monthItems.filter((item) => item.type === "expense"));
  const totalBudget = sum(Object.values(state.budgets));
  const balance = income - spent;
  const percentage = totalBudget ? Math.round((spent / totalBudget) * 100) : 0;

  $("#incomeTotal").textContent = formatMoney(income);
  $("#expenseTotal").textContent = formatMoney(spent);
  $("#balanceTotal").textContent = formatMoney(balance);
  $("#incomeCount").textContent = income ? `${monthItems.filter((item) => item.type === "income").length} income item${monthItems.filter((item) => item.type === "income").length === 1 ? "" : "s"}` : "No income this month";
  $("#expenseChange").textContent = spent ? `${expenses().length} expense${expenses().length === 1 ? "" : "s"} recorded` : "No expenses yet";
  $("#balanceCopy").textContent = balance >= 0 ? "Income minus spending" : "Spending exceeds income";
  $("#sidebarBudget").textContent = formatMoney(totalBudget);
  $("#sidebarProgress").style.width = `${Math.min(percentage, 100)}%`;
  $("#sidebarProgress").style.background = percentage > 100 ? "var(--coral)" : "var(--purple)";
  $("#sidebarBudgetCopy").textContent = totalBudget ? `${percentage}% of budget used` : "Set a monthly budget";
}

function renderChart() {
  const totals = categories.map((category) => ({ ...category, amount: sum(expenses().filter((expense) => expense.category === category.name)) })).filter((item) => item.amount > 0);
  const total = sum(totals);
  $("#chartTotal").textContent = formatMoney(total);
  if (!total) {
    $("#donutChart").style.background = "#eeeafc";
    $("#categoryLegend").innerHTML = "<li><span class=\"legend-dot\" style=\"background:#b6b1cf\"></span><span>No spending yet</span><strong>—</strong></li>";
    return;
  }
  let position = 0;
  const sections = totals.map((item) => {
    const start = position;
    position += (item.amount / total) * 100;
    return `${item.color} ${start}% ${position}%`;
  });
  $("#donutChart").style.background = `conic-gradient(${sections.join(",")})`;
  $("#categoryLegend").innerHTML = totals.map((item) => `<li><span class="legend-dot" style="background:${item.color}"></span><span>${item.name}</span><strong>${formatMoney(item.amount)}</strong></li>`).join("");
}

function renderBudgets() {
  const spendingByCategory = Object.fromEntries(categories.map((category) => [category.name, sum(expenses().filter((expense) => expense.category === category.name))]));
  const visible = categories.filter((category) => state.budgets[category.name] || spendingByCategory[category.name]);
  $("#budgetList").innerHTML = visible.length ? visible.map((category) => {
    const spent = spendingByCategory[category.name];
    const budget = Number(state.budgets[category.name]) || 0;
    const percentage = budget ? Math.round((spent / budget) * 100) : 0;
    return `<div class="budget-row ${percentage > 100 ? "over" : ""}"><span class="budget-name">${category.name}</span><div class="progress-track"><span style="width:${Math.min(percentage, 100)}%;background:${percentage > 100 ? "var(--coral)" : category.color}"></span></div><span class="budget-amount">${formatMoney(spent)} / ${formatMoney(budget)}</span></div>`;
  }).join("") : "<p class=\"empty-state\">Add a budget to start tracking it.</p>";
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
}

function renderTransactions() {
  const filter = $("#categoryFilter").value;
  const query = $("#searchTransactions").value.trim().toLowerCase();
  const items = monthTransactions()
    .filter((item) => filter === "all" || item.category === filter)
    .filter((item) => !query || `${item.note} ${item.category} ${item.payment}`.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date));
  $("#transactionList").innerHTML = items.map((item) => {
    const category = categoryInfo(item.category);
    const title = item.note || item.category;
    const safeTitle = escapeHTML(title);
    return `<article class="transaction"><span class="transaction-icon" style="color:${category.color};background:${category.tint}">${item.type === "income" ? "↓" : category.icon}</span><div class="transaction-title">${safeTitle}<small>${item.category} · ${item.payment}</small></div><time class="transaction-meta" datetime="${item.date}">${formatDate(item.date)}</time><strong class="transaction-amount ${item.type}">${item.type === "income" ? "+" : "−"}${formatMoney(item.amount)}</strong><button class="delete-transaction" title="Delete transaction" aria-label="Delete ${safeTitle}" data-delete="${item.id}">×</button></article>`;
  }).join("");
  $("#emptyState").hidden = items.length > 0;
}

function renderAll() { renderSummary(); renderChart(); renderBudgets(); renderTransactions(); }

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function openBudgetDialog() {
  $("#budgetInputs").innerHTML = categories.map((category) => `<label>${category.name}<input type="number" min="0" step="500" name="${category.name}" value="${state.budgets[category.name] || 0}" /></label>`).join("");
  $("#budgetDialog").showModal();
}

function setTransactionType(type) {
  selectedType = type;
  $("#transactionType").value = type;
  document.querySelectorAll(".type-button").forEach((button) => button.classList.toggle("active", button.dataset.type === type));
  $("#category").value = type === "income" ? "Other" : "Food & dining";
}

function init() {
  populateCategoryControls();
  $("#monthPicker").value = monthValue;
  $("#date").value = isoDate(today);
  renderAll();

  $("#transactionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const amount = Number($("#amount").value);
    if (!amount || amount <= 0) return;
    state.transactions.push({ id: `tx-${Date.now()}`, type: selectedType, amount, category: $("#category").value, date: $("#date").value, payment: $("#payment").value, note: $("#note").value.trim() });
    saveState();
    selectedMonth = $("#date").value.slice(0, 7);
    $("#monthPicker").value = selectedMonth;
    event.target.reset();
    $("#date").value = isoDate(today);
    setTransactionType("expense");
    renderAll();
    showToast("Transaction saved.");
  });

  document.querySelectorAll(".type-button").forEach((button) => button.addEventListener("click", () => setTransactionType(button.dataset.type)));
  $("#monthPicker").addEventListener("change", (event) => { selectedMonth = event.target.value || monthValue; renderAll(); });
  $("#categoryFilter").addEventListener("change", renderTransactions);
  $("#searchTransactions").addEventListener("input", renderTransactions);
  $("#transactionList").addEventListener("click", (event) => {
    const id = event.target.closest("[data-delete]")?.dataset.delete;
    if (!id) return;
    state.transactions = state.transactions.filter((item) => item.id !== id);
    saveState(); renderAll(); showToast("Transaction removed.");
  });
  $("#addExpenseTop").addEventListener("click", () => { $("#add-heading").scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => $("#amount").focus(), 450); });
  $("#scrollToTransactions").addEventListener("click", () => $("#transactions").scrollIntoView({ behavior: "smooth", block: "start" }));
  [$("#manageBudgets"), $("#manageBudgetsInline")].forEach((button) => button.addEventListener("click", openBudgetDialog));
  $("#closeDialog").addEventListener("click", () => $("#budgetDialog").close());
  $("#cancelBudgets").addEventListener("click", () => $("#budgetDialog").close());
  $("#budgetForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    categories.forEach((category) => { state.budgets[category.name] = Number(data.get(category.name)) || 0; });
    saveState(); $("#budgetDialog").close(); renderAll(); showToast("Budgets updated.");
  });
}

init();
