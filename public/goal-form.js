/* =========================================================
   GOAL FORM ("Neues Ziel" / "Ziel bearbeiten")
   One page for creating and editing a goal with a live preview:
   where the goal lands in the plan, when it is reached and
   whether the monthly rate is enough for the target date.
   Mobile: two steps (basics, then optional details).
   Rate OR target date is enough - the other one is calculated.
   ========================================================= */

let goalFormState = null; // { goalId, step, values, errors, addingTag }

function emptyGoalValues() {
    return {
        name: "", icon: "target", color: "", target: "", initial: "", monthly: "", targetDate: "", startDate: "",
        accountId: null, countsInTotal: false, category: "", tags: [], notes: "", stages: ""
    };
}

/* Prepare the form for a new goal (goalId = null) or for editing */
function startGoalForm(goalId) {
    const goal = goalById(goalId);
    const values = goal ? {
        name: goal.name, icon: goal.icon || "target", color: goal.color || "", target: goal.target || "", initial: "",
        monthly: goal.monthly || "", targetDate: goal.targetDate || "",
        startDate: goal.startDate || "",
        accountId: accountById(goal.accountId) ? goal.accountId : null, countsInTotal: isCountedInTotal(goal),
        category: goal.category || "", tags: [...(goal.tags || [])], notes: goal.notes || "",
        stages: Array.isArray(goal.stages) ? goal.stages.join(", ") : ""
    } : emptyGoalValues();
    // countsTouched: the overall-progress switch no longer follows the account.
    // Only a new goal whose switch was never set by hand follows it.
    goalFormState = { goalId: goal ? goal.id : null, step: 1, values, errors: {}, addingTag: false, countsTouched: Boolean(goal) };
}

function cancelGoalForm() {
    goalFormState = null;
    switchTab("my-goals");
}

/* ---------- calculations for the preview ---------- */

/* Draft values as numbers/dates */
function goalDraft() {
    const v = goalFormState.values;
    const target = Number(v.target) || 0;
    const initial = goalFormState.goalId ? savedForGoal(goalFormState.goalId) : Number(v.initial) || 0;
    const targetDate = v.targetDate ? parseIso(v.targetDate) : null;
    const typedMonthly = Number(v.monthly) || 0;

    // The draft goal, with the forecast overrides of the goal being edited (e.g. a 13th salary)
    const existing = goalById(goalFormState.goalId);
    const draft = {
        target, monthly: typedMonthly, startDate: v.startDate || null, targetDate: v.targetDate || null,
        prognoseOverrides: (existing && existing.prognoseOverrides) || {}
    };

    // Without a typed rate the needed rate becomes the rate
    // Deposits of this month are already in the balance of the goal being edited
    const options = { paid: goalFormState.goalId ? paidThisMonth(goalFormState.goalId) : 0 };
    const rate = Plan.planGoal(draft, initial, options).needed;
    const needed = rate ? (rate.overdue ? -1 : rate.amount) : null; // -1 = date too early
    const monthly = typedMonthly > 0 ? typedMonthly : (needed > 0 ? needed : 0);
    const plan = Plan.planGoal({ ...draft, monthly }, initial, options);
    const forecast = plan.reached ? monthStart(new Date()) : plan.forecast;

    return { target, initial, monthly, typedMonthly, needed, targetDate, startMonth: plan.start, forecast, onTime: plan.onTime };
}

/* ---------- rendering ---------- */

function renderGoalForm() {
    const root = document.getElementById("goal-form-root");
    if (!root) return;
    if (!goalFormState) startGoalForm(null);
    const s = goalFormState;
    const v = s.values;
    const editing = s.goalId !== null;
    const err = key => s.errors[key] ? '<div class="field-error">' + s.errors[key] + '</div>' : '';

    const icons = GOAL_ICON_CHOICES.map(name =>
        '<button type="button" class="icon-choice' + (v.icon === name ? ' active' : '') + '" title="' + name + '" onclick="setGoalFormValue(\'icon\', \'' + name + '\', true)">' + icon(name, 18) + '</button>'
    ).join("");

    // Own colour per goal; "automatic" uses the category colour
    const colorChoices =
        '<button type="button" class="chip' + (!v.color ? ' active' : '') + '" onclick="setGoalFormValue(\'color\', \'\', true)">' + t("form.colorAuto") + '</button>' +
        [...PALETTE_ORDER, "gray"].map(key =>
            '<button type="button" class="color-dot' + (v.color === key ? ' active' : '') + '" style="--dot:' + paletteColor(key) + '" ' +
            'title="' + t("color." + key) + '" aria-label="' + t("color." + key) + '" onclick="setGoalFormValue(\'color\', \'' + key + '\', true)"></button>'
        ).join("");

    const accountChips =
        '<button type="button" class="chip' + (v.accountId === null ? ' active' : '') + '" onclick="setGoalFormValue(\'accountId\', null, true)">' + t("form.noAccount") + '</button>' +
        accounts.map(a =>
        '<button type="button" class="chip' + (v.accountId === a.id ? ' active' : '') + '" onclick="setGoalFormValue(\'accountId\', ' + a.id + ', true)">' + escapeHtml(a.name) + '</button>'
    ).join("") + '<button type="button" class="chip chip-dashed" onclick="openAccountModal(null, { onSaved: id => setGoalFormValue(\'accountId\', id, true) })">' + icon("plus", 12) + ' ' + t("form.newAccount") + '</button>';

    const categoryList = CATEGORIES.concat(v.category && !CATEGORIES.includes(v.category) ? [v.category] : []);
    const categoryChips = categoryList.map(c =>
        '<button type="button" class="chip' + (v.category === c ? ' active' : '') + '" onclick="setGoalFormValue(\'category\', ' + (v.category === c ? "''" : "'" + escapeHtml(c).replace(/'/g, "\\'") + "'") + ', true)">' + escapeHtml(categoryLabel(c)) + '</button>'
    ).join("");

    const tagChips = v.tags.map((tag, i) =>
        '<span class="chip chip-tag">' + escapeHtml(tag) + '<button type="button" aria-label="remove" onclick="removeGoalTag(' + i + ')">' + icon("close", 11) + '</button></span>'
    ).join("") + (s.addingTag
        ? '<input type="text" id="gf-tag-input" class="tag-input" maxlength="24" placeholder="' + t("form.tagPlaceholder") + '" onkeydown="goalTagKey(event)" onblur="commitGoalTag()">'
        : '<button type="button" class="chip chip-dashed" onclick="startGoalTag()">' + icon("plus", 12) + ' ' + t("form.tag") + '</button>');

    const currency = escapeHtml(appConfig.currency);
    const numberField = (key, label, hint = "") =>
        '<div class="field"><label for="gf-' + key + '">' + label + '</label>' +
        '<div class="input-suffix"><input type="number" id="gf-' + key + '" min="0" step="1" inputmode="decimal" value="' + escapeHtml(v[key]) + '" ' +
        'placeholder="' + (key === "monthly" ? goalMonthlyPlaceholder() : "0") + '" oninput="setGoalFormValue(\'' + key + '\', this.value)"><span>' + currency + '</span></div>' +
        (hint ? '<div class="field-hint">' + hint + '</div>' : '') + err(key) + '</div>';

    root.innerHTML =
        '<div class="page-head">' +
            '<div class="page-head-text"><h1 class="page-title">' + (editing ? t("form.editTitle") : t("form.title")) + '</h1>' +
            '<p class="page-sub">' + t("form.subtitle") + '</p></div>' +
            '<button type="button" class="link-btn sm-inline" onclick="cancelGoalForm()">' + t("form.cancel") + '</button>' +
        '</div>' +
        '<div class="gf-layout" data-step="' + s.step + '">' +
            '<form class="panel gf-form" onsubmit="event.preventDefault(); submitGoalForm();" novalidate>' +
                // Mobile step 2: summary of step 1
                '<div class="gf-summary s2-only">' +
                    '<span class="gicon" style="--gc:' + paletteColor(goalColorKey(v)) + '">' + icon(v.icon, 20) + '</span>' +
                    '<div><strong>' + escapeHtml(v.name || "–") + '</strong><span id="gf-summary-line"></span></div>' +
                    '<button type="button" class="tool-btn" onclick="setGoalFormStep(1)" title="' + t("goal.edit") + '">' + icon("pencil", 15) + '</button>' +
                '</div>' +
                '<div class="gf-basic s1-only">' +
                    '<div class="field"><label for="gf-name">' + t("form.name") + '</label>' +
                    '<input type="text" id="gf-name" class="input-lg" maxlength="60" value="' + escapeHtml(v.name) + '" placeholder="' + t("form.namePlaceholder") + '" oninput="setGoalFormValue(\'name\', this.value)">' + err("name") + '</div>' +
                    '<div class="field"><label>' + t("form.icon") + '</label><div class="icon-choices">' + icons + '</div></div>' +
                    '<div class="field"><label>' + t("form.color") + '</label><div class="color-dots gf-colors">' + colorChoices + '</div></div>' +
                    '<div class="field-row">' + numberField("target", t("form.target")) +
                        (editing ? '' : '<div class="lg-only-block">' + numberField("initial", t("form.initial"), t("form.initialHint")) + '</div>') + '</div>' +
                    '<div class="field-row">' + numberField("monthly", t("form.monthly")) +
                        '<div class="field"><label for="gf-targetDate">' + t("form.targetDate") + '</label>' +
                        '<input type="date" id="gf-targetDate" value="' + escapeHtml(v.targetDate) + '" min="' + todayIso() + '" oninput="setGoalFormValue(\'targetDate\', this.value)">' + err("targetDate") + '</div>' +
                    '</div>' +
                    '<div class="field-hint gf-rate-hint">' + t("form.rateOrDate") + '</div>' + err("rate") +
                    '<div class="field"><label>' + t("form.account") + '</label><div class="chips chips-wrap">' + accountChips + '</div></div>' +
                    '<div class="field gf-switch-row"><div><label>' + t("form.countsInTotal") + '</label><div class="field-hint">' + t("form.countsInTotalHint") + '</div></div>' +
                        toggleHtml(v.countsInTotal, "toggleGoalCountsInTotal()", t("form.countsInTotal")) + '</div>' +
                '</div>' +
                '<div class="gf-extra">' +
                    '<div class="gf-extra-title s2-only">' + t("form.moreOptional") + '</div>' +
                    (editing ? '' : '<div class="field gf-extra-row sm-only-block"><label for="gf-initial-m">' + t("form.initial") + '</label>' +
                        '<div class="input-suffix"><input type="number" id="gf-initial-m" min="0" step="1" value="' + escapeHtml(v.initial) + '" placeholder="0" oninput="setGoalFormValue(\'initial\', this.value)"><span>' + currency + '</span></div></div>') +
                    '<div class="field gf-extra-row"><label for="gf-startDate">' + t("form.startDate") + '</label>' +
                        '<input type="date" id="gf-startDate" value="' + escapeHtml(v.startDate) + '" oninput="setGoalFormValue(\'startDate\', this.value)"></div>' +
                    '<div class="field gf-extra-row"><label>' + t("form.categoryTags") + '</label><div class="chips chips-wrap">' + categoryChips + '</div><div class="chips chips-wrap gf-tags">' + tagChips + '</div></div>' +
                    '<div class="field gf-extra-row"><label for="gf-stages">' + t("form.stages") + '</label>' +
                        '<input type="text" id="gf-stages" inputmode="decimal" maxlength="200" value="' + escapeHtml(v.stages) + '" placeholder="' + escapeHtml(autoStagesText()) + '" oninput="setGoalFormValue(\'stages\', this.value)">' +
                        '<div class="field-hint" id="gf-stages-hint">' + tf("form.stagesHint", { list: autoStagesText() || "–" }) + '</div>' + err("stages") + '</div>' +
                    '<div class="field gf-extra-row"><label for="gf-notes">' + t("form.notes") + '</label>' +
                        '<textarea id="gf-notes" rows="3" maxlength="500" placeholder="' + t("form.notesPlaceholder") + '" oninput="setGoalFormValue(\'notes\', this.value)">' + escapeHtml(v.notes) + '</textarea></div>' +
                '</div>' +
            '</form>' +
            '<div class="gf-side">' +
                '<div class="panel gf-plan" id="gf-plan"></div>' +
                '<div class="panel gf-result" id="gf-result"></div>' +
                '<div class="gf-actions">' +
                    '<button type="button" class="btn-primary-lg s1-mobile-only" onclick="setGoalFormStep(2)">' + t("form.next") + '</button>' +
                    '<button type="button" class="btn-primary-lg gf-submit" onclick="submitGoalForm()">' + (editing ? t("form.save") : t("form.create")) + '</button>' +
                    '<button type="button" class="btn-ghost lg-inline" onclick="cancelGoalForm()">' + t("form.cancel") + '</button>' +
                '</div>' +
            '</div>' +
        '</div>';

    updateGoalFormPreview();
    if (s.addingTag) document.getElementById("gf-tag-input")?.focus();
}

function goalMonthlyPlaceholder() {
    const d = goalFormState ? goalDraft() : null;
    return d && d.needed > 0 ? String(d.needed) : "0";
}

/* "1000, 5'000, 10k" -> [1000, 5000, 10000]; "" -> null (automatic); invalid -> false */
function parseStages(text) {
    const parts = String(text || "").split(/[,;\s]+/).map(p => p.replace(/['’]/g, "").trim()).filter(Boolean);
    if (!parts.length) return null;
    const amounts = parts.map(p => {
        const match = /^(\d+(?:\.\d+)?)(k)?$/i.exec(p);
        return match ? Number(match[1]) * (match[2] ? 1000 : 1) : NaN;
    });
    return amounts.every(a => a > 0) ? amounts : false;
}

/* Automatic Etappen for the target in the form, e.g. "1'000, 2'000, 5'000" */
function autoStagesText() {
    const target = Number(goalFormState && goalFormState.values.target) || 0;
    return Plan.stagesOf({ target }).map(plainNumber).join(", ");
}

/* Update a value; chips etc. re-render the form, typing only updates the preview */
function setGoalFormValue(key, value, rerender = false) {
    goalFormState.values[key] = value;
    // A new goal counts towards the overall progress when it lies on an account
    if (key === "accountId" && !goalFormState.countsTouched) goalFormState.values.countsInTotal = value !== null;
    delete goalFormState.errors[key];
    if (key === "monthly" || key === "targetDate") delete goalFormState.errors.rate;
    if (rerender) renderGoalForm();
    else updateGoalFormPreview();
}

function toggleGoalCountsInTotal() {
    goalFormState.values.countsInTotal = !goalFormState.values.countsInTotal;
    goalFormState.countsTouched = true;
    renderGoalForm();
}

function setGoalFormStep(step) {
    if (step === 2 && !validateGoalForm(true)) {
        renderGoalForm();
        return;
    }
    goalFormState.step = step;
    window.scrollTo(0, 0);
    renderGoalForm();
}

/* ---------- tags ---------- */

function startGoalTag() {
    goalFormState.addingTag = true;
    renderGoalForm();
}

function goalTagKey(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        commitGoalTag(true);
    } else if (event.key === "Escape") {
        goalFormState.addingTag = false;
        renderGoalForm();
    }
}

function commitGoalTag(keepOpen = false) {
    if (!goalFormState || !goalFormState.addingTag) return;
    const input = document.getElementById("gf-tag-input");
    const value = input ? input.value.trim() : "";
    if (value && !goalFormState.values.tags.includes(value)) goalFormState.values.tags.push(value);
    goalFormState.addingTag = keepOpen && Boolean(value);
    renderGoalForm();
}

function removeGoalTag(index) {
    goalFormState.values.tags.splice(index, 1);
    renderGoalForm();
}

/* ---------- live preview ---------- */

function updateGoalFormPreview() {
    if (!goalFormState) return;
    const v = goalFormState.values;
    const d = goalDraft();
    const account = accountById(v.accountId);

    const stagesInput = document.getElementById("gf-stages");
    if (stagesInput) {
        stagesInput.placeholder = autoStagesText();
        document.getElementById("gf-stages-hint").textContent = tf("form.stagesHint", { list: autoStagesText() || "–" });
    }

    const monthlyInput = document.getElementById("gf-monthly");
    if (monthlyInput) monthlyInput.placeholder = d.needed > 0 ? String(d.needed) : "0";

    const summary = document.getElementById("gf-summary-line");
    if (summary) {
        summary.textContent = [money(d.target), d.monthly > 0 ? plainNumber(d.monthly) + t("form.perMonthShort") : "", account ? account.name : ""].filter(Boolean).join(" · ");
    }

    const plan = document.getElementById("gf-plan");
    if (plan) plan.innerHTML = renderGoalFormPlan(d);

    const result = document.getElementById("gf-result");
    if (result) result.innerHTML = renderGoalFormResult(d);
}

/* Mini timeline: existing active goals plus the new one (dashed) */
function renderGoalFormPlan(d) {
    const others = goals.filter(g => g.id !== goalFormState.goalId && !isReached(g)).sort((a, b) => goalSortKey(a) - goalSortKey(b)).slice(0, 6);
    const now = monthStart(new Date());
    let end = addMonths(now, 12);
    others.forEach(g => [forecastDate(g), targetDateOf(g)].forEach(x => { if (x && x > end) end = monthStart(x); }));
    [d.forecast, d.targetDate].forEach(x => { if (x && x > end) end = monthStart(x); });
    end = addMonths(end, 1);
    if (end > addMonths(now, 120)) end = addMonths(now, 120);
    const range = { start: now, now, end };
    const months = monthsBetween(now, end);
    const step = Math.max(1, Math.ceil(months / 5 / 6) * 6);

    let ticks = "";
    for (let i = 1; i < months; i++) {
        const date = addMonths(now, i);
        if (i % step === 0) ticks += '<span style="left:' + positionIn(range, date, now) + '%">' + formatMonthName(date) + ' ' + String(date.getFullYear()).slice(2) + '</span>';
    }

    const row = (label, color, geo, pct, draft = false, iconName = null) =>
        '<div class="gf-plan-row' + (draft ? ' draft' : '') + '" style="--gc:' + color + '">' +
            '<span class="gf-plan-name">' + (iconName ? icon(iconName, 13) + ' ' : '') + escapeHtml(label) + '</span>' +
            '<div class="gf-plan-track"><div class="gf-plan-bar" style="left:' + geo.left + '%;width:' + geo.width + '%"><span style="width:' + pct + '%"></span></div>' +
            (geo.marker !== null ? '<i class="gf-plan-marker" style="left:' + geo.marker + '%"></i>' : '') + '</div>' +
        '</div>';

    const rows = others.map(g => row(g.name, goalColor(g), barGeometry(g, range, now), goalPercent(g))).join("");
    const v = goalFormState.values;
    const left = d.startMonth > now ? positionIn(range, d.startMonth, now) : 0;
    const right = d.forecast ? positionIn(range, d.forecast, now) : 100;
    const draftGeo = { left, width: Math.max(right - left, 2), marker: d.forecast ? right : null };
    const draftPct = d.target > 0 ? Math.min((d.initial / d.target) * 100, 100) : 0;

    return '<div class="gf-plan-head"><h4>' + t("form.planTitle") + '</h4><span class="live-badge">Live</span></div>' +
        '<div class="gf-plan-axis">' + ticks + '</div>' +
        rows + row(v.name || t("form.newGoal"), paletteColor(goalColorKey(v)), draftGeo, draftPct, true, v.icon);
}

/* Result box: expected date and checks */
function renderGoalFormResult(d) {
    const checks = [];
    const ok = text => checks.push('<li class="ok">' + icon("check", 14) + '<span>' + text + '</span></li>');
    const warn = text => checks.push('<li class="warn">' + icon("bell", 14) + '<span>' + text + '</span></li>');
    const info = text => checks.push('<li class="info">' + icon("info", 14) + '<span>' + text + '</span></li>');

    if (d.target <= 0) {
        info(t("form.checkTarget"));
    } else if (d.initial >= d.target) {
        ok(t("form.checkAlreadyReached"));
    } else if (!d.targetDate && !(d.typedMonthly > 0)) {
        info(t("form.rateOrDate"));
    } else {
        if (d.targetDate && d.needed === -1) {
            warn(t("form.checkDateTooEarly"));
        } else if (d.targetDate && d.typedMonthly > 0) {
            if (d.onTime) ok(tf("form.checkOnTime", { rate: money(d.typedMonthly), needed: plainNumber(d.needed) }));
            else warn(tf("form.checkTooLow", { rate: money(d.typedMonthly), needed: money(d.needed) }));
        } else if (d.targetDate) {
            ok(tf("form.checkRateSet", { rate: money(d.needed) }));
        } else {
            info(t("form.checkNoDate"));
        }
        if (d.monthly > 0) {
            const others = totalMonthlyRate(goals.filter(g => g.id !== goalFormState.goalId));
            warn(tf("form.checkTotalRate", { amount: money(others + d.monthly) }));
        }
        if (d.startMonth > monthStart(new Date())) info(tf("detail.startsAt", { date: formatMonthYear(d.startMonth) }));
    }

    const onTime = d.onTime;
    return '<div class="gf-result-head"><span>' + t("form.expected") + '</span><strong>' + (d.forecast ? d.forecast.toLocaleDateString(getLocale(), { month: "long", year: "numeric" }) : "–") + '</strong></div>' +
        '<div class="gf-result-mobile"><div><span>' + t("form.expectedShort") + '</span><strong>' + (d.forecast ? d.forecast.toLocaleDateString(getLocale(), { month: "long", year: "numeric" }) : "–") + '</strong></div>' +
            (d.targetDate && d.needed > 0 ? '<div class="right">' + (onTime ? '<em class="ok-text">' + icon("check", 13) + ' ' + t("form.onTime") + '</em>' : '<em class="warn-text">' + t("form.late") + '</em>') +
            '<span>' + tf("form.neededShort", { amount: money(d.needed) }) + '</span></div>' : '') + '</div>' +
        '<ul class="gf-checks">' + checks.join("") + '</ul>';
}

/* ---------- validation & saving ---------- */

function validateGoalForm(basicOnly = false) {
    const v = goalFormState.values;
    const errors = {};
    if (!v.name.trim()) errors.name = t("form.errName");
    if (!(Number(v.target) > 0)) errors.target = t("form.errTarget");
    if (!(Number(v.monthly) > 0) && !v.targetDate) errors.rate = t("form.errRateOrDate");
    if (v.targetDate && goalDraft().needed === -1 && !goalFormState.goalId) errors.targetDate = t("form.checkDateTooEarly");
    if (!basicOnly && Number(v.initial) < 0) errors.initial = t("form.errTarget");
    if (!basicOnly && parseStages(v.stages) === false) errors.stages = t("form.errStages");
    goalFormState.errors = errors;
    return Object.keys(errors).length === 0;
}

function submitGoalForm() {
    if (!validateGoalForm()) {
        goalFormState.step = 1;
        renderGoalForm();
        return;
    }
    const v = goalFormState.values;
    const d = goalDraft();
    const fields = {
        name: v.name,
        icon: v.icon,
        color: v.color || null,
        target: v.target,
        monthly: d.monthly,
        targetDate: v.targetDate || null,
        startDate: v.startDate || null,
        accountId: v.accountId,
        countsInTotal: v.countsInTotal,
        category: v.category,
        tags: v.tags,
        notes: v.notes.trim(),
        stages: parseStages(v.stages)
    };
    const result = Ledger.saveGoal(book(), fields, { goalId: goalFormState.goalId, initial: goalFormState.goalId ? 0 : Number(v.initial) || 0 });
    if (result.error) {
        alert(ledgerErrorText(result));
        return;
    }
    // Leave the form first, so commit() renders the goals view
    goalFormState = null;
    selectedGoalId = result.goalId;
    goalFilter = "all";
    currentTab = "my-goals";
    commit(result);
    switchTab("my-goals");
}
