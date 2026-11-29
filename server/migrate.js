/* =========================================================
   DATA MODEL (version 2): migration, normalization, validation
   Every read and every write of the household data passes
   through migrate(), so the browser only ever sees clean v2 data.

   Version 1 (until 1.x): one account entry per goal, deposits
   stored on that entry, emoji icons, old categories.
   Version 2: accounts are real bank accounts shared by goals,
   deposits and transfers are top-level lists keyed by goal.

   v2 shape:
   {
     version: 2,
     accounts:  [{ id, name, bank, ibanLast4, color }],
     goals:     [{ id, name, target, monthly, targetDate, startDate, accountId (or null),
                   countsInTotal, category, tags, notes, icon, color?, prognoseOverrides?, stages?, createdAt }],
     deposits:  [{ id, goalId, date, amount, comment, kind: "deposit" | "initial" }],
     transfers: [{ id, fromGoalId, toGoalId, date, amount, comment }]
   }
   ========================================================= */

// Shared with the browser
const { todayIso, roundCents: round2, monthKey, addMonths } = require('../public/dates.js');
const { planStart } = require('../public/plan.js');

// Colour keys of the app palette (see PALETTE in public/core.js)
const ACCOUNT_COLORS = ['blue', 'yellow', 'magenta', 'aqua', 'orange', 'violet'];

const EMOJI_TO_ICON = {
    '💰': 'coins', '🚗': 'car', '🚴': 'bike', '📷': 'camera', '💻': 'monitor',
    '🎮': 'gamepad', '✈️': 'plane', '👨‍👩‍👧‍👦': 'users', '🆘': 'shield',
    '📚': 'book', '🏠': 'home', '💍': 'gem', '📄': 'file'
};

const CATEGORY_MAP = {
    steuern: 'steuern', kamera: 'hobby', pc: 'hobby', velo: 'hobby', auto: 'auto', ferien: 'ferien'
};

const INITIAL_COMMENTS = ['startguthaben', 'initial balance', 'solde initial'];

let idCounter = 0;
function newId() {
    idCounter = (idCounter + 1) % 1000;
    return Date.now() * 1000 + idCounter;
}


function migrateV1(data) {
    const goalsIn = Array.isArray(data.goals) ? data.goals : [];
    const accountsIn = Array.isArray(data.accounts) ? data.accounts : [];
    const goalIds = new Set(goalsIn.map(g => g.id));

    const accounts = [];
    const accountByName = new Map();
    const accountForGoal = new Map();
    const deposits = [];

    function accountIdFor(name) {
        const key = (name || '').trim() || 'Konto';
        if (!accountByName.has(key.toLowerCase())) {
            const account = { id: newId(), name: key, bank: '', ibanLast4: '', color: ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length] };
            accounts.push(account);
            accountByName.set(key.toLowerCase(), account.id);
        }
        return accountByName.get(key.toLowerCase());
    }

    accountsIn.filter(a => goalIds.has(a.goalId)).forEach(old => {
        const accountId = accountIdFor(old.name);
        if (!accountForGoal.has(old.goalId)) accountForGoal.set(old.goalId, accountId);

        const transactions = Array.isArray(old.transactions) ? old.transactions : [];
        transactions.forEach(t => {
            const comment = (t.comment || '').trim();
            deposits.push({
                id: t.id || newId(),
                goalId: old.goalId,
                date: t.date || todayIso(),
                amount: round2(t.amount),
                comment,
                kind: INITIAL_COMMENTS.includes(comment.toLowerCase()) ? 'initial' : 'deposit'
            });
        });

        // A stored balance higher than its deposits becomes an initial balance
        const sum = transactions.reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const difference = round2((Number(old.amount) || 0) - sum);
        if (difference > 0) {
            const dates = transactions.map(t => t.date).filter(Boolean).sort();
            deposits.push({ id: newId(), goalId: old.goalId, date: dates[0] || todayIso(), amount: difference, comment: '', kind: 'initial' });
        }
    });

    const goals = goalsIn.map(g => {
        const category = (g.category || '').trim();
        return {
            id: g.id,
            name: g.name || '',
            target: Number(g.target) || 0,
            monthly: Number(g.monthly) || 0,
            targetDate: g.targetDate || null,
            startDate: g.startDate || null,
            accountId: accountForGoal.get(g.id) || accountIdFor('Konto'),
            category: CATEGORY_MAP[category.toLowerCase()] || category,
            tags: Array.isArray(g.tags) ? g.tags : [],
            notes: g.notes || '',
            icon: EMOJI_TO_ICON[g.icon] || g.icon || '',
            ...(g.prognoseOverrides ? { prognoseOverrides: g.prognoseOverrides } : {}),
            createdAt: g.createdAt || new Date(typeof g.id === 'number' && g.id < 1e14 ? g.id : Date.now()).toISOString()
        };
    });

    return { version: 2, accounts, goals, deposits, transfers: [] };
}

/* Older versions keyed forecast overrides by month number counted from the
   current month ("1" = this month), so they shifted every month. Pin them
   to calendar months ("YYYY-MM"), counted from today as the best guess. */
function normalizeOverrides(goal, now) {
    const overrides = goal.prognoseOverrides;
    if (!overrides || typeof overrides !== 'object') return undefined;
    const start = planStart(goal, now);
    const result = {};
    Object.entries(overrides).forEach(([key, amount]) => {
        if (!(Number(amount) > 0)) return;
        if (/^\d+$/.test(key)) result[monthKey(addMonths(start, Number(key) - 1))] = Number(amount);
        else if (/^\d{4}-\d{2}$/.test(key)) result[key] = Number(amount);
    });
    return Object.keys(result).length ? result : undefined;
}

/* Make sure all lists exist and drop entries that point to deleted goals */
function normalizeV2(data, now = new Date()) {
    const accounts = Array.isArray(data.accounts) ? data.accounts : [];
    const accountIds = new Set(accounts.map(a => a.id));
    // The account is optional (null = goal without account); goals from before
    // the switch existed count towards the overall progress
    const goals = (Array.isArray(data.goals) ? data.goals : []).map(g => {
        const { prognoseOverrides, stages, ...rest } = g;
        const overrides = normalizeOverrides(g, now);
        // Own Etappen: positive amounts, sorted; missing = automatic
        const ownStages = Array.isArray(stages)
            ? [...new Set(stages.map(Number).filter(a => Number.isFinite(a) && a > 0))].sort((a, b) => a - b)
            : null;
        return {
            ...rest,
            ...(ownStages ? { stages: ownStages } : {}),
            accountId: accountIds.has(g.accountId) ? g.accountId : null,
            countsInTotal: typeof g.countsInTotal === 'boolean' ? g.countsInTotal : true,
            ...(overrides ? { prognoseOverrides: overrides } : {})
        };
    });
    const goalIds = new Set(goals.map(g => g.id));
    return {
        version: 2,
        accounts,
        goals,
        deposits: (Array.isArray(data.deposits) ? data.deposits : []).filter(d => goalIds.has(d.goalId)),
        transfers: (Array.isArray(data.transfers) ? data.transfers : []).filter(t => goalIds.has(t.fromGoalId) && goalIds.has(t.toGoalId))
    };
}

/* Returns { data, migrated }; the result is always normalized v2 data */
function migrate(data, now = new Date()) {
    if (!data || typeof data !== 'object') return { data: normalizeV2({}, now), migrated: false };
    if (data.version === 2) return { data: normalizeV2(data, now), migrated: false };
    return { data: normalizeV2(migrateV1(data), now), migrated: true };
}

/* Check data a client wants to store. Returns null when it is fine,
   otherwise a short reason. Orphans are not an error (normalizeV2 drops them). */
function validateV2(data) {
    if (!data || typeof data !== 'object' || data.version !== 2) return 'version 2 expected';
    for (const key of ['accounts', 'goals', 'deposits', 'transfers']) {
        if (!Array.isArray(data[key])) return `${key} must be a list`;
    }
    const isId = v => typeof v === 'number' && Number.isFinite(v);
    const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const isAmount = v => typeof v === 'number' && Number.isFinite(v);
    const unique = list => new Set(list.map(x => x.id)).size === list.length;

    if (!data.accounts.every(a => a && isId(a.id) && typeof a.name === 'string')) return 'invalid account';
    if (!data.goals.every(g => g && isId(g.id) && typeof g.name === 'string' && isAmount(g.target) && g.target >= 0 &&
        (g.monthly === undefined || (isAmount(g.monthly) && g.monthly >= 0)) &&
        (g.stages === undefined || (Array.isArray(g.stages) && g.stages.every(a => isAmount(a) && a > 0))))) return 'invalid goal';
    if (!data.deposits.every(d => d && isId(d.id) && isId(d.goalId) && isDay(d.date) && isAmount(d.amount))) return 'invalid deposit';
    if (!data.transfers.every(t => t && isId(t.id) && isId(t.fromGoalId) && isId(t.toGoalId) && isDay(t.date) && isAmount(t.amount) && t.amount > 0)) return 'invalid transfer';
    for (const key of ['accounts', 'goals', 'deposits', 'transfers']) {
        if (!unique(data[key])) return `duplicate id in ${key}`;
    }
    return null;
}

module.exports = { migrate, validateV2 };
