/* =========================================================
   SETTINGS ("Einstellungen" on desktop, "Mehr" on mobile)
   Sections: appearance, language & format, backup, security,
   reminders, about. Settings are stored per user on the server.
   Mobile shows a list first and opens a section as a sub page.
   ========================================================= */

let settingsSection = null; // null = list (mobile) / first section (desktop)
let backupState = { loaded: false, loading: false, list: [], keep: 0, hour: 0, message: "" };
let passwordMessage = null;   // { ok, text }

const SETTINGS_SECTIONS = [
    { id: "appearance", icon: "sun", color: "blue" },
    { id: "language", icon: "globe", color: "aqua" },
    { id: "backup", icon: "download", color: "blue" },
    { id: "security", icon: "lock", color: "yellow" },
    { id: "reminders", icon: "bell", color: "magenta" },
    { id: "about", icon: "info", color: "gray" }
];

function openSettingsSection(id) {
    settingsSection = id;
    passwordMessage = null;
    window.scrollTo(0, 0);
    render();
}

function toggleHtml(on, onclick, label) {
    return '<button type="button" class="toggle' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + escapeHtml(label) + '" onclick="' + onclick + '"><span></span></button>';
}

function segmented(options, value, onclickFn) {
    return '<div class="segmented">' + options.map(([v, label]) =>
        '<button type="button" class="' + (v === value ? 'active' : '') + '" onclick="' + onclickFn + '(\'' + v + '\')">' + label + '</button>').join("") + '</div>';
}

/* Short value shown next to each entry in the mobile list */
function settingsSummary(id) {
    switch (id) {
        case "appearance": return t("set.theme." + settings.theme) + " · " + t("color." + settings.accent);
        case "language": return { de: "Deutsch", en: "English", fr: "Français" }[settings.language];
        case "backup": {
            const last = backupState.list[0];
            return last ? relativeWhen(last.createdAt.slice(0, 10)) : "";
        }
        case "security": return settings.autoLockEnabled ? tf("set.lockAfter", { n: settings.autoLockMinutes }) : t("set.off");
        case "reminders": return settings.reminderEnabled ? tf("set.onDay", { n: settings.reminderDay }) : t("set.off");
        case "about": return appConfig.version;
    }
    return "";
}

function renderSettings() {
    const root = document.getElementById("settings-root");
    if (!root) return;
    if (!backupState.loaded && !backupState.loading) loadBackups();

    const mobile = isMobileView();
    if (!mobile && !settingsSection) settingsSection = "appearance";

    if (mobile && !settingsSection) {
        root.innerHTML = renderMoreList();
        return;
    }

    const nav = '<nav class="set-nav panel">' + SETTINGS_SECTIONS.map(s =>
        '<button type="button" class="' + (s.id === settingsSection ? 'active' : '') + '" onclick="openSettingsSection(\'' + s.id + '\')">' +
        icon(s.icon, 16) + '<span>' + t("set." + s.id) + '</span></button>').join("") + '</nav>';

    root.innerHTML =
        (mobile
            ? '<button type="button" class="back-link" onclick="openSettingsSection(null)">' + icon("chevronLeft", 16) + t("nav.short.more") + '</button>'
            : '<div class="page-head"><h1 class="page-title">' + t("nav.settings") + '</h1></div>') +
        '<div class="set-layout">' + (mobile ? '' : nav) +
            '<section class="' + (mobile ? 'set-page' : 'panel set-panel') + '">' + renderSettingsSection(settingsSection, mobile) + '</section>' +
        '</div>';
}

/* Mobile "Mehr" overview */
function renderMoreList() {
    const total = goals.reduce((s, g) => s + savedForGoal(g.id), 0);
    const row = s => '<button type="button" class="more-row" onclick="openSettingsSection(\'' + s.id + '\')">' +
        '<span class="more-icon" style="--gc:' + paletteColor(s.color) + '">' + icon(s.icon, 16) + '</span>' +
        '<span class="more-label">' + t("set." + s.id) + '</span><span class="more-value">' + escapeHtml(settingsSummary(s.id)) + '</span>' + icon("chevronRight", 16) + '</button>';
    const group = (title, ids) => '<div class="more-group-title">' + title + '</div><div class="more-group">' +
        ids.map(id => row(SETTINGS_SECTIONS.find(s => s.id === id))).join("") + '</div>';

    return '<h1 class="page-title more-title">' + t("nav.short.more") + '</h1>' +
        '<div class="more-app panel"><span class="brand-logo">' + icon("trend", 22) + '</span><div><strong>' + escapeHtml(appConfig.appName) + '</strong>' +
        '<span>' + tf("set.appSummary", { goals: goals.length, accounts: accounts.length, total: money(total) }) + '</span></div></div>' +
        group(t("set.groupApp"), ["appearance", "language"]) +
        '<div class="more-group-title">' + t("set.groupData") + '</div><div class="more-group">' +
            row(SETTINGS_SECTIONS.find(s => s.id === "backup")) +
            '<div class="more-row"><span class="more-icon" style="--gc:' + paletteColor("yellow") + '">' + icon("lock", 16) + '</span>' +
                '<span class="more-label">' + t("set.appLock") + '</span>' +
                toggleHtml(settings.autoLockEnabled, "updateSetting('autoLockEnabled', " + !settings.autoLockEnabled + ")", t("set.appLock")) + '</div>' +
            row(SETTINGS_SECTIONS.find(s => s.id === "security")) +
            row(SETTINGS_SECTIONS.find(s => s.id === "reminders")) +
        '</div>' +
        group(t("set.groupInfo"), ["about"]) +
        '<button type="button" class="btn-ghost full-width" onclick="logout()">' + icon("logout", 16) + ' ' + t("set.logout") + '</button>';
}

function renderSettingsSection(id, mobile) {
    const title = '<h2 class="set-title">' + t("set." + id) + '</h2>' + (mobile ? '' : '<p class="set-sub">' + t("set." + id + "Sub") + '</p>');
    switch (id) {
        case "appearance": return title + renderAppearance();
        case "language": return title + renderLanguage();
        case "backup": return title + renderBackup();
        case "security": return title + renderSecurity();
        case "reminders": return title + renderReminders();
        case "about": return title + renderAbout();
    }
    return "";
}

/* ---------- appearance ---------- */
function renderAppearance() {
    const themes = ["dark", "light", "system"].map(theme =>
        '<button type="button" class="theme-card' + (settings.theme === theme ? ' active' : '') + '" onclick="updateSetting(\'theme\', \'' + theme + '\')">' +
            '<span class="theme-preview theme-' + theme + '"><i></i><b></b><u></u></span>' +
            '<span class="theme-name">' + (settings.theme === theme ? icon("check", 13) + ' ' : '') + t("set.theme." + theme) + '</span></button>').join("");

    const accents = { blue: "#5B9CF6", pink: "#EC4899", green: "#10B981", orange: "#F97316" };
    const accentCards = Object.keys(accents).map(key =>
        '<button type="button" class="accent-card' + (settings.accent === key ? ' active' : '') + '" onclick="updateSetting(\'accent\', \'' + key + '\')">' +
        '<i style="background:' + accents[key] + '"></i><span>' + t("color." + key) + '</span>' + (settings.accent === key ? icon("check", 14) : '') + '</button>').join("");

    return '<div class="set-block"><h4>' + t("set.design") + '</h4><div class="theme-cards">' + themes + '</div></div>' +
        '<div class="set-block"><h4>' + t("set.accent") + '</h4><div class="accent-cards">' + accentCards + '</div></div>' +
        '<div class="set-block"><h4>' + t("set.startPage") + '</h4>' +
            segmented([["my-goals", t("nav.myGoals")], ["dashboard", t("nav.dashboard")], ["my-accounts", t("nav.short.accounts")]], settings.startPage, "setStartPage") + '</div>' +
        '<div class="set-block"><h4>' + t("set.goalView") + '</h4>' +
            segmented([["cards", t("view.cards")], ["list", t("view.list")], ["timeline", t("view.timeline")]], settings.goalView, "setGoalView") + '</div>' +
        '<div class="set-row"><div><strong>' + t("set.hideReached") + '</strong><span>' + t("set.hideReachedHint") + '</span></div>' +
            toggleHtml(settings.hideReached, "updateSetting('hideReached', " + !settings.hideReached + ")", t("set.hideReached")) + '</div>';
}

function setStartPage(page) {
    updateSetting("startPage", page);
}

/* ---------- language & format ---------- */
function renderLanguage() {
    const sample = 17080;
    const formatLabel = format => {
        const keep = settings.numberFormat;
        settings.numberFormat = format;
        const text = money(sample);
        settings.numberFormat = keep;
        return text;
    };
    return '<div class="set-block"><h4>' + t("set.languageLabel") + '</h4>' +
            segmented([["de", "Deutsch"], ["en", "English"], ["fr", "Français"]], settings.language, "setLanguage") + '</div>' +
        '<div class="set-block"><h4>' + t("set.numberFormat") + '</h4>' +
            segmented([["prefix", formatLabel("prefix")], ["suffix", formatLabel("suffix")], ["comma", formatLabel("comma")]], settings.numberFormat, "setNumberFormat") +
            '<p class="muted-hint">' + tf("set.currencyHint", { currency: escapeHtml(appConfig.currency) }) + '</p></div>';
}

function setLanguage(lang) {
    updateSetting("language", lang);
}

function setNumberFormat(format) {
    updateSetting("numberFormat", format);
}

/* ---------- backup ---------- */
async function loadBackups() {
    backupState.loading = true;
    try {
        const result = await api("/api/backups");
        backupState = { ...backupState, loaded: true, list: result.backups, keep: result.keep, hour: result.hour };
    } catch (e) {
        backupState.loaded = true;
    }
    backupState.loading = false;
    if (currentTab === "settings") render();
}

async function createBackupNow() {
    try {
        await api("/api/backups", { method: "POST", body: {} });
        backupState.message = t("set.backupCreated");
    } catch (e) {
        backupState.message = t("set.backupFailed");
    }
    backupState.loaded = false;
    loadBackups();
}

async function restoreBackup(name) {
    if (!confirm(t("set.restoreConfirm"))) return;
    try {
        await api("/api/backups/" + encodeURIComponent(name) + "/restore", { method: "POST", body: {} });
        await loadData();
        backupState.message = t("set.restored");
        backupState.loaded = false;
        loadBackups();
        render();
    } catch (e) {
        alert(t("set.backupFailed"));
    }
}

function exportData() {
    const data = { version: 2, exportDate: new Date().toISOString(), accounts, goals, deposits, transfers };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = appConfig.appName + "_" + todayIso() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async e => {
        try {
            const data = JSON.parse(e.target.result);
            if (!Array.isArray(data.goals)) throw new Error("invalid");
            if (!confirm(t("set.importConfirm"))) return;
            await api("/api/import", { method: "POST", body: { data } });
            await loadData();
            backupState.message = t("set.imported");
            backupState.loaded = false;
            loadBackups();
            render();
        } catch (err) {
            alert(t("set.importFailed"));
        }
    };
    reader.readAsText(file);
}

function renderBackup() {
    const last = backupState.list[0];
    const kindLabel = kind => t("set.backupKind." + kind);
    const rows = backupState.list.map(b =>
        '<div class="backup-row"><div><strong>' + new Date(b.createdAt).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" }) + '</strong>' +
        '<span>' + kindLabel(b.kind) + ' · ' + Math.max(1, Math.round(b.size / 1024)) + ' KB</span></div>' +
        '<div class="backup-actions"><a class="tool-btn" href="/api/backups/' + encodeURIComponent(b.name) + '" title="' + t("set.download") + '">' + icon("download", 15) + '</a>' +
        '<button type="button" class="tool-btn" title="' + t("set.restore") + '" onclick="restoreBackup(\'' + b.name + '\')">' + icon("restore", 15) + '</button></div></div>').join("");

    return '<div class="set-row"><div><strong>' + t("set.lastBackup") + '</strong><span>' +
            (last ? relativeWhen(last.createdAt.slice(0, 10)) + ' · ' + new Date(last.createdAt).toLocaleString(getLocale(), { dateStyle: "medium", timeStyle: "short" }) : t("set.noBackup")) + '</span></div>' +
            '<button type="button" class="btn-small" onclick="createBackupNow()">' + t("set.backupNow") + '</button></div>' +
        (backupState.message ? '<div class="tip ok">' + backupState.message + '</div>' : '') +
        '<p class="muted-hint">' + tf("set.backupAuto", { hour: String(backupState.hour).padStart(2, "0"), keep: backupState.keep }) + '</p>' +
        '<div class="set-block"><h4>' + t("set.exportImport") + '</h4><div class="btn-row">' +
            '<button type="button" class="btn-ghost" onclick="exportData()">' + icon("download", 15) + ' ' + t("set.export") + '</button>' +
            '<label class="btn-ghost file-btn">' + icon("upload", 15) + ' ' + t("set.import") + '<input type="file" accept=".json,application/json" onchange="importData(event)"></label>' +
        '</div></div>' +
        '<div class="set-block"><h4>' + t("set.backups") + '</h4>' + (rows ? '<div class="backup-list">' + rows + '</div>' : '<p class="muted-hint">' + t("set.noBackup") + '</p>') + '</div>';
}

/* ---------- security ---------- */
function renderSecurity() {
    const minutes = [5, 15, 30, 60, 120];
    if (!minutes.includes(settings.autoLockMinutes)) minutes.push(settings.autoLockMinutes);
    return '<div class="set-row"><div><strong>' + t("set.signedInAs") + '</strong><span>' + escapeHtml(sessionUser ? sessionUser.username : "") + '</span></div>' +
            '<button type="button" class="btn-small" onclick="logout()">' + icon("logout", 15) + ' ' + t("set.logout") + '</button></div>' +
        '<div class="set-row"><div><strong>' + t("set.appLock") + '</strong><span>' + t("set.appLockHint") + '</span></div>' +
            toggleHtml(settings.autoLockEnabled, "updateSetting('autoLockEnabled', " + !settings.autoLockEnabled + ")", t("set.appLock")) + '</div>' +
        (settings.autoLockEnabled ? '<div class="set-block"><h4>' + t("set.lockAfterLabel") + '</h4>' +
            '<select class="inline-select" onchange="updateSetting(\'autoLockMinutes\', Number(this.value))">' +
            minutes.sort((a, b) => a - b).map(m => '<option value="' + m + '"' + (m === settings.autoLockMinutes ? ' selected' : '') + '>' + tf("set.minutes", { n: m }) + '</option>').join("") +
            '</select></div>' : '') +
        '<div class="set-block"><h4>' + t("set.changePassword") + '</h4>' +
            '<form class="plain-form pw-form" onsubmit="event.preventDefault(); changePassword();">' +
                '<input type="text" name="username" autocomplete="username" value="' + escapeHtml(sessionUser ? sessionUser.username : "") + '" hidden>' +
                '<div class="field"><label for="pw-current">' + t("set.pwCurrent") + '</label><input type="password" id="pw-current" autocomplete="current-password" required></div>' +
                '<div class="field"><label for="pw-new">' + t("set.pwNew") + '</label><input type="password" id="pw-new" autocomplete="new-password" minlength="8" required></div>' +
                '<div class="field"><label for="pw-repeat">' + t("set.pwRepeat") + '</label><input type="password" id="pw-repeat" autocomplete="new-password" minlength="8" required></div>' +
                (passwordMessage ? '<div class="' + (passwordMessage.ok ? 'tip ok' : 'form-error') + '">' + passwordMessage.text + '</div>' : '') +
                '<button type="submit" class="btn-small">' + t("set.pwSave") + '</button>' +
            '</form></div>';
}

async function changePassword() {
    const current = document.getElementById("pw-current").value;
    const next = document.getElementById("pw-new").value;
    const repeat = document.getElementById("pw-repeat").value;
    if (next.length < 8) passwordMessage = { ok: false, text: t("set.pwTooShort") };
    else if (next !== repeat) passwordMessage = { ok: false, text: t("set.pwMismatch") };
    else {
        try {
            await api("/api/me/password", { method: "POST", body: { current, next } });
            passwordMessage = { ok: true, text: t("set.pwChanged") };
        } catch (e) {
            passwordMessage = { ok: false, text: e.message === "wrong-password" ? t("set.pwWrong") : t("set.pwTooShort") };
        }
    }
    render();
}

/* ---------- reminders ---------- */
function renderReminders() {
    const permission = "Notification" in window ? Notification.permission : "unsupported";
    const due = dueGoals();
    const days = [];
    for (let d = 1; d <= 28; d++) days.push('<option value="' + d + '"' + (d === settings.reminderDay ? ' selected' : '') + '>' + d + '.</option>');
    return '<div class="set-row"><div><strong>' + t("set.remindersOn") + '</strong><span>' + t("set.remindersHint") + '</span></div>' +
            toggleHtml(settings.reminderEnabled, "updateSetting('reminderEnabled', " + !settings.reminderEnabled + ")", t("set.remindersOn")) + '</div>' +
        (settings.reminderEnabled ? '<div class="set-block"><h4>' + t("set.reminderDay") + '</h4>' +
            '<select class="inline-select" onchange="updateSetting(\'reminderDay\', Number(this.value))">' + days.join("") + '</select></div>' : '') +
        '<div class="set-row"><div><strong>' + t("set.browserNotify") + '</strong><span>' + t("set.notify." + permission) + '</span></div>' +
            (permission === "default" ? '<button type="button" class="btn-small" onclick="Notification.requestPermission().then(render)">' + t("set.allow") + '</button>' : '') + '</div>' +
        '<div class="set-block"><h4>' + t("set.dueNow") + '</h4>' +
            (due.length ? '<div class="mv-list">' + due.map(g => '<div class="mv-row" style="--gc:' + goalColor(g) + '"><span class="gicon">' + goalIconSvg(g, 16) + '</span>' +
                '<div class="mv-main"><div class="mv-label">' + escapeHtml(g.name) + '</div><div class="mv-sub">' + money(g.monthly) + t("form.perMonthShort") + '</div></div>' +
                '<button type="button" class="btn-small" onclick="depositMonthly(' + g.id + ')">' + t("goal.deposit") + '</button></div>').join("") + '</div>'
                : '<p class="muted-hint">' + t("set.nothingDue") + '</p>') + '</div>';
}

/* ---------- about ---------- */
function renderAbout() {
    return '<div class="about-card"><span class="brand-logo">' + icon("trend", 22) + '</span><div><strong>' + escapeHtml(appConfig.appName) + '</strong>' +
        '<span>' + tf("set.version", { v: escapeHtml(appConfig.version) }) + '</span></div></div>' +
        '<div class="stat-grid stat-grid-3">' +
            '<div class="stat"><span>' + t("set.aboutGoals") + '</span><strong>' + goals.length + '</strong></div>' +
            '<div class="stat"><span>' + t("set.aboutAccounts") + '</span><strong>' + accounts.length + '</strong></div>' +
            '<div class="stat"><span>' + t("set.aboutMovements") + '</span><strong>' + (deposits.length + transfers.length) + '</strong></div>' +
        '</div>' +
        '<p class="muted-hint">' + t("set.aboutText") + '</p>';
}
