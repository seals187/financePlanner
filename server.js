const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 80;
const DATA_FILE = '/data/finanzplaner.json';

app.use(express.json());
app.use(express.static(__dirname));

// Default data
const defaultData = { goals: [], accounts: [], availableMoney: 0, maxMoney: 0 };

// Make sure the data directory exists
if (!fs.existsSync('/data')) {
    fs.mkdirSync('/data', { recursive: true });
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
