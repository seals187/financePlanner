// Screenshots (desktop + mobile) and a real touch drag on the forecast chart,
// against the local test instance. Run through scripts/e2e.sh.
// Pictures land in tools/out/ for comparing with mockups.
const { chromium } = require("playwright-core");
const BASE = process.env.BASE || "http://host.docker.internal:3001";
const OUT = __dirname + "/../out";

const problems = [];

async function open(browser, { width, height, touch }) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    page.on("pageerror", e => problems.push(`${width}px pageerror: ${e.message}`));
    page.on("console", m => { if (m.type() === "error") problems.push(`${width}px console.error: ${m.text()}`); });
    await page.goto(BASE + "/login.html");
    await page.fill("#login-user", "admin");
    await page.fill("input[type=password]", "admin1234");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => typeof goals !== "undefined" && goals.length > 0);
    return page;
}

async function shot(page, name, fn) {
    await page.evaluate(fn);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log("shot " + name);
}

/* Drag a finger across the chart: the box above must show a month while
   the finger is down and return to "Erreicht ca." after lifting it */
async function touchDrag(page) {
    const plot = await page.$(".gch-plot");
    await plot.scrollIntoViewIfNeeded();
    const box = await plot.boundingBox();
    const y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", box.x + box.width * 0.2);
    for (let f = 0.25; f <= 0.6; f += 0.05) await touch("touchMove", box.x + box.width * f);
    await page.waitForTimeout(150);
    const during = await page.evaluate(() => ({ live: !!document.querySelector(".gch-sum.live"), text: document.querySelector(".gch-sum-live")?.textContent }));
    await page.screenshot({ path: `${OUT}/mobile-touch-drag.png` });
    await touch("touchEnd");
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => !!document.querySelector(".gch-sum.live"));
    console.log("touch drag: during", during, "| after lifting, live:", after);
    if (!during.live) problems.push("touch drag: box did not switch to the month");
    if (after) problems.push("touch drag: box did not return after lifting the finger");
}

(async () => {
    require("fs").mkdirSync(OUT, { recursive: true });
    const browser = await chromium.launch();
    const goalId = "goals.filter(g => !isReached(g) && g.monthly > 0)[0].id";

    const desktop = await open(browser, { width: 1600, height: 1000 });
    await shot(desktop, "desktop-goals-timeline", () => { goalViewMode = "timeline"; switchTab("my-goals"); });
    await shot(desktop, "desktop-goals-cards", () => { goalViewMode = "cards"; switchTab("my-goals"); });
    await shot(desktop, "desktop-dashboard", () => switchTab("dashboard"));
    await shot(desktop, "desktop-dashboard-goal", new Function(`selectDashboardGoal(${goalId})`));
    const plot = await desktop.$(".gch-plot");
    const pbox = await plot.boundingBox();
    await desktop.mouse.move(pbox.x + pbox.width * 0.6, pbox.y + pbox.height / 2);
    await desktop.waitForTimeout(150);
    if (!(await desktop.$(".gch.hover .gch-tip"))) problems.push("desktop hover: no tooltip");
    await desktop.screenshot({ path: `${OUT}/desktop-chart-hover.png` });

    const mobile = await open(browser, { width: 390, height: 844, touch: true });
    await shot(mobile, "mobile-goals", () => switchTab("my-goals"));
    await shot(mobile, "mobile-dashboard", () => switchTab("dashboard"));
    await shot(mobile, "mobile-dashboard-goal", new Function(`selectDashboardGoal(${goalId})`));
    await touchDrag(mobile);

    await browser.close();
    console.log(problems.length ? "\nPROBLEMS:\n" + problems.join("\n") : "\nno problems");
    process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
