/* =========================================================
   SESSION (client side)
   - api(): fetch wrapper that sends JSON and redirects to the
     login page when the session has ended
   - keeps the session alive while the user is active
   - signs out after the configured inactivity time (app lock)
   ========================================================= */
let sessionUser = null;      // { username, role, settings, config }
let lastActivityAt = Date.now();
let lastPingAt = Date.now();

function goToLogin(reason) {
    location.href = "/login" + (reason ? "?reason=" + reason : "");
}

/* JSON API call; returns the parsed body, throws on errors */
async function api(url, { method = "GET", body } = {}) {
    const options = { method, headers: {} };
    if (body !== undefined) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    if (response.status === 401) {
        goToLogin("inactive");
        throw new Error("unauthorized");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || response.statusText);
        error.status = response.status;
        error.body = data;
        throw error;
    }
    return data;
}

async function loadSessionUser() {
    sessionUser = await api("/api/me");
    return sessionUser;
}

async function logout() {
    try {
        await api("/api/logout", { method: "POST", body: {} });
    } finally {
        goToLogin("logout");
    }
}

function autoLockMinutes() {
    const s = sessionUser && sessionUser.settings;
    return s && s.autoLockEnabled ? s.autoLockMinutes : 0;
}

/* Track activity; ping the server at most once a minute while active */
["pointerdown", "keydown", "scroll", "touchstart"].forEach(type => {
    window.addEventListener(type, () => {
        lastActivityAt = Date.now();
        if (sessionUser && Date.now() - lastPingAt > 60 * 1000) {
            lastPingAt = Date.now();
            api("/api/ping", { method: "POST", body: {} }).catch(() => {});
        }
    }, { passive: true });
});

/* Sign out locally once the inactivity limit is reached */
setInterval(() => {
    const minutes = autoLockMinutes();
    if (minutes > 0 && Date.now() - lastActivityAt > minutes * 60 * 1000) {
        api("/api/logout", { method: "POST", body: {} }).catch(() => {}).finally(() => goToLogin("inactive"));
    }
}, 30 * 1000);
