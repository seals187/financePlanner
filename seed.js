/* =========================================================
   SAMPLE DATA (data version 2)
   Generates realistic test data for local testing. All dates
   are relative to "today", so the data never goes stale.

   Usage:
     node seed.js            -> writes to $DATA_DIR/financeplanner.json
     require('./seed')       -> { buildSeedData, writeSeedData }
   ========================================================= */
const fs = require('fs');
const path = require('path');

/* Local ISO date (YYYY-MM-DD) shifted by months/days from today */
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
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthStart(months) {
    return isoDate({ months, dayOfMonth: 1 });
}

function monthEnd(months) {
    return isoDate({ months, dayOfMonth: 31 });
}

let nextId = 1000;
function id() {
    nextId += 1;
    return nextId;
}

function buildSeedData() {
    nextId = 1000;
    const accounts = [];
    const goals = [];
    const deposits = [];
    const transfers = [];

    function addAccount(name, bank, ibanLast4, color) {
        const account = { id: id(), name, bank, ibanLast4, color };
        accounts.push(account);
        return account.id;
    }

    function addGoal(goal) {
        const full = {
            id: id(), tags: [], notes: '', icon: '', category: '', targetDate: null, startDate: null,
            createdAt: new Date().toISOString(), ...goal
        };
        goals.push(full);
        return full.id;
    }

    function deposit(goalId, date, amount, comment = '', kind = 'deposit') {
        deposits.push({ id: id(), goalId, date, amount, comment, kind });
    }

    /* One deposit per month for the last `count` months */
    function monthly(goalId, count, amount, dayOfMonth, comment) {
        for (let i = count - 1; i >= 0; i--) deposit(goalId, isoDate({ months: -i, dayOfMonth }), amount, comment);
    }

    const savings = addAccount('Sparkonto', 'ZKB', '4821', 'blue');
    const privateAcc = addAccount('Privatkonto', 'PostFinance', '1177', 'yellow');
    const holiday = addAccount('Ferienkonto', 'Raiffeisen', '0932', 'magenta');

    // 1) Active goal with a long, varied history
    const car = addGoal({
        name: 'Neues Auto', target: 18000, monthly: 500, targetDate: monthEnd(20), accountId: savings,
        category: 'auto', tags: ['gross', 'langfristig'], icon: 'car',
        notes: "Occasion, max. 60'000 km. Eintausch des alten Autos ca. 3'000 CHF."
    });
    monthly(car, 12, 500, 25, 'Lohn');
    deposit(car, isoDate({ months: -9, dayOfMonth: 15 }), 1200, 'Bonus');
    deposit(car, isoDate({ months: -4, dayOfMonth: 3 }), 250, 'Geschenk Geburtstag');
    deposit(car, isoDate({ days: -2 }), 80, 'Verkauf Velo-Zubehör');

    // 2) Goal that has already been reached
    const camera = addGoal({
        name: 'Kamera', target: 2400, monthly: 200, targetDate: monthEnd(-1), accountId: savings,
        category: 'hobby', tags: ['hobby'], icon: 'camera'
    });
    monthly(camera, 12, 200, 26, 'Lohn');

    // 3) Goal that only starts in the future
    addGoal({
        name: 'Ferien Japan', target: 6000, monthly: 400, startDate: monthStart(2), targetDate: monthEnd(17),
        accountId: holiday, category: 'ferien', tags: ['reisen'], notes: 'Frühling, ca. 3 Wochen.', icon: 'plane'
    });

    // 4) Goal whose target date has already passed
    const taxes = addGoal({
        name: 'Steuern', target: 4500, monthly: 375, targetDate: monthEnd(-1), accountId: privateAcc,
        category: 'pflicht', icon: 'file'
    });
    monthly(taxes, 8, 375, 1, 'Dauerauftrag');

    // 5) Goal without a monthly rate: initial balance, irregular deposits and a transfer
    const emergency = addGoal({
        name: 'Notgroschen', target: 10000, monthly: 0, accountId: savings,
        category: 'sicherheit', tags: ['sicherheit'], notes: 'Drei Monatslöhne als Reserve.', icon: 'shield'
    });
    deposit(emergency, isoDate({ months: -11, dayOfMonth: 2 }), 3000, '', 'initial');
    deposit(emergency, isoDate({ months: -6, dayOfMonth: 20 }), 750, '13. Monatslohn (Teil)');
    deposit(emergency, isoDate({ months: -1, dayOfMonth: 11 }), 550, '');
    transfers.push({ id: id(), fromGoalId: emergency, toGoalId: car, date: isoDate({ months: -2, dayOfMonth: 8 }), amount: 150, comment: 'Ausgleich' });

    // 6) New goal without any deposits yet
    addGoal({
        name: 'Gaming PC', target: 2200, monthly: 150, targetDate: monthEnd(14), accountId: privateAcc,
        category: 'hobby', tags: ['hobby'], icon: 'monitor'
    });

    return { version: 2, accounts, goals, deposits, transfers };
}

/* Write fresh sample data to the given file (overwrites it) */
function writeSeedData(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(buildSeedData(), null, 2));
}

module.exports = { buildSeedData, writeSeedData };

// Run directly: `node seed.js` resets the data file to the sample data
if (require.main === module) {
    const file = path.join(process.env.DATA_DIR || '/data', 'financeplanner.json');
    writeSeedData(file);
    console.log(`Sample data written to ${file}`);
}
