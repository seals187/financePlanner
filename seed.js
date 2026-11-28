/* =========================================================
   SAMPLE DATA
   Generates realistic test data for local testing. All dates
   are relative to "today", so the data never goes stale.

   Usage:
     node seed.js            -> writes to $DATA_DIR/finanzplaner.json
     require('./seed')       -> { buildSeedData, writeSeedData }
   ========================================================= */
const fs = require('fs');
const path = require('path');

/* Return an ISO date (YYYY-MM-DD) shifted by the given months/days from today */
function isoDate({ months = 0, days = 0, dayOfMonth = null } = {}) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    if (dayOfMonth !== null) d.setDate(1);
    d.setMonth(d.getMonth() + months);
    if (dayOfMonth !== null) {
        const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        d.setDate(Math.min(dayOfMonth, lastDay));
    }
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
}

/* First day of the month, shifted by the given months */
function monthStart(months) {
    return isoDate({ months, dayOfMonth: 1 });
}

/* Last day of the month, shifted by the given months */
function monthEnd(months) {
    return isoDate({ months, dayOfMonth: 31 });
}

let nextId = 1000;
function id() {
    nextId += 1;
    return nextId;
}

/* Build a list of monthly deposits for the last `count` months */
function monthlyDeposits(count, amount, { dayOfMonth = 25, comment = 'Lohn', extras = [] } = {}) {
    const list = [];
    for (let i = count - 1; i >= 0; i--) {
        list.push({ id: id(), date: isoDate({ months: -i, dayOfMonth }), amount, comment });
    }
    extras.forEach(e => list.push({ id: id(), ...e }));
    return list.sort((a, b) => a.date.localeCompare(b.date));
}

function sum(transactions) {
    return transactions.reduce((s, t) => s + t.amount, 0);
}

function buildSeedData() {
    nextId = 1000;
    const goals = [];
    const accounts = [];

    function addGoal(goal, accountName, transactions) {
        const goalId = id();
        goals.push({ id: goalId, tags: [], notes: '', icon: '', category: '', targetDate: null, startDate: null, ...goal });
        accounts.push({ id: id(), name: accountName, goalId, amount: sum(transactions), transactions });
    }

    // 1) Active goal with a long, varied history
    addGoal({
        name: 'Neues Auto',
        target: 18000,
        monthly: 500,
        targetDate: monthEnd(20),
        category: 'auto',
        tags: ['gross', 'langfristig'],
        notes: 'Occasion, max. 60\'000 km. Eintausch des alten Autos ca. 3\'000 CHF.',
        icon: '🚗'
    }, 'Sparkonto', monthlyDeposits(12, 500, {
        extras: [
            { date: isoDate({ months: -9, dayOfMonth: 15 }), amount: 1200, comment: 'Bonus' },
            { date: isoDate({ months: -4, dayOfMonth: 3 }), amount: 250, comment: 'Geschenk Geburtstag' },
            { date: isoDate({ days: -2 }), amount: 80, comment: 'Verkauf Velo-Zubehör' }
        ]
    }));

    // 2) Goal that has already been reached
    addGoal({
        name: 'Kamera',
        target: 2400,
        monthly: 200,
        targetDate: monthEnd(-1),
        category: 'kamera',
        tags: ['hobby'],
        icon: '📷'
    }, 'Sparkonto', monthlyDeposits(12, 200, { dayOfMonth: 26 }));

    // 3) Goal that only starts in the future
    addGoal({
        name: 'Ferien Japan',
        target: 6000,
        monthly: 400,
        startDate: monthStart(2),
        targetDate: monthEnd(17),
        category: 'ferien',
        tags: ['reisen'],
        notes: 'Frühling, ca. 3 Wochen.',
        icon: '✈️'
    }, 'Ferienkonto', []);

    // 4) Goal whose target date has already passed
    addGoal({
        name: 'Steuern',
        target: 4500,
        monthly: 375,
        targetDate: monthEnd(-1),
        category: 'steuern',
        icon: '📄'
    }, 'Privatkonto', monthlyDeposits(8, 375, { dayOfMonth: 1, comment: 'Dauerauftrag' }));

    // 5) Goal without a monthly rate, only irregular deposits
    addGoal({
        name: 'Notgroschen',
        target: 10000,
        monthly: 0,
        tags: ['sicherheit'],
        notes: 'Drei Monatslöhne als Reserve.',
        icon: '🆘'
    }, 'Sparkonto', [
        { id: id(), date: isoDate({ months: -11, dayOfMonth: 2 }), amount: 3000, comment: 'Startguthaben' },
        { id: id(), date: isoDate({ months: -6, dayOfMonth: 20 }), amount: 750, comment: '13. Monatslohn (Teil)' },
        { id: id(), date: isoDate({ months: -1, dayOfMonth: 11 }), amount: 400, comment: '' }
    ]);

    // 6) New goal without any deposits yet
    addGoal({
        name: 'Gaming PC',
        target: 2200,
        monthly: 150,
        targetDate: monthEnd(14),
        category: 'pc',
        tags: ['hobby'],
        icon: '💻'
    }, 'Privatkonto', []);

    return {
        goals,
        accounts,
        availableMoney: 3500,
        maxMoney: 5000
    };
}

/* Write fresh sample data to the given file (overwrites it) */
function writeSeedData(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(buildSeedData(), null, 2));
}

module.exports = { buildSeedData, writeSeedData };

// Run directly: `node seed.js` resets the data file to the sample data
if (require.main === module) {
    const file = path.join(process.env.DATA_DIR || '/data', 'finanzplaner.json');
    writeSeedData(file);
    console.log(`Sample data written to ${file}`);
}
