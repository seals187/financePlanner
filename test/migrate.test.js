const test = require('node:test');
const assert = require('node:assert/strict');
const { migrate, validateV2 } = require('../server/migrate.js');

const now = new Date(2026, 2, 15, 12);

function v2(overrides = {}) {
    return {
        version: 2,
        accounts: [{ id: 1, name: 'Sparkonto' }],
        goals: [{ id: 10, name: 'Auto', target: 1000, monthly: 100, accountId: 1 }],
        deposits: [{ id: 20, goalId: 10, date: '2026-01-05', amount: 100, comment: '', kind: 'deposit' }],
        transfers: [],
        ...overrides
    };
}

test('normalizing: missing accounts become null, countsInTotal defaults to true', () => {
    const { data, migrated } = migrate(v2({
        goals: [
            { id: 10, name: 'A', target: 1, accountId: 1 },
            { id: 11, name: 'B', target: 1, accountId: 99 },
            { id: 12, name: 'C', target: 1, accountId: null, countsInTotal: false }
        ]
    }), now);
    assert.equal(migrated, false);
    assert.deepEqual(data.goals.map(g => [g.accountId, g.countsInTotal]), [[1, true], [null, true], [null, false]]);
});

test('normalizing: entries of deleted goals are dropped', () => {
    const { data } = migrate(v2({
        deposits: [{ id: 20, goalId: 10, date: '2026-01-05', amount: 1 }, { id: 21, goalId: 99, date: '2026-01-05', amount: 1 }],
        transfers: [{ id: 30, fromGoalId: 10, toGoalId: 99, date: '2026-01-05', amount: 1 }]
    }), now);
    assert.deepEqual(data.deposits.map(d => d.id), [20]);
    assert.equal(data.transfers.length, 0);
});

test('normalizing: old month-number overrides are pinned to calendar months', () => {
    const { data } = migrate(v2({
        goals: [
            { id: 10, name: 'A', target: 1, prognoseOverrides: { 1: 500, 3: 200, '2026-12': 900, bad: 5, '2027-01': 0 } },
            { id: 11, name: 'B', target: 1, startDate: '2026-06-01', prognoseOverrides: { 1: 50 } },
            { id: 12, name: 'C', target: 1, prognoseOverrides: { 2: 0 } }
        ]
    }), now);
    assert.deepEqual(data.goals[0].prognoseOverrides, { '2026-03': 500, '2026-05': 200, '2026-12': 900 });
    assert.deepEqual(data.goals[1].prognoseOverrides, { '2026-06': 50 });
    assert.equal('prognoseOverrides' in data.goals[2], false);
});

test('version 1 data is migrated and normalized', () => {
    const { data, migrated } = migrate({
        goals: [{ id: 5, name: 'Velo', target: 800, monthly: 50 }],
        accounts: [{ goalId: 5, name: 'Sparkonto', amount: 300, transactions: [{ id: 7, date: '2025-05-01', amount: 100, comment: 'Startguthaben' }] }]
    }, now);
    assert.equal(migrated, true);
    assert.equal(data.version, 2);
    assert.equal(data.goals[0].countsInTotal, true);
    assert.equal(data.goals[0].accountId, data.accounts[0].id);
    assert.deepEqual(data.deposits.map(d => [d.amount, d.kind]), [[100, 'initial'], [200, 'initial']]);
});

test('validation accepts clean data and rejects broken entries', () => {
    assert.equal(validateV2(v2()), null);
    assert.match(validateV2({ ...v2(), version: 1 }), /version/);
    assert.match(validateV2(v2({ goals: 'x' })), /goals/);
    assert.match(validateV2(v2({ goals: [{ id: 10, name: 'A', target: 'viel' }] })), /goal/);
    assert.match(validateV2(v2({ deposits: [{ id: 20, goalId: 10, date: '5.1.2026', amount: 1 }] })), /deposit/);
    assert.match(validateV2(v2({ deposits: [{ id: 20, goalId: 10, date: '2026-01-05', amount: NaN }] })), /deposit/);
    assert.match(validateV2(v2({ transfers: [{ id: 30, fromGoalId: 10, toGoalId: 10, date: '2026-01-05', amount: -5 }] })), /transfer/);
    assert.match(validateV2(v2({ accounts: [{ id: 1, name: 'A' }, { id: 1, name: 'B' }] })), /duplicate/);
});

test('own Etappen are kept clean, broken ones are rejected', () => {
    const { data } = migrate(v2({ goals: [{ id: 10, name: 'A', target: 1000, stages: [500, '100', 0, 500] }, { id: 11, name: 'B', target: 1, stages: 'x' }] }), now);
    assert.deepEqual(data.goals[0].stages, [100, 500]);
    assert.equal('stages' in data.goals[1], false);
    assert.equal(validateV2(v2({ goals: [{ id: 10, name: 'A', target: 1000, stages: [100, 500] }] })), null);
    assert.match(validateV2(v2({ goals: [{ id: 10, name: 'A', target: 1000, stages: [-5] }] })), /goal/);
});
