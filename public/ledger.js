/* =========================================================
   LEDGER (Haushaltsbuch)
   The household data as one value, a "book":
     { accounts, goals, deposits, transfers }
   Queries read a book (Stand, Bewegungen, Gesamtfortschritt).
   Commands take a book and return either { book, ...ids } with a
   new book, or { error, ...details } when a rule is broken. They
   never change the book they are given.

   Rules (see GLOSSARY.md):
   - amounts are positive and rounded to cents
   - Einzahlungen only on goals that have started (Startguthaben
     always), Umbuchungen only between two goals and at most the Stand
   - no command may push the Stand of a goal below 0
   - deleting an account keeps its goals (other account or none)
   ========================================================= */
(function (root, factory) {
    const isNode = typeof module === "object" && module.exports;
    const api = factory(isNode ? require("./dates.js") : root);
    if (isNode) module.exports = api;
    else root.Ledger = api;
})(this, function (D) {
    /* ---------- queries ---------- */

    function goalOf(book, goalId) {
        return book.goals.find(g => g.id === goalId) || null;
    }

    function accountOf(book, accountId) {
        return book.accounts.find(a => a.id === accountId) || null;
    }

    /* Stand of a goal, optionally at the end of the day `at` (a Date) */
    function balance(book, goalId, { at = null } = {}) {
        let sum = 0;
        for (const d of book.deposits) {
            if (d.goalId === goalId && (!at || D.parseIso(d.date) <= at)) sum += d.amount;
        }
        for (const tr of book.transfers) {
            if (at && D.parseIso(tr.date) > at) continue;
            if (tr.toGoalId === goalId) sum += tr.amount;
            if (tr.fromGoalId === goalId) sum -= tr.amount;
        }
        return D.roundCents(sum);
    }

    /* Bewegungen of a goal, newest first:
       { kind: "deposit" | "initial" | "in" | "out", id, date, amount (signed), comment, goalId, otherGoalId } */
    function movements(book, goalId) {
        const list = [];
        book.deposits.filter(d => d.goalId === goalId).forEach(d => list.push({
            kind: d.kind === "initial" ? "initial" : "deposit", id: d.id, date: d.date, amount: d.amount, comment: d.comment || "", goalId
        }));
        book.transfers.forEach(tr => {
            if (tr.toGoalId === goalId) list.push({ kind: "in", id: tr.id, date: tr.date, amount: tr.amount, comment: tr.comment || "", goalId, otherGoalId: tr.fromGoalId });
            if (tr.fromGoalId === goalId) list.push({ kind: "out", id: tr.id, date: tr.date, amount: -tr.amount, comment: tr.comment || "", goalId, otherGoalId: tr.toGoalId });
        });
        return list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    }

    function isReached(book, goal) {
        return goal.target > 0 && balance(book, goal.id) >= goal.target;
    }

    /* Day on which the Stand first reached `amount`, or null if it never did */
    function dayBalanceReached(book, goalId, amount) {
        let sum = 0;
        for (const m of movements(book, goalId).reverse()) {
            sum += m.amount;
            if (sum >= amount) return m.date;
        }
        return null;
    }

    /* Day on which the Stand first reached the target, or null */
    function reachedDate(book, goal, { today = D.todayIso() } = {}) {
        if (!isReached(book, goal)) return null;
        return dayBalanceReached(book, goal.id, goal.target) || today;
    }

    function isActive(goal, now = new Date()) {
        return !goal.startDate || D.parseIso(goal.startDate) <= now;
    }

    function countsInTotal(goal) {
        return goal.countsInTotal !== false;
    }

    /* Gesamtfortschritt: Stand and target of all goals that count towards it,
       optionally at the end of the day `at` */
    function overallProgress(book, { at = null } = {}) {
        const counted = book.goals.filter(countsInTotal);
        const balances = counted.map(g => balance(book, g.id, { at }));
        const saved = D.roundCents(balances.reduce((s, b) => s + b, 0));
        const target = counted.reduce((s, g) => s + (g.target || 0), 0);
        const rest = counted.reduce((s, g, i) => s + Math.max((g.target || 0) - balances[i], 0), 0);
        const percent = target > 0 ? Math.min((saved / target) * 100, 100) : 0;
        return { goals: counted, saved, target, rest: D.roundCents(rest), percent };
    }

    /* Real deposits (no Startguthaben) in [from, to), optionally of some goals */
    function realDepositsBetween(book, from, to, goalList = book.goals) {
        const ids = new Set(goalList.map(g => g.id));
        return book.deposits.filter(d => d.kind !== "initial" && ids.has(d.goalId) && D.parseIso(d.date) >= from && D.parseIso(d.date) < to);
    }

    /* ---------- commands ---------- */

    let idCounter = 0;
    function defaultNewId() {
        idCounter = (idCounter + 1) % 1000;
        return Date.now() * 1000 + idCounter;
    }

    /* ctx: { now: Date, newId: () => number } */
    function context(ctx = {}) {
        return { now: ctx.now || new Date(), newId: ctx.newId || defaultNewId };
    }

    function withBook(book, changes) {
        return { ...book, ...changes };
    }

    /* First goal among goalIds whose Stand would be below 0 in `book` */
    function negativeCheck(book, goalIds) {
        for (const goalId of new Set(goalIds)) {
            const stand = balance(book, goalId);
            if (stand < 0) return { error: "wouldGoNegative", goalId, goalName: (goalOf(book, goalId) || {}).name || "", balance: stand };
        }
        return null;
    }

    function checked(next, goalIds, result = {}) {
        return negativeCheck(next, goalIds) || { book: next, ...result };
    }

    function addDeposit(book, { goalId, amount, date, comment = "", kind = "deposit" }, ctx) {
        const { now, newId } = context(ctx);
        const goal = goalOf(book, goalId);
        if (!goal) return { error: "unknownGoal" };
        const value = D.roundCents(amount);
        if (!(value > 0)) return { error: "amountInvalid" };
        if (kind !== "initial" && !isActive(goal, now)) return { error: "notActive", startDate: goal.startDate };
        const deposit = { id: newId(), goalId, date: date || D.todayIso(now), amount: value, comment: comment || "", kind: kind === "initial" ? "initial" : "deposit" };
        return { book: withBook(book, { deposits: [...book.deposits, deposit] }), depositId: deposit.id };
    }

    function editDeposit(book, depositId, { amount, date, comment, kind }) {
        const deposit = book.deposits.find(d => d.id === depositId);
        if (!deposit) return { error: "unknownDeposit" };
        const value = amount === undefined ? deposit.amount : D.roundCents(amount);
        if (!(value > 0)) return { error: "amountInvalid" };
        const changed = {
            ...deposit,
            amount: value,
            date: date || deposit.date,
            comment: comment === undefined ? deposit.comment : comment,
            kind: kind === undefined ? deposit.kind : (kind === "initial" ? "initial" : "deposit")
        };
        const next = withBook(book, { deposits: book.deposits.map(d => d.id === depositId ? changed : d) });
        return checked(next, [deposit.goalId]);
    }

    function deleteDeposit(book, depositId) {
        const deposit = book.deposits.find(d => d.id === depositId);
        if (!deposit) return { error: "unknownDeposit" };
        return checked(withBook(book, { deposits: book.deposits.filter(d => d.id !== depositId) }), [deposit.goalId]);
    }

    function addTransfer(book, { fromGoalId, toGoalId, amount, date, comment = "" }, ctx) {
        const { now, newId } = context(ctx);
        if (!goalOf(book, fromGoalId) || !goalOf(book, toGoalId)) return { error: "unknownGoal" };
        if (fromGoalId === toGoalId) return { error: "sameGoal" };
        const value = D.roundCents(amount);
        if (!(value > 0)) return { error: "amountInvalid" };
        const available = balance(book, fromGoalId);
        if (value > available) return { error: "tooMuch", available };
        const transfer = { id: newId(), fromGoalId, toGoalId, date: date || D.todayIso(now), amount: value, comment: comment || "" };
        return { book: withBook(book, { transfers: [...book.transfers, transfer] }), transferId: transfer.id };
    }

    function deleteTransfer(book, transferId) {
        const transfer = book.transfers.find(tr => tr.id === transferId);
        if (!transfer) return { error: "unknownTransfer" };
        return checked(withBook(book, { transfers: book.transfers.filter(tr => tr.id !== transferId) }), [transfer.toGoalId]);
    }

    /* Own Etappen: positive amounts, sorted; anything else = automatic */
    function cleanStages(stages) {
        if (!Array.isArray(stages)) return undefined;
        return [...new Set(stages.map(Number).filter(a => Number.isFinite(a) && a > 0).map(D.roundCents))].sort((a, b) => a - b);
    }

    /* Create (no goalId) or update a goal. fields: name, icon, color, target,
       monthly, targetDate, startDate, accountId, countsInTotal, category,
       tags, notes, stages. A new goal may get a Startguthaben via `initial`. */
    function saveGoal(book, fields, { goalId = null, initial = 0 } = {}, ctx) {
        const { now, newId } = context(ctx);
        const name = (fields.name || "").trim();
        if (!name) return { error: "nameRequired" };
        if (!(Number(fields.target) > 0)) return { error: "targetInvalid" };
        const clean = {
            ...fields,
            // fields.stages: own Etappen, or null for automatic ones (left out = unchanged)
            ...("stages" in fields ? { stages: cleanStages(fields.stages) } : {}),
            name,
            target: Number(fields.target),
            monthly: Number(fields.monthly) || 0,
            accountId: accountOf(book, fields.accountId) ? fields.accountId : null,
            countsInTotal: Boolean(fields.countsInTotal)
        };
        if (goalId !== null) {
            if (!goalOf(book, goalId)) return { error: "unknownGoal" };
            return { book: withBook(book, { goals: book.goals.map(g => g.id === goalId ? { ...g, ...clean } : g) }), goalId };
        }
        const goal = { id: newId(), ...clean, createdAt: now.toISOString() };
        const next = withBook(book, { goals: [...book.goals, goal] });
        if (!(initial > 0)) return { book: next, goalId: goal.id };
        const result = addDeposit(next, { goalId: goal.id, amount: initial, date: D.todayIso(now), kind: "initial" }, { now, newId });
        return result.error ? result : { book: result.book, goalId: goal.id };
    }

    /* Set or clear the forecast overrides ({ "YYYY-MM": amount }) of a goal */
    function setOverrides(book, goalId, overrides) {
        if (!goalOf(book, goalId)) return { error: "unknownGoal" };
        const clean = {};
        Object.entries(overrides || {}).forEach(([key, amount]) => { if (amount > 0) clean[key] = amount; });
        return {
            book: withBook(book, {
                goals: book.goals.map(g => {
                    if (g.id !== goalId) return g;
                    const { prognoseOverrides, ...rest } = g;
                    return Object.keys(clean).length ? { ...rest, prognoseOverrides: clean } : rest;
                })
            })
        };
    }

    /* Delete a goal with its deposits and transfers */
    function deleteGoal(book, goalId) {
        if (!goalOf(book, goalId)) return { error: "unknownGoal" };
        const touched = book.transfers.filter(tr => tr.fromGoalId === goalId || tr.toGoalId === goalId)
            .map(tr => (tr.fromGoalId === goalId ? tr.toGoalId : tr.fromGoalId));
        const next = withBook(book, {
            goals: book.goals.filter(g => g.id !== goalId),
            deposits: book.deposits.filter(d => d.goalId !== goalId),
            transfers: book.transfers.filter(tr => tr.fromGoalId !== goalId && tr.toGoalId !== goalId)
        });
        return checked(next, touched);
    }

    /* Create (no accountId) or update an account; names are unique */
    function saveAccount(book, fields, { accountId = null } = {}, ctx) {
        const { newId } = context(ctx);
        const name = (fields.name || "").trim();
        if (!name) return { error: "nameRequired" };
        if (book.accounts.some(a => a.id !== accountId && a.name.toLowerCase() === name.toLowerCase())) return { error: "duplicateName" };
        const clean = { ...fields, name };
        if (accountId !== null) {
            if (!accountOf(book, accountId)) return { error: "unknownAccount" };
            return { book: withBook(book, { accounts: book.accounts.map(a => a.id === accountId ? { ...a, ...clean } : a) }), accountId };
        }
        const account = { id: newId(), ...clean };
        return { book: withBook(book, { accounts: [...book.accounts, account] }), accountId: account.id };
    }

    /* Delete an account; its goals move to `moveTo` (another account id) or
       become goals without an account, keeping their Stand */
    function deleteAccount(book, accountId, moveTo = null) {
        if (!accountOf(book, accountId)) return { error: "unknownAccount" };
        const target = moveTo !== accountId && accountOf(book, moveTo) ? moveTo : null;
        return {
            book: withBook(book, {
                accounts: book.accounts.filter(a => a.id !== accountId),
                goals: book.goals.map(g => g.accountId === accountId ? { ...g, accountId: target } : g)
            })
        };
    }

    return {
        balance, movements, isReached, reachedDate, dayBalanceReached, isActive, countsInTotal, overallProgress, realDepositsBetween,
        addDeposit, editDeposit, deleteDeposit, addTransfer, deleteTransfer,
        saveGoal, setOverrides, deleteGoal, saveAccount, deleteAccount
    };
});
