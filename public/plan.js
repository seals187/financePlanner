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
       `targetMonth`; override months pay their fixed amount instead */
    function neededRate(rest, start, targetMonth, overrides) {
        const months = D.monthsBetween(start, targetMonth) + 1;
        if (months <= 0) return { overdue: true };
        let fixed = 0;
        let free = 0;
        for (let m = 0; m < months; m++) {
            const override = overrides[D.monthKey(D.addMonths(start, m))];
            if (override > 0) fixed += override;
            else free++;
        }
        const left = rest - fixed;
        if (left <= 0) return { amount: 0 };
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
       forecast dialog), options.now the current day (tests).
       Returns {
         start:    first plan month,
         saved:    balance the plan starts from,
         reached:  target already reached,
         months:   [{ date, key, amount, custom, balance }] up to the forecast
                   (balance = planned balance after that month, capped at the target),
         forecast: month in which the target is reached, or null,
         needed:   { amount } | { overdue: true } | null (no target date / reached),
         onTime:   forecast is not after the target month; null without both
       } */
    function planGoal(goal, saved, { overrides = goal.prognoseOverrides || {}, now = new Date() } = {}) {
        const target = goal.target || 0;
        const start = planStart(goal, now);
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
                const amount = plannedAmount(goal, date, overrides);
                balance += amount;
                months.push({ date, key, amount, custom: overrides[key] > 0, balance: Math.min(balance, target) });
                if (balance >= target) {
                    forecast = date;
                    break;
                }
            }
        }

        const targetMonth = goal.targetDate ? D.monthStart(D.parseIso(goal.targetDate)) : null;
        const needed = targetMonth && target > saved ? neededRate(target - saved, start, targetMonth, overrides) : null;
        const onTime = forecast && targetMonth ? forecast <= targetMonth : null;
        return { start, saved, reached, months, forecast, needed, onTime };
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

    return { planStart, plannedAmount, planGoal, balanceBefore, MAX_MONTHS };
});
