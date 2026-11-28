/* =========================================================
   BACKUPS
   Copies of the household data in DATA_DIR/backups.
   - automatic: once a day at BACKUP_HOUR
   - manual: from the settings page
   - before a data migration
   Automatic and manual backups are pruned to BACKUP_KEEP.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const { config } = require('./config');
const { readJson } = require('./files');

const BACKUP_DIR = path.join(config.dataDir, 'backups');
const NAME_PATTERN = /^backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-(auto|manual|pre-migration|pre-restore)\.json$/;

/* Local time (respects TZ) as YYYY-MM-DDTHH-mm-ss */
function timestamp(date = new Date()) {
    const p = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}-${p(date.getMinutes())}-${p(date.getSeconds())}`;
}

/* Copy the given data file into the backup folder; returns the backup name */
function createBackup(dataFile, kind) {
    if (!fs.existsSync(dataFile)) return null;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const name = `backup-${timestamp()}-${kind}.json`;
    fs.copyFileSync(dataFile, path.join(BACKUP_DIR, name));
    prune();
    return name;
}

function listBackups() {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    return fs.readdirSync(BACKUP_DIR)
        .filter(name => NAME_PATTERN.test(name))
        .map(name => {
            const stat = fs.statSync(path.join(BACKUP_DIR, name));
            return { name, kind: name.match(NAME_PATTERN)[1], createdAt: stat.mtime.toISOString(), size: stat.size };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* Keep the newest BACKUP_KEEP automatic/manual backups */
function prune() {
    listBackups()
        .filter(b => b.kind === 'auto' || b.kind === 'manual')
        .slice(config.backupKeep)
        .forEach(b => fs.unlinkSync(path.join(BACKUP_DIR, b.name)));
}

/* Absolute path of a backup, or null for invalid names (prevents path traversal) */
function backupPath(name) {
    if (!NAME_PATTERN.test(name || '')) return null;
    const file = path.join(BACKUP_DIR, name);
    return fs.existsSync(file) ? file : null;
}

function readBackup(name) {
    const file = backupPath(name);
    return file ? readJson(file, null) : null;
}

/* Hourly check: create the daily automatic backup at BACKUP_HOUR */
function scheduleDailyBackup(dataFile) {
    const check = () => {
        const now = new Date();
        if (now.getHours() !== config.backupHour) return;
        const today = timestamp(now).slice(0, 10);
        const doneToday = listBackups().some(b => b.kind === 'auto' && b.name.includes(today));
        if (!doneToday) {
            const name = createBackup(dataFile, 'auto');
            if (name) console.log(`Automatic backup created: ${name}`);
        }
    };
    setInterval(check, 15 * 60 * 1000).unref();
    check();
}

module.exports = { createBackup, listBackups, backupPath, readBackup, scheduleDailyBackup };
