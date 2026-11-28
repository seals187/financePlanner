/* =========================================================
   LOGIN PAGE
   ========================================================= */
const LOGIN_TEXTS = {
    de: {
        title: "Anmelden",
        sub: "Melde dich an, um deine Ziele zu sehen.",
        user: "Benutzername",
        password: "Passwort",
        submit: "Anmelden",
        busy: "Anmelden …",
        invalid: "Benutzername oder Passwort ist falsch.",
        locked: "Zu viele Fehlversuche. Bitte in {n} Minuten erneut versuchen.",
        error: "Anmeldung fehlgeschlagen. Bitte später erneut versuchen.",
        lockedOut: "Du wurdest nach längerer Inaktivität abgemeldet.",
        loggedOut: "Du bist abgemeldet."
    },
    en: {
        title: "Sign in",
        sub: "Sign in to see your goals.",
        user: "Username",
        password: "Password",
        submit: "Sign in",
        busy: "Signing in …",
        invalid: "Username or password is wrong.",
        locked: "Too many failed attempts. Please try again in {n} minutes.",
        error: "Sign in failed. Please try again later.",
        lockedOut: "You were signed out after a period of inactivity.",
        loggedOut: "You are signed out."
    },
    fr: {
        title: "Connexion",
        sub: "Connecte-toi pour voir tes objectifs.",
        user: "Nom d'utilisateur",
        password: "Mot de passe",
        submit: "Se connecter",
        busy: "Connexion …",
        invalid: "Nom d'utilisateur ou mot de passe incorrect.",
        locked: "Trop de tentatives. Réessaie dans {n} minutes.",
        error: "La connexion a échoué. Réessaie plus tard.",
        lockedOut: "Tu as été déconnecté après une période d'inactivité.",
        loggedOut: "Tu es déconnecté."
    }
};

let loginTexts = LOGIN_TEXTS.de;

function loginText(key, n) {
    return (loginTexts[key] || LOGIN_TEXTS.de[key]).replace("{n}", n);
}

/* Language and look come from the server defaults (no user is known yet) */
async function initLogin() {
    renderStaticIcons();
    try {
        const config = await (await fetch("/api/config")).json();
        const browserLang = (navigator.language || "de").slice(0, 2);
        const lang = LOGIN_TEXTS[browserLang] ? browserLang : config.defaults.language;
        loginTexts = LOGIN_TEXTS[lang] || LOGIN_TEXTS.de;
        document.documentElement.lang = lang;
        document.documentElement.setAttribute("data-theme", config.defaults.theme);
        document.documentElement.setAttribute("data-color", config.defaults.accent);
        document.getElementById("login-app-name").textContent = config.appName;
        document.title = config.appName + " – " + loginText("title");
    } catch (e) {
        // Defaults stay in place if the config cannot be loaded
    }

    document.querySelectorAll("[data-text]").forEach(el => {
        el.textContent = loginText(el.dataset.text);
    });

    const reason = new URLSearchParams(location.search).get("reason");
    if (reason === "inactive" || reason === "logout") {
        const notice = document.getElementById("login-notice");
        notice.textContent = loginText(reason === "inactive" ? "lockedOut" : "loggedOut");
        notice.classList.remove("hidden");
    }
    document.getElementById("login-user").focus();
}

document.getElementById("login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const errorEl = document.getElementById("login-error");
    const button = document.getElementById("login-submit");
    errorEl.classList.add("hidden");
    button.disabled = true;
    button.textContent = loginText("busy");

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: document.getElementById("login-user").value.trim(),
                password: document.getElementById("login-password").value
            })
        });
        if (response.ok) {
            location.href = "/";
            return;
        }
        const body = await response.json().catch(() => ({}));
        errorEl.textContent = body.error === "locked" ? loginText("locked", body.minutes)
            : body.error === "invalid" ? loginText("invalid")
            : loginText("error");
    } catch (err) {
        errorEl.textContent = loginText("error");
    }
    errorEl.classList.remove("hidden");
    button.disabled = false;
    button.textContent = loginText("submit");
    document.getElementById("login-password").select();
});

initLogin();
