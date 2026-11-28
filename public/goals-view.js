/* =========================================================
   GOALS VIEW ("Meine Ziele")
   Desktop: timeline / cards / list on the left and a detail
   panel for the selected goal on the right.
   Mobile: cards only; the selected card expands in place.

   Loaded before index.js; it uses the data and helpers defined
   there (goals, accounts, t, tf, chf, savedForGoal, ...) only
   at call time.
   ========================================================= */

const MOBILE_QUERY = window.matchMedia("(max-width: 899px)");

let goalFilter = "active";   // active | dated | reached | acc:<account name>
let selectedGoalId = null;   // goal shown in the detail panel / expanded card

/* Colours per category; other categories get a stable colour from the palette */
const CATEGORY_COLORS = {
    steuern: "#FACC15",
    ferien: "#F472B6",
    pc: "#FB923C",
    kamera: "#A78BFA",
    velo: "#34D399"
};
const EXTRA_COLORS = ["#22D3EE", "#A78BFA", "#34D399", "#F472B6", "#FB923C", "#FACC15"];

function isMobileView() {
    return MOBILE_QUERY.matches;
}

/* Older versions stored "normal" for the detail view */
function normalizeViewMode(mode) {
    if (mode === "normal") return "cards";
    return ["timeline", "cards", "list"].includes(mode) ? mode : "timeline";
}

function goalColor(goal) {
    const category = (goal.category || "").toLowerCase();
    if (!category || category === "auto") return "var(--accent)";
    if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
    let hash = 0;
    for (const ch of category) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return EXTRA_COLORS[hash % EXTRA_COLORS.length];
}

function isReached(goal) {
    return goal.target > 0 && savedForGoal(goal.id) >= goal.target;
}

/* "CHF 7'530" - used for the big amounts in the new layout */
function money(n) {
    return "CHF " + Math.round(n).toLocaleString("de-CH");
}

function plainNumber(n) {
    return Math.round(n).toLocaleString("de-CH");
}

/* Month + year in the UI language, e.g. "Aug. 2028" */
function formatMonthYear(date) {
    return date.toLocaleDateString(getLocale(), { month: "short", year: "numeric" });
}

function monthStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date, months) {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

/* Expected month in which the goal is reached (honours start date and
   forecast overrides). Returns null if reached or no monthly rate. */
function forecastDate(goal) {
    const saved = savedForGoal(goal.id);
    if (saved >= goal.target || !(goal.monthly > 0)) return null;

    const start = monthStart(isGoalInFuture(goal) ? new Date(goal.startDate) : new Date());
    const overrides = goal.prognoseOverrides || {};
    let planned = saved;
    let months = 0;
    while (planned < goal.target && months < 240) {
        months++;
        planned += overrides[months] || goal.monthly;
    }
    return addMonths(start, months);
}

/* Monthly rate needed to reach the target by the target month, counted the
   same way as forecastDate() so both numbers agree.
   Returns { amount } or { overdue: true } or null (no target date / reached). */
function neededMonthly(goal) {
    const saved = savedForGoal(goal.id);
    if (!goal.targetDate || saved >= goal.target) return null;
    const start = monthStart(isGoalInFuture(goal) ? new Date(goal.startDate) : new Date());
    const target = monthStart(targetDateOf(goal));
    const months = (target.getFullYear() - start.getFullYear()) * 12 + target.getMonth() - start.getMonth();
    if (months <= 0) return { overdue: true };
    return { amount: Math.ceil((goal.target - saved) / months) };
}

function targetDateOf(goal) {
    return goal.targetDate ? new Date(goal.targetDate + "T12:00:00") : null;
}

/* Sort key: target date, otherwise forecast; goals without both go last */
function goalSortKey(goal) {
    const date = targetDateOf(goal) || forecastDate(goal);
    return date ? date.getTime() : Number.MAX_SAFE_INTEGER;
}

/* Goals matching the current filter, sorted by date */
function getVisibleGoals() {
    return goals
        .filter(goal => {
            const reached = isReached(goal);
            if (goalFilter === "reached") return reached;
            if (reached) return false;
            if (goalFilter === "dated") return Boolean(goal.targetDate);
            if (goalFilter.startsWith("acc:")) {
                const name = goalFilter.slice(4);
                return accounts.some(a => a.goalId === goal.id && a.name === name);
            }
            return true;
        })
        .sort((a, b) => goalSortKey(a) - goalSortKey(b));
}

/* Short status line under the goal name, e.g. "bis Aug. 2028" */
function goalSubtitle(goal) {
    if (isReached(goal)) return t("detail.reached");
    if (isGoalInFuture(goal)) return tf("detail.startsAt", { date: formatMonthYear(new Date(goal.startDate)) });
    const forecast = forecastDate(goal);
    if (forecast) return tf("detail.until", { date: formatMonthYear(forecast) });
    const target = targetDateOf(goal);
    if (target) return tf("detail.targetAt", { date: formatMonthYear(target) });
    return t("detail.noRate");
}

function goalPercent(goal) {
    const saved = savedForGoal(goal.id);
    return goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0;
}

/* ---------- actions ---------- */

function selectGoal(goalId) {
    if (isMobileView() && selectedGoalId === goalId) {
        selectedGoalId = null; // tapping the open card collapses it
    } else {
        selectedGoalId = goalId;
    }
    render();
}

function setGoalFilter(filter) {
    goalFilter = goalFilter === filter && filter !== "active" ? "active" : filter;
    render();
}

function setGoalView(mode) {
    goalViewMode = normalizeViewMode(mode);
    localStorage.setItem("goalViewMode", goalViewMode);
    render();
}

/* ---------- time axis ---------- */

/* Shared time range for timeline and mini timelines */
function getTimeRange(list) {
    const now = monthStart(new Date());
    let end = addMonths(now, 12);
    list.forEach(goal => {
        [forecastDate(goal), targetDateOf(goal)].forEach(d => {
            if (d && d > end) end = monthStart(d);
        });
    });
    end = addMonths(end, 1);
    const maxEnd = addMonths(now, 120);
    if (end > maxEnd) end = maxEnd;
    return { start: addMonths(now, -1), now, end };
}

/* Position of a date inside a range in percent (0..100) */
function positionIn(range, date, from = range.start) {
    const total = range.end - from;
    const value = ((date - from) / total) * 100;
    return Math.max(0, Math.min(100, value));
}

/* Start and end of a goal's bar inside a range */
function barGeometry(goal, range, from) {
    const startDate = goal.startDate && isGoalInFuture(goal) ? new Date(goal.startDate) : from;
    const end = forecastDate(goal) || targetDateOf(goal);
    const left = positionIn(range, startDate, from);
    const right = end ? positionIn(range, end, from) : 100;
    return { left, width: Math.max(right - left, 1.5), marker: end ? right : null };
}

/* ---------- rendering ---------- */

function renderGoalsView() {
    const listEl = document.getElementById("goal-list");
    const detailEl = document.getElementById("goal-detail");
    if (!listEl || !detailEl) return;

    const visible = getVisibleGoals();
    const mobile = isMobileView();

    if (mobile) {
        if (selectedGoalId !== null && !visible.some(g => g.id === selectedGoalId)) selectedGoalId = null;
    } else if (!visible.some(g => g.id === selectedGoalId)) {
        selectedGoalId = visible.length ? visible[0].id : null;
    }

    renderViewSwitch();
    renderGoalChips();
    renderTotals();

    const view = mobile ? "cards" : goalViewMode;
    document.getElementById("tab-my-goals").dataset.view = view;

    if (goals.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><p>' + t("empty.noGoals") + '</p>' +
            '<button type="button" class="btn-primary-lg" onclick="switchTab(\'new-goal\')">' + icon("plus") + ' ' + t("nav.newGoal") + '</button></div>';
        detailEl.innerHTML = "";
        return;
    }

    if (visible.length === 0) {
        listEl.innerHTML = '<div class="empty-state"><p>' + t("detail.emptyFilter") + '</p></div>';
        detailEl.innerHTML = "";
        return;
    }

    if (view === "timeline") listEl.innerHTML = renderTimeline(visible);
    else if (view === "list") listEl.innerHTML = renderGoalRows(visible);
    else listEl.innerHTML = renderGoalCards(visible);

    const selected = goals.find(g => g.id === selectedGoalId);
    detailEl.innerHTML = selected && !mobile ? renderDetailPanel(selected) : "";
}

function renderViewSwitch() {
    const el = document.getElementById("view-switch");
    if (!el) return;
    const views = [["cards", "grid", "view.cards"], ["list", "list", "view.list"], ["timeline", "calendar", "view.timeline"]];
    el.innerHTML = views.map(([mode, ico, key]) =>
        '<button type="button" class="pill' + (goalViewMode === mode ? ' active' : '') + '" onclick="setGoalView(\'' + mode + '\')">' +
        icon(ico, 15) + '<span>' + t(key) + '</span></button>'
    ).join("");
}

function renderGoalChips() {
    const chipsEl = document.getElementById("goal-chips");
    const reachedEl = document.getElementById("goal-reached-chip");
    if (!chipsEl || !reachedEl) return;

    const active = goals.filter(g => !isReached(g));
    const reached = goals.filter(isReached);
    const accountNames = [...new Set(accounts
        .filter(a => active.some(g => g.id === a.goalId))
        .map(a => a.name)
        .filter(Boolean))].sort((a, b) => a.localeCompare(b));

    const chip = (filter, label) =>
        '<button type="button" class="chip' + (goalFilter === filter ? ' active' : '') + '" data-filter="' + escapeHtml(filter) + '" onclick="setGoalFilter(this.dataset.filter)">' + label + '</button>';

    let html = chip("active",
        '<span class="lg-only">' + t("filter.active") + '</span><span class="sm-only">' + t("filter.activeShort") + '</span> · ' + active.length);
    html += chip("dated", t("filter.dated"));
    accountNames.forEach(name => {
        html += chip("acc:" + name, escapeHtml(name));
    });
    chipsEl.innerHTML = html;

    if (reached.length === 0) {
        reachedEl.innerHTML = "";
        return;
    }
    const label = reached.length === 1
        ? tf("filter.reachedOne", { name: escapeHtml(reached[0].name) })
        : tf("filter.reachedMany", { n: reached.length });
    reachedEl.innerHTML = '<button type="button" class="chip chip-ghost' + (goalFilter === "reached" ? ' active' : '') + '" onclick="setGoalFilter(\'reached\')">' +
        icon("check", 14) + '<span>' + label + '</span></button>';
}

/* Total box in the sidebar and progress ring in the mobile header */
function renderTotals() {
    const totalSaved = goals.reduce((sum, g) => sum + savedForGoal(g.id), 0);
    const totalTarget = goals.reduce((sum, g) => sum + (g.target || 0), 0);
    const pct = totalTarget > 0 ? Math.min((totalSaved / totalTarget) * 100, 100) : 0;

    const side = document.getElementById("side-total");
    if (side) {
        side.innerHTML =
            '<div class="side-total-label">' + t("detail.total") + '</div>' +
            '<div class="side-total-value">' + money(totalSaved) + '</div>' +
            '<div class="bar"><span style="width:' + pct + '%"></span></div>' +
            '<div class="side-total-sub">' + tf("detail.totalOf", { pct: Math.round(pct), amount: plainNumber(totalTarget) }) + '</div>';
    }

    const headRing = document.getElementById("head-ring");
    if (headRing) headRing.innerHTML = progressRing(pct, 46, 5);
}

/* Circular progress indicator */
function progressRing(pct, size, stroke) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - Math.min(pct, 100) / 100);
    return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px">' +
        '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
        '<circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '"/>' +
        '<circle class="ring-value" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '" ' +
        'stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
        '</svg><span class="ring-label">' + Math.round(pct) + '%</span></div>';
}

/* ---- Timeline (desktop) ---- */
function renderTimeline(list) {
    const range = getTimeRange(list);
    const months = (range.end.getFullYear() - range.start.getFullYear()) * 12 + range.end.getMonth() - range.start.getMonth();
    const step = months <= 18 ? 1 : months <= 36 ? 2 : months <= 72 ? 3 : 6;

    let ticks = "";
    let yearLines = "";
    for (let i = 0; i < months; i++) {
        const date = addMonths(range.start, i);
        const m = date.getMonth();
        const left = positionIn(range, date);
        if (m === 0) {
            const label = date.toLocaleDateString(getLocale(), { month: "short" }).replace(".", "") + " " + String(date.getFullYear()).slice(2);
            ticks += '<span class="tl-tick year" style="left:' + left + '%">' + label + '</span>';
            if (i > 0) yearLines += '<span class="tl-yearline" style="left:' + left + '%"></span>';
        } else if ((m + 1) % step === 0 && !(step > 1 && (m === 1 || m === 11))) {
            // Months right next to a year label are skipped to avoid overlaps
            ticks += '<span class="tl-tick" style="left:' + left + '%">' + date.toLocaleDateString(getLocale(), { month: "short" }).replace(".", "") + '</span>';
        }
    }

    const todayPos = positionIn(range, new Date());

    let rows = "";
    list.forEach(goal => {
        const pct = goalPercent(goal);
        const bar = barGeometry(goal, range, range.start);
        const forecast = forecastDate(goal);
        rows +=
            '<div class="tl-row' + (goal.id === selectedGoalId ? ' selected' : '') + (isGoalInFuture(goal) ? ' future' : '') + '" style="--gc:' + goalColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
                '<div class="tl-label">' +
                    '<span class="gicon">' + goalIconSvg(goal, 16) + '</span>' +
                    '<div class="tl-label-text"><div class="tl-name">' + escapeHtml(goal.name) + '</div><div class="tl-pct">' + Math.round(pct) + '%</div></div>' +
                '</div>' +
                '<div class="tl-track">' +
                    '<div class="tl-bar' + (bar.marker === null ? ' open-ended' : '') + '" style="left:' + bar.left + '%;width:' + bar.width + '%">' +
                        '<div class="tl-fill" style="width:' + pct + '%"></div>' +
                    '</div>' +
                    (bar.marker !== null
                        ? '<span class="tl-marker" style="left:' + bar.marker + '%" title="' + (forecast ? formatMonthYear(forecast) : '') + '"></span>'
                        : '') +
                '</div>' +
            '</div>';
    });

    return '<div class="panel timeline">' +
        '<div class="tl-head"><div class="tl-axis">' +
            '<span class="tl-today-label" style="left:' + todayPos + '%">' + t("tl.today") + '</span>' + ticks +
        '</div></div>' +
        '<div class="tl-body">' +
            '<div class="tl-overlay">' + yearLines + '<span class="tl-todayline" style="left:' + todayPos + '%"></span></div>' +
            rows +
        '</div>' +
        '<div class="tl-legend">' +
            '<span><i class="lg-saved"></i>' + t("legend.saved") + '</span>' +
            '<span><i class="lg-open"></i>' + t("legend.open") + '</span>' +
            '<span><i class="lg-reach"></i>' + t("legend.reach") + '</span>' +
        '</div>' +
    '</div>';
}

/* ---- Cards (desktop grid + mobile list) ---- */
function renderGoalCards(list) {
    const range = getTimeRange(list);
    const from = range.now;

    // Year labels for the mini timelines
    let yearLabels = "";
    for (let y = from.getFullYear() + 1; y <= range.end.getFullYear(); y++) {
        const left = positionIn(range, new Date(y, 0, 1), from);
        if (left > 14 && left < 96) yearLabels += '<span style="left:' + left + '%">' + y + '</span>';
    }

    return '<div class="gcards">' + list.map(goal => {
        const pct = goalPercent(goal);
        const bar = barGeometry(goal, range, from);
        const open = goal.id === selectedGoalId;
        return '<div class="gcard' + (open ? ' selected' : '') + (isGoalInFuture(goal) ? ' future' : '') + '" style="--gc:' + goalColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
            '<div class="gcard-head">' +
                '<span class="gicon">' + goalIconSvg(goal, 18) + '</span>' +
                '<div class="gcard-title"><div class="gcard-name">' + escapeHtml(goal.name) + '</div><div class="gcard-sub">' + goalSubtitle(goal) + '</div></div>' +
                '<div class="gcard-pct">' + Math.round(pct) + '%</div>' +
            '</div>' +
            '<div class="mini-tl">' +
                '<span class="mini-today"></span>' +
                '<div class="mini-bar" style="left:' + bar.left + '%;width:' + bar.width + '%"><div class="mini-fill" style="width:' + pct + '%"></div></div>' +
                (bar.marker !== null ? '<span class="mini-marker" style="left:' + bar.marker + '%"></span>' : '') +
            '</div>' +
            '<div class="mini-labels"><span class="first">' + t("tl.today") + '</span>' + yearLabels + '</div>' +
            (open ? '<div class="gcard-body" onclick="event.stopPropagation()">' + renderGoalBody(goal, true) + '</div>' : '') +
        '</div>';
    }).join("") + '</div>';
}

/* ---- Compact list (desktop) ---- */
function renderGoalRows(list) {
    return '<div class="panel glist">' + list.map(goal => {
        const saved = savedForGoal(goal.id);
        const pct = goalPercent(goal);
        return '<div class="grow' + (goal.id === selectedGoalId ? ' selected' : '') + '" style="--gc:' + goalColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
            '<span class="gicon">' + goalIconSvg(goal, 16) + '</span>' +
            '<div class="grow-main">' +
                '<div class="grow-top"><span class="grow-name">' + escapeHtml(goal.name) + '</span><span class="grow-amount">' + plainNumber(saved) + ' / ' + plainNumber(goal.target) + ' CHF</span></div>' +
                '<div class="bar"><span style="width:' + pct + '%"></span></div>' +
            '</div>' +
            '<div class="grow-side"><div class="grow-pct">' + Math.round(pct) + '%</div><div class="grow-sub">' + goalSubtitle(goal) + '</div></div>' +
        '</div>';
    }).join("") + '</div>';
}

/* ---- Detail panel (desktop) ---- */
function renderDetailPanel(goal) {
    const saved = savedForGoal(goal.id);
    const pct = goalPercent(goal);
    const goalAccounts = [...new Set(accounts.filter(a => a.goalId === goal.id).map(a => a.name))];
    const sub = goalAccounts.concat(goal.tags || []).map(escapeHtml).join(" · ");

    return '<div class="panel detail" style="--gc:' + goalColor(goal) + '">' +
        '<div class="detail-top">' +
            '<span class="gicon gicon-lg">' + goalIconSvg(goal, 22) + '</span>' +
            '<div class="detail-tools">' +
                '<button type="button" class="tool-btn" title="' + t("goal.forecast") + '" onclick="openPrognoseModal(' + goal.id + ')">' + icon("forecast", 16) + '</button>' +
                '<button type="button" class="tool-btn" title="' + t("goal.edit") + '" onclick="openEditModal(' + goal.id + ')">' + icon("pencil", 16) + '</button>' +
                '<button type="button" class="tool-btn danger" title="' + t("goal.delete") + '" onclick="deleteGoal(' + goal.id + ')">' + icon("trash", 16) + '</button>' +
            '</div>' +
        '</div>' +
        '<div class="detail-name">' + escapeHtml(goal.name) + '</div>' +
        (sub ? '<div class="detail-sub">' + sub + '</div>' : '') +
        '<div class="detail-hero">' +
            progressRing(pct, 84, 8) +
            '<div><div class="detail-amount">' + money(saved) + '</div><div class="detail-of">' + tf("detail.of", { amount: plainNumber(goal.target) }) + '</div></div>' +
        '</div>' +
        renderGoalBody(goal, false) +
    '</div>';
}

/* Stats, tip, notes, history and actions; shared by panel and mobile card */
function renderGoalBody(goal, mobile) {
    const saved = savedForGoal(goal.id);
    const reached = saved >= goal.target;
    const forecast = forecastDate(goal);
    const target = targetDateOf(goal);
    const needed = neededMonthly(goal);
    const active = isGoalActive(goal);

    let forecastText = "–";
    if (reached) forecastText = t("detail.reached");
    else if (forecast) forecastText = formatMonthYear(forecast);

    let neededText = "–";
    if (needed && needed.overdue) neededText = t("detail.overdue");
    else if (needed) neededText = chf(needed.amount);

    // Hint whether the monthly rate is enough to meet the target date
    let tip = "";
    if (reached) {
        tip = '<div class="tip ok">' + t("goal.reached") + '</div>';
    } else if (needed && needed.overdue) {
        tip = '<div class="tip warn">' + t("tip.pastDeadline") + '</div>';
    } else if (needed && goal.monthly < needed.amount) {
        tip = '<div class="tip warn">' + tf("tip.catchUp", { amount: chf(needed.amount) }) + '</div>';
    } else if (needed) {
        tip = '<div class="tip ok">' + t("tip.onTrack") + '</div>';
    }

    let html = "";
    if (mobile) {
        html += '<div class="gcard-amount"><strong>' + money(saved) + '</strong><span>' + tf("detail.of", { amount: plainNumber(goal.target) }) + '</span></div>';
    }
    html +=
        '<div class="stat-grid">' +
            '<div class="stat"><span>' + t("detail.forecast") + '</span><strong>' + forecastText + '</strong></div>' +
            '<div class="stat"><span>' + t("detail.targetDate") + '</span><strong>' + (target ? formatDate(goal.targetDate) : "–") + '</strong></div>' +
            '<div class="stat"><span>' + t("detail.rate") + '</span><strong>' + (goal.monthly > 0 ? chf(goal.monthly) : "–") + '</strong></div>' +
            '<div class="stat"><span>' + t("detail.needed") + '</span><strong>' + neededText + '</strong></div>' +
        '</div>' +
        tip;

    if (goal.notes) html += '<p class="detail-notes">' + escapeHtml(goal.notes) + '</p>';
    html += renderHistoryHtml(goal);

    const depositBtn = '<button type="button" class="btn-primary-lg" onclick="openDepositModal(' + goal.id + ')"' + (active ? '' : ' disabled') + '>' +
        (active ? t("goal.deposit") : tf("detail.startsAt", { date: formatMonthYear(new Date(goal.startDate)) })) + '</button>';

    if (mobile) {
        html += '<div class="gcard-actions">' + depositBtn +
            '<button type="button" class="round-btn" title="' + t("goal.edit") + '" onclick="openEditModal(' + goal.id + ')">' + icon("pencil", 16) + '</button>' +
            '<button type="button" class="round-btn" title="' + t("goal.forecast") + '" onclick="openPrognoseModal(' + goal.id + ')">' + icon("forecast", 16) + '</button>' +
            '<button type="button" class="round-btn danger" title="' + t("goal.delete") + '" onclick="deleteGoal(' + goal.id + ')">' + icon("trash", 16) + '</button>' +
            '</div>';
    } else {
        html += depositBtn;
    }
    return html;
}

/* Re-render when switching between mobile and desktop layout */
MOBILE_QUERY.addEventListener("change", () => {
    if (typeof render === "function") render();
});
