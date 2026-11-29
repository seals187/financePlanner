/* =========================================================
   CORE
   Data (version 2), formatting, shared dialogs (deposit,
   deposit edit, transfer, forecast), tab handling, settings
   and app startup. The views live in their own files:
   goals-view.js, goal-form.js, accounts-view.js,
   dashboard-view.js, settings-view.js.
   ========================================================= */

/* ---------- 1. STATE ---------- */
let accounts = [];
let goals = [];
let deposits = [];
let transfers = [];

let appConfig = { appName: "financePlanner", version: "", currency: "CHF", defaults: {} };
let settings = {};
let currentLanguage = "de";
let goalViewMode = "timeline"; // timeline | cards | list (desktop only, mobile always shows cards)
let currentTab = "my-goals";

let depositingGoalId = null;
let editingDepositId = null;
let prognoseGoalId = null;
let prognoseEditMonth = null;
let prognoseMonthlyOverrides = {};
let expandedHistory = {};   // { goalId: true } - deposit history opened
let showAllHistory = {};    // { goalId: true } - show all movements instead of the latest few
const HISTORY_PREVIEW_COUNT = 5;

/* Validated categorical palette (dataviz reference ramps): one step for the
   light and one for the dark surface. Data stores the key, never the hex. */
const PALETTE = {
    blue:    { light: "#257de0", dark: "#338ced" },
    orange:  { light: "#f47230", dark: "#e76624" },
    aqua:    { light: "#00b894", dark: "#00a888" },
    yellow:  { light: "#f2a600", dark: "#d28e05" },
    magenta: { light: "#ee7fac", dark: "#e24d8b" },
    violet:  { light: "#6a4ce2", dark: "#9887ef" },
    gray:    { light: "#8a94a6", dark: "#6b7486" }
};
const PALETTE_ORDER = ["blue", "orange", "aqua", "yellow", "magenta", "violet"];

/* Category ids (labels come from the translations) and their colour keys */
const CATEGORIES = ["auto", "ferien", "hobby", "pflicht", "sicherheit", "steuern", "wohnen", "sonstiges"];
const CATEGORY_COLORS = {
    auto: "blue", hobby: "orange", wohnen: "aqua", pflicht: "yellow", steuern: "yellow", ferien: "magenta", sicherheit: "violet", sonstiges: "gray"
};

function isDarkTheme() {
    const theme = settings.theme || "dark";
    if (theme === "system") return !window.matchMedia("(prefers-color-scheme: light)").matches;
    return theme !== "light";
}

/* Hex value of a palette key for the current theme */
function paletteColor(key) {
    const entry = PALETTE[key] || PALETTE.blue;
    return isDarkTheme() ? entry.dark : entry.light;
}

function accountColor(account) {
    return paletteColor(account && account.color);
}

/* ---------- 2. TRANSLATION ---------- */
function t(key) {
    const text = translations[currentLanguage]?.[key];
    if (text === undefined) {
        return translations.de[key] !== undefined ? translations.de[key] : key;
    }
    return text;
}

/* Translate a key and fill {placeholders}, e.g. tf("history.count", { n: 3 }) */
function tf(key, vars = {}) {
    return Object.keys(vars).reduce((text, name) => text.split("{" + name + "}").join(vars[name]), t(key));
}

function categoryLabel(category) {
    if (!category) return t("category.none");
    const key = "category." + category;
    return translations.de[key] !== undefined ? t(key) : category;
}

/* ---------- 3. FORMATTING ---------- */
function getLocale() {
    return currentLanguage === "en" ? "en-GB" : currentLanguage === "fr" ? "fr-CH" : "de-CH";
}

function formatNumber(n, decimals = 0) {
    const locale = settings.numberFormat === "comma" ? "en-US" : "de-CH";
    return Number(n).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function plainNumber(n) {
    return formatNumber(Math.round(n));
}

/* Amount with currency in the user's number format, e.g. "CHF 17'080" */
function money(n, { exact = false, sign = false } = {}) {
    const value = exact ? Math.round(n * 100) / 100 : Math.round(n);
    const hasCents = exact && Math.abs(value % 1) > 0.001;
    let number = formatNumber(Math.abs(value), hasCents ? 2 : 0);
    if (value < 0) number = "−" + number;
    else if (sign && value > 0) number = "+" + number;
    const currency = appConfig.currency || "CHF";
    return settings.numberFormat === "suffix" ? number + " " + currency : currency + " " + number;
}

/* Older code paths use chf(); it follows the number format as well */
function chf(n) {
    return money(n);
}

function chfExact(n) {
    return money(n, { exact: true });
}

function todayIso() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function parseIso(isoDate) {
    return new Date(isoDate + "T12:00:00");
}

/* Long date, e.g. "31. Juli 2028" */
function formatDate(isoDate) {
    return parseIso(isoDate).toLocaleDateString(getLocale(), { day: "numeric", month: "long", year: "numeric" });
}

/* Short date, e.g. "26. Nov. 2026" */
function formatShortDate(isoDate) {
    if (!isoDate) return "";
    return parseIso(isoDate).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" });
}

/* Day + month, e.g. "26. Nov." */
function formatDayMonth(isoDate) {
    return parseIso(isoDate).toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
}

/* Month + year, e.g. "Aug. 2028" */
function formatMonthYear(date) {
    return date.toLocaleDateString(getLocale(), { month: "short", year: "numeric" });
}

function formatMonthName(date, long = false) {
    return date.toLocaleDateString(getLocale(), { month: long ? "long" : "short" }).replace(".", "");
}

/* Relative time, e.g. "vor 3 Tagen" / "3 days ago" */
function relativeWhen(isoDate) {
    const days = Math.round((parseIso(isoDate) - parseIso(todayIso())) / 86400000);
    const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });
    if (Math.abs(days) < 30) return rtf.format(days, "day");
    if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30.44), "month");
    return rtf.format(Math.round(days / 365), "year");
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

let idCounter = 0;
function newId() {
    idCounter = (idCounter + 1) % 1000;
    return Date.now() * 1000 + idCounter;
}

function monthStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date, months) {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function monthsBetween(from, to) {
    return (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
}

function monthKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

/* First month in which a goal's plan runs: its start month, or this month */
function planStart(goal) {
    return monthStart(isGoalInFuture(goal) ? parseIso(goal.startDate) : new Date());
}

/* Planned deposit of a goal in a calendar month: the forecast override for
   that month (prognoseOverrides["YYYY-MM"], e.g. a 13th salary in December),
   otherwise the monthly rate */
function plannedAmount(goal, date) {
    const override = goal.prognoseOverrides && goal.prognoseOverrides[monthKey(date)];
    return override > 0 ? override : (goal.monthly || 0);
}

/* Monthly rate needed to save `rest` from the start month until (not incl.)
   the target month. Months with a forecast override (e.g. a 13th salary)
   pay that amount instead of the rate, so only the other months share the
   rest. Returns { amount } or { overdue: true } when the target month is
   not after the start month. */
function neededRate(rest, start, targetDate, overrides = {}) {
    const months = monthsBetween(start, monthStart(targetDate));
    if (months <= 0) return { overdue: true };
    let fixed = 0;
    let free = 0;
    for (let m = 0; m < months; m++) {
        const override = overrides[monthKey(addMonths(start, m))];
        if (override > 0) fixed += override;
        else free++;
    }
    const left = rest - fixed;
    if (left <= 0) return { amount: 0 };
    // Every month has an override and they are not enough: the gap is still open
    return { amount: Math.ceil(free > 0 ? left / free : left) };
}

/* Older versions keyed overrides by month number counted from the current
   month ("1" = this month), so they shifted every month. Pin them to
   calendar months, counted from today as the best guess. */
function normalizePrognoseOverrides(goal) {
    const overrides = goal.prognoseOverrides;
    if (!overrides) return;
    const start = planStart(goal);
    const result = {};
    Object.entries(overrides).forEach(([key, amount]) => {
        if (/^\d+$/.test(key)) result[monthKey(addMonths(start, Number(key) - 1))] = amount;
        else result[key] = amount;
    });
    goal.prognoseOverrides = result;
}

/* ---------- 4. DATA HELPERS ---------- */
function goalById(id) {
    return goals.find(g => g.id === id) || null;
}

function accountById(id) {
    return accounts.find(a => a.id === id) || null;
}

function goalsOfAccount(accountId) {
    return goals.filter(g => g.accountId === accountId);
}

/* Current balance of a goal: deposits plus incoming minus outgoing transfers */
function savedForGoal(goalId) {
    let sum = 0;
    for (const d of deposits) if (d.goalId === goalId) sum += d.amount;
    for (const tr of transfers) {
        if (tr.toGoalId === goalId) sum += tr.amount;
        if (tr.fromGoalId === goalId) sum -= tr.amount;
    }
    return Math.round(sum * 100) / 100;
}

/* Goals without an account (accountId null) */
function goalsWithoutAccount() {
    return goals.filter(g => !accountById(g.accountId));
}

/* Whether a goal's money counts towards the overall progress on the dashboard */
function isCountedInTotal(goal) {
    return goal.countsInTotal !== false;
}

function countedGoals() {
    return goals.filter(isCountedInTotal);
}

/* Balance of the given goals at the end of a day (deposits and transfers) */
function balanceOfGoalsAt(list, date) {
    const ids = new Set(list.map(g => g.id));
    let sum = 0;
    for (const d of deposits) if (ids.has(d.goalId) && parseIso(d.date) <= date) sum += d.amount;
    for (const tr of transfers) {
        if (parseIso(tr.date) > date) continue;
        if (ids.has(tr.toGoalId)) sum += tr.amount;
        if (ids.has(tr.fromGoalId)) sum -= tr.amount;
    }
    return sum;
}

function accountBalance(accountId) {
    return goalsOfAccount(accountId).reduce((sum, g) => sum + savedForGoal(g.id), 0);
}

function isGoalActive(goal) {
    return !goal.startDate || parseIso(goal.startDate) <= new Date();
}

function isGoalInFuture(goal) {
    return Boolean(goal.startDate) && parseIso(goal.startDate) > new Date();
}

function isReached(goal) {
    return goal.target > 0 && savedForGoal(goal.id) >= goal.target;
}

/* Colour key of a category; custom categories get a stable palette slot */
function categoryColorKey(category) {
    const key = (category || "").toLowerCase();
    if (!key) return "gray";
    if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
    let hash = 0;
    for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return PALETTE_ORDER[hash % PALETTE_ORDER.length];
}

/* Colour key of a goal: its own colour if chosen, otherwise the category colour */
function goalColorKey(goal) {
    return goal && PALETTE[goal.color] ? goal.color : categoryColorKey(goal && goal.category);
}

function goalColor(goal) {
    return paletteColor(goalColorKey(goal));
}

/* All movements of a goal, newest first:
   { kind: "deposit" | "initial" | "in" | "out", id, date, amount (signed), comment, goalId, otherGoalId } */
function movementsOf(goalId) {
    const list = [];
    deposits.filter(d => d.goalId === goalId).forEach(d => list.push({
        kind: d.kind === "initial" ? "initial" : "deposit", id: d.id, date: d.date, amount: d.amount, comment: d.comment || "", goalId
    }));
    transfers.forEach(tr => {
        if (tr.toGoalId === goalId) list.push({ kind: "in", id: tr.id, date: tr.date, amount: tr.amount, comment: tr.comment || "", goalId, otherGoalId: tr.fromGoalId });
        if (tr.fromGoalId === goalId) list.push({ kind: "out", id: tr.id, date: tr.date, amount: -tr.amount, comment: tr.comment || "", goalId, otherGoalId: tr.toGoalId });
    });
    return list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/* Date on which the goal's balance first reached the target (or null) */
function reachedDate(goal) {
    if (!isReached(goal)) return null;
    const chronological = movementsOf(goal.id).reverse();
    let sum = 0;
    for (const m of chronological) {
        sum += m.amount;
        if (sum >= goal.target) return m.date;
    }
    return chronological.length ? chronological[chronological.length - 1].date : todayIso();
}

/* Real deposits (no initial balances, no transfers) inside [from, to) */
function realDepositsBetween(from, to, goalList = goals) {
    const ids = new Set(goalList.map(g => g.id));
    return deposits.filter(d => d.kind !== "initial" && ids.has(d.goalId) && parseIso(d.date) >= from && parseIso(d.date) < to);
}

/* Sum of monthly rates of all active (not reached) goals */
function totalMonthlyRate(list = goals) {
    return list.filter(g => !isReached(g)).reduce((sum, g) => sum + (g.monthly || 0), 0);
}

/* ---------- 5. LOAD & SAVE ---------- */
function save() {
    return api("/api/data", { method: "POST", body: { version: 2, accounts, goals, deposits, transfers } })
        .catch(e => {
            console.error("Saving failed:", e);
            if (e.message !== "unauthorized") alert(t("msg.saveFailed"));
        });
}

async function loadData() {
    const data = await api("/api/data");
    accounts = data.accounts || [];
    goals = data.goals || [];
    goals.forEach(normalizePrognoseOverrides);
    goals.forEach(g => { if (!accountById(g.accountId)) g.accountId = null; });
    deposits = data.deposits || [];
    transfers = data.transfers || [];
}

/* ---------- 6. SETTINGS ---------- */
function applySettings() {
    currentLanguage = settings.language || "de";
    goalViewMode = normalizeViewMode(settings.goalView);
    document.documentElement.lang = currentLanguage;
    document.documentElement.setAttribute("data-theme", settings.theme || "dark");
    document.documentElement.setAttribute("data-color", settings.accent || "blue");
    document.title = appConfig.appName;
    const brand = document.getElementById("brand-name");
    if (brand) brand.textContent = appConfig.appName;
    document.querySelectorAll(".currency-label").forEach(el => { el.textContent = appConfig.currency; });
}

/* Change one setting, store it on the server and re-render */
async function updateSetting(key, value) {
    settings[key] = value;
    applySettings();
    render();
    try {
        const result = await api("/api/me/settings", { method: "PUT", body: { [key]: value } });
        settings = result.settings;
        if (sessionUser) sessionUser.settings = settings;
    } catch (e) {
        console.error("Saving settings failed:", e);
    }
}

/* ---------- 7. TABS & RENDERING ---------- */
function switchTab(tabName) {
    if (!document.getElementById("tab-" + tabName)) tabName = "my-goals";
    if (tabName === "new-goal" && currentTab !== "new-goal" && typeof startGoalForm === "function" && !goalFormState) {
        startGoalForm(null);
    }
    currentTab = tabName;
    window.scrollTo(0, 0);
    document.querySelectorAll(".tab-content").forEach(tab => tab.classList.toggle("hidden", tab.id !== "tab-" + tabName));
    document.querySelectorAll(".nav-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tabName));
    render();
}

function updatePageText() {
    document.querySelectorAll("[data-i18n]").forEach(el => {
        el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
        el.placeholder = t(el.dataset.i18nPlaceholder);
    });
}

/* Re-render the visible tab (and the always visible parts) */
function render() {
    updatePageText();
    renderTotals();
    if (currentTab === "my-goals") {
        renderReminderBanner();
        renderGoalsView();
    }
    if (currentTab === "new-goal") renderGoalForm();
    if (currentTab === "my-accounts") renderAccountsView();
    if (currentTab === "dashboard") renderDashboard();
    if (currentTab === "settings") renderSettings();
}

/* Close a dialog when clicking on its dark background */
document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", e => {
        if (e.target === modal) modal.classList.add("hidden");
    });
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") document.querySelectorAll(".modal:not(.hidden)").forEach(m => m.classList.add("hidden"));
});

/* ---------- 8. DEPOSIT DIALOG ---------- */

/* Open the deposit dialog for a goal; with { accountId } the user can pick
   any active goal of that account */
function openDepositModal(goalId, { accountId = null } = {}) {
    const picker = document.getElementById("deposit-goal-picker");
    const select = document.getElementById("deposit-goal-select");
    if (accountId !== null) {
        const options = goalsOfAccount(accountId).filter(isGoalActive);
        if (options.length === 0) return;
        select.innerHTML = options.map(g => '<option value="' + g.id + '">' + escapeHtml(g.name) + '</option>').join("");
        goalId = goalId !== null && options.some(g => g.id === goalId) ? goalId : options[0].id;
        select.value = goalId;
        picker.classList.toggle("hidden", options.length < 2);
    } else {
        picker.classList.add("hidden");
    }

    const goal = goalById(goalId);
    if (!goal) return;
    if (!isGoalActive(goal)) {
        alert(tf("deposit.notActive", { date: formatMonthYear(parseIso(goal.startDate)) }));
        return;
    }

    fillDepositModal(goal);
    document.getElementById("deposit-date").value = todayIso();
    document.getElementById("deposit-date").max = todayIso();
    document.getElementById("deposit-amount").value = "";
    document.getElementById("deposit-comment").value = "";
    updateDepositPreview();
    document.getElementById("deposit-modal").classList.remove("hidden");
    setTimeout(() => document.getElementById("deposit-amount").focus(), 0);
}

function fillDepositModal(goal) {
    depositingGoalId = goal.id;
    const iconEl = document.getElementById("deposit-goal-icon");
    iconEl.innerHTML = goalIconSvg(goal);
    iconEl.style.setProperty("--gc", goalColor(goal));
    document.getElementById("deposit-goal-name").textContent = goal.name;

    const saved = savedForGoal(goal.id);
    const pct = goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0;
    document.getElementById("deposit-current-value").textContent = money(saved) + " / " + money(goal.target);
    document.getElementById("deposit-current-bar").style.width = pct + "%";

    // Quick amount chips fill in the amount; the user confirms with the button
    const chips = document.getElementById("deposit-buttons");
    chips.innerHTML = "";
    const quick = [];
    const rate = plannedAmount(goal, new Date());
    if (goal.monthly > 0) quick.push({ amount: rate, label: t("deposit.monthlyChip") + " · " + money(rate), monthly: true });
    [50, 100, 200, 500, 1000].forEach(amount => quick.push({ amount, label: money(amount) }));
    quick.forEach(chip => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "deposit-chip" + (chip.monthly ? " deposit-chip-monthly" : "");
        btn.textContent = chip.label;
        btn.dataset.amount = chip.amount;
        btn.onclick = () => {
            document.getElementById("deposit-amount").value = chip.amount;
            updateDepositPreview();
        };
        chips.appendChild(btn);
    });
}

document.getElementById("deposit-goal-select").addEventListener("change", e => {
    const goal = goalById(Number(e.target.value));
    if (goal) {
        fillDepositModal(goal);
        updateDepositPreview();
    }
});

function updateDepositPreview() {
    const goal = goalById(depositingGoalId);
    if (!goal) return;

    const amount = Number(document.getElementById("deposit-amount").value) || 0;
    const preview = document.getElementById("deposit-preview");
    const submit = document.getElementById("deposit-submit");

    document.querySelectorAll("#deposit-buttons .deposit-chip").forEach(btn => {
        btn.classList.toggle("active", Number(btn.dataset.amount) === amount);
    });

    if (amount <= 0) {
        preview.classList.add("hidden");
        submit.textContent = t("deposit.submitEmpty");
        return;
    }

    const saved = savedForGoal(goal.id);
    const newSaved = saved + amount;
    const pct = goal.target > 0 ? (newSaved / goal.target) * 100 : 0;
    preview.innerHTML =
        '<div class="deposit-preview-row"><span>' + t("deposit.newState") + '</span>' +
        '<strong>' + money(newSaved) + ' / ' + money(goal.target) + ' <em>(' + Math.round(pct) + '%)</em></strong></div>' +
        '<div class="bar"><span style="width:' + Math.min(pct, 100) + '%"></span></div>' +
        (saved < goal.target && newSaved >= goal.target ? '<div class="deposit-preview-goal">' + t("deposit.reachesGoal") + '</div>' : '');
    preview.classList.remove("hidden");
    submit.textContent = tf("deposit.submit", { amount: money(amount, { exact: true }) });
}

function closeDepositModal() {
    document.getElementById("deposit-modal").classList.add("hidden");
    depositingGoalId = null;
}

document.getElementById("deposit-amount").addEventListener("input", updateDepositPreview);

function addDeposit(goalId, amount, date, comment, kind = "deposit") {
    if (!goalById(goalId) || !(amount > 0)) return false;
    deposits.push({ id: newId(), goalId, date: date || todayIso(), amount: Math.round(amount * 100) / 100, comment: comment || "", kind });
    return true;
}

document.getElementById("deposit-form").addEventListener("submit", e => {
    e.preventDefault();
    const amount = Number(document.getElementById("deposit-amount").value);
    const date = document.getElementById("deposit-date").value || todayIso();
    const comment = document.getElementById("deposit-comment").value.trim();
    const goalId = depositingGoalId;
    if (amount > 0 && addDeposit(goalId, amount, date, comment)) {
        expandedHistory[goalId] = true;
        save();
        closeDepositModal();
        render();
    }
});

/* One click: deposit the planned amount of this month (monthly rate or
   forecast override) of a goal for today */
function depositMonthly(goalId) {
    const goal = goalById(goalId);
    if (!goal || !(goal.monthly > 0) || !isGoalActive(goal)) return;
    addDeposit(goalId, plannedAmount(goal, new Date()), todayIso(), "");
    save();
    render();
}

/* ---------- 9. EDIT / DELETE MOVEMENTS ---------- */
function editTransaction(depositId) {
    const deposit = deposits.find(d => d.id === depositId);
    if (!deposit) return;
    editingDepositId = depositId;
    document.getElementById("trans-edit-date").value = deposit.date;
    document.getElementById("trans-edit-date").max = todayIso();
    document.getElementById("trans-edit-amount").value = deposit.amount;
    document.getElementById("trans-edit-comment").value = deposit.comment || "";
    document.getElementById("trans-edit-initial").checked = deposit.kind === "initial";
    document.getElementById("trans-edit-modal").classList.remove("hidden");
}

function closeTransactionEditModal() {
    document.getElementById("trans-edit-modal").classList.add("hidden");
    editingDepositId = null;
}

function saveTransactionEdit() {
    const deposit = deposits.find(d => d.id === editingDepositId);
    if (!deposit) return;
    const amount = Number(document.getElementById("trans-edit-amount").value) || 0;
    if (amount <= 0) {
        alert(t("history.amountInvalid"));
        return;
    }
    deposit.amount = Math.round(amount * 100) / 100;
    deposit.date = document.getElementById("trans-edit-date").value || deposit.date;
    deposit.comment = document.getElementById("trans-edit-comment").value.trim();
    deposit.kind = document.getElementById("trans-edit-initial").checked ? "initial" : "deposit";
    save();
    closeTransactionEditModal();
    render();
}

function deleteTransaction(depositId) {
    const deposit = deposits.find(d => d.id === depositId);
    if (!deposit) return;
    if (confirm(tf("history.deleteConfirm", { date: formatShortDate(deposit.date), amount: money(deposit.amount, { exact: true }) }))) {
        deposits = deposits.filter(d => d.id !== depositId);
        save();
        render();
    }
}

function deleteTransfer(transferId) {
    const transfer = transfers.find(tr => tr.id === transferId);
    if (!transfer) return;
    if (confirm(tf("transfer.deleteConfirm", { date: formatShortDate(transfer.date), amount: money(transfer.amount, { exact: true }) }))) {
        transfers = transfers.filter(tr => tr.id !== transferId);
        save();
        render();
    }
}

/* Label for a movement, e.g. "Lohn" / "Umbuchung von Notgroschen" */
function movementLabel(m) {
    if (m.kind === "in") return tf("transfer.fromGoal", { name: escapeHtml(goalById(m.otherGoalId)?.name || "?") });
    if (m.kind === "out") return tf("transfer.toGoal", { name: escapeHtml(goalById(m.otherGoalId)?.name || "?") });
    if (m.comment) return escapeHtml(m.comment);
    return m.kind === "initial" ? t("deposit.initialBalance") : t("history.deposit");
}

/* ---------- 10. DEPOSIT HISTORY (goal card / detail panel) ---------- */
function toggleHistory(goalId) {
    expandedHistory[goalId] = !expandedHistory[goalId];
    if (!expandedHistory[goalId]) showAllHistory[goalId] = false;
    render();
}

function toggleHistoryAll(goalId) {
    showAllHistory[goalId] = !showAllHistory[goalId];
    render();
}

function renderHistoryHtml(goal) {
    const list = movementsOf(goal.id);
    const isOpen = expandedHistory[goal.id] || false;
    const summary = list.length === 0
        ? t("history.empty")
        : (list.length === 1 ? t("history.countOne") : tf("history.count", { n: list.length })) + " · " + tf("history.last", { when: relativeWhen(list[0].date) });

    let html = '<div class="history' + (isOpen ? ' open' : '') + '">' +
        '<button type="button" class="history-toggle" onclick="toggleHistory(' + goal.id + ')" aria-expanded="' + isOpen + '">' +
        '<span class="history-caret">▶</span><span class="history-title">' + t("history.title") + '</span>' +
        '<span class="history-summary">' + summary + '</span></button>';

    if (isOpen && list.length) {
        const visible = showAllHistory[goal.id] ? list : list.slice(0, HISTORY_PREVIEW_COUNT);
        html += '<ul class="history-list">' + visible.map(m => {
            const isTransfer = m.kind === "in" || m.kind === "out";
            const actions = isTransfer
                ? '<button type="button" class="icon-btn-sm danger" title="' + t("history.delete") + '" onclick="deleteTransfer(' + m.id + ')">' + icon("trash", 12) + '</button>'
                : '<button type="button" class="icon-btn-sm" title="' + t("history.edit") + '" onclick="editTransaction(' + m.id + ')">' + icon("pencil", 12) + '</button>' +
                  '<button type="button" class="icon-btn-sm danger" title="' + t("history.delete") + '" onclick="deleteTransaction(' + m.id + ')">' + icon("trash", 12) + '</button>';
            return '<li class="history-item">' +
                '<div class="history-date">' + formatShortDate(m.date) + '</div>' +
                '<div class="history-meta">' + movementLabel(m) + (m.kind === "initial" && m.comment ? ' · ' + t("deposit.initialBalance") : '') + '</div>' +
                '<div class="history-amount' + (m.amount < 0 ? ' negative' : '') + '">' + money(m.amount, { exact: true, sign: true }) + '</div>' +
                '<div class="history-actions">' + actions + '</div></li>';
        }).join("") + '</ul>';
        if (list.length > HISTORY_PREVIEW_COUNT) {
            html += '<button type="button" class="history-more" onclick="toggleHistoryAll(' + goal.id + ')">' +
                (showAllHistory[goal.id] ? t("history.showLess") : tf("history.showAll", { n: list.length })) + '</button>';
        }
    } else if (isOpen) {
        html += '<div class="history-empty">' + t("history.empty") + '</div>';
    }
    return html + '</div>';
}

/* ---------- 11. TRANSFER DIALOG ---------- */
function openTransferModal({ fromGoalId = null, toGoalId = null, accountId = null } = {}) {
    const from = document.getElementById("transfer-from");
    const to = document.getElementById("transfer-to");
    const withMoney = goals.filter(g => savedForGoal(g.id) > 0);
    if (withMoney.length === 0 || goals.length < 2) {
        alert(t("transfer.notPossible"));
        return;
    }
    const option = g => '<option value="' + g.id + '">' + escapeHtml(g.name) + ' · ' + money(savedForGoal(g.id)) + '</option>';
    from.innerHTML = withMoney.map(option).join("");
    to.innerHTML = goals.map(option).join("");

    let fromId = fromGoalId;
    if (fromId === null && accountId !== null) fromId = withMoney.find(g => g.accountId === accountId)?.id ?? null;
    if (fromId !== null && withMoney.some(g => g.id === fromId)) from.value = fromId;
    const toId = toGoalId ?? goals.find(g => g.id !== Number(from.value))?.id;
    if (toId !== undefined && toId !== null) to.value = toId;

    document.getElementById("transfer-amount").value = "";
    document.getElementById("transfer-date").value = todayIso();
    document.getElementById("transfer-date").max = todayIso();
    document.getElementById("transfer-comment").value = "";
    document.getElementById("transfer-error").classList.add("hidden");
    updateTransferPreview();
    document.getElementById("transfer-modal").classList.remove("hidden");
}

function closeTransferModal() {
    document.getElementById("transfer-modal").classList.add("hidden");
}

function updateTransferPreview() {
    const fromGoal = goalById(Number(document.getElementById("transfer-from").value));
    const toGoal = goalById(Number(document.getElementById("transfer-to").value));
    const amount = Number(document.getElementById("transfer-amount").value) || 0;
    const preview = document.getElementById("transfer-preview");
    if (!fromGoal || !toGoal || amount <= 0 || fromGoal.id === toGoal.id) {
        preview.classList.add("hidden");
        return;
    }
    preview.innerHTML =
        '<div class="deposit-preview-row"><span>' + escapeHtml(fromGoal.name) + '</span><strong>' + money(savedForGoal(fromGoal.id) - amount) + '</strong></div>' +
        '<div class="deposit-preview-row"><span>' + escapeHtml(toGoal.name) + '</span><strong>' + money(savedForGoal(toGoal.id) + amount) + '</strong></div>';
    preview.classList.remove("hidden");
}

["transfer-from", "transfer-to", "transfer-amount"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateTransferPreview);
});

document.getElementById("transfer-form").addEventListener("submit", e => {
    e.preventDefault();
    const fromGoalId = Number(document.getElementById("transfer-from").value);
    const toGoalId = Number(document.getElementById("transfer-to").value);
    const amount = Math.round((Number(document.getElementById("transfer-amount").value) || 0) * 100) / 100;
    const error = document.getElementById("transfer-error");
    let message = "";
    if (fromGoalId === toGoalId) message = t("transfer.sameGoal");
    else if (!(amount > 0)) message = t("history.amountInvalid");
    else if (amount > savedForGoal(fromGoalId)) message = tf("transfer.tooMuch", { amount: money(savedForGoal(fromGoalId), { exact: true }) });
    if (message) {
        error.textContent = message;
        error.classList.remove("hidden");
        return;
    }
    transfers.push({
        id: newId(), fromGoalId, toGoalId, amount,
        date: document.getElementById("transfer-date").value || todayIso(),
        comment: document.getElementById("transfer-comment").value.trim()
    });
    save();
    closeTransferModal();
    render();
});

/* ---------- 12. FORECAST DIALOG ---------- */
function openPrognoseModal(goalId) {
    const goal = goalById(goalId);
    if (!goal) return;
    prognoseGoalId = goalId;
    prognoseMonthlyOverrides = goal.prognoseOverrides ? { ...goal.prognoseOverrides } : {};
    document.getElementById("prognose-goal-name").textContent = goal.name;
    document.getElementById("prognose-target-display").textContent = money(goal.target);
    document.getElementById("prognose-saved-display").textContent = money(savedForGoal(goalId));
    updatePageText();
    updatePrognose();
    document.getElementById("prognose-modal").classList.remove("hidden");
}

/* Month by month plan until the target is reached (max. 5 years) */
function updatePrognose() {
    const goal = goalById(prognoseGoalId);
    if (!goal) return;
    const saved = savedForGoal(goal.id);
    const table = document.getElementById("prognose-table");
    const start = planStart(goal);
    const draft = { ...goal, prognoseOverrides: prognoseMonthlyOverrides };

    let planned = saved;
    let rows = "";
    for (let month = 1; month <= 60 && planned < goal.target; month++) {
        const date = addMonths(start, month - 1);
        const amount = plannedAmount(draft, date);
        if (!(amount > 0)) break;
        planned += amount;
        const reached = planned >= goal.target;
        const custom = prognoseMonthlyOverrides[monthKey(date)] !== undefined;
        rows += '<tr class="' + (reached ? 'reached' : '') + '">' +
            '<td>' + addMonths(start, month - 1).toLocaleDateString(getLocale(), { month: "long", year: "numeric" }) + '</td>' +
            '<td>' + money(Math.min(planned, goal.target)) + '</td>' +
            '<td class="muted">' + Math.round((Math.min(planned, goal.target) / goal.target) * 100) + '%</td>' +
            '<td><button type="button" class="link-btn' + (custom ? ' custom' : '') + '" onclick="openPrognoseEditModal(' + month + ')">' + money(amount) + (custom ? ' ✎' : '') + '</button></td>' +
            '</tr>';
    }
    table.innerHTML = rows || '<tr><td colspan="4" class="muted">' + t("goal.noMonthly") + '</td></tr>';
}

function openPrognoseEditModal(month) {
    const goal = goalById(prognoseGoalId);
    if (!goal) return;
    const date = addMonths(planStart(goal), month - 1);
    prognoseEditMonth = monthKey(date);
    document.getElementById("prognose-edit-month").textContent = date.toLocaleDateString(getLocale(), { month: "long", year: "numeric" });
    document.getElementById("prognose-edit-amount").value = prognoseMonthlyOverrides[prognoseEditMonth] || goal.monthly;
    document.getElementById("prognose-edit-modal").classList.remove("hidden");
    setTimeout(() => document.getElementById("prognose-edit-amount").select(), 0);
}

function savePrognoseEdit() {
    const amount = Number(document.getElementById("prognose-edit-amount").value) || 0;
    if (amount > 0) prognoseMonthlyOverrides[prognoseEditMonth] = amount;
    else delete prognoseMonthlyOverrides[prognoseEditMonth];
    closePrognoseEditModal();
    updatePrognose();
}

function closePrognoseEditModal() {
    document.getElementById("prognose-edit-modal").classList.add("hidden");
    prognoseEditMonth = null;
}

function closePrognoseModal() {
    document.getElementById("prognose-modal").classList.add("hidden");
    prognoseGoalId = null;
}

function savePrognose() {
    const goal = goalById(prognoseGoalId);
    if (!goal) return;
    if (Object.keys(prognoseMonthlyOverrides).length) goal.prognoseOverrides = { ...prognoseMonthlyOverrides };
    else delete goal.prognoseOverrides;
    save();
    closePrognoseModal();
    render();
}

function resetPrognose() {
    prognoseMonthlyOverrides = {};
    updatePrognose();
}

/* ---------- 13. GOAL ACTIONS ---------- */
function editGoal(goalId) {
    startGoalForm(goalId);
    switchTab("new-goal");
}

function deleteGoal(goalId) {
    const goal = goalById(goalId);
    if (!goal) return;
    if (!confirm(tf("goal.deleteConfirm", { name: goal.name }))) return;
    goals = goals.filter(g => g.id !== goalId);
    deposits = deposits.filter(d => d.goalId !== goalId);
    transfers = transfers.filter(tr => tr.fromGoalId !== goalId && tr.toGoalId !== goalId);
    if (selectedGoalId === goalId) selectedGoalId = null;
    save();
    render();
}

/* ---------- 14. REMINDERS ---------- */

/* Active goals with a monthly rate that have no real deposit this month */
function dueGoals() {
    const from = monthStart(new Date());
    const to = addMonths(from, 1);
    return goals.filter(g => g.monthly > 0 && isGoalActive(g) && !isReached(g) &&
        !deposits.some(d => d.goalId === g.id && d.kind !== "initial" && parseIso(d.date) >= from && parseIso(d.date) < to));
}

function reminderActive() {
    return settings.reminderEnabled && new Date().getDate() >= (settings.reminderDay || 25) &&
        localStorage.getItem("reminderDismissed") !== monthKey(new Date());
}

function renderReminderBanner() {
    const el = document.getElementById("reminder-banner");
    if (!el) return;
    const due = reminderActive() ? dueGoals() : [];
    if (due.length === 0) {
        el.innerHTML = "";
        return;
    }
    el.innerHTML = '<div class="reminder">' +
        '<div class="reminder-head"><span class="reminder-icon">' + icon("bell", 16) + '</span>' +
        '<strong>' + tf("reminder.title", { n: due.length }) + '</strong>' +
        '<button type="button" class="tool-btn" title="' + t("reminder.dismiss") + '" onclick="dismissReminder()">' + icon("close", 14) + '</button></div>' +
        '<div class="reminder-items">' + due.map(g =>
            '<button type="button" class="chip" style="--gc:' + goalColor(g) + '" onclick="depositMonthly(' + g.id + ')">' +
            icon("plus", 12) + ' ' + escapeHtml(g.name) + ' · ' + money(plannedAmount(g, new Date())) + '</button>').join("") +
        (due.length > 1 ? '<button type="button" class="chip active" onclick="depositAllDue()">' + tf("reminder.all", { amount: money(due.reduce((s, g) => s + plannedAmount(g, new Date()), 0)) }) + '</button>' : '') +
        '</div></div>';
}

function depositAllDue() {
    dueGoals().forEach(g => addDeposit(g.id, plannedAmount(g, new Date()), todayIso(), ""));
    save();
    render();
}

function dismissReminder() {
    localStorage.setItem("reminderDismissed", monthKey(new Date()));
    render();
}

/* Browser notification once per day while a tab is open */
function notifyDueGoals() {
    if (!("Notification" in window) || Notification.permission !== "granted" || !reminderActive()) return;
    if (localStorage.getItem("reminderNotified") === todayIso()) return;
    const due = dueGoals();
    if (due.length === 0) return;
    localStorage.setItem("reminderNotified", todayIso());
    new Notification(appConfig.appName, { body: tf("reminder.notification", { n: due.length, names: due.map(g => g.name).join(", ") }) });
}

/* ---------- 15. STARTUP ---------- */
document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        if (btn.dataset.tab === "new-goal") goalFormState = null; // always start a fresh goal from the navigation
        if (btn.dataset.tab === "settings") settingsSection = null;
        switchTab(btn.dataset.tab);
    });
});

async function startApp() {
    renderStaticIcons();
    try {
        await loadSessionUser();
        appConfig = sessionUser.config;
        settings = sessionUser.settings;
        applySettings();
        await loadData();
    } catch (e) {
        if (e.message !== "unauthorized") {
            document.body.innerHTML = '<p class="empty-state">' + escapeHtml(e.message) + '</p>';
        }
        return;
    }
    switchTab(settings.startPage || "my-goals");
    notifyDueGoals();
    setInterval(notifyDueGoals, 60 * 60 * 1000);
}

startApp();
