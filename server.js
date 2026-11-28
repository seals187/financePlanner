/* =========================================================
   financePlanner server
   - serves the frontend from ./public (login required)
   - stores the household data as JSON in DATA_DIR
   - creates daily backups
   ========================================================= */
const express = require('express');
const fs = require('fs');
const path = require('path');
const { config, validateConfig } = require('./server/config');

validateConfig();

const { ensureAdmin, requireAuth, requireJson, registerAuthRoutes } = require('./server/auth');
const { createBackup, listBackups, backupPath, readBackup, scheduleDailyBackup } = require('./server/backups');
const { DATA_FILE, loadData, saveData, isValidData } = require('./server/store');
const { writeSeedData } = require('./seed');

fs.mkdirSync(config.dataDir, { recursive: true });
ensureAdmin();

// Test instances start with sample data when no data exists yet
if (config.seedOnEmpty && !fs.existsSync(DATA_FILE)) {
    writeSeedData(DATA_FILE);
    console.log(`Seeded sample data into ${DATA_FILE}`);
}

// Load once at startup so older data is migrated (with a backup) right away
loadData();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '5mb' }));

// Basic security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
});

app.use(requireJson);
app.use(requireAuth);
registerAuthRoutes(app);

const PUBLIC_DIR = path.join(__dirname, 'public');
app.get('/login', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));
app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

/* ---------- household data ---------- */

app.get('/api/data', (req, res) => {
    res.json(loadData());
});

app.post('/api/data', (req, res) => {
    if (!isValidData(req.body)) return res.status(400).json({ error: 'invalid data' });
    try {
        saveData(req.body);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

/* Import an exported file (any version); a backup is taken first */
app.post('/api/import', (req, res) => {
    const data = req.body && req.body.data;
    if (!data || typeof data !== 'object' || !Array.isArray(data.goals)) {
        return res.status(400).json({ error: 'invalid file' });
    }
    createBackup(DATA_FILE, 'pre-restore');
    saveData(data, { migrate: true });
    res.json({ success: true });
});

/* ---------- backups ---------- */

app.get('/api/backups', (req, res) => {
    res.json({ backups: listBackups(), keep: config.backupKeep, hour: config.backupHour });
});

app.post('/api/backups', (req, res) => {
    const name = createBackup(DATA_FILE, 'manual');
    if (!name) return res.status(400).json({ error: 'no data yet' });
    res.json({ name });
});

app.get('/api/backups/:name', (req, res) => {
    const file = backupPath(req.params.name);
    if (!file) return res.status(404).json({ error: 'not found' });
    res.download(file, req.params.name);
});

app.post('/api/backups/:name/restore', (req, res) => {
    const data = readBackup(req.params.name);
    if (!data) return res.status(404).json({ error: 'not found' });
    createBackup(DATA_FILE, 'pre-restore');
    saveData(data, { migrate: true });
    res.json({ success: true });
});

scheduleDailyBackup(DATA_FILE);

app.listen(config.port, () => {
    console.log(`${config.appName} ${config.version} running on port ${config.port}`);
});
