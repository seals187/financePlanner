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

/* ---------- Forecast charts ----------
   Total and single goal share one chart: the Stand month by month as one
   curve (solid so far, dashed plan), a light fill below, amounts on the
   left, months below and markers on the curve. Hovering snaps to a month
   and shows its figures: in a tooltip on the desktop, in the box above
   the chart on mobile (dragging a finger). */

/* Gesamtfortschritt month by month: the real Stand at the end of each past
   month, then the plans of the counted goals until the last Prognose.
   [{ date, value, deposit, current }] (deposit = change in that month) */
function totalChartSeries(projection, rangeFrom) {
    const thisMonth = monthStart(new Date());
    const start = rangeFrom < addMonths(thisMonth, -12) ? monthStart(rangeFrom) : addMonths(thisMonth, -12);
    const endOf = date => overallProgress(new Date(addMonths(date, 1).getTime() - 1)).saved;
    const series = [];
    let previous = overallProgress(new Date(start.getTime() - 1)).saved;
    for (let date = start; date < thisMonth; date = addMonths(date, 1)) {
        const value = endOf(date);
        series.push({ date, value, deposit: value - previous });
        previous = value;
    }
    // projection.points[k] is the planned Stand at the start of month k
    const points = projection.points;
    for (let k = 0; k + 1 < points.length; k++) {
        const value = points[k + 1].total;
        series.push({ date: points[k].date, value, deposit: value - previous, current: k === 0 });
        previous = value;
    }
    if (!series.some(p => p.current)) series.push({ date: thisMonth, value: overallProgress().saved, deposit: 0, current: true });
    return series;
}

/* One goal month by month: the real Stand at the end of each past month,
   this month and its plan until the Prognose */
function goalChartSeries(goal, plan) {
    const thisMonth = monthStart(new Date());
    const moves = movementsOf(goal.id);
    const days = moves.map(m => m.date).sort();
    let start = days.length ? monthStart(parseIso(days[0])) : thisMonth;
    if (start < addMonths(thisMonth, -12)) start = addMonths(thisMonth, -12);
    const moved = (a, b) => moves.filter(m => parseIso(m.date) >= a && parseIso(m.date) < b).reduce((s, m) => s + m.amount, 0);

    const series = [];
    for (let date = start; date < thisMonth; date = addMonths(date, 1)) {
        const end = addMonths(date, 1);
        series.push({ date, value: Ledger.balance(book(), goal.id, { at: new Date(end.getTime() - 1) }), deposit: moved(date, end) });
    }
    // This month: what is already there plus what is still planned for it
    const planned = plan.months.length && plan.months[0].key === monthKey(thisMonth) ? plan.months[0] : null;
    series.push({
        date: thisMonth, value: planned ? planned.balance : plan.saved,
        deposit: moved(thisMonth, addMonths(thisMonth, 1)) + (planned ? planned.amount : 0), current: true
    });
    plan.months.filter(m => m !== planned).forEach(m => series.push({ date: m.date, value: m.balance, deposit: m.amount }));
    return series;
}

/* Round step for about `parts` grid lines: 1, 2, 2.5, 5 × 10^n */
function niceStep(max, parts = 4) {
    const raw = Math.max(max / parts, 1);
    const power = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / power;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * power;
}

let chartData = null; // the chart on screen, for the hover

/* chart: { series, target, color, marks: [{ index, cls, label, color, title }],
            summary (html of the mobile box), next(i) -> html for the tooltip } */
function renderChart(chart) {
    const { series, target } = chart;
    const n = series.length;
    const currentIndex = Math.max(0, series.findIndex(p => p.current));
    const maxValue = Math.max(target, ...series.map(p => p.value), 1);
    const step = niceStep(maxValue);
    const top = maxValue * 1.08;
    const xp = i => (n > 1 ? (i / (n - 1)) * 100 : 50);
    const yp = v => (1 - v / top) * 100;
    chartData = { ...chart, top };

    let grid = "";
    let yLabels = "";
    for (let v = 0; v <= maxValue; v += step) {
        grid += '<line x1="0" x2="1000" y1="' + yp(v) * 10 + '" y2="' + yp(v) * 10 + '" class="gch-grid"/>';
        yLabels += '<span style="top:' + yp(v) + '%">' + shortAmount(v) + '</span>';
    }

    const pts = series.map((p, i) => xp(i) * 10 + ' ' + yp(p.value) * 10);
    const line = list => list.map((p, i) => (i ? 'L' : 'M') + p).join(' ');
    const area = line(pts) + ' L' + xp(n - 1) * 10 + ' 1000 L' + xp(0) * 10 + ' 1000 Z';

    // Markers, labels only where there is room
    let lastLabel = -100;
    const marks = chart.marks.filter(m => m.index >= 0).sort((a, b) => a.index - b.index).map(m => {
        const left = xp(m.index);
        const showLabel = m.label && left - lastLabel >= 8;
        if (showLabel) lastLabel = left;
        return '<span class="gch-mark ' + (m.cls || '') + '" style="left:' + left + '%;top:' + yp(series[m.index].value) + '%' + (m.color ? ';--gc:' + m.color : '') + '"' +
            (m.title ? ' title="' + escapeHtml(m.title) + '"' : '') + '>' + (showLabel ? '<b>' + m.label + '</b>' : '') + '</span>';
    }).join("") + '<span class="gch-mark now" style="left:' + xp(currentIndex) + '%;top:' + yp(series[currentIndex].value) + '%"></span>';

    // Months: every k-th month, January and the ends with their year.
    // Mobile shows initials, so more months fit.
    const k = [1, 2, 3, 6, 12, 24].find(k => n / k <= (isMobileView() ? 16 : 13)) || 24;
    const xLabels = series.map((p, i) => {
        const edge = i === 0 || i === n - 1;
        const aligned = k <= 12 ? p.date.getMonth() % k === 0 : p.date.getMonth() === 0 && p.date.getFullYear() % 2 === 0;
        if (!edge && (!aligned || i < k * 0.75 || n - 1 - i < k * 0.75)) return "";
        const jan = p.date.getMonth() === 0;
        const year = p.date.getFullYear();
        return '<span class="' + (jan ? 'jan' : '') + (i === 0 ? ' first' : i === n - 1 ? ' last' : '') + '" style="left:' + xp(i) + '%">' +
            '<i class="long">' + formatMonthName(p.date) + '</i><i class="short">' + formatMonthName(p.date).charAt(0) + '</i>' +
            (jan || edge ? '<small><i class="long">' + year + '</i><i class="short">' + String(year).slice(2) + '</i></small>' : '') + '</span>';
    }).join("");

    return '<div class="gch-sum" style="--gc:' + chart.color + '"><div class="gch-sum-rest">' + chart.summary + '</div><div class="gch-sum-live"></div></div>' +
        '<div class="gch" style="--gc:' + chart.color + '">' +
            '<div class="gch-y">' + yLabels + '<span class="gch-ypill"></span></div>' +
            '<div class="gch-plot" onpointermove="chartMove(event)" onpointerdown="chartMove(event)" onpointerleave="chartLeave(event)">' +
                '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="' + t("dash.forecast") + '">' +
                    '<defs><linearGradient id="gch-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="gch-fill-top"/><stop offset="1" class="gch-fill-bottom"/></linearGradient></defs>' +
                    grid +
                    '<line x1="0" x2="1000" y1="' + yp(target) * 10 + '" y2="' + yp(target) * 10 + '" class="gch-target"/>' +
                    '<path d="' + area + '" fill="url(#gch-fill)"/>' +
                    '<path d="' + line(pts.slice(0, currentIndex + 1)) + '" class="gch-line"/>' +
                    (n - 1 > currentIndex ? '<path d="' + line(pts.slice(currentIndex)) + '" class="gch-line plan"/>' : '') +
                '</svg>' +
                '<span class="gch-target-label" style="top:' + yp(target) + '%">' + tf("dash.goalLine", { amount: plainNumber(target) }) + '</span>' +
                marks +
                '<span class="gch-vline"></span><span class="gch-dot"></span><div class="gch-tip"></div>' +
            '</div>' +
            '<div></div><div class="gch-x">' + xLabels + '<span class="gch-xpill"></span></div>' +
        '</div>';
}

/* Hover: snap to the nearest month and show its figures */
function chartMove(event) {
    const data = chartData;
    const plot = event.currentTarget;
    const chart = plot.closest(".gch");
    if (!data || !chart) return;
    const { series, target, top } = data;
    const n = series.length;
    const rect = plot.getBoundingClientRect();
    const i = Math.min(n - 1, Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * (n - 1))));
    const p = series[i];
    const left = n > 1 ? (i / (n - 1)) * 100 : 50;
    const topPct = (1 - p.value / top) * 100;
    const percent = Math.round(target > 0 ? Math.min(p.value / target, 1) * 100 : 0);
    const open = plainNumber(Math.max(target - p.value, 0));
    const deposit = Math.round(p.deposit);
    const signed = (deposit > 0 ? '+' : deposit < 0 ? '−' : '') + plainNumber(Math.abs(deposit));
    const month = p.date.toLocaleDateString(getLocale(), { month: "long", year: "numeric" });

    const tip = chart.querySelector(".gch-tip");
    tip.innerHTML =
        '<div class="gch-tip-month">' + month + (p.current ? ' · ' + t("tl.today") : '') + '</div>' +
        '<div class="gch-tip-value">' + money(p.value) + '</div>' +
        '<dl><dt>' + t("chart.progress") + '</dt><dd>' + percent + ' %</dd>' +
            '<dt>' + t("chart.open") + '</dt><dd>' + open + '</dd>' +
            '<dt>' + t("chart.deposit") + '</dt><dd class="gch-tip-deposit">' + signed + '</dd></dl>' +
        (data.next ? data.next(i) : '');
    tip.classList.toggle("left", left > 55);
    tip.style.left = left + "%";

    // Mobile: the box above the chart shows the month
    const box = chart.previousElementSibling;
    if (box && box.classList.contains("gch-sum")) {
        box.querySelector(".gch-sum-live").innerHTML =
            '<div><span class="muted">' + month + '</span><strong>' + money(p.value) + '</strong></div>' +
            '<div class="right"><span>' + percent + ' % · ' + tf("rest.label", { amount: '<b>' + open + '</b>' }) + '</span>' +
                (deposit !== 0 ? '<em>' + signed + ' ' + t("form.perMonthShort") + '</em>' : '') + '</div>';
        box.classList.add("live");
    }

    chart.querySelector(".gch-vline").style.left = left + "%";
    const dot = chart.querySelector(".gch-dot");
    dot.style.left = left + "%";
    dot.style.top = topPct + "%";
    const ypill = chart.querySelector(".gch-ypill");
    ypill.textContent = shortAmount(p.value);
    ypill.style.top = topPct + "%";
    const xpill = chart.querySelector(".gch-xpill");
    xpill.textContent = formatMonthName(p.date) + " " + String(p.date.getFullYear()).slice(2);
    xpill.style.left = left + "%";
    chart.classList.add("hover");
}

function chartLeave(event) {
    const chart = event.currentTarget.closest(".gch");
    if (!chart) return;
    chart.classList.remove("hover");
    const box = chart.previousElementSibling;
    if (box && box.classList.contains("gch-sum")) box.classList.remove("live");
}

const monthIndexIn = (series, date) => series.findIndex(p => p.date.getTime() === monthStart(date).getTime());

/* Gesamtfortschritt: the goals sit on the curve in the month of their Prognose */
function renderForecastChart(projection, rangeFrom) {
    const series = totalChartSeries(projection, rangeFrom);
    const progress = overallProgress();
    const upcoming = goals.filter(g => !isReached(g)).map(g => ({ goal: g, date: forecastDate(g) })).filter(x => x.date)
        .map(x => ({ ...x, index: monthIndexIn(series, x.date) })).filter(x => x.index >= 0);
    const all = projection.allReachedAt;

    const chart = {
        series,
        target: progress.target,
        color: "var(--accent)",
        marks: upcoming.map(x => ({ index: x.index, cls: "target", color: goalColor(x.goal), title: x.goal.name + ' · ' + formatMonthYear(x.date) })),
        summary: '<span class="muted">' + t("dash.allReachedLabel") + '</span><strong>' + (all ? formatMonthYear(all) : '–') + '</strong>',
        next: i => {
            const next = upcoming.filter(x => x.index > i).sort((a, b) => a.index - b.index)[0];
            const now = upcoming.filter(x => x.index === i).map(x => escapeHtml(x.goal.name));
            return (now.length ? '<div class="gch-tip-next">' + icon("check", 12) + ' ' + now.join(", ") + '</div>' : '') +
                (next ? '<div class="gch-tip-next">' + t("stages.nextGoal") + ' <strong>' + escapeHtml(next.goal.name) + '</strong> ' + tf("dash.inMonths", { n: next.index - i }) + '</div>' : '');
        }
    };
    return '<div class="dash-card-head"><h3>' + t("dash.forecast") + '</h3>' +
            '<span class="muted">' + (all ? tf("dash.allReachedAt", { date: '<strong>' + formatMonthYear(all) + '</strong>' }) : t("dash.notAllPlanned")) + '</span></div>' +
        renderChart(chart);
}

/* One goal: its Etappen on the curve, the target as a ring */
function renderGoalChart(goal, plan, stages) {
    const series = goalChartSeries(goal, plan);
    const marks = stages.map(s => {
        const when = s.reached ? (s.day ? parseIso(s.day) : null) : s.date;
        return {
            index: when ? monthIndexIn(series, when) : -1,
            cls: (s.isTarget ? 'target' : '') + (s.reached ? ' reached' : ''),
            label: s.isTarget ? '' : plainNumber(s.amount)
        };
    });
    const chart = {
        series,
        target: goal.target,
        color: goalColor(goal),
        marks,
        summary: plan.forecast
            ? '<span class="muted">' + t("stages.reachedLabel") + '</span><strong>' + formatMonthYear(plan.forecast) + '</strong>'
            : '<span class="muted">' + t("stages.notPlanned") + '</span>',
        next: i => {
            const value = series[i].value;
            const next = stages.find(s => s.amount > value);
            if (!next) return '';
            const j = series.findIndex((q, index) => index > i && q.value >= next.amount);
            return '<div class="gch-tip-next">' + t("stages.next") + ' <strong>' + plainNumber(next.amount) + '</strong>' +
                (j > i ? ' ' + tf("dash.inMonths", { n: j - i }) : '') + '</div>';
        }
    };
    return renderChart(chart);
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
