/* =========================================================
   DATES
   Calendar helpers shared by the browser (as globals) and the
   server / tests (via require). Dates are local; a month is
   represented by the Date of its first day, ISO days as
   "YYYY-MM-DD" strings.
   ========================================================= */
(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else Object.assign(root, api);
})(this, function () {
    function todayIso(now = new Date()) {
        return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    }

    /* Noon avoids day shifts around daylight saving time */
    function parseIso(isoDate) {
        return new Date(isoDate + "T12:00:00");
    }

    function monthStart(date) {
        return new Date(date.getFullYear(), date.getMonth(), 1);
    }

    function addMonths(date, months) {
        return new Date(date.getFullYear(), date.getMonth() + months, 1);
    }

    function monthsBetween(from, to) {
        return (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
    }

    /* "YYYY-MM", the key of forecast overrides */
    function monthKey(date) {
        return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
    }

    function roundCents(amount) {
        return Math.round((Number(amount) || 0) * 100) / 100;
    }

    return { todayIso, parseIso, monthStart, addMonths, monthsBetween, monthKey, roundCents };
});
