/* =========================================================
   CONFIGURATION
   Reads settings from environment variables. A local .env file
   (KEY=value lines) is loaded first if present; variables that are
   already set in the environment (e.g. by docker compose) win.
   ========================================================= */
const fs = require('fs');
const path = require('path');

/* Minimal .env parser: KEY=value, optional quotes, # comments */
function loadEnvFile(file) {
    if (!fs.existsSync(file)) return;
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq < 1) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = value;
    }
}

loadEnvFile(process.env.ENV_FILE || path.join(__dirname, '..', '.env'));

function str(name, fallback) {
    const value = process.env[name];
    return value === undefined || value === '' ? fallback : value;
}

function int(name, fallback, min, max) {
    const value = parseInt(process.env[name], 10);
    if (Number.isNaN(value)) return fallback;
    return Math.min(max, Math.max(min, value));
}

function bool(name, fallback) {
    const value = (process.env[name] || '').toLowerCase();
    if (['true', '1', 'yes'].includes(value)) return true;
    if (['false', '0', 'no'].includes(value)) return false;
    return fallback;
}

function oneOf(name, allowed, fallback) {
    const value = str(name, fallback);
    return allowed.includes(value) ? value : fallback;
}

const pkg = require('../package.json');

const config = {
    port: int('PORT', 80, 1, 65535),
    dataDir: str('DATA_DIR', '/data'),
    appName: str('APP_NAME', 'financePlanner'),
    version: pkg.version,

    adminUser: str('ADMIN_USER', ''),
    adminPassword: str('ADMIN_PASSWORD', ''),
    adminResetPassword: bool('ADMIN_RESET_PASSWORD', false),

    sessionSecret: str('SESSION_SECRET', ''),
    sessionHours: int('SESSION_HOURS', 12, 1, 24 * 90),
    cookieSecure: bool('COOKIE_SECURE', false),
    loginMaxAttempts: int('LOGIN_MAX_ATTEMPTS', 5, 1, 100),
    loginLockMinutes: int('LOGIN_LOCK_MINUTES', 15, 1, 24 * 60),

    currency: str('CURRENCY', 'CHF'),
    defaults: {
        language: oneOf('DEFAULT_LANGUAGE', ['de', 'en', 'fr'], 'de'),
        theme: oneOf('DEFAULT_THEME', ['dark', 'light', 'system'], 'dark'),
        accent: oneOf('DEFAULT_ACCENT', ['blue', 'pink', 'green', 'orange'], 'blue'),
        numberFormat: oneOf('DEFAULT_NUMBER_FORMAT', ['prefix', 'suffix', 'comma'], 'prefix'),
        autoLockMinutes: int('AUTO_LOCK_MINUTES', 30, 0, 24 * 60),
        reminderDay: int('REMINDER_DAY', 25, 1, 28)
    },

    backupKeep: int('BACKUP_KEEP', 14, 1, 365),
    backupHour: int('BACKUP_HOUR', 3, 0, 23),

    seedOnEmpty: bool('SEED_ON_EMPTY', false)
};

/* Stop early with a clear message when required values are missing */
function validateConfig() {
    const problems = [];
    if (config.sessionSecret.length < 16) {
        problems.push('SESSION_SECRET must be set to a random string of at least 16 characters.');
    }
    if (problems.length) {
        console.error('Configuration error:\n- ' + problems.join('\n- '));
        console.error('Copy .env.example to .env and fill in the values.');
        process.exit(1);
    }
}

module.exports = { config, validateConfig };
