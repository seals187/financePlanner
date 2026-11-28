const express = require('express');
const fs = require('fs');
const path = require('path');
const { writeSeedData } = require('./seed');

const app = express();
const PORT = Number(process.env.PORT) || 80;
const DATA_DIR = process.env.DATA_DIR || '/data';
const DATA_FILE = path.join(DATA_DIR, 'finanzplaner.json');

app.use(express.json({ limit: '5mb' }));
app.use(express.static(__dirname, { index: 'index.html' }));

// Default data
const defaultData = { goals: [], accounts: [], availableMoney: 0, maxMoney: 0 };

// Make sure the data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Test instances start with sample data when no data exists yet
if (process.env.SEED_ON_EMPTY === 'true' && !fs.existsSync(DATA_FILE)) {
    writeSeedData(DATA_FILE);
    console.log(`Seeded sample data into ${DATA_FILE}`);
}

// GET - load data
app.get('/api/data', (req, res) => {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
            res.json(data);
        } else {
            res.json(defaultData);
        }
    } catch (e) {
        res.json(defaultData);
    }
});

// POST - save data
app.post('/api/data', (req, res) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(req.body, null, 2));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.listen(PORT, () => {
    console.log(`Finanzplaner running on port ${PORT}`);
});
