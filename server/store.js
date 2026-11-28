/* =========================================================
   DATA STORE
   The household data lives in DATA_DIR/finanzplaner.json.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const { config } = require('./config');
const { writeJsonAtomic, readJson } = require('./files');

const DATA_FILE = path.join(config.dataDir, 'finanzplaner.json');

function emptyData() {
    return { goals: [], accounts: [] };
}

function loadData() {
    return readJson(DATA_FILE, null) || emptyData();
}

function saveData(data) {
    writeJsonAtomic(DATA_FILE, data);
}

/* Minimal shape check so a broken client cannot wipe the data */
function isValidData(data) {
    return Boolean(data) && typeof data === 'object' && Array.isArray(data.goals) && Array.isArray(data.accounts);
}

module.exports = { DATA_FILE, loadData, saveData, isValidData, fs };
