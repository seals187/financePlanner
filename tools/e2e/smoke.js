// Smoke test of the real frontend (jsdom) against the local test instance.
// Run through scripts/e2e.sh, which resets the sample data first.
const { JSDOM, VirtualConsole, CookieJar } = require("jsdom");
const BASE = process.env.BASE || "http://host.docker.internal:3001";

const problems = [];
const alerts = [];
let expectSaveError = false;

async function main() {
    const login = await fetch(BASE + "/api/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "admin1234" })
    });
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const html = await (await fetch(BASE + "/", { headers: { cookie } })).text();

    const cookieJar = new CookieJar();
    await cookieJar.setCookie(cookie, BASE);
    const vc = new VirtualConsole();
    vc.on("jsdomError", e => problems.push("jsdomError: " + (e.stack || e.message)));
    // The save-failure step provokes one "Saving failed" on purpose
    vc.on("error", (...a) => { if (!(expectSaveError && String(a[0]).startsWith("Saving failed"))) problems.push("console.error: " + a.join(" ")); });

    const dom = new JSDOM(html, {
        url: BASE + "/", runScripts: "dangerously", resources: "usable", virtualConsole: vc, pretendToBeVisual: true, cookieJar,
        beforeParse(window) {
            window.fetch = (url, opts = {}) => fetch(new URL(url, BASE), { ...opts, headers: { ...(opts.headers || {}), cookie } });
            window.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
            window.alert = msg => alerts.push(String(msg));
            window.confirm = () => true;
            window.scrollTo = () => {};
        }
    });
    const w = dom.window;
    await new Promise(r => w.addEventListener("load", r));
    await wait(1500);

    const step = async (name, fn) => {
        try { await fn(); await wait(300); console.log("ok   " + name); }
        catch (e) { problems.push(name + ": " + e.stack); console.log("FAIL " + name); }
    };
    const run = code => w.eval(code);
    const text = id => (w.document.getElementById(id) || {}).textContent || "";

    await step("goals view renders", () => {
        if (!run("goals.length")) throw new Error("no goals loaded");
        run("switchTab('my-goals')");
        if (!w.document.querySelector("#goal-list, .timeline, .gcards")) console.log("     (no list element found by selector)");
    });
    await step("sidebar uses Gesamtfortschritt (Autokredit excluded)", () => {
        const p = run("overallProgress()");
        const all = run("goals.reduce((s,g)=>s+savedForGoal(g.id),0)");
        console.log("     counted saved", p.saved, "all", all, "side:", text("side-total").slice(0, 80));
        if (!(p.saved < all)) throw new Error("excluded goal still counted");
    });
    for (const view of ["cards", "list", "timeline"]) {
        await step("goal view " + view, () => { run(`goalViewMode='${view}'; render()`); });
    }
    await step("every goal detail renders", () => {
        run("goals.forEach(g => { selectedGoalId = g.id; render(); })");
    });
    await step("plan vs forecast consistency", () => {
        const rows = run(`goals.map(g => { const p = goalPlan(g); return g.name + ': forecast ' + (p.forecast ? monthKey(p.forecast) : '-') + ', needed ' + JSON.stringify(p.needed) + ', onTime ' + p.onTime; })`);
        rows.forEach(r => console.log("     " + r));
    });
    await step("prognose dialog table matches card forecast", () => {
        const car = run("goals.find(g => g.name === 'Neues Auto').id");
        run(`openPrognoseModal(${car})`);
        const reachedRow = w.document.querySelector("#prognose-table tr.reached td");
        const forecast = run(`goalPlan(goalById(${car})).forecast.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })`);
        console.log("     table reached row:", reachedRow && reachedRow.textContent, "| forecast:", forecast);
        if (!reachedRow || reachedRow.textContent !== forecast) throw new Error("table and forecast disagree");
        const key = run(`goalPlan(goalById(${car})).months[1].key`);
        run(`openPrognoseEditModal('${key}')`);
        w.document.getElementById("prognose-edit-amount").value = "2000";
        run("savePrognoseEdit()");
        run("savePrognose()");
    });
    await step("remaining rates shown in dialog and detail", () => {
        console.log("     dialog:", text("prognose-rates-display"));
        if (!/\d/.test(text("prognose-rates-display")) && text("prognose-rates-display") !== "erreicht") throw new Error("no rates in dialog");
        const car = run("goals.find(g => g.name === 'Neues Auto').id");
        run(`selectedGoalId = ${car}; switchTab('my-goals'); goalViewMode='cards'; render()`);
        const small = w.document.querySelector(".stat small");
        console.log("     detail:", small && [...w.document.querySelectorAll(".stat small")].map(e => e.textContent).join(" | "));
        if (!small) throw new Error("no rates in detail");
    });
    await step("deposit this month moves the plan instead of counting twice", () => {
        const id = run("goals.find(g => g.name === 'Gaming PC').id");
        const before = run(`JSON.stringify(goalPlan(goalById(${id})).months.slice(0,2).map(m => [m.key, m.amount, m.paid]))`);
        run(`commitOrAlert(Ledger.addDeposit(book(), { goalId: ${id}, amount: goalById(${id}).monthly }))`);
        const after = run(`JSON.stringify(goalPlan(goalById(${id})).months.slice(0,2).map(m => [m.key, m.amount, m.paid]))`);
        console.log("     before", before, "after", after);
        if (run(`goalPlan(goalById(${id})).months[0].key`) === run("monthKey(new Date())") && run(`goalPlan(goalById(${id})).months[0].amount`) > 0 && run(`paidThisMonth(${id})`) >= run(`goalById(${id}).monthly`)) throw new Error("paid month planned again");
    });
    await step("override saved", () => {
        const o = run("JSON.stringify(goals.find(g => g.name === 'Neues Auto').prognoseOverrides)");
        console.log("     overrides", o);
        if (!o || !o.includes("2000")) throw new Error("override missing");
    });
    await step("deposit via dialog", () => {
        const id = run("goals.find(g => g.name === 'Gaming PC').id");
        const before = run(`savedForGoal(${id})`);
        run(`openDepositModal(${id})`);
        w.document.getElementById("deposit-amount").value = "123.456";
        w.document.getElementById("deposit-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        const after = run(`savedForGoal(${id})`);
        if (after !== Math.round((before + 123.46) * 100) / 100) throw new Error(`balance ${before} -> ${after}`);
    });
    await step("deposit on a goal that starts later is refused", () => {
        alerts.length = 0;
        const id = run("goals.find(g => g.name === 'Ferien Japan').id");
        run(`depositMonthly(${id})`);
        console.log("     alert:", alerts[0]);
        if (!alerts.length) throw new Error("no message");
    });
    await step("transfer too much shows inline error", () => {
        const from = run("goals.find(g => g.name === 'Notgroschen').id");
        const to = run("goals.find(g => g.name === 'Autokredit').id");
        run(`openTransferModal({ fromGoalId: ${from}, toGoalId: ${to} })`);
        w.document.getElementById("transfer-amount").value = "999999";
        w.document.getElementById("transfer-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        console.log("     error:", text("transfer-error"));
        if (!text("transfer-error")) throw new Error("no error");
    });
    await step("transfer to excluded goal lowers Gesamtfortschritt", () => {
        const before = run("overallProgress().saved");
        const from = run("goals.find(g => g.name === 'Notgroschen').id");
        const to = run("goals.find(g => g.name === 'Autokredit').id");
        run(`openTransferModal({ fromGoalId: ${from}, toGoalId: ${to} })`);
        w.document.getElementById("transfer-amount").value = "1000";
        w.document.getElementById("transfer-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        const after = run("overallProgress().saved");
        if (Math.round(before - after) !== 1000) throw new Error(`${before} -> ${after}`);
    });
    await step("editing a deposit below what was transferred away is refused", () => {
        alerts.length = 0;
        const em = run("goals.find(g => g.name === 'Notgroschen').id");
        const dep = run(`deposits.find(d => d.goalId === ${em} && d.kind === 'initial').id`);
        run(`editTransaction(${dep})`);
        run(`commit(Ledger.addTransfer(book(), { fromGoalId: ${em}, toGoalId: goals.find(g => g.name === "Autokredit").id, amount: savedForGoal(${em}) - 10 }))`);
        const lower = 1;
        console.log("     editing deposit down to", lower, "with Stand", run(`savedForGoal(${em})`));
        w.document.getElementById("trans-edit-amount").value = String(lower);
        run("saveTransactionEdit()");
        console.log("     alert:", alerts[0]);
        if (!alerts.length) throw new Error("no message");
        if (run(`savedForGoal(${em})`) < 0) throw new Error("went negative");
    });
    await step("new goal without account via form", () => {
        run("goalFormState = null; switchTab('new-goal')");
        run("setGoalFormValue('name', 'Test Kredit'); setGoalFormValue('target', '5000'); setGoalFormValue('targetDate', '2027-12-31')");
        const v = run("JSON.stringify({ acc: goalFormState.values.accountId, counts: goalFormState.values.countsInTotal })");
        console.log("     form defaults", v, "| result:", text("gf-result").slice(0, 120));
        run("submitGoalForm()");
        const g = run("JSON.stringify(goals.find(g => g.name === 'Test Kredit'))");
        console.log("     saved goal", g);
        if (!g || !g.includes('"accountId":null') || !g.includes('"countsInTotal":false')) throw new Error("wrong goal");
    });
    await step("edit goal form: switch to account keeps switch", () => {
        const id = run("goals.find(g => g.name === 'Test Kredit').id");
        run(`editGoal(${id})`);
        run(`setGoalFormValue('accountId', accounts[0].id, true)`);
        if (run("goalFormState.values.countsInTotal") !== false) throw new Error("switch followed the account while editing");
        run("cancelGoalForm()");
    });
    await step("accounts view + delete account keeps goals", () => {
        run("switchTab('my-accounts')");
        const acc = run("accounts.find(a => a.name === 'Ferienkonto').id");
        const goalId = run(`goals.find(g => g.accountId === ${acc}).id`);
        const before = run(`savedForGoal(${goalId})`);
        run(`openAccountModal(${acc})`);
        run(`deleteAccount(${acc}, '')`);
        if (run(`goalById(${goalId}).accountId`) !== null) throw new Error("goal not without account");
        if (run(`savedForGoal(${goalId})`) !== before) throw new Error("balance changed");
    });
    await step("new account via modal", () => {
        run("openAccountModal()");
        w.document.getElementById("account-name").value = "Sparkonto";
        w.document.getElementById("account-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        console.log("     duplicate error:", text("account-error"));
        w.document.getElementById("account-name").value = "Neues Konto X";
        w.document.getElementById("account-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        if (!run("accounts.some(a => a.name === 'Neues Konto X')")) throw new Error("not created");
    });
    await step("dashboard renders", () => {
        run("switchTab('dashboard')");
        const p = run("projectTotals()");
        console.log("     projection points", p.points.length, "last", Math.round(p.points.at(-1).total), "allReachedAt", p.allReachedAt && p.allReachedAt.toISOString().slice(0, 7));
        console.log("     kpi:", (w.document.querySelector(".kpi-hero") || {}).textContent);
    });
    await step("dashboard: milestone opens goal forecast with Etappen", () => {
        const car = run("goals.find(g => g.name === 'Neues Auto').id");
        run(`selectDashboardGoal(${car})`);
        const head = (w.document.querySelector(".dash-forecast-card h3") || {}).textContent;
        const rows = [...w.document.querySelectorAll(".ms-stages .stage-row")].map(r => r.textContent);
        const markers = w.document.querySelectorAll(".dash-forecast-card .gch-mark").length;
        console.log("     head:", head, "| markers", markers, "\n     stages:", rows.join(" / "));
        console.log("     next lines:", [...w.document.querySelectorAll(".ms-stage")].map(e => e.textContent).join(" / "));
        if (!head.includes("Neues Auto") || !rows.length || !markers) throw new Error("goal forecast missing");
        run(`selectDashboardGoal(${car})`);
        if (run("dashboardGoalId") !== null) throw new Error("toggle back failed");
    });
    await step("dashboard mobile page", () => {
        const car = run("goals.find(g => g.name === 'Neues Auto').id");
        run("isMobileView = () => true");
        run(`selectDashboardGoal(${car})`);
        if (!w.document.querySelector("#dashboard-root .back-link")) throw new Error("no mobile page");
        console.log("     mobile rows:", w.document.querySelectorAll("#dashboard-root .stage-row").length);
        run("selectDashboardGoal(null); isMobileView = () => MOBILE_QUERY.matches");
    });
    await step("goal form: own Etappen", () => {
        const car = run("goals.find(g => g.name === 'Neues Auto').id");
        run(`editGoal(${car})`);
        console.log("     hint:", text("gf-stages-hint"));
        run("setGoalFormValue('stages', 'abc')");
        run("submitGoalForm()");
        if (!run("goalFormState") || !run("goalFormState.errors.stages")) throw new Error("invalid stages accepted");
        run("setGoalFormValue('stages', \"2'500, 10k, 5000\")");
        run("submitGoalForm()");
        const st = run(`JSON.stringify(goalById(${car}).stages)`);
        console.log("     saved stages", st);
        if (st !== "[2500,5000,10000]") throw new Error("wrong stages");
        run(`openPrognoseModal(${car})`);
        console.log("     badges:", [...w.document.querySelectorAll(".stage-badge")].map(e => e.textContent).join(", "));
        run("closePrognoseModal()");
    });
    await step("settings / more render", () => { run("switchTab('settings')"); });
    await step("delete goal", () => {
        const id = run("goals.find(g => g.name === 'Test Kredit').id");
        run(`deleteGoal(${id})`);
        if (run(`goalById(${id})`)) throw new Error("still there");
    });

    await wait(1500);
    // The server must hold exactly what the browser shows
    const server = await (await fetch(BASE + "/api/data", { headers: { cookie } })).json();
    const client = JSON.parse(run("JSON.stringify(book())"));
    for (const key of ["accounts", "goals", "deposits", "transfers"]) {
        if (server[key].length !== client[key].length) problems.push(`server/client differ in ${key}: ${server[key].length} vs ${client[key].length}`);
    }
    await step("save failure reloads server state", async () => {
        expectSaveError = true;
        alerts.length = 0;
        const realFetch = w.fetch;
        w.fetch = (url, opts = {}) => (opts.method === "POST" ? Promise.resolve(new Response("{}", { status: 500 })) : realFetch(url, opts));
        const id = run("goals.find(g => g.name === 'Gaming PC').id");
        const before = run(`savedForGoal(${id})`);
        run(`commitOrAlert(Ledger.addDeposit(book(), { goalId: ${id}, amount: 50 }))`);
        await wait(1500);
        w.fetch = realFetch;
        console.log("     alert:", alerts[0], "| balance", before, "->", run(`savedForGoal(${id})`));
        if (run(`savedForGoal(${id})`) !== before) throw new Error("unsaved change still shown");
    });

    console.log("\nalerts:", alerts);
    console.log(problems.length ? "\nPROBLEMS:\n" + problems.join("\n") : "\nno problems");
    w.close();
    process.exit(problems.length ? 1 : 0);
}

const wait = ms => new Promise(r => setTimeout(r, ms));
main().catch(e => { console.error(e); process.exit(1); });
