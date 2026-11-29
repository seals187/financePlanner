/* =========================================================
   ACCOUNTS VIEW ("Meine Konten")
   Desktop: key figures, account cards with the share of each
   goal, detail panel (donut, latest movements, actions).
   Mobile: swipeable account cards with the goals below.
   Both: a movements page per account, grouped by month.
   Also contains the create / edit / delete account dialog.
   ========================================================= */

let selectedAccountId = null;
let accountsMode = "overview";        // overview | movements
let movementsGoalFilter = "all";      // all | goal id
let editingAccountId = null;
let accountModalColor = "blue";
let accountModalCallback = null;      // called with the new account id (used by the goal form)

/* ---------- derived values ---------- */

/* Sum of the monthly rates of the active, started goals of an account */
function accountMonthlyInflow(accountId) {
    return goalsOfAccount(accountId).filter(g => isGoalActive(g) && !isReached(g)).reduce((s, g) => s + (g.monthly || 0), 0);
}

function accountMovements(accountId) {
    return goalsOfAccount(accountId)
        .flatMap(g => movementsOf(g.id))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

function lastRealDeposit(accountId) {
    const ids = new Set(goalsOfAccount(accountId).map(g => g.id));
    return deposits.filter(d => ids.has(d.goalId) && d.kind !== "initial").map(d => d.date).sort().pop() || null;
}

function accountSubline(account) {
    const parts = [];
    if (account.bank) parts.push(escapeHtml(account.bank));
    if (account.ibanLast4) parts.push("…" + escapeHtml(account.ibanLast4));
    return parts.join(" · ");
}

function accountIconTile(account, size = 18) {
    return '<span class="gicon acc-icon" style="--gc:' + accountColor(account) + '">' + icon("bank", size) + '</span>';
}

/* ---------- actions ---------- */

function selectAccount(accountId) {
    selectedAccountId = accountId;
    render();
}

function showAccountMovements(accountId) {
    selectedAccountId = accountId;
    accountsMode = "movements";
    movementsGoalFilter = "all";
    window.scrollTo(0, 0);
    render();
}

function showAccountsOverview() {
    accountsMode = "overview";
    render();
}

function setMovementsFilter(value) {
    movementsGoalFilter = value === "all" ? "all" : Number(value);
    render();
}

/* ---------- rendering ---------- */

function renderAccountsView() {
    const root = document.getElementById("accounts-root");
    if (!root) return;

    if (!accounts.some(a => a.id === selectedAccountId)) {
        selectedAccountId = accounts.length ? accounts[0].id : null;
    }
    if (accountsMode === "movements" && selectedAccountId !== null) {
        root.innerHTML = renderMovementsPage(accountById(selectedAccountId));
        return;
    }

    const head =
        '<div class="page-head">' +
            '<div class="page-head-text"><h1 class="page-title">' + t("accounts.title") + '</h1>' +
            '<p class="page-sub">' + t("accounts.subtitle") + '</p></div>' +
            '<button type="button" class="btn-small lg-flex" onclick="openAccountModal()">' + icon("plus", 15) + ' ' + t("accounts.add") + '</button>' +
            '<button type="button" class="round-btn sm-flex" title="' + t("accounts.add") + '" onclick="openAccountModal()">' + icon("plus", 18) + '</button>' +
        '</div>';

    if (accounts.length === 0) {
        root.innerHTML = head + '<div class="empty-state"><p>' + t("accounts.empty") + '</p>' +
            '<button type="button" class="btn-primary-lg" onclick="openAccountModal()">' + icon("plus") + ' ' + t("accounts.add") + '</button></div>';
        return;
    }

    root.innerHTML = head +
        '<div class="acc-desktop">' + renderAccountKpis() +
            '<div class="accounts-layout">' +
                '<div class="acc-list">' + accounts.map(renderAccountCard).join("") +
                    '<button type="button" class="acc-add" onclick="openAccountModal()">' + icon("plus", 16) + ' ' + t("accounts.addLong") + '</button>' +
                '</div>' +
                '<aside class="acc-detail-wrap">' + renderAccountDetail(accountById(selectedAccountId)) + '</aside>' +
            '</div>' +
        '</div>' +
        '<div class="acc-mobile">' + renderAccountsMobile() + '</div>';

    setupAccountCarousel();
}

function renderAccountKpis() {
    const total = accounts.reduce((s, a) => s + accountBalance(a.id), 0);
    const inflow = accounts.reduce((s, a) => s + accountMonthlyInflow(a.id), 0);

    // Extra = real deposits this month beyond the planned rates
    const monthFrom = monthStart(new Date());
    const onAccounts = goals.filter(g => accountById(g.accountId));
    const thisMonth = realDepositsBetween(monthFrom, addMonths(monthFrom, 1), onAccounts).reduce((s, d) => s + d.amount, 0);
    const extra = Math.max(0, thisMonth - inflow);

    const unused = accounts.find(a => accountBalance(a.id) === 0);
    let third;
    if (unused) {
        const upcoming = goalsOfAccount(unused.id).filter(isGoalInFuture).map(g => g.startDate).sort()[0];
        third = '<div class="kpi"><span>' + t("accounts.unused") + '</span><strong>' + escapeHtml(unused.name) + '</strong>' +
            '<em class="warn-text">' + (upcoming ? tf("detail.startsAt", { date: formatMonthYear(parseIso(upcoming)) }) : t("accounts.noGoals")) + '</em></div>';
    } else {
        const last = accounts.map(a => lastRealDeposit(a.id)).filter(Boolean).sort().pop();
        third = '<div class="kpi"><span>' + t("accounts.lastDeposit") + '</span><strong>' + (last ? relativeWhen(last) : "–") + '</strong>' +
            '<em>' + (last ? formatShortDate(last) : "") + '</em></div>';
    }

    return '<div class="kpi-row">' +
        '<div class="kpi"><span>' + t("accounts.totalInGoals") + '</span><strong>' + money(total) + '</strong><em>' + tf("accounts.overN", { n: accounts.length }) + '</em></div>' +
        '<div class="kpi"><span>' + t("accounts.inflow") + '</span><strong>' + money(inflow) + '</strong>' +
            '<em class="ok-text">' + (extra > 0 ? tf("accounts.extra", { amount: plainNumber(extra), month: formatMonthName(new Date()) }) : tf("accounts.thisMonth", { amount: plainNumber(thisMonth) })) + '</em></div>' +
        third +
    '</div>';
}

/* Stacked bar: share of each goal in the account balance (2px gaps) */
function accountShareBar(account) {
    const total = accountBalance(account.id);
    const parts = goalsOfAccount(account.id).map(g => ({ goal: g, value: Math.max(savedForGoal(g.id), 0) }));
    if (total <= 0) return '<div class="share-bar share-bar-empty"></div>';
    return '<div class="share-bar">' + parts.filter(p => p.value > 0).map(p =>
        '<span style="flex:' + p.value + ';background:' + goalColor(p.goal) + '" title="' + escapeHtml(p.goal.name) + ' · ' + money(p.value) + '"></span>'
    ).join("") + '</div>';
}

function renderAccountCard(account) {
    const goalsHere = goalsOfAccount(account.id);
    const inflow = accountMonthlyInflow(account.id);
    return '<div class="acc-card' + (account.id === selectedAccountId ? ' selected' : '') + '" style="--gc:' + accountColor(account) + '" onclick="selectAccount(' + account.id + ')">' +
        '<div class="acc-card-head">' + accountIconTile(account) +
            '<div class="acc-card-title"><div class="acc-name">' + escapeHtml(account.name) + '</div><div class="acc-sub">' + accountSubline(account) + '</div></div>' +
            '<div class="acc-card-total"><strong>' + money(accountBalance(account.id)) + '</strong>' +
            '<span>' + tf(goalsHere.length === 1 ? "accounts.goalsOne" : "accounts.goalsN", { n: goalsHere.length }) + (inflow > 0 ? ' · +' + plainNumber(inflow) + t("accounts.perMonthShort") : '') + '</span></div>' +
        '</div>' +
        accountShareBar(account) +
        '<div class="acc-legend">' + goalsHere.map(g =>
            '<span><i style="background:' + goalColor(g) + '"></i>' + escapeHtml(g.name) + ' ' + plainNumber(savedForGoal(g.id)) + '</span>').join("") + '</div>' +
    '</div>';
}

/* Donut chart of the goal shares (2px surface gaps between segments) */
function accountDonut(account, size = 170) {
    const total = accountBalance(account.id);
    const r = size / 2 - 14;
    const c = 2 * Math.PI * r;
    const parts = goalsOfAccount(account.id).map(g => ({ goal: g, value: Math.max(savedForGoal(g.id), 0) })).filter(p => p.value > 0);
    let offset = 0;
    const gap = parts.length > 1 ? 3 : 0;
    const segments = parts.map(p => {
        const length = (p.value / total) * c;
        const seg = '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + goalColor(p.goal) + '" stroke-width="22" ' +
            'stroke-dasharray="' + Math.max(length - gap, 0.5).toFixed(2) + ' ' + (c - Math.max(length - gap, 0.5)).toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" ' +
            'transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"><title>' + escapeHtml(p.goal.name) + ' · ' + money(p.value) + '</title></circle>';
        offset += length;
        return seg;
    }).join("");
    return '<div class="donut" style="width:' + size + 'px;height:' + size + 'px">' +
        '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + escapeHtml(account.name) + '">' +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--track)" stroke-width="22"/>' + segments + '</svg>' +
        '<div class="donut-label"><strong>' + plainNumber(total) + '</strong><span>' + escapeHtml(appConfig.currency) + '</span></div></div>';
}

function renderAccountDetail(account) {
    if (!account) return "";
    const total = accountBalance(account.id);
    const goalsHere = goalsOfAccount(account.id);
    const last = lastRealDeposit(account.id);
    const movements = accountMovements(account.id).slice(0, 4);

    return '<div class="panel acc-detail" style="--gc:' + accountColor(account) + '">' +
        '<div class="acc-detail-head"><div><div class="detail-name">' + escapeHtml(account.name) + '</div>' +
            '<div class="detail-sub">' + accountSubline(account) + '</div></div>' +
            '<button type="button" class="tool-btn" title="' + t("accounts.edit") + '" onclick="openAccountModal(' + account.id + ')">' + icon("pencil", 16) + '</button></div>' +
        (total > 0 ? '<div class="donut-wrap">' + accountDonut(account) + '</div>' : '') +
        '<div class="acc-goal-rows">' + goalsHere.map(g => {
            const value = savedForGoal(g.id);
            return '<div class="acc-goal-row"><i style="background:' + goalColor(g) + '"></i><span class="name">' + escapeHtml(g.name) + '</span>' +
                '<strong>' + plainNumber(value) + '</strong><span class="pct">' + (total > 0 ? Math.round((value / total) * 100) : 0) + '%</span></div>';
        }).join("") + (goalsHere.length === 0 ? '<p class="muted-hint">' + t("accounts.noGoals") + '</p>' : '') + '</div>' +
        '<div class="stat-grid">' +
            '<div class="stat"><span>' + t("accounts.inflow") + '</span><strong>' + money(accountMonthlyInflow(account.id)) + '</strong></div>' +
            '<div class="stat"><span>' + t("accounts.lastDeposit") + '</span><strong>' + (last ? relativeWhen(last) : "–") + '</strong></div>' +
        '</div>' +
        '<div class="section-head"><h4>' + t("accounts.latestMovements") + '</h4>' +
            (movements.length ? '<button type="button" class="link-btn" onclick="showAccountMovements(' + account.id + ')">' + t("accounts.showAll") + '</button>' : '') + '</div>' +
        (movements.length ? '<div class="mv-list">' + movements.map(renderMovementRow).join("") + '</div>' : '<p class="muted-hint">' + t("history.empty") + '</p>') +
        renderAccountActions(account) +
    '</div>';
}

function renderAccountActions(account, withEdit = false) {
    const canDeposit = goalsOfAccount(account.id).some(isGoalActive);
    return '<div class="acc-actions">' +
        '<button type="button" class="btn-primary-lg" onclick="openDepositModal(null, { accountId: ' + account.id + ' })"' + (canDeposit ? '' : ' disabled') + '>' + t("goal.deposit") + '</button>' +
        '<button type="button" class="btn-ghost" onclick="openTransferModal({ accountId: ' + account.id + ' })">' + t("transfer.title") + '</button>' +
        (withEdit ? '<button type="button" class="round-btn" title="' + t("accounts.edit") + '" onclick="openAccountModal(' + account.id + ')">' + icon("pencil", 16) + '</button>' : '') +
    '</div>';
}

/* One movement row: goal icon, label, goal + date, signed amount */
function renderMovementRow(m) {
    const goal = goalById(m.goalId);
    return '<div class="mv-row" style="--gc:' + goalColor(goal) + '">' +
        '<span class="gicon">' + goalIconSvg(goal || {}, 16) + '</span>' +
        '<div class="mv-main"><div class="mv-label">' + movementLabel(m) + '</div>' +
        '<div class="mv-sub">' + escapeHtml(goal ? goal.name : "?") + ' · ' + formatDayMonth(m.date) + (m.kind === "initial" ? ' · ' + t("deposit.initialBalance") : '') + '</div></div>' +
        '<div class="mv-amount' + (m.amount < 0 ? ' negative' : '') + '">' + (m.amount > 0 ? '+' : '') + formatNumber(m.amount, Math.abs(m.amount % 1) > 0.001 ? 2 : 0) + '</div>' +
    '</div>';
}

/* ---- Mobile: carousel + goals of the selected account ---- */
function renderAccountsMobile() {
    const account = accountById(selectedAccountId);
    const cards = accounts.map(a => {
        const inflow = accountMonthlyInflow(a.id);
        return '<div class="acc-hero" style="--gc:' + accountColor(a) + '" data-account-id="' + a.id + '">' +
            '<div class="acc-hero-top"><span>' + escapeHtml(a.name) + '</span>' + icon("bank", 18) + '</div>' +
            '<div class="acc-hero-label">' + t("accounts.reserved") + '</div>' +
            '<div class="acc-hero-amount">' + money(accountBalance(a.id)) + '</div>' +
            '<div class="acc-hero-foot"><span>' + accountSubline(a) + '</span><span>' + (inflow > 0 ? '+' + plainNumber(inflow) + t("accounts.perMonthShort") : '') + '</span></div>' +
        '</div>';
    }).join("");
    const dots = accounts.map(a => '<i class="' + (a.id === selectedAccountId ? 'active' : '') + '"></i>').join("");

    return '<div class="acc-carousel" id="acc-carousel">' + cards + '</div>' +
        (accounts.length > 1 ? '<div class="carousel-dots">' + dots + '</div>' : '') +
        '<div id="acc-mobile-detail">' + renderAccountMobileDetail(account) + '</div>';
}

function renderAccountMobileDetail(account) {
    if (!account) return "";
    const total = accountBalance(account.id);
    const goalsHere = goalsOfAccount(account.id);
    return renderAccountActions(account, true) +
        '<div class="section-head"><h4>' + t("accounts.goalsHere") + '</h4><span class="muted">' + goalsHere.length + '</span></div>' +
        '<div class="acc-goal-list">' + goalsHere.map(g => {
            const value = savedForGoal(g.id);
            const pct = g.target > 0 ? Math.min((value / g.target) * 100, 100) : 0;
            return '<div class="acc-goal-item" style="--gc:' + goalDisplayColor(g) + '">' +
                '<span class="gicon" style="--gc:' + goalColor(g) + '">' + goalIconSvg(g, 16) + '</span>' +
                '<div class="acc-goal-main"><div class="name">' + escapeHtml(g.name) + '</div><div class="bar"><span style="width:' + pct + '%"></span></div></div>' +
                '<div class="acc-goal-side"><strong>' + plainNumber(value) + '</strong><span>' + tf("accounts.shareOfAccount", { pct: total > 0 ? Math.round((value / total) * 100) : 0 }) + '</span></div>' +
            '</div>';
        }).join("") + '</div>' +
        '<button type="button" class="link-row" onclick="showAccountMovements(' + account.id + ')">' + t("accounts.allMovements") + icon("chevronRight", 16) + '</button>';
}

/* Swiping the carousel selects the account in view */
function setupAccountCarousel() {
    const carousel = document.getElementById("acc-carousel");
    if (!carousel) return;
    const index = accounts.findIndex(a => a.id === selectedAccountId);
    const card = carousel.children[index];
    if (card) carousel.scrollLeft = card.offsetLeft - carousel.offsetLeft;

    let timer = null;
    carousel.addEventListener("scroll", () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const children = [...carousel.children];
            const center = carousel.scrollLeft + carousel.clientWidth / 2;
            const nearest = children.reduce((best, el) =>
                Math.abs(el.offsetLeft - carousel.offsetLeft + el.offsetWidth / 2 - center) < Math.abs(best.offsetLeft - carousel.offsetLeft + best.offsetWidth / 2 - center) ? el : best, children[0]);
            const id = Number(nearest.dataset.accountId);
            if (id !== selectedAccountId) {
                selectedAccountId = id;
                document.getElementById("acc-mobile-detail").innerHTML = renderAccountMobileDetail(accountById(id));
                document.querySelectorAll(".carousel-dots i").forEach((dot, i) => dot.classList.toggle("active", accounts[i].id === id));
            }
        }, 120);
    }, { passive: true });
}

/* ---- Movements page ---- */
function renderMovementsPage(account) {
    if (!account) return "";
    const goalsHere = goalsOfAccount(account.id);
    let movements = accountMovements(account.id);
    if (movementsGoalFilter !== "all") movements = movements.filter(m => m.goalId === movementsGoalFilter);

    // Net amount per month for the last 6 months
    const now = monthStart(new Date());
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const from = addMonths(now, -i);
        const key = monthKey(from);
        months.push({ date: from, value: movements.filter(m => m.date.startsWith(key)).reduce((s, m) => s + m.amount, 0) });
    }
    const max = Math.max(...months.map(m => Math.abs(m.value)), 1);
    const current = months[months.length - 1];

    const chips = '<button type="button" class="chip' + (movementsGoalFilter === "all" ? ' active' : '') + '" onclick="setMovementsFilter(\'all\')">' + t("filter.all") + '</button>' +
        goalsHere.map(g => '<button type="button" class="chip' + (movementsGoalFilter === g.id ? ' active' : '') + '" onclick="setMovementsFilter(' + g.id + ')">' + escapeHtml(g.name) + '</button>').join("");

    // Group by month
    let groups = "";
    let lastKey = "";
    movements.forEach(m => {
        const key = m.date.slice(0, 7);
        if (key !== lastKey) {
            if (lastKey) groups += '</div>';
            groups += '<div class="mv-group-title">' + parseIso(m.date).toLocaleDateString(getLocale(), { month: "long", year: "numeric" }) + '</div><div class="mv-list">';
            lastKey = key;
        }
        groups += renderMovementRow(m);
    });
    if (lastKey) groups += '</div>';

    return '<button type="button" class="back-link" onclick="showAccountsOverview()">' + icon("chevronLeft", 16) + escapeHtml(account.name) + '</button>' +
        '<h1 class="page-title">' + t("accounts.movements") + '</h1>' +
        '<div class="chips mv-chips">' + chips + '</div>' +
        '<div class="panel mv-summary">' +
            '<div><span class="muted">' + current.date.toLocaleDateString(getLocale(), { month: "long" }) + '</span>' +
            '<strong>' + money(current.value, { sign: true }) + '</strong></div>' +
            '<div class="mini-bars" role="img" aria-label="' + t("accounts.lastSixMonths") + '">' + months.map((m, i) =>
                '<span class="' + (i === months.length - 1 ? 'current' : '') + '" style="height:' + Math.max(8, (Math.abs(m.value) / max) * 100) + '%" title="' +
                m.date.toLocaleDateString(getLocale(), { month: "short", year: "numeric" }) + ': ' + money(m.value, { sign: true }) + '"></span>').join("") + '</div>' +
        '</div>' +
        (movements.length ? '<div class="mv-groups">' + groups + '</div>' : '<p class="muted-hint">' + t("history.empty") + '</p>');
}

/* ---------- account dialog ---------- */

function openAccountModal(accountId = null, { onSaved = null } = {}) {
    editingAccountId = accountId;
    accountModalCallback = onSaved;
    const account = accountById(accountId);
    document.getElementById("account-modal-title").textContent = account ? t("accounts.edit") : t("accounts.add");
    document.getElementById("account-name").value = account ? account.name : "";
    document.getElementById("account-bank").value = account ? account.bank || "" : "";
    document.getElementById("account-iban").value = account ? account.ibanLast4 || "" : "";
    accountModalColor = account ? account.color : PALETTE_ORDER[accounts.length % PALETTE_ORDER.length];
    renderAccountColorDots();
    renderAccountDeleteArea(account);
    document.getElementById("account-error").classList.add("hidden");
    document.getElementById("account-modal").classList.remove("hidden");
    setTimeout(() => document.getElementById("account-name").focus(), 0);
}

function closeAccountModal() {
    document.getElementById("account-modal").classList.add("hidden");
    editingAccountId = null;
    accountModalCallback = null;
}

function renderAccountColorDots() {
    document.getElementById("account-colors").innerHTML = PALETTE_ORDER.map(key =>
        '<button type="button" class="color-dot' + (key === accountModalColor ? ' active' : '') + '" style="--dot:' + paletteColor(key) + '" ' +
        'title="' + t("color." + key) + '" onclick="accountModalColor=\'' + key + '\'; renderAccountColorDots()"></button>').join("");
}

function renderAccountDeleteArea(account) {
    const area = document.getElementById("account-delete-area");
    if (!account) {
        area.classList.add("hidden");
        area.innerHTML = "";
        return;
    }
    const goalsHere = goalsOfAccount(account.id);
    const others = accounts.filter(a => a.id !== account.id);
    let html = '<div class="danger-title">' + t("accounts.deleteTitle") + '</div>';
    if (goalsHere.length === 0) {
        html += '<button type="button" class="btn-danger" onclick="deleteAccount(' + account.id + ')">' + t("accounts.delete") + '</button>';
    } else {
        // Goals keep their balance: they move to another account or lose theirs
        html += '<p class="muted-hint">' + tf("accounts.deleteMoveHint", { n: goalsHere.length }) + '</p>' +
            '<div class="danger-row"><select id="account-move-target">' +
                '<option value="">' + escapeHtml(t("form.noAccount")) + '</option>' +
                others.map(a => '<option value="' + a.id + '">' + escapeHtml(a.name) + '</option>').join("") + '</select>' +
            '<button type="button" class="btn-danger" onclick="deleteAccount(' + account.id + ', document.getElementById(\'account-move-target\').value)">' + t("accounts.moveAndDelete") + '</button></div>';
    }
    area.innerHTML = html;
    area.classList.remove("hidden");
}

/* Delete an account; its goals move to moveTo (an account id, or "" / null
   for no account) and keep their balance and movements */
function deleteAccount(accountId, moveTo = null) {
    const account = accountById(accountId);
    if (!account) return;
    if (!confirm(tf("accounts.deleteConfirm", { name: account.name }))) return;
    const target = accountById(Number(moveTo)) && Number(moveTo) !== accountId ? Number(moveTo) : null;
    goals.forEach(g => { if (g.accountId === accountId) g.accountId = target; });
    accounts = accounts.filter(a => a.id !== accountId);
    if (selectedAccountId === accountId) selectedAccountId = null;
    save();
    closeAccountModal();
    render();
}

document.getElementById("account-form").addEventListener("submit", e => {
    e.preventDefault();
    const name = document.getElementById("account-name").value.trim();
    const error = document.getElementById("account-error");
    const duplicate = accounts.some(a => a.id !== editingAccountId && a.name.toLowerCase() === name.toLowerCase());
    if (!name || duplicate) {
        error.textContent = duplicate ? t("accounts.duplicate") : t("accounts.nameRequired");
        error.classList.remove("hidden");
        return;
    }
    const values = {
        name,
        bank: document.getElementById("account-bank").value.trim(),
        ibanLast4: document.getElementById("account-iban").value.trim().slice(-4),
        color: accountModalColor
    };
    let id = editingAccountId;
    const existing = accountById(id);
    if (existing) {
        Object.assign(existing, values);
    } else {
        id = newId();
        accounts.push({ id, ...values });
        selectedAccountId = id;
    }
    const callback = accountModalCallback;
    save();
    closeAccountModal();
    if (callback) callback(id);
    render();
});
