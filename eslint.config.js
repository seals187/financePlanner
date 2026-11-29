// Lint: scripts/node.sh npm run lint (tools are installed in tools/node_modules).
// The frontend is classic scripts sharing globals (load order in public/index.html),
// so every top-level declaration in public/*.js is a known global; a typo in a
// cross-file name is reported by no-undef.
const fs = require("fs");
const path = require("path");
const tool = name => require(path.join(__dirname, "tools", "node_modules", name));
const js = tool("@eslint/js");
const globals = tool("globals");

function appGlobals() {
    const names = {};
    const dir = path.join(__dirname, "public");
    fs.readdirSync(dir).filter(f => f.endsWith(".js")).forEach(file => {
        const source = fs.readFileSync(path.join(dir, file), "utf8");
        for (const m of source.matchAll(/^(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) names[m[1]] = "writable";
    });
    // UMD modules (dates.js, plan.js, ledger.js) attach to window
    Object.keys(require("./public/dates.js")).forEach(name => { names[name] = "readonly"; });
    names.Plan = "readonly";
    names.Ledger = "readonly";
    return names;
}

const rules = {
    "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
    "no-redeclare": ["error", { builtinGlobals: false }]
};

module.exports = [
    { ignores: ["node_modules/**", "tools/node_modules/**", "tools/out/**", "data/**", "seed.js"] },
    js.configs.recommended,
    {
        files: ["public/**/*.js"],
        languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.browser, ...appGlobals(), module: "readonly", require: "readonly" } },
        rules
    },
    {
        files: ["server.js", "server/**/*.js", "test/**/*.js", "tools/**/*.js", "eslint.config.js"],
        languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: { ...globals.node } },
        rules
    },
    {
        files: ["tools/e2e/**/*.js"],
        languageOptions: { globals: { ...globals.browser } },
        rules: { "no-undef": "off" } // code passed to page.evaluate runs in the app
    }
];
