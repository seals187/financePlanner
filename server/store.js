/* =========================================================
   DATA STORE
   The household data lives in DATA_DIR/finanzplaner.json.
   Older data versions are migrated on load (after a backup).
   ========================================================= */
const path = require('path');
const { config } = require('./config');
const { writeJsonAtomic, readJson } = require('./files');
const { migrate } = require('./migrate');

const DATA_FILE = path.join(config.dataDir, 'finanzplaner.json');

function loadData() {
    const raw = readJson(DATA_FILE, null);
    const { data, migrated } = migrate(raw);
    if (migrated && raw) {
        // Lazy require avoids a circular import with backups.js
        const { createBackup } = require('./backups');
        const backup = createBackup(DATA_FILE, 'pre-migration');
        writeJsonAtomic(DATA_FILE, data);
        console.log(`Data migrated to version 2 (backup: ${backup}).`);
    }
    return data;
}

/* Save data; imported or restored data is migrated first */
function saveData(data, { migrate: shouldMigrate = false } = {}) {
    writeJsonAtomic(DATA_FILE, shouldMigrate ? migrate(data).data : data);
}

/* Shape check so an outdated or broken client cannot wipe the data */
function isValidData(data) {
    return Boolean(data) && typeof data === 'object' && data.version === 2 &&
        ['accounts', 'goals', 'deposits', 'transfers'].every(key => Array.isArray(data[key]));
}

module.exports = { DATA_FILE, loadData, saveData, isValidData };
