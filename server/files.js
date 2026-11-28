/* =========================================================
   FILE HELPERS
   ========================================================= */
const fs = require('fs');
const path = require('path');

/* Write JSON via a temporary file + rename, so a crash never leaves a half-written file */
function writeJsonAtomic(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
}

function readJson(file, fallback) {
    if (!fs.existsSync(file)) return fallback;
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
        console.error(`Could not read ${file}:`, e.message);
        return fallback;
    }
}

module.exports = { writeJsonAtomic, readJson };
