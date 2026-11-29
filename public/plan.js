/* =========================================================
   PLAN
   Month-by-month plan of a goal: from its plan start, every month
   adds its planned amount (the forecast override for that calendar
   month, otherwise the monthly rate) until the target is reached.
   Prognose, Nötige Rate, the forecast table, the goal form preview
   and the dashboard projection all read from this one plan.

   Conventions:
   - The Prognose is the month whose planned deposit reaches the target.
   - A target date in month M is met when the deposit of M is enough, so
     the Nötige Rate spreads the rest over the months up to and incl. M.
   - Real deposits already made in the current month (options.paid) are
     part of the balance, so the current month only plans what is still
     missing of its planned amount; a fully paid month is not planned again.
   ========================================================= */
(function (root, factory) {
    const isNode = typeof module === "object" && module.exports;
    const api = factory(isNode ? require("./dates.js") : root);
    if (isNode) module.exports = api;
    else root.Plan = api;
})(this, function (D) {
    const MAX_MONTHS = 240;

    /* First month in which a goal's plan runs: its start month, or this month */
    function planStart(goal, now = new Date()) {
        const startsLater = Boolean(goal.startDate) && D.parseIso(goal.startDate) > now;
        return D.monthStart(startsLater ? D.parseIso(goal.startDate) : now);
    }

    /* Planned deposit of a goal in a calendar month */
    function plannedAmount(goal, date, overrides = goal.prognoseOverrides || {}) {
        const override = overrides[D.monthKey(date)];
        return override > 0 ? override : (goal.monthly || 0);
    }

    /* Rate needed to save `rest` in the months from `start` up to and incl.
       `targetMonth`; override months pay their fixed amount instead.
       `paid` was already deposited in the first month: that month only
       adds what is missing of its amount (max(0, rate - paid)). */
    function neededRate(rest, start, targetMonth, overrides, paid = 0) {
        const months = D.monthsBetween(start, targetMonth) + 1;
        if (months <= 0) return { overdue: true };
        let fixed = 0;
        let free = 0;
        let firstFree = false;
        for (let m = 0; m < months; m++) {
            const override = overrides[D.monthKey(D.addMonths(start, m))];
            if (override > 0) fixed += m === 0 ? Math.max(0, override - paid) : override;
            else if (m === 0 && paid > 0) firstFree = true;
            else free++;
        }
        const left = rest - fixed;
        if (left <= 0) return { amount: 0 };
        // A rate not above what is paid adds nothing in the first month
        if (firstFree && free > 0 && left / free <= paid) return { amount: Math.ceil(left / free) };
        if (firstFree) return { amount: Math.ceil((left + paid) / (free + 1)) };
        // Every month has an override and they are not enough: the gap stays open
        return { amount: Math.ceil(free > 0 ? left / free : left) };
    }

    /* Latest month key with an override, to end plans without a monthly rate */
    function lastOverrideKey(overrides) {
        const keys = Object.keys(overrides).filter(key => overrides[key] > 0).sort();
        return keys.length ? keys[keys.length - 1] : null;
    }

    /* The plan of a goal with the balance `saved`.
       options.overrides replaces the stored forecast overrides (draft in the
       forecast dialog), options.paid is what real deposits added in the
       current month, options.now the current day (tests).
       Returns {
         start:    first plan month,
         saved:    balance the plan starts from,
         reached:  target already reached,
         months:   [{ date, key, amount, custom, paid, balance }] up to the forecast
                   (amount = still to deposit in that month, paid = already deposited,
                   balance = planned balance after that month, capped at the target),
         forecast: month in which the target is reached, or null,
         needed:   { amount } | { overdue: true } | null (no target date / reached),
         onTime:   forecast is not after the target month; null without both,
         rates:    { count, custom } deposits still needed up to the forecast
                   (custom = of these, months with their own amount), or null
       } */
    function planGoal(goal, saved, { overrides = goal.prognoseOverrides || {}, paid = 0, now = new Date() } = {}) {
        const target = goal.target || 0;
        const start = planStart(goal, now);
        // Deposits only count for the current month (a later start has none yet)
        const paidNow = start.getTime() === D.monthStart(now).getTime() ? Math.max(0, paid || 0) : 0;
        const reached = target > 0 && saved >= target;
        const lastOverride = lastOverrideKey(overrides);
        const months = [];
        let forecast = null;

        if (!reached && target > 0) {
            let balance = saved;
            for (let i = 0; i < MAX_MONTHS; i++) {
                const date = D.addMonths(start, i);
                const key = D.monthKey(date);
                if (!(goal.monthly > 0) && (lastOverride === null || key > lastOverride)) break;
                const monthPaid = i === 0 ? paidNow : 0;
                const amount = Math.max(0, plannedAmount(goal, date, overrides) - monthPaid);
                if (i === 0 && monthPaid > 0 && amount === 0) continue;
                balance += amount;
                months.push({ date, key, amount, custom: overrides[key] > 0, paid: monthPaid, balance: Math.min(balance, target) });
                if (balance >= target) {
                    forecast = date;
                    break;
                }
            }
        }

        const targetMonth = goal.targetDate ? D.monthStart(D.parseIso(goal.targetDate)) : null;
        const needed = targetMonth && target > saved ? neededRate(target - saved, start, targetMonth, overrides, paidNow) : null;
        const onTime = forecast && targetMonth ? forecast <= targetMonth : null;
        const due = months.filter(m => m.amount > 0);
        const rates = forecast ? { count: due.length, custom: due.filter(m => m.custom).length } : null;
        return { start, saved, reached, months, forecast, needed, onTime, rates };
    }

    /* Etappen of a goal: its own amounts below the target, or round steps
       (1-2-5 series) between 1 % and 90 % of the target, at most 6 */
    function stagesOf(goal) {
        const target = goal.target || 0;
        if (Array.isArray(goal.stages)) {
            return [...new Set(goal.stages.filter(a => a > 0 && a < target))].sort((a, b) => a - b);
        }
        const steps = [];
        for (let power = 1; power <= target; power *= 10) {
            [1, 2, 5].forEach(f => {
                const amount = f * power;
                if (amount >= target / 100 && amount <= target * 0.9) steps.push(amount);
            });
        }
        return steps.slice(-6);
    }

    /* The Etappen of a goal along its plan, the target last:
       [{ amount, isTarget, reached, date, rates }]
       reached: the Stand is at or above the amount (date then stays null,
       the caller knows the real day); otherwise date is the plan month in
       which the amount is reached and rates the deposits needed until then. */
    function planStages(goal, plan) {
        const amounts = stagesOf(goal).concat(goal.target > 0 ? [goal.target] : []);
        return amounts.map(amount => {
            const isTarget = amount === goal.target;
            if (plan.saved >= amount) return { amount, isTarget, reached: true, date: null, rates: 0 };
            const index = plan.months.findIndex(m => m.balance >= amount);
            if (index < 0) return { amount, isTarget, reached: false, date: null, rates: null };
            const rates = plan.months.slice(0, index + 1).filter(m => m.amount > 0).length;
            return { amount, isTarget, reached: false, date: plan.months[index].date, rates };
        });
    }

    /* Planned balance at the start of `month` (deposits of earlier months only) */
    function balanceBefore(plan, month) {
        let balance = plan.saved;
        for (const m of plan.months) {
            if (m.date >= month) break;
            balance = m.balance;
        }
        return balance;
    }

    return { planStart, plannedAmount, planGoal, balanceBefore, stagesOf, planStages, MAX_MONTHS };
});
