const test = require('node:test');
const assert = require('node:assert/strict');
const Ledger = require('../public/ledger.js');

const now = new Date(2026, 2, 15, 12);
function ctx() {
    let id = 100;
    return { now, newId: () => ++id };
}

function sampleBook() {
    return {
        accounts: [{ id: 1, name: 'Sparkonto' }, { id: 2, name: 'Privat' }],
        goals: [
            { id: 10, name: 'Auto', target: 1000, accountId: 1, countsInTotal: true },
            { id: 11, name: 'Kredit', target: 800, accountId: null, countsInTotal: false },
            { id: 12, name: 'Ferien', target: 500, accountId: 2, startDate: '2026-06-01', countsInTotal: true }
        ],
        deposits: [
            { id: 1, goalId: 10, date: '2026-01-10', amount: 600, comment: '', kind: 'deposit' },
            { id: 2, goalId: 11, date: '2026-02-05', amount: 200, comment: '', kind: 'initial' }
        ],
        transfers: [{ id: 3, fromGoalId: 10, toGoalId: 11, date: '2026-03-01', amount: 100, comment: '' }]
    };
}

test('Stand: deposits plus incoming minus outgoing transfers', () => {
    const book = sampleBook();
    assert.equal(Ledger.balance(book, 10), 500);
    assert.equal(Ledger.balance(book, 11), 300);
    assert.equal(Ledger.balance(book, 10, { at: new Date(2026, 1, 28) }), 600);
});

test('Gesamtfortschritt leaves out excluded goals; a transfer to one lowers it', () => {
    const progress = Ledger.overallProgress(sampleBook());
    assert.deepEqual(progress.goals.map(g => g.id), [10, 12]);
    assert.equal(progress.saved, 500);
    assert.equal(progress.target, 1500);
    assert.equal(progress.rest, 1000);
    assert.equal(Ledger.overallProgress(sampleBook(), { at: new Date(2026, 1, 28) }).saved, 600);
});

test('deposits need a positive amount and a goal that has started', () => {
    const book = sampleBook();
    assert.equal(Ledger.addDeposit(book, { goalId: 10, amount: 0 }, ctx()).error, 'amountInvalid');
    const early = Ledger.addDeposit(book, { goalId: 12, amount: 50 }, ctx());
    assert.equal(early.error, 'notActive');
    assert.equal(early.startDate, '2026-06-01');
    // A Startguthaben is fine before the start
    assert.ok(Ledger.addDeposit(book, { goalId: 12, amount: 50, kind: 'initial' }, ctx()).book);

    const ok = Ledger.addDeposit(book, { goalId: 10, amount: 12.345 }, ctx());
    assert.equal(Ledger.balance(ok.book, 10), 512.35);
    assert.equal(ok.book.deposits.at(-1).date, '2026-03-15');
    assert.equal(book.deposits.length, 2, 'the given book stays unchanged');
});

test('transfers: two different goals, at most the Stand', () => {
    const book = sampleBook();
    assert.equal(Ledger.addTransfer(book, { fromGoalId: 10, toGoalId: 10, amount: 5 }, ctx()).error, 'sameGoal');
    const tooMuch = Ledger.addTransfer(book, { fromGoalId: 10, toGoalId: 12, amount: 501 }, ctx());
    assert.equal(tooMuch.error, 'tooMuch');
    assert.equal(tooMuch.available, 500);
    const ok = Ledger.addTransfer(book, { fromGoalId: 10, toGoalId: 12, amount: 500 }, ctx());
    assert.equal(Ledger.balance(ok.book, 10), 0);
    assert.equal(Ledger.balance(ok.book, 12), 500);
});

test('editing or deleting a deposit may not push a Stand below 0', () => {
    const book = sampleBook();
    // 100 were moved away from goal 10, so its deposit can drop to 100 but not lower
    const tooLow = Ledger.editDeposit(book, 1, { amount: 99 });
    assert.equal(tooLow.error, 'wouldGoNegative');
    assert.equal(tooLow.goalName, 'Auto');
    assert.ok(Ledger.editDeposit(book, 1, { amount: 100 }).book);
    assert.equal(Ledger.deleteDeposit(book, 1).error, 'wouldGoNegative');
});

test('deleting a transfer or a goal may not push the other goal below 0', () => {
    const book = sampleBook();
    const moved = Ledger.addTransfer(book, { fromGoalId: 11, toGoalId: 12, amount: 300 }, ctx()).book;
    // Goal 11 passed the 100 it received on, so the incoming transfer must stay
    assert.equal(Ledger.deleteTransfer(moved, 3).error, 'wouldGoNegative');
    assert.equal(Ledger.deleteGoal(moved, 10).error, 'wouldGoNegative');
    const deleted = Ledger.deleteGoal(book, 12).book;
    assert.equal(deleted.goals.length, 2);
});

test('deleting a goal removes its deposits and transfers', () => {
    const next = Ledger.deleteGoal(sampleBook(), 10).book;
    assert.deepEqual(next.deposits.map(d => d.id), [2]);
    assert.equal(next.transfers.length, 0);
    assert.equal(Ledger.balance(next, 11), 200);
});

test('saving a goal cleans its fields and adds a Startguthaben', () => {
    const result = Ledger.saveGoal(sampleBook(), { name: ' PC ', target: '900', monthly: '', accountId: 99, countsInTotal: 1 }, { initial: 150 }, ctx());
    const goal = result.book.goals.find(g => g.id === result.goalId);
    assert.equal(goal.name, 'PC');
    assert.equal(goal.target, 900);
    assert.equal(goal.monthly, 0);
    assert.equal(goal.accountId, null);
    assert.equal(goal.countsInTotal, true);
    assert.equal(Ledger.balance(result.book, goal.id), 150);
    assert.equal(result.book.deposits.at(-1).kind, 'initial');
    assert.equal(Ledger.saveGoal(sampleBook(), { name: '', target: 5 }).error, 'nameRequired');
});

test('forecast overrides: amounts of 0 are dropped', () => {
    const book = Ledger.setOverrides(sampleBook(), 10, { '2026-12': 500, '2027-01': 0 }).book;
    assert.deepEqual(book.goals[0].prognoseOverrides, { '2026-12': 500 });
    assert.equal('prognoseOverrides' in Ledger.setOverrides(book, 10, {}).book.goals[0], false);
});

test('accounts: unique names; deleting keeps the goals and their Stand', () => {
    const book = sampleBook();
    assert.equal(Ledger.saveAccount(book, { name: 'sparkonto' }).error, 'duplicateName');
    assert.ok(Ledger.saveAccount(book, { name: 'Sparkonto', bank: 'ZKB' }, { accountId: 1 }).book);

    const toNone = Ledger.deleteAccount(book, 1).book;
    assert.equal(toNone.accounts.length, 1);
    assert.equal(toNone.goals[0].accountId, null);
    assert.equal(Ledger.balance(toNone, 10), 500);
    assert.equal(Ledger.deleteAccount(book, 1, 2).book.goals[0].accountId, 2);
});

test('reached date: the day the Stand first reached the target', () => {
    const book = sampleBook();
    const goal = { id: 10, target: 500 };
    assert.equal(Ledger.reachedDate(book, goal), '2026-01-10');
    assert.equal(Ledger.reachedDate(book, { id: 10, target: 2000 }), null);
});

test('Etappen are saved cleaned, null switches back to automatic', () => {
    const base = { accounts: [], goals: [], deposits: [], transfers: [] };
    const ctx = { now: new Date(2026, 2, 15), newId: (() => { let i = 1; return () => i++; })() };
    const created = Ledger.saveGoal(base, { name: 'Haus', target: 100000, stages: [5000, '1000', -1, 5000] }, {}, ctx);
    assert.deepEqual(created.book.goals[0].stages, [1000, 5000]);
    const auto = Ledger.saveGoal(created.book, { name: 'Haus', target: 100000, stages: null }, { goalId: created.goalId }, ctx);
    assert.equal(auto.book.goals[0].stages, undefined);
    const untouched = Ledger.saveGoal(created.book, { name: 'Haus 2', target: 100000 }, { goalId: created.goalId }, ctx);
    assert.deepEqual(untouched.book.goals[0].stages, [1000, 5000]);
});

test('dayBalanceReached is the day the Stand first got to an amount', () => {
    const book = {
        accounts: [], goals: [{ id: 1, name: 'A', target: 5000 }], transfers: [],
        deposits: [
            { id: 1, goalId: 1, date: '2026-01-05', amount: 600, kind: 'deposit' },
            { id: 2, goalId: 1, date: '2026-02-05', amount: 600, kind: 'deposit' }
        ]
    };
    assert.equal(Ledger.dayBalanceReached(book, 1, 1000), '2026-02-05');
    assert.equal(Ledger.dayBalanceReached(book, 1, 2000), null);
});
