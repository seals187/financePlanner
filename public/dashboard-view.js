/* =========================================================
   DASHBOARD ("Dashboard" incl. forecast)
   Key figures for a selectable period (3 months, 12 months,
   all), deposits per month, progress per category, forecast
   of the total balance and the next milestones.
   Clicking a milestone shows the Prognose of that goal with its
   Etappen (desktop: in the forecast card, mobile: own page).
   Only real deposits count as "saved" - initial balances and
   transfers are left out of the period figures.
   ========================================================= */

let dashboardRange = "12"; // "3" | "12" | "all"
let dashboardGoalId = null; // goal whose Prognose and Etappen are shown

/* Show the Prognose of a goal (again = back to all goals) */
function selectDashboardGoal(goalId) {
    dashboardGoalId = goalId !== null && dashboardGoalId !== goalId ? goalId : null;
    render();
    if (isMobileView()) window.scrollTo(0, 0);
}

function openGoalFromDashboard(goalId) {
    selectedGoalId = goalId;
    switchTab("my-goals");
}

function setDashboardRange(range) {
    dashboardRange = range;
    render();
}

/* Months of the selected period, oldest first */
function dashboardMonths() {
    const now = monthStart(new Date());
    let count = Number(dashboardRange);
    if (dashboardRange === "all") {
        const first = deposits.filter(d => d.kind !== "initial").map(d => d.date).sort()[0];
        count = first ? Math.min(Math.max(monthsBetween(monthStart(parseIso(first)), now) + 1, 1), 60) : 1;
    }
    const months = [];
    for (let i = count - 1; i >= 0; i--) months.push(addMonths(now, -i));
    return months;
}

function sumDeposits(list) {
    return list.reduce((s, d) => s + d.amount, 0);
}

/* Projected Gesamtfortschritt at the start of each month, until the month
   after the last Prognose. "All reached" looks at every goal, the money
   only at the goals counted in the Gesamtfortschritt. */
function projectTotals() {
    const now = monthStart(new Date());
    const active = goals.filter(g => !isReached(g));
    const forecasts = active.map(forecastDate);
    const allPlanned = active.length > 0 && forecasts.every(Boolean);
    const last = forecasts.filter(Boolean).sort((a, b) => b - a)[0] || now;
    const months = Math.min(Math.max(monthsBetween(now, last) + 1, 1), 120);

    const plans = overallProgress().goals.map(g => goalPlan(g));
    const points = [];
    for (let k = 0; k <= months; k++) {
        const date = addMonths(now, k);
        points.push({ date, total: plans.reduce((sum, plan) => sum + Plan.balanceBefore(plan, date), 0) });
    }
    return { points, allReachedAt: allPlanned ? last : null };
}

function renderDashboard() {
    const root = document.getElementById("dashboard-root");
    if (!root) return;

    const focus = goalById(dashboardGoalId);
    if (!focus) dashboardGoalId = null;
    if (focus && isMobileView()) {
        root.innerHTML = renderDashboardGoalPage(focus);
        return;
    }

    const months = dashboardMonths();
    const from = months[0];
    const to = addMonths(months[months.length - 1], 1);
    const prevFrom = addMonths(from, -months.length);

    // Money figures only use goals counted in the Gesamtfortschritt
    const progress = overallProgress();
    const counted = progress.goals;
    const savedInRange = sumDeposits(realDepositsBetween(from, to, counted));
    const savedPrev = sumDeposits(realDepositsBetween(prevFrom, from, counted));
    const change = savedPrev > 0 ? Math.round(((savedInRange - savedPrev) / savedPrev) * 100) : null;
    const average = savedInRange / months.length;
    const plan = totalMonthlyRate(counted);
    const reached = goals.filter(isReached);
    const projection = projectTotals();
    const allReachedText = projection.allReachedAt ? formatMonthYear(projection.allReachedAt) : null;

    const rangeLabel = dashboardRange === "all" ? t("dash.rangeAll") : tf("dash.rangeMonths", { n: dashboardRange });
    const rangePills = ["3", "12", "all"].map(r =>
        '<button type="button" class="pill' + (dashboardRange === r ? ' active' : '') + '" onclick="setDashboardRange(\'' + r + '\')">' +
        (r === "all" ? t("dash.rangeAll") : tf("dash.rangeShort", { n: r })) + '</button>').join("");
    const nextRange = { "3": "12", "12": "all", "all": "3" }[dashboardRange];

    const changeText = change === null ? (dashboardRange === "all" ? t("dash.sinceStart") : "–")
        : '<em class="' + (change >= 0 ? 'ok-text' : 'warn-text') + '">' + (change >= 0 ? '+' : '') + change + ' % ' + t("dash.vsPrevious") + '</em>';

    root.innerHTML =
        '<div class="page-head">' +
            '<div class="page-head-text"><h1 class="page-title">' + t("nav.dashboard") + '</h1>' +
            '<p class="page-sub">' + tf("dash.asOf", { date: formatDate(todayIso()) }) + '</p></div>' +
            '<div class="view-switch">' + rangePills + '</div>' +
            '<button type="button" class="pill sm-inline-flex" onclick="setDashboardRange(\'' + nextRange + '\')">' +
                (dashboardRange === "all" ? t("dash.rangeAll") : tf("dash.rangeShort", { n: dashboardRange })) + '</button>' +
        '</div>' +

        '<div class="dash-kpis">' +
            '<div class="kpi kpi-hero" style="--gc:var(--accent)">' + progressRing(progress.percent, 76, 8) +
                '<div><span>' + t("dash.overall") + '</span><strong>' + money(progress.saved) + '</strong>' +
                '<em>' + tf("dash.ofRest", { target: plainNumber(progress.target), rest: plainNumber(progress.rest) }) +
                (allReachedText ? '<span class="sm-only"> · ' + tf("dash.allAt", { date: allReachedText }) + '</span>' : '') + '</em></div></div>' +
            '<div class="kpi"><span>' + tf("dash.savedIn", { range: rangeLabel }) + '</span><strong>' + money(savedInRange) + '</strong>' + changeText + '</div>' +
            '<div class="kpi"><span>' + t("dash.perMonth") + '</span><strong>' + money(average) + '</strong><em class="' + (average >= plan ? 'ok-text' : 'warn-text') + '">' + tf("dash.plan", { amount: plainNumber(plan) }) + '</em></div>' +
            '<div class="kpi lg-only-block"><span>' + t("dash.reached") + '</span><strong>' + tf("dash.reachedOf", { n: reached.length, total: goals.length }) + '</strong>' +
                '<em class="ok-text">' + (reached.length ? reached.map(g => escapeHtml(g.name)).join(", ") : "–") + '</em></div>' +
        '</div>' +

        '<div class="dash-grid">' +
            '<div class="panel dash-card dash-bars-card">' + renderDepositBars(months) + '</div>' +
            '<div class="panel dash-card">' + renderCategoryBreakdown() + '</div>' +
            '<h2 class="dash-section-title sm-only-block">' + t("dash.forecast") + '</h2>' +
            '<div class="panel dash-card dash-forecast-card' + (focus ? ' focus' : '') + '">' + (focus ? renderGoalForecast(focus) : renderForecastChart(projection, from)) + '</div>' +
            '<div class="panel dash-card">' + renderMilestones() + '</div>' +
        '</div>';
}

/* Bar chart: real deposits per month; the current month is highlighted */
function renderDepositBars(months) {
    const counted = overallProgress().goals;
    const values = months.map(m => sumDeposits(realDepositsBetween(m, addMonths(m, 1), counted)));
    const max = Math.max(...values, 1);
    const current = values[values.length - 1];

    // "highest since ..." if the current month beats the previous ones
    let note = "";
    const previousHigher = values.slice(0, -1).map((v, i) => ({ v, i })).filter(x => x.v >= current).pop();
    if (current > 0 && values.length > 2) {
        if (!previousHigher) note = ' · ' + t("dash.highestInRange");
        else if (previousHigher.i < values.length - 3) note = ' · ' + tf("dash.highestSince", { month: formatMonthName(months[previousHigher.i + 1]) });
    }

    const labelEvery = months.length > 24 ? 6 : months.length > 12 ? 2 : 1;
    const bars = months.map((m, i) => {
        const h = values[i] > 0 ? Math.max((values[i] / max) * 100, 3) : 0;
        return '<div class="vbar' + (i === months.length - 1 ? ' current' : '') + '" title="' + formatMonthYear(m) + ': ' + money(values[i]) + '">' +
            '<div class="vbar-col"><span style="height:' + h + '%"></span></div>' +
            '<div class="vbar-label">' + (i % labelEvery === 0 || i === months.length - 1 ? formatMonthName(m) : '&nbsp;') + '</div></div>';
    }).join("");

    return '<div class="dash-card-head"><h3>' + t("dash.depositsPerMonth") + '</h3>' +
        '<span class="muted">' + formatMonthName(months[months.length - 1]) + ': <strong>' + plainNumber(current) + '</strong>' + note + '</span></div>' +
        '<div class="vbars">' + bars + '</div>';
}

/* Progress per category (saved / target) */
function renderCategoryBreakdown() {
    const groups = {};
    goals.forEach(g => {
        const key = g.category || "";
        if (!groups[key]) groups[key] = { saved: 0, target: 0, n: 0 };
        groups[key].saved += savedForGoal(g.id);
        groups[key].target += g.target || 0;
        groups[key].n += 1;
    });
    const rows = Object.entries(groups).sort((a, b) => b[1].target - a[1].target).map(([key, v]) => {
        const pct = v.target > 0 ? Math.min((v.saved / v.target) * 100, 100) : 0;
        return '<div class="cat-row" style="--gc:' + paletteColor(categoryColorKey(key)) + '">' +
            '<div class="cat-top"><span>' + escapeHtml(categoryLabel(key)) + '</span>' +
            '<span class="muted">' + plainNumber(v.saved) + ' / ' + plainNumber(v.target) + ' · <strong>' + Math.round(pct) + '%</strong></span></div>' +
            '<div class="bar"><span style="width:' + pct + '%"></span></div></div>';
    }).join("");
    return '<div class="dash-card-head"><h3>' + t("dash.byCategory") + '</h3><span class="muted">' + tf("dash.goalsCount", { n: goals.length }) + '</span></div>' + rows;
}

/* Line chart: balance so far (area) and projection (dashed) with goal markers */
function renderForecastChart(projection, rangeFrom) {
    const now = new Date();
    const historyStart = monthStart(addMonths(rangeFrom, 0) < addMonths(monthStart(now), -12) ? rangeFrom : addMonths(monthStart(now), -12));
    const history = [];
    for (let d = historyStart; d <= now; d = addMonths(d, 1)) history.push({ date: d, total: overallProgress(d).saved });
    const current = overallProgress();
    history.push({ date: now, total: current.saved });

    const end = projection.points.length ? projection.points[projection.points.length - 1].date : addMonths(monthStart(now), 12);
    const totalTarget = current.target;
    const maxY = Math.max(totalTarget, ...history.map(p => p.total), ...projection.points.map(p => p.total), 1);
    const x = date => ((date - historyStart) / (end - historyStart)) * 1000;
    const y = value => 280 - (value / maxY) * 250;

    const histPath = history.map((p, i) => (i ? 'L' : 'M') + x(p.date).toFixed(1) + ' ' + y(p.total).toFixed(1)).join(' ');
    const area = histPath + ' L' + x(now).toFixed(1) + ' 280 L' + x(historyStart).toFixed(1) + ' 280 Z';
    const projPoints = [{ date: now, total: current.saved }].concat(projection.points.filter(p => p.date > now));
    const projPath = projPoints.map((p, i) => (i ? 'L' : 'M') + x(p.date).toFixed(1) + ' ' + y(p.total).toFixed(1)).join(' ');

    // Markers where a goal is expected to be reached
    const markers = goals.filter(g => !isReached(g)).map(g => ({ goal: g, date: forecastDate(g) })).filter(m => m.date && m.date <= end).map(m => {
        // The point after the Prognose month includes its deposit
        const point = projection.points.find(p => p.date > m.date) || projection.points[projection.points.length - 1];
        return '<span class="fc-marker" style="left:' + (x(m.date) / 10) + '%;top:' + (y(point.total) / 3) + '%;--gc:' + goalColor(m.goal) + '" title="' +
            escapeHtml(m.goal.name) + ' · ' + formatMonthYear(m.date) + '"></span>';
    }).join("");

    const labels = chartAxisLabels(historyStart, end, x);

    const todayPos = x(now) / 10;
    return '<div class="dash-card-head"><h3>' + t("dash.forecast") + '</h3>' +
            '<span class="muted">' + (projection.allReachedAt ? tf("dash.allReachedAt", { date: '<strong>' + formatMonthYear(projection.allReachedAt) + '</strong>' }) : t("dash.notAllPlanned")) + '</span></div>' +
        '<div class="fc-big sm-only-block"><span class="muted">' + t("dash.allReachedLabel") + '</span><strong>' +
            (projection.allReachedAt ? projection.allReachedAt.toLocaleDateString(getLocale(), { month: "long", year: "numeric" }) : "–") + '</strong></div>' +
        '<div class="fc-chart">' +
            '<span class="fc-goal-label">' + tf("dash.goalLine", { amount: plainNumber(totalTarget) }) + '</span>' +
            '<svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' + t("dash.forecast") + '">' +
                '<line x1="0" x2="1000" y1="' + y(totalTarget) + '" y2="' + y(totalTarget) + '" class="fc-target"/>' +
                '<path d="' + area + '" class="fc-area"/>' +
                '<path d="' + histPath + '" class="fc-line"/>' +
                '<path d="' + projPath + '" class="fc-proj"/>' +
                '<line x1="' + x(now) + '" x2="' + x(now) + '" y1="20" y2="280" class="fc-today"/>' +
            '</svg>' +
            markers +
            '<span class="fc-today-label" style="left:' + todayPos + '%">' + t("tl.today") + '</span>' +
        '</div>' +
        '<div class="fc-axis">' + labels + '</div>';
}

/* X labels: first month, years, last month */
function chartAxisLabels(start, end, x) {
    let labels = '<span style="left:0%;transform:none">' + formatMonthYear(start) + '</span>';
    for (let year = start.getFullYear() + 1; year <= end.getFullYear(); year++) {
        const pos = x(new Date(year, 0, 1)) / 10;
        if (pos > 12 && pos < 75) labels += '<span style="left:' + pos + '%">' + year + '</span>';
    }
    return labels + '<span style="left:100%;transform:translateX(-100%)">' + formatMonthYear(end) + '</span>';
}

/* Chart of one goal: Stand so far (area), plan (dashed) and its Etappen */
function renderGoalChart(goal, plan, stages) {
    const now = new Date();
    const thisMonth = monthStart(now);
    const days = movementsOf(goal.id).map(m => m.date).sort();
    let start = days.length ? monthStart(parseIso(days[0])) : thisMonth;
    if (start < addMonths(thisMonth, -12)) start = addMonths(thisMonth, -12);

    const history = [];
    for (let d = start; d < now; d = addMonths(d, 1)) history.push({ date: d, total: Ledger.balance(book(), goal.id, { at: d }) });
    history.push({ date: now, total: plan.saved });

    // Planned Stand at the start of each month until the month after the Prognose
    const planMonths = plan.forecast ? monthsBetween(thisMonth, plan.forecast) + 1 : plan.months.length;
    const projection = [{ date: now, total: plan.saved }];
    for (let k = 1; k <= Math.min(planMonths, 240); k++) {
        const date = addMonths(thisMonth, k);
        projection.push({ date, total: Plan.balanceBefore(plan, date) });
    }
    const end = projection.length > 1 ? projection[projection.length - 1].date : addMonths(thisMonth, 12);
    const maxY = Math.max(goal.target, ...history.map(p => p.total), 1);
    const span = Math.max(end - start, 1);
    const x = date => ((date - start) / span) * 1000;
    const y = value => 280 - (value / maxY) * 250;
    const path = points => points.map((p, i) => (i ? 'L' : 'M') + x(p.date).toFixed(1) + ' ' + y(p.total).toFixed(1)).join(' ');

    const histPath = path(history);
    const area = histPath + ' L' + x(now).toFixed(1) + ' 280 L' + x(start).toFixed(1) + ' 280 Z';

    // Etappen: reached ones on the history, planned ones on the projection.
    // A planned Etappe is reached with the deposit of its month, so it sits
    // at the start of the following month. Labels only where there is room.
    let lastLabel = -1000;
    const markers = stages.map(s => {
        let date;
        let value;
        if (s.reached) {
            if (!s.day) return "";
            date = parseIso(s.day);
            value = s.amount;
            if (date < start) return "";
        } else if (s.date) {
            date = addMonths(s.date, 1);
            value = Plan.balanceBefore(plan, date);
        } else {
            return "";
        }
        const left = x(date);
        const showLabel = !s.isTarget && left - lastLabel >= 60;
        if (showLabel) lastLabel = left;
        const when = s.reached ? formatShortDate(s.day) : formatMonthYear(s.date);
        return '<span class="fc-marker stage' + (s.reached ? ' filled' : '') + (s.isTarget ? ' target' : '') + '" style="left:' + (left / 10) + '%;top:' + (y(value) / 3) + '%" ' +
            'title="' + plainNumber(s.amount) + ' · ' + when + '">' +
            (showLabel ? '<b>' + shortAmount(s.amount) + '</b>' : '') + '</span>';
    }).join("");

    return '<div class="fc-chart goal-chart" style="--gc:' + goalColor(goal) + '">' +
            '<span class="fc-goal-label">' + tf("dash.goalLine", { amount: plainNumber(goal.target) }) + '</span>' +
            '<svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' + t("dash.forecast") + '">' +
                '<line x1="0" x2="1000" y1="' + y(goal.target) + '" y2="' + y(goal.target) + '" class="fc-target"/>' +
                '<path d="' + area + '" class="fc-area"/>' +
                '<path d="' + histPath + '" class="fc-line"/>' +
                (projection.length > 1 ? '<path d="' + path(projection) + '" class="fc-proj"/>' : '') +
                (x(now) > 5 ? '<line x1="' + x(now) + '" x2="' + x(now) + '" y1="20" y2="280" class="fc-today"/>' : '') +
            '</svg>' +
            markers +
            '<span class="fc-today-label" style="left:' + (x(now) / 10) + '%">' + t("tl.today") + '</span>' +
        '</div>' +
        '<div class="fc-axis">' + chartAxisLabels(start, end, x) + '</div>';
}

/* Etappen as a list: amount, month, "in N Mt." / reached / Ziel */
function renderStageList(goal, stages) {
    const thisMonth = monthStart(new Date());
    const next = stages.find(s => !s.reached);
    const rows = stages.map(s => {
        let when = "–";
        let right = "";
        if (s.reached) {
            when = s.day ? formatMonthYear(parseIso(s.day)) : "";
            right = icon("check", 13) + ' ' + t("stages.reached");
        } else if (s.date) {
            when = formatMonthYear(s.date);
            const months = monthsBetween(thisMonth, s.date);
            right = months > 0 ? tf("dash.inMonths", { n: months }) : t("stages.thisMonth");
        }
        if (s.isTarget) right = t("stages.target");
        const state = s.reached ? "reached" : s === next ? "next" : "open";
        return '<li class="stage-row ' + state + '"><i class="stage-dot"></i>' +
            '<strong>' + plainNumber(s.amount) + '</strong><span class="stage-when">' + when + '</span><span class="stage-right">' + right + '</span></li>';
    }).join("");
    return '<ul class="stage-list" style="--gc:' + goalColor(goal) + '">' + rows + '</ul>';
}

/* Desktop: the forecast card for one goal */
function renderGoalForecast(goal) {
    const plan = goalPlan(goal);
    const stages = goalStages(goal, plan);
    const reachedText = plan.forecast ? tf("stages.reachedAt", { date: '<strong>' + formatMonthYear(plan.forecast) + '</strong>' }) : t("stages.notPlanned");
    return '<div class="dash-card-head"><h3>' + t("dash.forecast") + ' · ' + escapeHtml(goal.name) + '</h3>' +
            '<span class="muted">' + reachedText +
            ' <button type="button" class="chip fc-back" onclick="selectDashboardGoal(null)">' + icon("close", 11) + ' ' + t("stages.allGoals") + '</button></span></div>' +
        renderGoalChart(goal, plan, stages);
}

/* Mobile: own page for one goal with chart and Etappen */
function renderDashboardGoalPage(goal) {
    const plan = goalPlan(goal);
    const stages = goalStages(goal, plan);
    const sub = [plainNumber(plan.saved) + ' / ' + plainNumber(goal.target), plan.forecast ? formatMonthYear(plan.forecast) : ""].filter(Boolean).join(" · ");
    return '<button type="button" class="back-link" onclick="selectDashboardGoal(null)">' + icon("chevronLeft", 16) + ' ' + t("nav.dashboard") + '</button>' +
        '<div class="dg-head" style="--gc:' + goalColor(goal) + '"><span class="gicon">' + goalIconSvg(goal, 22) + '</span>' +
            '<div><h1 class="page-title">' + escapeHtml(goal.name) + '</h1><p class="dg-sub">' + sub + '</p></div></div>' +
        '<div class="panel dash-card">' + renderGoalChart(goal, plan, stages) + '</div>' +
        '<div class="panel dash-card"><h4 class="stage-title">' + t("stages.title") + '</h4>' + renderStageList(goal, stages) + '</div>' +
        '<button type="button" class="btn-ghost dg-open" onclick="openGoalFromDashboard(' + goal.id + ')">' + t("stages.openGoal") + ' ' + icon("chevronRight", 14) + '</button>';
}

/* Next milestones: active goals by expected date */
function renderMilestones() {
    const list = goals.filter(g => !isReached(g)).map(g => ({ goal: g, date: forecastDate(g) || targetDateOf(g) }))
        .sort((a, b) => (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity)).slice(0, 5);
    const now = monthStart(new Date());
    const rows = list.map(({ goal, date }) => {
        const months = date ? monthsBetween(now, monthStart(date)) : null;
        const when = date ? formatMonthYear(date) + (months > 0 ? ' · ' + tf("dash.inMonths", { n: months }) : '') : t("detail.noRate");
        const stages = goalStages(goal);
        const next = stages.find(s => !s.reached && !s.isTarget);
        const nextLine = next ? '<div class="ms-stage"><i class="stage-dot"></i>' + t("stages.next") + ' <strong>' + plainNumber(next.amount) + '</strong>' +
            (next.date ? ' · ' + formatMonthYear(next.date) : '') + '</div>' : '';
        const active = goal.id === dashboardGoalId;
        return '<div class="ms-item' + (active ? ' active' : '') + '" style="--gc:' + goalColor(goal) + '">' +
            '<div class="ms-row" role="button" tabindex="0" aria-expanded="' + active + '" onclick="selectDashboardGoal(' + goal.id + ')" onkeydown="if (event.key === \'Enter\') selectDashboardGoal(' + goal.id + ')">' +
                '<span class="gicon">' + goalIconSvg(goal, 16) + '</span>' +
                '<div class="ms-main"><div class="name">' + escapeHtml(goal.name) + '</div><div class="muted">' + when + '</div>' + nextLine + '</div>' +
                progressRing(goalPercent(goal), 40, 4) + '</div>' +
            (active ? '<div class="ms-stages"><h4 class="stage-title">' + t("stages.title") + '</h4>' + renderStageList(goal, stages) +
                '<button type="button" class="link-btn" onclick="openGoalFromDashboard(' + goal.id + ')">' + t("stages.openGoal") + ' ' + icon("chevronRight", 12) + '</button></div>' : '') +
        '</div>';
    }).join("");
    return '<div class="dash-card-head"><h3>' + t("dash.milestones") + '</h3></div>' + (rows || '<p class="muted-hint">' + t("dash.noMilestones") + '</p>');
}
