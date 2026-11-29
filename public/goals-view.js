/* =========================================================
   GOALS VIEW ("Meine Ziele")
   Desktop: timeline / cards / list on the left and a detail
   panel for the selected goal on the right.
   Mobile: cards only; the selected card expands in place.
   Reached goals are shown after the active ones unless the
   user hides them (settings.hideReached).

   Uses data and helpers from core.js at call time.
   ========================================================= */

const MOBILE_QUERY = window.matchMedia("(max-width: 899px)");

let goalFilter = "all";      // all | active | dated | reached | acc:<account id>
let selectedGoalId = null;   // goal shown in the detail panel / expanded card

function isMobileView() {
    return MOBILE_QUERY.matches;
}

/* Older versions stored "normal" for the detail view */
function normalizeViewMode(mode) {
    if (mode === "normal") return "cards";
    return ["timeline", "cards", "list"].includes(mode) ? mode : "timeline";
}

function targetDateOf(goal) {
    return goal.targetDate ? parseIso(goal.targetDate) : null;
}

/* Sort key: target date, otherwise forecast; goals without both go last */
function goalSortKey(goal) {
    const date = targetDateOf(goal) || forecastDate(goal);
    return date ? date.getTime() : Number.MAX_SAFE_INTEGER;
}

/* Goals matching the current filter: active ones by date, reached ones after */
function getVisibleGoals() {
    const matches = goals.filter(goal => {
        const reached = isReached(goal);
        if (goalFilter === "reached") return reached;
        if (goalFilter === "active") return !reached;
        if (goalFilter === "dated") return Boolean(goal.targetDate) && !(reached && settings.hideReached);
        if (goalFilter === "noacc") return !accountById(goal.accountId) && !(reached && settings.hideReached);
        if (goalFilter.startsWith("acc:")) {
            return goal.accountId === Number(goalFilter.slice(4)) && !(reached && settings.hideReached);
        }
        return !(reached && settings.hideReached);
    });
    const active = matches.filter(g => !isReached(g)).sort((a, b) => goalSortKey(a) - goalSortKey(b));
    const reached = matches.filter(isReached).sort((a, b) => (reachedDate(b) || "").localeCompare(reachedDate(a) || ""));
    return active.concat(reached);
}

/* Short status line under the goal name, e.g. "bis Aug. 2028" */
function goalSubtitle(goal) {
    if (isReached(goal)) return tf("detail.reachedOn", { date: formatShortDate(reachedDate(goal)) });
    if (isGoalInFuture(goal)) return tf("detail.startsAt", { date: formatMonthYear(parseIso(goal.startDate)) });
    const forecast = forecastDate(goal);
    if (forecast) return tf("detail.until", { date: formatMonthYear(forecast) });
    const target = targetDateOf(goal);
    if (target) return tf("detail.targetAt", { date: formatMonthYear(target) });
    return t("detail.noRate");
}

/* " · nicht im Gesamtfortschritt" for goals left out of the overall progress */
function excludedHint(goal) {
    return isCountedInTotal(goal) ? '' : ' · <span class="excluded-hint">' + t("goal.notInTotal") + '</span>';
}

function goalPercent(goal) {
    const saved = savedForGoal(goal.id);
    return goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0;
}

/* Amount still missing to the target (0 when reached) */
function goalRest(goal) {
    return Math.max((goal.target || 0) - savedForGoal(goal.id), 0);
}

/* "noch 1'500": muted label, amount slightly emphasised */
function restHtml(amount) {
    return '<span class="rest">' + tf("rest.label", { amount: '<b>' + plainNumber(amount) + '</b>' }) + '</span>';
}

/* Colour used for bars etc.: reached goals are green */
function goalDisplayColor(goal) {
    return isReached(goal) ? "var(--success)" : goalColor(goal);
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
    goalFilter = goalFilter === filter && filter !== "all" ? "all" : filter;
    render();
}

function setGoalView(mode) {
    updateSetting("goalView", normalizeViewMode(mode));
}

/* ---------- time axis ---------- */

/* Shared time range; starts earlier when reached goals need room */
function getTimeRange(list) {
    const now = monthStart(new Date());
    let start = addMonths(now, -1);
    let end = addMonths(now, 12);
    list.forEach(goal => {
        [forecastDate(goal), targetDateOf(goal)].forEach(d => {
            if (d && d > end) end = monthStart(d);
        });
        const reached = reachedDate(goal);
        if (reached) {
            const first = goalStartDate(goal);
            if (first < start) start = monthStart(first);
        }
    });
    const minStart = addMonths(now, -24);
    if (start < minStart) start = minStart;
    end = addMonths(end, 1);
    const maxEnd = addMonths(now, 120);
    if (end > maxEnd) end = maxEnd;
    return { start, now, end };
}

/* First movement (or start date) of a goal */
function goalStartDate(goal) {
    const movements = movementsOf(goal.id);
    if (movements.length) return parseIso(movements[movements.length - 1].date);
    if (goal.startDate) return parseIso(goal.startDate);
    return new Date();
}

/* Position of a date inside a range in percent (0..100) */
function positionIn(range, date, from = range.start) {
    const total = range.end - from;
    const value = ((date - from) / total) * 100;
    return Math.max(0, Math.min(100, value));
}

/* Start and end of a goal's bar inside a range */
function barGeometry(goal, range, from) {
    const reached = reachedDate(goal);
    if (reached) {
        const left = positionIn(range, goalStartDate(goal), from);
        const right = positionIn(range, parseIso(reached), from);
        return { left, width: Math.max(right - left, 1.5), marker: right, reached: true };
    }
    const startDate = goal.startDate && isGoalInFuture(goal) ? parseIso(goal.startDate) : from;
    const end = forecastDate(goal) || targetDateOf(goal);
    const left = positionIn(range, startDate, from);
    const right = end ? positionIn(range, end, from) : 100;
    return { left, width: Math.max(right - left, 1.5), marker: end ? right : null, reached: false };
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

    const selected = goalById(selectedGoalId);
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
    const shownInAll = settings.hideReached ? active.length : goals.length;
    const usedAccounts = accounts.filter(a => goals.some(g => g.accountId === a.id)).sort((a, b) => a.name.localeCompare(b.name));

    const chip = (filter, label) =>
        '<button type="button" class="chip' + (goalFilter === filter ? ' active' : '') + '" data-filter="' + escapeHtml(filter) + '" onclick="setGoalFilter(this.dataset.filter)">' + label + '</button>';

    let html = chip("all", t("filter.all") + ' · ' + shownInAll);
    html += chip("active", t("filter.activeShort") + ' · ' + active.length);
    html += chip("dated", t("filter.dated"));
    usedAccounts.forEach(a => {
        html += chip("acc:" + a.id, escapeHtml(a.name));
    });
    if (goalsWithoutAccount().length > 0) html += chip("noacc", t("filter.noAccount"));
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
    const progress = overallProgress();

    const side = document.getElementById("side-total");
    if (side) {
        side.innerHTML =
            '<div class="side-total-label">' + t("detail.total") + '</div>' +
            '<div class="side-total-value">' + money(progress.saved) + '</div>' +
            '<div class="bar"><span style="width:' + progress.percent + '%"></span></div>' +
            '<div class="side-total-sub">' + tf("detail.totalOf", { pct: Math.round(progress.percent), amount: plainNumber(progress.target) }) +
                (progress.rest > 0 ? ' · ' + restHtml(progress.rest) : '') + '</div>';
    }

    const headRing = document.getElementById("head-ring");
    if (headRing) headRing.innerHTML = progressRing(progress.percent, 46, 5);
}

/* Circular progress indicator */
function progressRing(pct, size, stroke, label = Math.round(pct) + "%") {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - Math.min(pct, 100) / 100);
    return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px">' +
        '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
        '<circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '"/>' +
        '<circle class="ring-value" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '" ' +
        'stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
        '</svg><span class="ring-label">' + label + '</span></div>';
}

/* ---- Timeline (desktop) ---- */
function renderTimeline(list) {
    const range = getTimeRange(list);
    const months = monthsBetween(range.start, range.end);
    const step = months <= 18 ? 1 : months <= 36 ? 2 : months <= 72 ? 3 : 6;

    let ticks = "";
    let yearLines = "";
    for (let i = 0; i < months; i++) {
        const date = addMonths(range.start, i);
        const m = date.getMonth();
        const left = positionIn(range, date);
        if (m === 0) {
            ticks += '<span class="tl-tick year" style="left:' + left + '%">' + formatMonthName(date) + " " + String(date.getFullYear()).slice(2) + '</span>';
            if (i > 0) yearLines += '<span class="tl-yearline" style="left:' + left + '%"></span>';
        } else if ((m + 1) % step === 0 && !(step > 1 && (m === 1 || m === 11))) {
            // Months right next to a year label are skipped to avoid overlaps
            ticks += '<span class="tl-tick" style="left:' + left + '%">' + formatMonthName(date) + '</span>';
        }
    }

    const todayPos = positionIn(range, new Date());

    const rows = list.map(goal => {
        const pct = goalPercent(goal);
        const bar = barGeometry(goal, range, range.start);
        const forecast = forecastDate(goal);
        const title = bar.reached ? formatShortDate(reachedDate(goal)) : (forecast ? formatMonthYear(forecast) : "");
        return '<div class="tl-row' + (goal.id === selectedGoalId ? ' selected' : '') + (isGoalInFuture(goal) ? ' future' : '') + (bar.reached ? ' reached' : '') +
            '" style="--gc:' + goalDisplayColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
                '<div class="tl-label">' +
                    '<span class="gicon">' + goalIconSvg(goal, 16) + '</span>' +
                    '<div class="tl-label-text"><div class="tl-name">' + escapeHtml(goal.name) + '</div>' +
                        (bar.reached
                            ? '<div class="tl-pct">' + t("detail.reached") + '</div>'
                            : '<div class="tl-pct">' + Math.round(pct) + '%</div><div class="tl-pct">' + restHtml(goalRest(goal)) + '</div>' +
                              (goal.monthly > 0 ? '<div class="tl-pct">' + money(goal.monthly) + t("form.perMonthShort") + '</div>' : '')) +
                    '</div>' +
                '</div>' +
                '<div class="tl-track">' +
                    '<div class="tl-bar' + (bar.marker === null ? ' open-ended' : '') + '" style="left:' + bar.left + '%;width:' + bar.width + '%">' +
                        '<div class="tl-fill" style="width:' + pct + '%"></div>' +
                    '</div>' +
                    (bar.marker !== null
                        ? '<span class="tl-marker' + (bar.reached ? ' done' : '') + '" style="left:' + bar.marker + '%" title="' + title + '">' + (bar.reached ? icon("check", 12) : '') + '</span>'
                        : '') +
                '</div>' +
            '</div>';
    }).join("");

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
            (list.some(isReached) ? '<span><i class="lg-done"></i>' + t("detail.reached") + '</span>' : '') +
        '</div>' +
    '</div>';
}

/* Year labels of a mini timeline, leaving room at both ends */
function miniYearLabels(range, maxLeft) {
    let labels = "";
    for (let y = range.now.getFullYear() + 1; y <= range.end.getFullYear(); y++) {
        const left = positionIn(range, new Date(y, 0, 1), range.now);
        if (left > 14 && left < maxLeft) labels += '<span style="left:' + left + '%">' + y + '</span>';
    }
    return labels;
}

/* Mobile: each card runs from today to its own end (Prognose or target
   date), so a goal reached soon is as readable as one that takes years */
function ownCardRange(goal, now) {
    const end = forecastDate(goal) || targetDateOf(goal);
    if (!end) return null;
    const span = Math.max(addMonths(monthStart(end), 1) - now, addMonths(now, 1) - now);
    return { start: now, now, end: new Date(now.getTime() + span / 0.92), until: monthStart(end) };
}

/* ---- Cards (desktop grid + mobile list) ---- */
function renderGoalCards(list) {
    const shared = getTimeRange(list.filter(g => !isReached(g)));
    const sharedYears = miniYearLabels(shared, 90);
    const mobile = isMobileView();

    return '<div class="gcards">' + list.map(goal => {
        const pct = goalPercent(goal);
        const reached = isReached(goal);
        const own = mobile && !reached ? ownCardRange(goal, shared.now) : null;
        const range = own || shared;
        const from = range.now;
        const bar = reached ? { left: 0, width: 100, marker: null } : barGeometry(goal, range, from);
        let yearLabels = sharedYears;
        if (own) {
            const months = monthsBetween(from, own.until);
            yearLabels = miniYearLabels(own, 55) + '<span class="last">' + formatMonthYear(own.until) + ' · ' +
                (months > 0 ? tf("dash.inMonths", { n: months }) : t("stages.thisMonth")) + '</span>';
        }
        const open = goal.id === selectedGoalId;
        return '<div class="gcard' + (open ? ' selected' : '') + (isGoalInFuture(goal) ? ' future' : '') + (reached ? ' reached' : '') +
            '" style="--gc:' + goalDisplayColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
            '<div class="gcard-head">' +
                '<span class="gicon">' + goalIconSvg(goal, 18) + '</span>' +
                '<div class="gcard-title"><div class="gcard-name">' + escapeHtml(goal.name) + '</div><div class="gcard-sub">' + goalSubtitle(goal) + excludedHint(goal) + '</div></div>' +
                '<div class="gcard-side"><div class="gcard-pct">' + (reached ? icon("check", 20) : Math.round(pct) + '%') + '</div>' +
                    (reached ? '' : '<div class="gcard-meta">' + restHtml(goalRest(goal)) + '</div>' +
                        (goal.monthly > 0 ? '<div class="gcard-meta">' + money(goal.monthly) + t("form.perMonthShort") + '</div>' : '')) + '</div>' +
            '</div>' +
            '<div class="mini-tl">' +
                (reached ? '' : '<span class="mini-today"></span>') +
                '<div class="mini-bar" style="left:' + bar.left + '%;width:' + bar.width + '%"><div class="mini-fill" style="width:' + pct + '%"></div></div>' +
                (bar.marker !== null ? '<span class="mini-marker" style="left:' + bar.marker + '%"></span>' : '') +
            '</div>' +
            (reached
                ? '<div class="mini-labels"><span class="first">' + money(savedForGoal(goal.id)) + '</span></div>'
                : '<div class="mini-labels"><span class="first">' + t("tl.today") + '</span>' + yearLabels + '</div>') +
            (open ? '<div class="gcard-body" onclick="event.stopPropagation()">' + renderGoalBody(goal, true) + '</div>' : '') +
        '</div>';
    }).join("") + '</div>';
}

/* ---- Compact list (desktop) ---- */
function renderGoalRows(list) {
    return '<div class="panel glist">' + list.map(goal => {
        const saved = savedForGoal(goal.id);
        const pct = goalPercent(goal);
        const reached = isReached(goal);
        return '<div class="grow' + (goal.id === selectedGoalId ? ' selected' : '') + (reached ? ' reached' : '') + '" style="--gc:' + goalDisplayColor(goal) + '" onclick="selectGoal(' + goal.id + ')">' +
            '<span class="gicon">' + goalIconSvg(goal, 16) + '</span>' +
            '<div class="grow-main">' +
                '<div class="grow-top"><span class="grow-name">' + escapeHtml(goal.name) + '</span><span class="grow-amount">' + (reached ? '' : restHtml(goalRest(goal)) + '<span class="sep">·</span>') + plainNumber(saved) + ' / ' + money(goal.target) + '</span></div>' +
                '<div class="bar"><span style="width:' + pct + '%"></span></div>' +
            '</div>' +
            '<div class="grow-side"><div class="grow-pct">' + (reached ? icon("check", 16) : Math.round(pct) + '%') + '</div><div class="grow-sub">' + goalSubtitle(goal) + '</div></div>' +
        '</div>';
    }).join("") + '</div>';
}

/* ---- Detail panel (desktop) ---- */
function renderDetailPanel(goal) {
    const saved = savedForGoal(goal.id);
    const pct = goalPercent(goal);
    const account = accountById(goal.accountId);
    const sub = [account ? account.name : t("form.noAccount")].concat(goal.tags || []).map(escapeHtml).join(" · ");

    return '<div class="panel detail" style="--gc:' + goalDisplayColor(goal) + '">' +
        '<div class="detail-top">' +
            '<span class="gicon gicon-lg" style="--gc:' + goalColor(goal) + '">' + goalIconSvg(goal, 22) + '</span>' +
            '<div class="detail-tools">' +
                '<button type="button" class="tool-btn" title="' + t("goal.forecast") + '" onclick="openPrognoseModal(' + goal.id + ')">' + icon("forecast", 16) + '</button>' +
                '<button type="button" class="tool-btn" title="' + t("transfer.title") + '" onclick="openTransferModal({ fromGoalId: ' + goal.id + ' })">' + icon("transfer", 16) + '</button>' +
                '<button type="button" class="tool-btn" title="' + t("goal.edit") + '" onclick="editGoal(' + goal.id + ')">' + icon("pencil", 16) + '</button>' +
                '<button type="button" class="tool-btn danger" title="' + t("goal.delete") + '" onclick="deleteGoal(' + goal.id + ')">' + icon("trash", 16) + '</button>' +
            '</div>' +
        '</div>' +
        '<div class="detail-name">' + escapeHtml(goal.name) + '</div>' +
        (sub ? '<div class="detail-sub">' + sub + excludedHint(goal) + '</div>' : '') +
        '<div class="detail-hero">' +
            progressRing(pct, 84, 8) +
            '<div><div class="detail-amount">' + money(saved) + '</div><div class="detail-of">' + tf("detail.of", { amount: plainNumber(goal.target) }) + (goalRest(goal) > 0 ? ' · ' + restHtml(goalRest(goal)) : '') + '</div></div>' +
        '</div>' +
        renderGoalBody(goal, false) +
    '</div>';
}

/* Stats, tip, notes, history and actions; shared by panel and mobile card */
function renderGoalBody(goal, mobile) {
    const saved = savedForGoal(goal.id);
    const plan = goalPlan(goal);
    const reached = plan.reached;
    const forecast = plan.forecast;
    const target = targetDateOf(goal);
    const needed = plan.needed;
    const active = isGoalActive(goal);

    let forecastText = "–";
    if (reached) forecastText = formatShortDate(reachedDate(goal));
    else if (forecast) forecastText = formatMonthYear(forecast);

    let neededText = "–";
    if (needed && needed.overdue) neededText = t("detail.overdue");
    else if (needed) neededText = money(needed.amount);

    // Hint whether the monthly rate is enough to meet the target date
    let tip = "";
    if (reached) {
        tip = '<div class="tip ok">' + tf("tip.reached", { date: formatShortDate(reachedDate(goal)) }) + '</div>';
    } else if (needed && needed.overdue) {
        tip = '<div class="tip warn">' + t("tip.pastDeadline") + '</div>';
    } else if (needed && plan.onTime !== true) {
        tip = '<div class="tip warn">' + tf("tip.catchUp", { amount: money(needed.amount) }) + '</div>';
    } else if (needed) {
        tip = '<div class="tip ok">' + t("tip.onTrack") + '</div>';
    }

    let html = "";
    if (mobile) {
        html += '<div class="gcard-amount"><strong>' + money(saved) + '</strong><span>' + tf("detail.of", { amount: plainNumber(goal.target) }) + (goalRest(goal) > 0 ? ' · ' + restHtml(goalRest(goal)) : '') + '</span></div>';
    }
    html +=
        '<div class="stat-grid">' +
            '<div class="stat"><span>' + (reached ? t("detail.reachedLabel") : t("detail.forecast")) + '</span><strong>' + forecastText + '</strong>' +
                (reached ? '' : ratesLines(plan).map(line => '<small>' + line + '</small>').join("")) + '</div>' +
            '<div class="stat"><span>' + t("detail.targetDate") + '</span><strong>' + (target ? formatDate(goal.targetDate) : "–") + '</strong></div>' +
            '<div class="stat"><span>' + t("detail.rate") + '</span><strong>' + (goal.monthly > 0 ? money(goal.monthly) : "–") + '</strong></div>' +
            '<div class="stat"><span>' + t("detail.needed") + '</span><strong>' + neededText + '</strong></div>' +
        '</div>' +
        tip;

    if (goal.notes) html += '<p class="detail-notes">' + escapeHtml(goal.notes) + '</p>';
    html += renderHistoryHtml(goal);

    const depositBtn = '<button type="button" class="btn-primary-lg" onclick="openDepositModal(' + goal.id + ')"' + (active ? '' : ' disabled') + '>' +
        (active ? t("goal.deposit") : tf("detail.startsAt", { date: formatMonthYear(parseIso(goal.startDate)) })) + '</button>';

    if (mobile) {
        html += '<div class="gcard-actions">' + depositBtn +
            '<button type="button" class="round-btn" title="' + t("goal.edit") + '" onclick="editGoal(' + goal.id + ')">' + icon("pencil", 16) + '</button>' +
            '<button type="button" class="round-btn" title="' + t("transfer.title") + '" onclick="openTransferModal({ fromGoalId: ' + goal.id + ' })">' + icon("transfer", 16) + '</button>' +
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
