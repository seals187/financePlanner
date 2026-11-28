/* =========================================================
   AUTHENTICATION
   - Users live in DATA_DIR/users.json (password stored as scrypt hash)
   - The first user (admin) is created from ADMIN_USER / ADMIN_PASSWORD
   - Sessions are kept in memory and referenced by a signed cookie
   - Failed logins are rate limited per username + IP
   - Inactive sessions expire after the user's auto-lock time
   ========================================================= */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { config } = require('./config');
const { writeJsonAtomic } = require('./files');

const USERS_FILE = path.join(config.dataDir, 'users.json');
const COOKIE_NAME = 'fp_session';

/* ---------- users ---------- */

function readUsers() {
    if (!fs.existsSync(USERS_FILE)) return [];
    try {
        return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')).users || [];
    } catch (e) {
        console.error('Could not read users.json:', e.message);
        return [];
    }
}

function writeUsers(users) {
    writeJsonAtomic(USERS_FILE, { users });
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return { salt, hash };
}

function verifyPassword(password, user) {
    const { hash } = hashPassword(password, user.salt);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}

function findUser(username) {
    const name = String(username || '').trim().toLowerCase();
    return readUsers().find(u => u.username.toLowerCase() === name) || null;
}

/* Default settings of a new user (from the environment) */
function defaultSettings() {
    return {
        theme: config.defaults.theme,
        accent: config.defaults.accent,
        language: config.defaults.language,
        numberFormat: config.defaults.numberFormat,
        startPage: 'my-goals',
        goalView: 'timeline',
        hideReached: false,
        autoLockEnabled: config.defaults.autoLockMinutes > 0,
        autoLockMinutes: config.defaults.autoLockMinutes || 30,
        reminderEnabled: true,
        reminderDay: config.defaults.reminderDay
    };
}

/* Allowed values per setting; anything else is ignored */
const SETTING_RULES = {
    theme: v => ['dark', 'light', 'system'].includes(v),
    accent: v => ['blue', 'pink', 'green', 'orange'].includes(v),
    language: v => ['de', 'en', 'fr'].includes(v),
    numberFormat: v => ['prefix', 'suffix', 'comma'].includes(v),
    startPage: v => ['my-goals', 'dashboard', 'my-accounts'].includes(v),
    goalView: v => ['timeline', 'cards', 'list'].includes(v),
    hideReached: v => typeof v === 'boolean',
    autoLockEnabled: v => typeof v === 'boolean',
    autoLockMinutes: v => Number.isInteger(v) && v >= 1 && v <= 24 * 60,
    reminderEnabled: v => typeof v === 'boolean',
    reminderDay: v => Number.isInteger(v) && v >= 1 && v <= 28
};

function userSettings(user) {
    return { ...defaultSettings(), ...(user.settings || {}) };
}

/* Create the admin on first start, or reset its password on request */
function ensureAdmin() {
    const users = readUsers();
    if (users.length > 0 && !config.adminResetPassword) return;

    if (!config.adminUser || config.adminPassword.length < 8) {
        console.error('Configuration error: ADMIN_USER and ADMIN_PASSWORD (min. 8 characters) are required ' +
            (users.length ? 'to reset the admin password.' : 'for the first start.'));
        process.exit(1);
    }

    const existing = users.find(u => u.username.toLowerCase() === config.adminUser.toLowerCase());
    const { salt, hash } = hashPassword(config.adminPassword);
    const now = new Date().toISOString();
    if (existing) {
        Object.assign(existing, { salt, hash, passwordChangedAt: now });
        console.log(`Password of "${existing.username}" was reset from ADMIN_PASSWORD. Set ADMIN_RESET_PASSWORD=false again.`);
    } else {
        users.push({ username: config.adminUser, role: 'admin', salt, hash, createdAt: now, passwordChangedAt: now, settings: defaultSettings() });
        console.log(`Admin user "${config.adminUser}" created.`);
    }
    writeUsers(users);
}

/* ---------- sessions ---------- */

const sessions = new Map(); // sid -> { username, expires, lastActivity }

function sign(value) {
    return crypto.createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
}

function parseCookies(header) {
    const result = {};
    (header || '').split(';').forEach(part => {
        const eq = part.indexOf('=');
        if (eq <= 0) return;
        const value = part.slice(eq + 1).trim();
        // Cookies from other apps on the domain (e.g. a reverse proxy) may not be
        // valid URI encoding; keep them raw instead of failing the whole request
        try {
            result[part.slice(0, eq).trim()] = decodeURIComponent(value);
        } catch {
            result[part.slice(0, eq).trim()] = value;
        }
    });
    return result;
}

function setSessionCookie(res, value, maxAgeSeconds) {
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(value)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${maxAgeSeconds}`
    ];
    if (config.cookieSecure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
}

function createSession(res, username) {
    const sid = crypto.randomBytes(32).toString('base64url');
    const now = Date.now();
    sessions.set(sid, { username, expires: now + config.sessionHours * 3600 * 1000, lastActivity: now });
    setSessionCookie(res, `${sid}.${sign(sid)}`, config.sessionHours * 3600);
}

function destroySession(req, res) {
    const sid = sessionIdFrom(req);
    if (sid) sessions.delete(sid);
    setSessionCookie(res, '', 0);
}

function sessionIdFrom(req) {
    const raw = parseCookies(req.headers.cookie)[COOKIE_NAME];
    if (!raw) return null;
    const dot = raw.lastIndexOf('.');
    if (dot < 1) return null;
    const sid = raw.slice(0, dot);
    const signature = raw.slice(dot + 1);
    const expected = sign(sid);
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    return sid;
}

/* Returns { sid, session, user } for a valid, active session or null */
function currentSession(req) {
    const sid = sessionIdFrom(req);
    if (!sid) return null;
    const session = sessions.get(sid);
    if (!session) return null;

    const now = Date.now();
    const user = findUser(session.username);
    if (!user || now > session.expires) {
        sessions.delete(sid);
        return null;
    }
    const settings = userSettings(user);
    if (settings.autoLockEnabled && now - session.lastActivity > settings.autoLockMinutes * 60 * 1000) {
        sessions.delete(sid);
        return null;
    }
    return { sid, session, user };
}

/* Remove expired sessions from memory once in a while */
setInterval(() => {
    const now = Date.now();
    for (const [sid, s] of sessions) if (now > s.expires) sessions.delete(sid);
}, 60 * 60 * 1000).unref();

/* ---------- login rate limiting ---------- */

const attempts = new Map(); // key -> { count, lockedUntil }

function attemptKey(req, username) {
    return String(username || '').toLowerCase() + '|' + (req.ip || '');
}

function lockedFor(key) {
    const entry = attempts.get(key);
    if (!entry || !entry.lockedUntil) return 0;
    const rest = entry.lockedUntil - Date.now();
    if (rest <= 0) {
        attempts.delete(key);
        return 0;
    }
    return rest;
}

function registerFailure(key) {
    const entry = attempts.get(key) || { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= config.loginMaxAttempts) {
        entry.lockedUntil = Date.now() + config.loginLockMinutes * 60 * 1000;
        entry.count = 0;
    }
    attempts.set(key, entry);
}

/* ---------- middleware & routes ---------- */

/* Paths that work without login */
const PUBLIC_PATHS = new Set(['/login', '/login.html', '/login.js', '/styles.css', '/icons.js', '/api/login', '/api/config', '/favicon.ico']);

function requireAuth(req, res, next) {
    if (PUBLIC_PATHS.has(req.path)) return next();
    const current = currentSession(req);
    if (current) {
        req.user = current.user;
        req.session = current.session;
        return next();
    }
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'unauthorized' });
    return res.redirect('/login');
}

/* State-changing API calls must be JSON (blocks simple cross-site form posts) */
function requireJson(req, res, next) {
    if (['POST', 'PUT', 'DELETE'].includes(req.method) && req.path.startsWith('/api/') && !req.is('application/json')) {
        return res.status(415).json({ error: 'json required' });
    }
    next();
}

function publicConfig() {
    return {
        appName: config.appName,
        version: config.version,
        currency: config.currency,
        defaults: config.defaults
    };
}

function registerAuthRoutes(app) {
    app.get('/api/config', (req, res) => res.json(publicConfig()));

    app.post('/api/login', (req, res) => {
        const { username, password } = req.body || {};
        const key = attemptKey(req, username);
        const locked = lockedFor(key);
        if (locked > 0) {
            return res.status(429).json({ error: 'locked', minutes: Math.ceil(locked / 60000) });
        }
        const user = findUser(username);
        if (!user || typeof password !== 'string' || !verifyPassword(password, user)) {
            registerFailure(key);
            const nowLocked = lockedFor(key);
            if (nowLocked > 0) return res.status(429).json({ error: 'locked', minutes: Math.ceil(nowLocked / 60000) });
            return res.status(401).json({ error: 'invalid' });
        }
        attempts.delete(key);
        createSession(res, user.username);
        res.json({ success: true });
    });

    app.post('/api/logout', (req, res) => {
        destroySession(req, res);
        res.json({ success: true });
    });

    // Keeps the session alive while the user is active in the app
    app.post('/api/ping', (req, res) => {
        req.session.lastActivity = Date.now();
        res.json({ success: true });
    });

    app.get('/api/me', (req, res) => {
        res.json({
            username: req.user.username,
            role: req.user.role || 'admin',
            settings: userSettings(req.user),
            config: publicConfig()
        });
    });

    app.put('/api/me/settings', (req, res) => {
        const users = readUsers();
        const user = users.find(u => u.username === req.user.username);
        if (!user) return res.status(404).json({ error: 'not found' });
        const next = userSettings(user);
        Object.entries(req.body || {}).forEach(([key, value]) => {
            if (SETTING_RULES[key] && SETTING_RULES[key](value)) next[key] = value;
        });
        user.settings = next;
        writeUsers(users);
        res.json({ settings: next });
    });

    app.post('/api/me/password', (req, res) => {
        const { current, next } = req.body || {};
        const users = readUsers();
        const user = users.find(u => u.username === req.user.username);
        if (!user || typeof current !== 'string' || !verifyPassword(current, user)) {
            return res.status(400).json({ error: 'wrong-password' });
        }
        if (typeof next !== 'string' || next.length < 8) {
            return res.status(400).json({ error: 'too-short' });
        }
        Object.assign(user, hashPassword(next), { passwordChangedAt: new Date().toISOString() });
        writeUsers(users);
        // Other sessions of this user are signed out
        for (const [sid, s] of sessions) if (s.username === user.username && s !== req.session) sessions.delete(sid);
        res.json({ success: true });
    });
}

module.exports = { ensureAdmin, requireAuth, requireJson, registerAuthRoutes };
