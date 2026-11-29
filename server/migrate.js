/* =========================================================
   DATA MIGRATION
   Version 1 (until 1.x): one account entry per goal, deposits
   stored on that entry, emoji icons, old categories.
   Version 2: accounts are real bank accounts shared by goals,
   deposits and transfers are top-level lists keyed by goal.

   v2 shape:
   {
     version: 2,
     accounts:  [{ id, name, bank, ibanLast4, color }],
     goals:     [{ id, name, target, monthly, targetDate, startDate, accountId (or null),
                   countsInTotal, category, tags, notes, icon, color?, prognoseOverrides?, createdAt }],
     deposits:  [{ id, goalId, date, amount, comment, kind: "deposit" | "initial" }],
     transfers: [{ id, fromGoalId, toGoalId, date, amount, comment }]
   }
   ========================================================= */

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

function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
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

/* Make sure all lists exist and drop entries that point to deleted goals */
function normalizeV2(data) {
    const accounts = Array.isArray(data.accounts) ? data.accounts : [];
    const accountIds = new Set(accounts.map(a => a.id));
    // The account is optional (null = goal without account); goals from before
    // the switch existed count towards the overall progress
    const goals = (Array.isArray(data.goals) ? data.goals : []).map(g => ({
        ...g,
        accountId: accountIds.has(g.accountId) ? g.accountId : null,
        countsInTotal: typeof g.countsInTotal === 'boolean' ? g.countsInTotal : true
    }));
    const goalIds = new Set(goals.map(g => g.id));
    return {
        version: 2,
        accounts,
        goals,
        deposits: (Array.isArray(data.deposits) ? data.deposits : []).filter(d => goalIds.has(d.goalId)),
        transfers: (Array.isArray(data.transfers) ? data.transfers : []).filter(t => goalIds.has(t.fromGoalId) && goalIds.has(t.toGoalId))
    };
}

/* Returns { data, migrated } */
function migrate(data) {
    if (!data || typeof data !== 'object') return { data: normalizeV2({}), migrated: false };
    if (data.version === 2) return { data: normalizeV2(data), migrated: false };
    return { data: migrateV1(data), migrated: true };
}

module.exports = { migrate };
