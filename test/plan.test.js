const test = require('node:test');
const assert = require('node:assert/strict');
const { planGoal, balanceBefore, plannedAmount } = require('../public/plan.js');

// 15 March 2026
const now = new Date(2026, 2, 15, 12);
const month = (y, m) => new Date(y, m - 1, 1);

test('Prognose is the month whose deposit reaches the target', () => {
    // 300 saved, 100 per month from March: 400 Mar, 500 Apr, 600 May
    const plan = planGoal({ target: 600, monthly: 100 }, 300, { now });
    assert.deepEqual(plan.forecast, month(2026, 5));
    assert.equal(plan.months.length, 3);
    assert.deepEqual(plan.months.map(m => m.balance), [400, 500, 600]);
});

test('the last month is capped at the target', () => {
    const plan = planGoal({ target: 550, monthly: 100 }, 300, { now });
    assert.deepEqual(plan.forecast, month(2026, 5));
    assert.equal(plan.months[2].balance, 550);
});

test('forecast overrides replace the rate in their calendar month', () => {
    const goal = { target: 1000, monthly: 100, prognoseOverrides: { '2026-04': 500 } };
    const plan = planGoal(goal, 0, { now });
    assert.deepEqual(plan.months.map(m => m.amount), [100, 500, 100, 100, 100, 100]);
    assert.equal(plan.months[1].custom, true);
    assert.deepEqual(plan.forecast, month(2026, 8));
    assert.equal(plannedAmount(goal, month(2026, 4)), 500);
    assert.equal(plannedAmount(goal, month(2026, 5)), 100);
});

test('a goal that starts later is planned from its start month', () => {
    const plan = planGoal({ target: 200, monthly: 100, startDate: '2026-06-10' }, 0, { now });
    assert.deepEqual(plan.start, month(2026, 6));
    assert.deepEqual(plan.forecast, month(2026, 7));
});

test('without a monthly rate the plan ends after the last override', () => {
    const covered = planGoal({ target: 500, monthly: 0, prognoseOverrides: { '2026-12': 500 } }, 0, { now });
    assert.deepEqual(covered.forecast, month(2026, 12));
    const notCovered = planGoal({ target: 900, monthly: 0, prognoseOverrides: { '2026-12': 500 } }, 0, { now });
    assert.equal(notCovered.forecast, null);
    assert.equal(notCovered.months.length, 10);
    assert.equal(planGoal({ target: 900, monthly: 0 }, 0, { now }).months.length, 0);
});

test('a reached goal has no forecast and no needed rate', () => {
    const plan = planGoal({ target: 500, monthly: 100, targetDate: '2026-12-31' }, 500, { now });
    assert.equal(plan.reached, true);
    assert.equal(plan.forecast, null);
    assert.equal(plan.needed, null);
});

test('needed rate counts the target month', () => {
    // March..June = 4 months for 1000
    const plan = planGoal({ target: 1000, monthly: 0, targetDate: '2026-06-30' }, 0, { now });
    assert.deepEqual(plan.needed, { amount: 250 });
    // A target date in the current month leaves this month's deposit
    assert.deepEqual(planGoal({ target: 100, targetDate: '2026-03-31' }, 0, { now }).needed, { amount: 100 });
    assert.deepEqual(planGoal({ target: 100, targetDate: '2026-02-28' }, 0, { now }).needed, { overdue: true });
});

test('needed rate subtracts overrides first', () => {
    const goal = { target: 1000, targetDate: '2026-06-30', prognoseOverrides: { '2026-04': 400 } };
    // 600 left for March, May, June
    assert.deepEqual(planGoal(goal, 0, { now }).needed, { amount: 200 });
    assert.deepEqual(planGoal(goal, 700, { now }).needed, { amount: 0 });
});

test('the needed rate reaches the target in the target month', () => {
    const goal = { target: 1000, targetDate: '2026-06-30' };
    const rate = planGoal(goal, 0, { now }).needed.amount;
    const plan = planGoal({ ...goal, monthly: rate }, 0, { now });
    assert.deepEqual(plan.forecast, month(2026, 6));
    assert.equal(plan.onTime, true);
    assert.equal(planGoal({ ...goal, monthly: rate - 1 }, 0, { now }).onTime, false);
});

test('a draft of overrides replaces the stored ones', () => {
    const goal = { target: 300, monthly: 100, prognoseOverrides: { '2026-03': 300 } };
    assert.deepEqual(planGoal(goal, 0, { now }).forecast, month(2026, 3));
    assert.deepEqual(planGoal(goal, 0, { now, overrides: {} }).forecast, month(2026, 5));
});

test('balanceBefore excludes the deposit of the month itself', () => {
    const plan = planGoal({ target: 600, monthly: 100 }, 300, { now });
    assert.equal(balanceBefore(plan, month(2026, 3)), 300);
    assert.equal(balanceBefore(plan, month(2026, 4)), 400);
    assert.equal(balanceBefore(plan, month(2027, 1)), 600);
});
